// ブラウザのイベントを gesture.ts と grid.ts につなぐ。React には依存しない
import {
  draftOf,
  edgeSpeed,
  IDLE,
  judge,
  LONG_PRESS_MS,
  startDrag,
  startResize,
  type Gesture,
  type PointerKind,
  type TouchMode,
} from './gesture'
import {
  applyRect,
  cellAt,
  fromIndex,
  moveByKey,
  rectOf,
  runAt,
  toIndex,
  type Cell,
  type Rect,
  type Selection,
  type Shape,
} from './grid'

export type Options = {
  shape: Shape
  /** range は範囲の選択、single は1つの選択 */
  mode: 'range' | 'single'
  touch: TouchMode
  sideways: boolean
  selection: Selection
  isSelectable: (cell: Cell) => boolean
  onSelect: (selection: Selection) => void
}

/** 確定した選択とは別に、操作の途中で画面に出すもの */
export type View = {
  draft: { selection: Selection; rect: Rect } | null
  /** twoTap で指定済みの始点 */
  start: Cell | null
  /** 最後に操作したセル。これを含む範囲につまみを出す */
  active: Cell | null
}
export const EMPTY_VIEW: View = { draft: null, start: null, active: null }

type Elements = {
  scroller: HTMLElement
  /** セルの領域だけを囲む要素 */
  body: HTMLElement
  /** 上と左に固定した見出し。自動スクロールの範囲から除く */
  header: HTMLElement
  side: HTMLElement
}

const EDGE_Y = 56
const EDGE_X = 28

