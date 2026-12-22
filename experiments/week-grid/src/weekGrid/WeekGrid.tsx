import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { attachGrid, EMPTY_VIEW, type Options, type View } from './controller'
import type { TouchMode } from './gesture'
import { runAt, toIndex, type Cell, type Rect, type Selection } from './grid'
import './weekGrid.css'

type Props = {
  label: string
  columns: string[]
  /** 行の見出し。空文字の行は見出しを出さない */
  rows: string[]
  cellLabel: (cell: Cell) => string
  /** 1画面に収める列の数。列の総数より少なければ横にスクロールする */
  visibleColumns: number
  mode: Options['mode']
  touch: TouchMode
  selection: Selection
  onSelect: (selection: Selection) => void
  isSelectable?: (cell: Cell) => boolean
}

const always = () => true

export function WeekGrid(props: Props) {
  const { columns, rows, visibleColumns, mode, touch, selection, isSelectable = always } = props
  const shape = { cols: columns.length, rows: rows.length }
  const sideways = visibleColumns >= columns.length

  const scroller = useRef<HTMLDivElement>(null)
  const header = useRef<HTMLDivElement>(null)
  const side = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const controller = useRef<ReturnType<typeof attachGrid>>(null)
  const [view, setView] = useState<View>(EMPTY_VIEW)
  const [focused, setFocused] = useState(0)

  const options = useRef<Options>(null!)
  options.current = { shape, mode, touch, sideways, selection, isSelectable, onSelect: props.onSelect }

  // 操作方法が変わったら、途中の操作を破棄してつなぎ直す
  useEffect(() => {
    controller.current = attachGrid(
      { scroller: scroller.current!, body: body.current!, header: header.current!, side: side.current! },
      () => options.current,
      setView,
    )
    return () => controller.current?.detach()
  }, [mode, touch, sideways])

  const shown = view.draft?.selection ?? selection
  const showHandles = mode === 'range' && touch === 'handle'
  const handles = showHandles
    ? (view.draft?.rect ?? (view.active && runAt(selection, view.active, shape)))
    : null

  // タッチの操作中に要素が消えるとイベントが届かなくなるので、つまみは消さずに隠す
  const handle = (edge: 'start' | 'end', rect: Rect | null) => (
    <div
      className="wg-handle"
      data-edge={edge}
      hidden={!rect}
      style={
        rect
          ? {
              left: `${((edge === 'start' ? rect.from.col : rect.to.col) / shape.cols) * 100}%`,
              top: `${((edge === 'start' ? rect.from.row : rect.to.row + 1) / shape.rows) * 100}%`,
            }
          : undefined
      }
    />
  )

  return (
    <div className="wg">
      <div
        className="wg-scroller"
        ref={scroller}
        data-touch={mode === 'range' ? touch : 'tap'}
        data-sideways={sideways || undefined}
        style={{ '--cols': shape.cols, '--rows': shape.rows, '--visible': visibleColumns } as CSSProperties}
      >
        <div className="wg-header" ref={header} aria-hidden>
          <div className="wg-corner" />
          {columns.map((c) => (
            <div key={c}>{c}</div>
          ))}
        </div>
        <div className="wg-main">
          <div className="wg-side" ref={side} aria-hidden>
            {rows.map((r, i) => (
              <div key={i}>{r}</div>
            ))}
          </div>
          <div
            className="wg-body"
            ref={body}
            role="grid"
            aria-label={props.label}
            aria-multiselectable={mode === 'range'}
            onFocus={(e) => {
              const index = (e.target as HTMLElement).dataset.cell
              if (index) setFocused(Number(index))
            }}
          >
            {rows.map((_, row) => (
              <div role="row" key={row}>
                {columns.map((_, col) => {
                  const cell = { col, row }
                  const index = toIndex(cell, shape)
                  return (
                    <div
                      key={col}
                      role="gridcell"
                      className="wg-cell"
                      data-cell={index}
                      data-start={(view.start && toIndex(view.start, shape) === index) || undefined}
                      tabIndex={index === focused ? 0 : -1}
                      aria-label={props.cellLabel(cell)}
                      aria-selected={shown.has(index)}
                      aria-disabled={!isSelectable(cell) || undefined}
                    />
                  )
                })}
              </div>
            ))}
            {handle('start', handles)}
            {handle('end', handles)}
          </div>
        </div>
      </div>
      {view.start && (
        <div className="wg-start" role="status">
          始点 {props.cellLabel(view.start)}
          <button type="button" onClick={() => controller.current?.cancelStart()}>
            キャンセル
          </button>
        </div>
      )}
    </div>
  )
}
