import { describe, expect, test } from 'vitest'
import { draftOf, edgeSpeed, judge, startDrag, startResize, type Gesture, type Rules } from './gesture'
import { rectOf, toIndex, toRuns, type Cell } from './grid'

const shape = { cols: 7, rows: 32 }
const cell = (col: number, row: number): Cell => ({ col, row })
const select = (...cells: Cell[]) => new Set(cells.map((c) => toIndex(c, shape)))
const dragTo = (g: Gesture, current: Cell) => {
  if (g.type !== 'dragging') throw new Error('ドラッグ中ではない')
  return toRuns(draftOf({ ...g, current }, shape), shape)
}

describe('ドラッグとスクロールの判定', () => {
  const rules = (touch: Rules['touch'], sideways = true): Rules => ({ touch, sideways })

  test('マウスは、どの操作方法でも方向に関係なくドラッグになる', () => {
    for (const touch of ['handle', 'twoTap', 'longPress'] as const) {
      expect(judge('mouse', 0, 8, rules(touch, false))).toBe('drag')
    }
    expect(judge('mouse', 2, 2, rules('handle'))).toBe('wait')
  })
  test('指の小さなずれでは、まだ判定しない', () => {
    expect(judge('touch', 6, 6, rules('handle'))).toBe('wait')
  })
  test('つまみの案は、横に動かすとドラッグ、縦に動かすとスクロールになる', () => {
    expect(judge('touch', 12, 5, rules('handle'))).toBe('drag')
    expect(judge('touch', -12, 5, rules('handle'))).toBe('drag')
    expect(judge('touch', 5, 12, rules('handle'))).toBe('scroll')
  })
  test('横にスクロールする表示では、横に動かしてもスクロールになる', () => {
    expect(judge('touch', 20, 0, rules('handle', false))).toBe('scroll')
  })
  test('ほかの案は、押してすぐ動かすとスクロールになる', () => {
    expect(judge('touch', 20, 0, rules('twoTap'))).toBe('scroll')
    expect(judge('touch', 20, 0, rules('longPress'))).toBe('scroll')
  })
})

describe('範囲のドラッグ', () => {
  test('選択していないセルから始めると選択、選択済みのセルから始めると解除になる', () => {
    const base = select(cell(1, 4), cell(1, 5))
    expect(dragTo(startDrag(1, cell(1, 6), base, shape), cell(1, 7))).toEqual([rectOf(cell(1, 4), cell(1, 7))])
    expect(dragTo(startDrag(1, cell(1, 5), base, shape), cell(1, 9))).toEqual([rectOf(cell(1, 4), cell(1, 4))])
  })
  test('広げてから戻すと、通り過ぎたセルは元の状態に戻る', () => {
    const g = startDrag(1, cell(0, 0), select(cell(0, 5)), shape)
    expect(dragTo(g, cell(0, 8))).toEqual([rectOf(cell(0, 0), cell(0, 8))])
    expect(dragTo(g, cell(0, 1))).toEqual([rectOf(cell(0, 0), cell(0, 1)), rectOf(cell(0, 5), cell(0, 5))])
  })
})

describe('範囲の端のドラッグ', () => {
  const run = rectOf(cell(2, 10), cell(2, 12))
  const base = select(cell(2, 10), cell(2, 11), cell(2, 12))
  test('下の端で、広げる・縮める', () => {
    const g = startResize(1, run, 'end', base, shape)
    expect(dragTo(g, cell(2, 15))).toEqual([rectOf(cell(2, 10), cell(2, 15))])
    expect(dragTo(g, cell(2, 10))).toEqual([rectOf(cell(2, 10), cell(2, 10))])
  })
  test('上の端は、下の端を固定して動く。反対側を越えてもよい', () => {
    const g = startResize(1, run, 'start', base, shape)
    expect(dragTo(g, cell(2, 8))).toEqual([rectOf(cell(2, 8), cell(2, 12))])
    expect(dragTo(g, cell(2, 14))).toEqual([rectOf(cell(2, 12), cell(2, 14))])
  })
})

describe('自動スクロールの速さ', () => {
  const speed = (pos: number, start: number) => edgeSpeed(pos, start, 100, 500, 50)
  test('端の近くでだけ動き、端に近いほど速い', () => {
    expect(speed(300, 200)).toBe(0)
    expect(speed(460, 300)).toBeGreaterThan(0)
    expect(speed(490, 300)).toBeGreaterThan(speed(460, 300))
    expect(speed(110, 300)).toBeLessThan(0)
  })
  test('端を越えても、速さは上限で止まる', () => {
    expect(speed(9999, 300)).toBe(speed(500, 300))
  })
  test('端の近くで押し始めたときは、端に近づくまで動かない', () => {
    expect(speed(480, 480)).toBe(0)
    expect(speed(470, 480)).toBe(0)
    expect(speed(485, 480)).toBeGreaterThan(0)
  })
})