export function attachGrid(el: Elements, getOptions: () => Options, onView: (view: View) => void) {
  const { scroller, body, header, side } = el
  const abort = new AbortController()
  const { signal } = abort

  let gesture: Gesture = IDLE
  let view = EMPTY_VIEW
  let lastKind: PointerKind | null = null
  let suppressClick = false
  let pressPoint = { x: 0, y: 0 }
  let point = { x: 0, y: 0 }
  /** つまみを押した位置と、範囲の端のセルの中心とのずれ。つまみは範囲の外側にあるので差し引く */
  let grab = { x: 0, y: 0 }
  let timer: ReturnType<typeof setTimeout> | undefined
  let frame = 0
  let keyRange: { anchor: Cell; base: Selection; value: boolean } | null = null

  const setView = (next: Partial<View>) => {
    view = { ...view, ...next }
    onView(view)
  }

  const cellFrom = (x: number, y: number) => {
    const r = body.getBoundingClientRect()
    return cellAt(x - r.left, y - r.top, r.width, r.height, getOptions().shape)
  }

  /** 見出しに隠れていない、セルが見えている範囲 */
  const visibleArea = () => {
    const r = scroller.getBoundingClientRect()
    return {
      left: r.left + side.offsetWidth,
      top: r.top + header.offsetHeight,
      right: r.left + scroller.clientWidth,
      bottom: r.top + scroller.clientHeight,
    }
  }

  const showDraft = () => {
    if (gesture.type !== 'dragging') return
    const { shape } = getOptions()
    setView({ draft: { selection: draftOf(gesture, shape), rect: rectOf(gesture.anchor, gesture.current) } })
  }

  /** 指の位置のセルまで範囲を広げる。見えていないセルまでは広げない */
  const updateCurrent = () => {
    if (gesture.type !== 'dragging') return
    const a = visibleArea()
    const current = cellFrom(
      Math.min(Math.max(point.x, a.left), a.right - 1) - grab.x,
      Math.min(Math.max(point.y, a.top), a.bottom - 1) - grab.y,
    )
    if (current.col === gesture.current.col && current.row === gesture.current.row) return
    gesture = { ...gesture, current }
    showDraft()
  }

  const autoScroll = (last: number) => {
    frame = requestAnimationFrame((now) => {
      if (gesture.type !== 'dragging') return
      const a = visibleArea()
      const elapsed = Math.min(now - last, 50)
      const left = edgeSpeed(point.x, pressPoint.x, a.left, a.right, EDGE_X) * elapsed
      const top = edgeSpeed(point.y, pressPoint.y, a.top, a.bottom, EDGE_Y) * elapsed
      if (left || top) {
        scroller.scrollBy({ left, top, behavior: 'instant' })
        updateCurrent()
      }
      autoScroll(now)
    })
  }

  const begin = (next: Gesture) => {
    if (next.type !== 'dragging') return
    clearTimeout(timer)
    gesture = next
    suppressClick = true
    scroller.dataset.dragging = ''
    // 指やマウスがカレンダーの外に出ても、イベントを受け取り続ける
    if (body.isConnected) body.setPointerCapture(next.pointerId)
    setView({ start: null })
    showDraft()
    autoScroll(performance.now())
  }

  const finish = (commit: boolean) => {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    const done = gesture
    gesture = IDLE
    delete scroller.dataset.dragging
    if (done.type !== 'dragging') return
    const { shape, onSelect } = getOptions()
    if (commit) onSelect(draftOf(done, shape))
    setView({ draft: null, ...(commit && { active: done.value ? done.current : null }) })
  }

  body.addEventListener(
    'pointerdown',
    (e) => {
      // 2本目の指が触れたら、拡大などの操作とみなして取り消す
      if (gesture.type !== 'idle') return finish(false)
      if (!e.isPrimary || e.button !== 0) return
      suppressClick = false
      keyRange = null
      lastKind = e.pointerType === 'mouse' ? 'mouse' : 'touch'
      pressPoint = point = { x: e.clientX, y: e.clientY }
      grab = { x: 0, y: 0 }
      const o = getOptions()
      if (o.mode === 'single') return
      gesture = {
        type: 'pressed',
        pointerId: e.pointerId,
        kind: lastKind,
        cell: cellFrom(e.clientX, e.clientY),
        x: e.clientX,
        y: e.clientY,
      }
      if (lastKind === 'touch' && o.touch === 'longPress') {
        timer = setTimeout(() => {
          if (gesture.type !== 'pressed') return
          navigator.vibrate?.(10)
          begin(startDrag(gesture.pointerId, gesture.cell, getOptions().selection, o.shape))
        }, LONG_PRESS_MS)
      }
    },
    { signal },
  )

  body.addEventListener(
    'pointermove',
    (e) => {
      if (gesture.type === 'idle' || e.pointerId !== gesture.pointerId) return
      // ボタンを離したことを受け取れなかった場合
      if (e.pointerType === 'mouse' && e.buttons === 0) return finish(false)
      point = { x: e.clientX, y: e.clientY }
      if (gesture.type === 'dragging') return updateCurrent()

      const o = getOptions()
      const edge = (e.target as Element).closest<HTMLElement>('[data-edge]')?.dataset.edge
      const run = view.active && runAt(o.selection, view.active, o.shape)
      if (edge && run) {
        if (Math.hypot(point.x - gesture.x, point.y - gesture.y) < 4) return
        const cell = edge === 'start' ? run.from : run.to
        const r = body.getBoundingClientRect()
        grab = {
          x: gesture.x - (r.left + ((cell.col + 0.5) / o.shape.cols) * r.width),
          y: gesture.y - (r.top + ((cell.row + 0.5) / o.shape.rows) * r.height),
        }
        begin(startResize(e.pointerId, run, edge as 'start' | 'end', o.selection, o.shape))
        return updateCurrent()
      }
      const result = judge(gesture.kind, point.x - gesture.x, point.y - gesture.y, o)
      if (result === 'scroll') return finish(false)
      if (result === 'drag') {
        begin(startDrag(e.pointerId, gesture.cell, o.selection, o.shape))
        updateCurrent()
      }
    },
    { signal },
  )

  const isCurrent = (e: PointerEvent) => gesture.type !== 'idle' && gesture.pointerId === e.pointerId
  body.addEventListener('pointerup', (e) => isCurrent(e) && finish(true), { signal })
  // ブラウザがスクロールを始めたとき、電話や通知で中断されたとき
  body.addEventListener('pointercancel', (e) => isCurrent(e) && finish(false), { signal })
  window.addEventListener('blur', () => finish(false), { signal })
  document.addEventListener('visibilitychange', () => document.hidden && finish(false), { signal })
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape') return
      finish(false)
      if (view.start) setView({ start: null })
    },
    { signal },
  )

  // 長押しでドラッグを始めたあとに、ブラウザがスクロールを始めるのを止める。
  // touch-action は押したあとに変えても、その操作には反映されない
  body.addEventListener(
    'touchmove',
    (e) => {
      if (gesture.type === 'dragging' && e.cancelable) e.preventDefault()
    },
    { signal, passive: false },
  )
  // Android の長押しで出るメニューを止める
  body.addEventListener('contextmenu', (e) => lastKind === 'touch' && e.preventDefault(), { signal })

  const toggle = (cell: Cell) => {
    const o = getOptions()
    const index = toIndex(cell, o.shape)
    const value = !o.selection.has(index)
    if (o.mode === 'single') {
      if (o.isSelectable(cell)) o.onSelect(new Set(value ? [index] : []))
      return
    }
    const next = applyRect(o.selection, rectOf(cell, cell), value, o.shape)
    o.onSelect(next)
    setView({ active: value ? cell : null })
    keyRange = { anchor: cell, base: next, value }
  }

  // タップかどうかはブラウザに任せる。スクロールしたときは click が発生しない
  body.addEventListener(
    'click',
    (e) => {
      if (suppressClick) return
      const o = getOptions()
      const target = (e.target as Element).closest<HTMLElement>('[data-cell]')
      const cell = target ? fromIndex(Number(target.dataset.cell), o.shape) : cellFrom(e.clientX, e.clientY)
      if (o.mode === 'single' || o.touch !== 'twoTap' || lastKind === 'mouse') return toggle(cell)
      if (!view.start) return setView({ start: cell })
      const value = !o.selection.has(toIndex(view.start, o.shape))
      o.onSelect(applyRect(o.selection, rectOf(view.start, cell), value, o.shape))
      setView({ start: null })
    },
    { signal },
  )

  body.addEventListener(
    'keydown',
    (e) => {
      const target = (e.target as Element).closest<HTMLElement>('[data-cell]')
      if (!target || e.metaKey || e.ctrlKey || e.altKey || gesture.type === 'dragging') return
      const o = getOptions()
      const cell = fromIndex(Number(target.dataset.cell), o.shape)
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        if (!e.repeat) toggle(cell)
        return
      }
      const next = moveByKey(cell, e.key, o.shape)
      if (!next) return
      e.preventDefault()
      if (e.shiftKey && o.mode === 'range') {
        keyRange ??= { anchor: cell, base: o.selection, value: true }
        o.onSelect(applyRect(keyRange.base, rectOf(keyRange.anchor, next), keyRange.value, o.shape))
      } else {
        keyRange = null
      }
      body.querySelector<HTMLElement>(`[data-cell="${toIndex(next, o.shape)}"]`)?.focus()
    },
    { signal },
  )

  return {
    cancelStart: () => setView({ start: null }),
    detach: () => {
      finish(false)
      abort.abort()
      onView(EMPTY_VIEW)
    },
  }
}
