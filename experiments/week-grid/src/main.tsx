import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { TouchMode } from './weekGrid/gesture'
import { toIndex, toRuns, type Cell, type Selection } from './weekGrid/grid'
import { WeekGrid } from './weekGrid/WeekGrid'
import './app.css'

const FIRST_HOUR = 8
const LAST_HOUR = 24
const days = ['11 月', '12 火', '13 水', '14 木', '15 金', '16 土', '17 日']
const time = (row: number) => `${FIRST_HOUR + Math.floor(row / 2)}:${row % 2 ? '30' : '00'}`
const rows = Array.from({ length: (LAST_HOUR - FIRST_HOUR) * 2 }, (_, i) => (i % 2 ? '' : time(i)))
const shape = { cols: days.length, rows: rows.length }
const dayLabel = (col: number) => `1/${days[col]!.replace(' ', '(')})`
const cellLabel = (cell: Cell) => `${dayLabel(cell.col)} ${time(cell.row)}`

// 「1件」で選択できるセル
const selectable = new Set(
  [
    [0, 22, 26],
    [1, 4, 8],
    [2, 22, 28],
    [4, 20, 24],
    [5, 4, 12],
  ].flatMap(([col, from, to]) =>
    Array.from({ length: to! - from! }, (_, i) => toIndex({ col: col!, row: from! + i }, shape)),
  ),
)

const CHOICES = {
  mode: { label: '選択方法', items: [['range', '範囲'], ['single', '1件']] },
  touch: { label: 'タッチ操作', items: [['handle', 'つまみ'], ['twoTap', '2点タップ'], ['longPress', '長押し']] },
  days: { label: '表示日数', items: [['7', '7日'], ['3', '3日']] },
} as const
type Name = keyof typeof CHOICES

/** 切り替えた内容を URL に残し、同じ状態をスマートフォンで開けるようにする */
function useChoice(name: Name) {
  const items: string[] = CHOICES[name].items.map(([key]) => key)
  const [value, setValue] = useState(() => {
    const q = new URLSearchParams(location.search).get(name)
    return q && items.includes(q) ? q : items[0]!
  })
  const change = (next: string) => {
    const url = new URL(location.href)
    url.searchParams.set(name, next)
    history.replaceState(null, '', url)
    setValue(next)
  }
  return [value, change] as const
}

function Choice({ name, value, onChange }: { name: Name; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend>{CHOICES[name].label}</legend>
      {CHOICES[name].items.map(([key, label]) => (
        <label key={key}>
          <input type="radio" name={name} checked={value === key} onChange={() => onChange(key)} />
          {label}
        </label>
      ))}
    </fieldset>
  )
}

function App() {
  const [mode, setMode] = useChoice('mode')
  const [touch, setTouch] = useChoice('touch')
  const [visible, setVisible] = useChoice('days')
  const [ranges, setRanges] = useState<Selection>(new Set())
  const [single, setSingle] = useState<Selection>(new Set())
  const isRange = mode === 'range'
  const [selection, onSelect] = isRange ? [ranges, setRanges] : [single, setSingle]

  return (
    <main>
      <Choice name="mode" value={mode} onChange={setMode} />
      {isRange && <Choice name="touch" value={touch} onChange={setTouch} />}
      <Choice name="days" value={visible} onChange={setVisible} />
      <WeekGrid
        label="週のカレンダー"
        columns={days}
        rows={rows}
        cellLabel={cellLabel}
        visibleColumns={Number(visible)}
        mode={isRange ? 'range' : 'single'}
        touch={touch as TouchMode}
        selection={selection}
        onSelect={onSelect}
        isSelectable={isRange ? undefined : (cell) => selectable.has(toIndex(cell, shape))}
      />
      <footer>
        <output>
          {toRuns(selection, shape)
            .map((r) => (isRange ? `${cellLabel(r.from)}〜${time(r.to.row + 1)}` : cellLabel(r.from)))
            .join('、') || '未選択'}
        </output>
        <button type="button" disabled={selection.size === 0} onClick={() => onSelect(new Set())}>
          すべて解除
        </button>
      </footer>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
