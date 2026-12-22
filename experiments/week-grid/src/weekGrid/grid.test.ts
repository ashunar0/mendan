import { describe, expect, test } from 'vitest'
import { applyRect, cellAt, fromIndex, moveByKey, rectOf, runAt, toIndex, toRuns, type Cell } from './grid'

const shape = { cols: 7, rows: 32 }
const cell = (col: number, row: number): Cell => ({ col, row })
const select = (...cells: Cell[]) => new Set(cells.map((c) => toIndex(c, shape)))

test('セルと番号を相互に変換できる', () => {
  expect(fromIndex(toIndex(cell(6, 31), shape), shape)).toEqual(cell(6, 31))
  expect(fromIndex(toIndex(cell(3, 0), shape), shape)).toEqual(cell(3, 0))
})

describe('cellAt', () => {
  const at = (x: number, y: number) => cellAt(x, y, 700, 640, shape)
  test('境目の座標は、右と下のセルになる', () => {
    expect(at(99.9, 19.9)).toEqual(cell(0, 0))
    expect(at(100, 20)).toEqual(cell(1, 1))
  })
  test('領域の外は、端のセルになる', () => {
    expect(at(-50, -50)).toEqual(cell(0, 0))
    expect(at(700, 9999)).toEqual(cell(6, 31))
  })
})

describe('applyRect', () => {
  test('右下から左上へ指定しても、長方形の中をすべて選択する', () => {
    const next = applyRect(new Set(), rectOf(cell(2, 5), cell(1, 4)), true, shape)
    expect(next).toEqual(select(cell(1, 4), cell(1, 5), cell(2, 4), cell(2, 5)))
  })
  test('離れた範囲を残したまま、選択と解除ができる', () => {
    const base = select(cell(0, 0), cell(3, 3))
    const added = applyRect(base, rectOf(cell(5, 5), cell(5, 5)), true, shape)
    expect(added).toEqual(select(cell(0, 0), cell(3, 3), cell(5, 5)))
    expect(applyRect(added, rectOf(cell(3, 0), cell(3, 31)), false, shape)).toEqual(
      select(cell(0, 0), cell(5, 5)),
    )
  })
  test('元の選択を書き換えない', () => {
    const base = select(cell(0, 0))
    applyRect(base, rectOf(cell(0, 0), cell(6, 31)), false, shape)
    expect(base).toEqual(select(cell(0, 0)))
  })
})

describe('連続した範囲', () => {
  test('列の最後と次の列の最初は、番号が続いていても別の範囲になる', () => {
    const s = select(cell(0, 31), cell(1, 0))
    expect(toRuns(s, shape)).toHaveLength(2)
    expect(runAt(s, cell(0, 31), shape)).toEqual(rectOf(cell(0, 31), cell(0, 31)))
  })
  test('間が空いていれば分ける', () => {
    const s = select(cell(2, 6), cell(2, 4), cell(2, 5), cell(2, 8))
    expect(toRuns(s, shape)).toEqual([rectOf(cell(2, 4), cell(2, 6)), rectOf(cell(2, 8), cell(2, 8))])
    expect(runAt(s, cell(2, 5), shape)).toEqual(rectOf(cell(2, 4), cell(2, 6)))
    expect(runAt(s, cell(2, 7), shape)).toBeNull()
  })
})

test('キーでの移動は端で止まる', () => {
  expect(moveByKey(cell(0, 0), 'ArrowLeft', shape)).toEqual(cell(0, 0))
  expect(moveByKey(cell(0, 31), 'ArrowDown', shape)).toEqual(cell(0, 31))
  expect(moveByKey(cell(3, 9), 'End', shape)).toEqual(cell(6, 9))
  expect(moveByKey(cell(3, 9), 'a', shape)).toBeNull()
})
