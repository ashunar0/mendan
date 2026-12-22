// 実行: playwright-cli run-code --filename=check.js（先に pnpm dev でサーバーを起動しておく）
async (page) => {
  const origin = 'http://localhost:5387'
  const browser = page.context().browser()
  const names = ['受講生名', '第1希望', '合言葉', '空き枠', 'メモ']

  /** シナリオごとに別のコンテキストを作る。サーバーの記録も x-run ヘッダーで分ける */
  const scenario = async (title, path, steps) => {
    const context = await browser.newContext({ extraHTTPHeaders: { 'x-run': encodeURIComponent(title) } })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const out = [`\n## ${title}`]
    const snap = async (label) => {
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(150)
      const values = {}
      for (const n of names) {
        const el = page.getByLabel(n, { exact: true })
        if (await el.count()) values[n] = await el.inputValue()
      }
      const h1 = (await page.locator('h1').count())
        ? await page.locator('h1').innerText()
        : `(h1 なし) ${(await page.locator('body').innerText()).slice(0, 40)}`
      const state = (await page.locator('#state').count()) ? await page.locator('#state').innerText() : ''
      const dialog = await page.locator('dialog').count()
      const log = (await (await page.request.get(origin + '/log')).json()).filter((l) => !l.includes('favicon'))
      out.push(
        `  ${label}: ${page.url().replace(origin, '')} | ${h1} | ${state} | 入力 ${JSON.stringify(values)} | 履歴 ${await page.evaluate(() => history.length)}${dialog ? ' | dialog' : ''}`,
      )
      for (const l of log) out.push(`      ${l}`)
    }
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    const fill = (name, v) => page.getByLabel(name, { exact: true }).fill(v)

    try {
      await page.goto(origin + path)
      await snap('最初の表示')
      await steps({ page, snap, click, fill })
    } catch (e) {
      out.push(`  失敗: ${e.message.split('\n')[0]}`)
    } finally {
      await context.close()
    }
    return out.join('\n')
  }

  const runs = []
  for (const token of ['override', 'override-noref', 'default', 'default-noref', 'redirect']) {
    runs.push(
      scenario(`${token}: POST`, `/s/${token}`, async ({ page, snap, click, fill }) => {
        await fill('受講生名', 'テスト')
        await click('送信')
        await snap('エラー')
        await click('送信')
        await snap('2回目のエラー')
        await page.reload()
        await snap('再読み込み')
      }),
    )

    runs.push(
      scenario(`${token}: 戻る・進む、送り直し`, `/s/${token}`, async ({ page, snap, click, fill }) => {
        await fill('受講生名', 'テスト')
        await click('送信')
        await snap('エラー')
        await page.getByRole('link', { name: '別の画面' }).click()
        await snap('別の画面へ移動')
        await page.goBack()
        await snap('戻る')
        await page.goForward()
        await snap('進む')
        await page.goBack()
        await fill('受講生名', 'テスト')
        await click('送信')
        await snap('もう一度エラー')
        await fill('第1希望', '10:00')
        await click('送信')
        await snap('正しく送り直し')
        await page.goBack()
        await snap('完了から戻る')
      }),
    )

    runs.push(
      scenario(`${token}: 合言葉`, `/m/${token}`, async ({ page, snap, click, fill }) => {
        await fill('合言葉', 'ng')
        await click('送信')
        await snap('エラー')
        await page.reload()
        await snap('再読み込み')
        await page.goto(`${origin}/m/${token}`)
        await fill('合言葉', 'ng')
        await click('送信')
        await snap('もう一度エラー')
        await fill('合言葉', 'ok')
        await click('送信')
        await snap('正しい合言葉')

        await page.goto(`${origin}/m/${token}?mentor=A`)
        await snap('PUT: 最初の表示')
        await fill('メモ', '途中')
        await click('保存')
        await snap('PUT: エラー')
        await fill('空き枠', '10:00')
        await click('保存')
        await snap('PUT: 正しく送り直し')
        await fill('空き枠', '')
        await click('保存')
        await snap('PUT: もう一度エラー')
        await page.reload()
        await snap('PUT: 再読み込み')
      }),
    )
  }

  runs.push(
    scenario('履歴への保存（useForm のキー）: 戻る', '/s/default?remember', async ({ page, snap, click, fill }) => {
      await fill('受講生名', 'テスト')
      await click('送信')
      await snap('エラー')
      await page.getByRole('link', { name: '別の画面' }).click()
      await snap('別の画面へ移動')
      await page.goBack()
      await snap('戻る')
    }),
  )

  runs.push(
    scenario('一部だけ受け取るとき', '/s/override', async ({ page, snap, click, fill }) => {
      await click('一部だけ受け取る送信')
      await snap('only つきで送信してエラー')
      await click('送信')
      await snap('通常の送信でエラー')
      await click('一部だけ再取得')
      await snap('only つきで再取得')
      await click('errors も受け取る送信')
      await snap('only に errors を含めて送信')
      await click('errors も再取得')
      await snap('only に errors を含めて再取得')
    }),
  )
  return (await Promise.all(runs)).join('\n')
}
