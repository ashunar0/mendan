// 押す・動かす・離すから、ドラッグかスクロールかを判定する。DOM にも React にも依存しない
import { applyRect, rectOf, toIndex, type Cell, type Selection, type Shape } from './grid'

/**
 * タッチでの範囲の指定方法。マウスはどれでも、押してそのままドラッグする
 * - handle: タップで選択し、範囲の端のつまみをドラッグして広げる
 * - twoTap: 始点と終点をタップする
 * - longPress: 長押ししてからドラッグする
 */
export type TouchMode = 'handle' | 'twoTap' | 'longPress'
export type PointerKind = 'mouse' | 'touch'

export type Gesture =
  | { type: 'idle' }
  | { type: 'pressed'; pointerId: number; kind: PointerKind; cell: Cell; x: number; y: number }
  | {
      type: 'dragging'
      pointerId: number
      anchor: Cell
      current: Cell
      /** true は選択、false は解除 */
      value: boolean
      /** ドラッグを始める前の選択。中断したときはここに戻す */
      base: Selection
    }

export const IDLE: Gesture = { type: 'idle' }
export const LONG_PRESS_MS = 350
const MOUSE_SLOP = 4
const TOUCH_SLOP = 10

export type Rules = {
  touch: TouchMode
  /** 横方向のドラッグを選択に使えるか。横にスクロールする表示では使えない */
  sideways: boolean
}

/** 押した位置からの移動量で、まだ判定できない・ドラッグ・スクロールのどれかを返す */
export function judge(kind: PointerKind, dx: number, dy: number, rules: Rules): 'wait' | 'drag' | 'scroll' {
  const distance = Math.hypot(dx, dy)
  if (kind === 'mouse') return distance < MOUSE_SLOP ? 'wait' : 'drag'
  if (distance < TOUCH_SLOP) return 'wait'
  if (rules.touch === 'handle' && rules.sideways && Math.abs(dx) > Math.abs(dy)) return 'drag'
  return 'scroll'
}

/** 押したセルを始点にしてドラッグを始める。選択済みのセルから始めたら解除になる */
export function startDrag(pointerId: number, cell: Cell, selection: Selection, shape: Shape): Gesture {
  return {
    type: 'dragging',
    pointerId,
    anchor: cell,
    current: cell,
    value: !selection.has(toIndex(cell, shape)),
    base: selection,
  }
}

/** 既存の範囲の端を動かす。反対側の端を固定し、縮めることもできる */
export function startResize(
  pointerId: number,
  run: { from: Cell; to: Cell },
  edge: 'start' | 'end',
  selection: Selection,
  shape: Shape,
): Gesture {
  return {
    type: 'dragging',
    pointerId,
    anchor: edge === 'start' ? run.to : run.from,
    current: edge === 'start' ? run.from : run.to,
    value: true,
    base: applyRect(selection, run, false, shape),
  }
}

/** ドラッグ中に見せる選択。離したときは、これをそのまま確定する */
export const draftOf = (g: Extract<Gesture, { type: 'dragging' }>, shape: Shape): Selection =>
  applyRect(g.base, rectOf(g.anchor, g.current), g.value, shape)

/**
 * 端の近くまでドラッグしたときの自動スクロールの速さ（px/ミリ秒）。負は手前の方向。
 * 端の近くで押し始めただけでは動かないよう、押した位置より端に近づいたときだけ動かす
 */
export function edgeSpeed(pos: number, start: number, min: number, max: number, zone: number): number {
  const MAX_SPEED = 0.6
  const before = min + zone - pos
  if (before > 0 && pos < start) return -MAX_SPEED * Math.min(before / zone, 1)
  const after = pos - (max - zone)
  if (after > 0 && pos > start) return MAX_SPEED * Math.min(after / zone, 1)
  return 0
}
