// 実行方法は README.md。先に pnpm phone でサーバーを起動しておく
async (page) => {
  const origin = 'http://localhost:5391'
  const browser = page.context().browser()
  const engine = browser.browserType().name()
  const out = [`# ${engine} ${browser.version()}`]
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))

  // シナリオは互いに独立しているので、4つずつ並行して実行する
  const queue = []
  const scenario = (...args) => queue.push(args)
  const runScenario = async (title, query, touch, run, out) => {
    const context = await browser.newContext({
      viewport: touch ? { width: 390, height: 720 } : { width: 1000, height: 720 },
      hasTouch: touch,
      isMobile: touch,
    })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`${origin}/?${query}`)
    await page.locator('.wg-cell').first().waitFor()
    const cdp = touch && engine === 'chromium' ? await context.newCDPSession(page) : null

    const t = {
      page,
      cell: async (col, row) => {
        const b = await page.locator(`[data-cell="${col * 32 + row}"]`).boundingBox()
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
      },
      handle: async (edge) => {
        const b = await page.locator(`[data-edge="${edge}"]`).boundingBox()
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
      },
      tap: async (p) => {
        await page.touchscreen.tap(p.x, p.y)
        await wait(50)
      },
      // Chromium は CDP で本物のタッチ入力を送る。WebKit は送る手段がないので、イベントを作って渡す
      touch: async (type, p) => {
        if (cdp) {
          const name = { down: 'touchStart', move: 'touchMove', up: 'touchEnd', cancel: 'touchCancel' }[type]
          await cdp.send('Input.dispatchTouchEvent', {
            type: name,
            touchPoints: type === 'down' || type === 'move' ? (Array.isArray(p) ? p : [p]) : [],
          })
        } else {
          await page.evaluate(
            ([type, p]) => {
              const target = type === 'down' ? document.elementFromPoint(p.x, p.y) : window.__target
              window.__target = target
              // 作ったイベントの pointerId は捕捉できない
              Element.prototype.setPointerCapture = () => {}
              target.dispatchEvent(
                new PointerEvent(`pointer${type}`, {
                  bubbles: true, cancelable: true, isPrimary: true, pointerId: 9, pointerType: 'touch',
                  button: type === 'move' ? -1 : 0, clientX: p?.x, clientY: p?.y,
                }),
              )
            },
            [type, p],
          )
        }
      },
      swipe: async (from, to, { hold = 0, stay = 0, up = 'up' } = {}) => {
        await t.touch('down', from)
        if (hold) await wait(hold)
        for (let i = 1; i <= 10; i++) {
          await t.touch('move', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 })
          await wait(16)
        }
        if (stay) await wait(stay)
        if (up) await t.touch(up, to)
        await wait(100)
      },
      mouse: async (from, to, { stay = 0, up = true } = {}) => {
        await page.mouse.move(from.x, from.y)
        await page.mouse.down()
        await page.mouse.move(to.x, to.y, { steps: 8 })
        if (stay) await wait(stay)
        if (up) await page.mouse.up()
        await wait(50)
      },
      selected: () => page.locator('output').innerText(),
      drawn: () => page.locator('[aria-selected="true"]').count(),
      scroll: () => page.locator('.wg-scroller').evaluate((e) => [Math.round(e.scrollLeft), Math.round(e.scrollTop)]),
      is: (label, actual, expected) => {
        const ok = expected instanceof Function ? expected(actual) : JSON.stringify(actual) === JSON.stringify(expected)
        out.push(`${ok ? 'OK' : 'NG'} ${title}: ${label} → ${JSON.stringify(actual)}`)
      },
    }
    try {
      await run(t)
    } catch (e) {
      out.push(`NG ${title}: ${e.message.split('\n')[0]}`)
    }
    if (errors.length) out.push(`NG ${title}: 例外 ${errors.join(' / ')}`)
    await context.close()
  }

  const at = (col, a, b) => `1/${11 + col}(${'月火水木金土日'[col]}) ${a}〜${b}`

  scenario('マウス', 'days=7', false, async (t) => {
    await t.mouse(await t.cell(1, 2), await t.cell(1, 5))
    t.is('ドラッグで選択', await t.selected(), at(1, '9:00', '11:00'))
    await t.mouse(await t.cell(3, 4), await t.cell(4, 4))
    t.is('離れた範囲を追加', (await t.selected()).split('、').length, 3)
    await t.mouse(await t.cell(1, 4), await t.cell(1, 7))
    t.is('選択済みから始めると解除', (await t.selected()).split('、')[0], at(1, '9:00', '10:00'))
    const p = await t.cell(6, 1)
    await t.page.mouse.click(p.x, p.y)
    t.is('クリックで1セル選択', (await t.selected()).split('、').at(-1), at(6, '8:30', '9:00'))
    await t.page.mouse.click(p.x, p.y)
    t.is('もう一度で解除', (await t.selected()).split('、').length, 3)
    const before = await t.selected()
    await t.mouse(await t.cell(5, 2), await t.cell(5, 6), { up: false })
    t.is('ドラッグ中の表示', await t.drawn(), 9)
    await t.page.keyboard.press('Escape')
    await t.page.mouse.up()
    t.is('Escape で取り消し', await t.selected(), before)
  })
  scenario('マウスの自動スクロール', 'days=7', false, async (t) => {
    const from = await t.cell(2, 4)
    await t.mouse(from, { x: from.x, y: 719 }, { stay: 1500 })
    t.is('下端で最後まで', await t.selected(), at(2, '10:00', '24:00'))
    t.is('スクロール位置', (await t.scroll())[1], (y) => y > 300)
    const low = await t.cell(3, 30)
    await t.mouse(low, { x: low.x, y: 1 }, { stay: 1800 })
    t.is('上端で最初まで', (await t.selected()).split('、').at(-1), at(3, '8:00', '23:30'))
  })
  scenario('マウスの捕捉', 'days=7', false, async (t) => {
    await t.mouse(await t.cell(6, 3), { x: 999, y: (await t.cell(6, 6)).y })
    t.is('カレンダーの外で離しても確定', await t.selected(), at(6, '9:30', '11:30'))
  })
  scenario('中断（blur）', '', false, async (t) => {
    await t.mouse(await t.cell(1, 2), await t.cell(1, 5), { up: false })
    await t.page.evaluate(() => window.dispatchEvent(new Event('blur')))
    t.is('ウィンドウから離れると取り消し', [await t.selected(), await t.drawn()], ['未選択', 0])
    await t.page.mouse.up()
  })
  scenario('キーボード', '', false, async (t) => {
    const key = async (...keys) => {
      for (const k of keys) await t.page.keyboard.press(k)
    }
    await t.page.locator('[data-cell="0"]').focus()
    await key('ArrowRight', 'ArrowDown', 'ArrowDown', 'Space')
    t.is('矢印で移動し Space で選択', await t.selected(), at(1, '9:00', '9:30'))
    await key('Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowUp')
    t.is('Shift+矢印で広げて縮める', await t.selected(), at(1, '9:00', '10:00'))
    await key('Space', 'Shift+ArrowUp')
    t.is('解除してから広げると解除', await t.selected(), '未選択')
    await key('PageDown')
    const visible = await t.page.evaluate(() => {
      const f = document.activeElement.getBoundingClientRect()
      const s = document.querySelector('.wg-scroller').getBoundingClientRect()
      return f.top >= s.top && f.bottom <= s.bottom
    })
    t.is('移動先が見える位置にスクロール', visible, true)
    t.is('Tab で移動できるセルは1つ', await t.page.locator('.wg-cell[tabindex="0"]').count(), 1)
  })

  const real = engine === 'chromium'
  for (const [name, touch] of [['つまみ', 'handle'], ['2点タップ', 'twoTap'], ['長押し', 'longPress']]) {
    for (const days of [7, 3]) {
      scenario(`${name}・${days}日`, `touch=${touch}&days=${days}`, true, async (t) => {
        if (real) {
          await t.swipe(await t.cell(1, 12), await t.cell(1, 4))
          t.is('縦のスワイプでスクロール', [await t.selected(), (await t.scroll())[1]], ([s, y]) => s === '未選択' && y > 100)
          await wait(600)
          await t.page.locator('.wg-scroller').evaluate((e) => e.scrollTo(0, 0))
          if (days === 3) {
            await t.swipe(await t.cell(2, 5), await t.cell(0, 5))
            t.is('横のスワイプでスクロール', [await t.selected(), (await t.scroll())[0]], ([s, x]) => s === '未選択' && x > 80)
            await wait(600)
            await t.page.locator('.wg-scroller').evaluate((e) => e.scrollTo(0, 0))
            await wait(300)
          }
        }
        if (touch === 'handle') {
          await t.tap(await t.cell(1, 4))
          t.is('タップで選択', await t.selected(), at(1, '10:00', '10:30'))
          const end = await t.handle('end')
          await t.swipe(end, { x: end.x, y: end.y + 96 })
          t.is('下のつまみで広げる', await t.selected(), at(1, '10:00', '12:00'))
          const start = await t.handle('start')
          await t.swipe(start, { x: start.x, y: start.y - 32 })
          t.is('上のつまみで広げる', await t.selected(), at(1, '9:30', '12:00'))
          const again = await t.handle('end')
          await t.swipe(again, { x: again.x, y: again.y - 64 })
          t.is('つまみで縮める', await t.selected(), at(1, '9:30', '11:00'))
          t.is('つまみの操作ではスクロールしない', await t.scroll(), [0, 0])
          await t.tap(await t.handle('end'))
          t.is('つまみに重なったセルのタップ', await t.selected(), at(1, '9:30', '11:30'))
          await t.tap(await t.cell(1, 4))
          t.is('選択済みのタップで解除', (await t.selected()).split('、').length, 2)
          if (days === 7) {
            await t.swipe(await t.cell(3, 8), await t.cell(5, 9))
            t.is('横のドラッグで3日分を選択', (await t.selected()).split('、').slice(2),
              [3, 4, 5].map((c) => at(c, '12:00', '13:00')))
          }
          await t.tap(await t.cell(0, 6))
          const before = await t.selected()
          const h = await t.handle('end')
          await t.swipe(h, { x: h.x, y: h.y + 64 }, { up: 'cancel' })
          t.is('中断されたら元に戻す', [await t.selected(), await t.drawn()], ([s]) => s === before)
          const low = await t.handle('end')
          await t.swipe(low, { x: low.x, y: 655 }, { stay: 2500 })
          t.is('下端で自動スクロール', [(await t.selected()).split('、')[0], (await t.scroll())[1]],
            ([s, y]) => s === at(0, '11:00', '24:00') && y > 300)
          if (days === 3) {
            await t.page.locator('.wg-scroller').evaluate((e) => e.scrollTo(0, 0))
            await wait(300)
            await t.tap(await t.cell(2, 9))
            const g = await t.handle('end')
            await t.swipe(g, { x: 386, y: g.y }, { stay: 2500 })
            t.is('右端で自動スクロール', [(await t.selected()).split('、').at(-1), (await t.scroll())[0]],
              ([s, x]) => s === at(6, '12:30', '13:00') && x > 300)
          }
        }
        if (touch === 'twoTap') {
          await t.tap(await t.cell(1, 4))
          t.is('始点の表示', [await t.page.locator('.wg-start').innerText(), await t.selected()],
            ([s, v]) => s.includes('1/12(火) 10:00') && v === '未選択')
          await t.tap(await t.cell(1, 9))
          t.is('終点のタップで選択', await t.selected(), at(1, '10:00', '13:00'))
          await t.tap(await t.cell(1, 6))
          await t.tap(await t.cell(1, 9))
          t.is('選択済みを始点にすると解除', await t.selected(), at(1, '10:00', '11:00'))
          await t.tap(await t.cell(2, 2))
          await t.page.getByRole('button', { name: 'キャンセル' }).tap()
          t.is('始点のキャンセル', [await t.selected(), await t.page.locator('.wg-start').count()], [at(1, '10:00', '11:00'), 0])
          await t.tap(await t.cell(0, 3))
          await t.tap(await t.cell(0, 3))
          t.is('同じセルを2回で1セル', (await t.selected()).split('、')[0], at(0, '9:30', '10:00'))
        }
        if (touch === 'longPress') {
          await t.tap(await t.cell(1, 1))
          t.is('タップで選択', await t.selected(), at(1, '8:30', '9:00'))
          await t.swipe(await t.cell(1, 4), await t.cell(1, 8), { hold: 450 })
          t.is('長押ししてから縦にドラッグ', [(await t.selected()).split('、')[1], await t.scroll()], [at(1, '10:00', '12:30'), [0, 0]])
          await t.swipe(await t.cell(0, 6), await t.cell(0, 6), { hold: 450 })
          t.is('長押しだけで離すと1セル', (await t.selected()).split('、')[0], at(0, '11:00', '11:30'))
          const before = await t.selected()
          await t.swipe(await t.cell(2, 4), await t.cell(2, 7), { hold: 450, up: 'cancel' })
          t.is('中断されたら元に戻す', await t.selected(), before)
          if (real) {
            const a = await t.cell(2, 3)
            const b = await t.cell(2, 6)
            await t.swipe(a, b, { hold: 450, up: null })
            await t.touch('down', [{ ...b, id: 0 }, { x: b.x - 60, y: b.y, id: 1 }])
            await wait(100)
            await t.touch('up')
            t.is('2本目の指で取り消し', await t.selected(), before)
          }
          const from = await t.cell(2, 10)
          await t.swipe(from, { x: from.x, y: 655 }, { hold: 450, stay: 2500 })
          t.is('下端で自動スクロール', [(await t.selected()).split('、').at(-1), (await t.scroll())[1]],
            ([s, y]) => s === at(2, '13:00', '24:00') && y > 300)
        }
      })
    }
  }
  for (const days of [7, 3]) {
    scenario(`1件・${days}日`, `mode=single&days=${days}`, true, async (t) => {
      if (real) {
        await t.swipe(await t.cell(1, 12), await t.cell(1, 4))
        t.is('縦のスワイプでスクロール', [await t.selected(), (await t.scroll())[1]], ([s, y]) => s === '未選択' && y > 100)
        await wait(600)
        await t.page.locator('.wg-scroller').evaluate((e) => e.scrollTo(0, 0))
      }
      await t.tap(await t.cell(1, 5))
      t.is('選択できるセルのタップ', await t.selected(), '1/12(火) 10:30')
      await t.tap(await t.cell(2, 5))
      t.is('選択できないセルのタップ', await t.selected(), '1/12(火) 10:30')
      await t.tap(await t.cell(1, 7))
      t.is('別のセルに変更', await t.selected(), '1/12(火) 11:30')
      await t.tap(await t.cell(1, 7))
      t.is('もう一度で解除', await t.selected(), '未選択')
    })
  }
  const results = queue.map(() => [])
  let next = 0
  const worker = async () => {
    while (next < queue.length) {
      const i = next++
      await runScenario(...queue[i], results[i])
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])
  out.push(...results.flat())
  out.push(`${out.filter((l) => l.startsWith('OK')).length} OK / ${out.filter((l) => l.startsWith('NG')).length} NG`)
  return out.join('\n')
}
