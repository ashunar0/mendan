import { type CSSProperties, useEffect, useRef, useState } from "react";
import { attachGrid, EMPTY_VIEW, type Mode, type Options, type View } from "./controller";
import { type Cell, type IsSelectable, type Rect, runAt, type Selection, toIndex } from "./grid";
import "./weekGrid.css";

type Props = {
  label: string;
  /** 列の見出し。\n で改行する */
  columns: string[];
  /** 行の見出し。空文字の行は見出しを出さない */
  rows: string[];
  cellLabel: (cell: Cell) => string;
  /** セルの中に表示する短い文字。読み上げには cellLabel だけが使われる */
  cellText?: (cell: Cell) => string | undefined;
  selection: Selection;
  isSelectable?: IsSelectable;
  /** 最初に表示したときと列が変わったときに、いちばん上に表示する行。省略するとスクロールしない */
  initialRow?: number;
} & Mode;

const always = () => true;

/** 縦を時刻、横を日付としたセルの表。高さは親の要素に合わせる */
export function WeekGrid(props: Props) {
  const { columns, rows, mode, selection, isSelectable = always } = props;
  const shape = { cols: columns.length, rows: rows.length };

  const scroller = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(EMPTY_VIEW);
  const [focused, setFocused] = useState(0);

  const options = useRef<Options>(null!);
  options.current = { ...props, shape, isSelectable };

  // 列（表示する週）が変わったら、途中の操作とつまみを破棄する
  const columnsKey = columns.join();
  useEffect(
    () =>
      attachGrid(
        { scroller: scroller.current!, body: body.current!, header: header.current! },
        () => options.current,
        setView,
      ),
    [mode, columnsKey],
  );

  const { initialRow } = props;
  useEffect(() => {
    if (initialRow === undefined) return;
    const row = body.current!.querySelector<HTMLElement>(`[data-cell="${initialRow}"]`);
    scroller.current!.scrollTop = row?.offsetTop ?? 0;
    // 表示中に initialRow だけが変わっても、スクロールの位置は動かさない
  }, [columnsKey]);

  const shown = view.draft?.selection ?? selection;
  const handles =
    mode === "range"
      ? (view.draft?.rect ?? (view.active && runAt(selection, view.active, shape)))
      : null;

  // タッチの操作中に要素が消えるとイベントが届かなくなるので、つまみは消さずに隠す
  const handle = (edge: "start" | "end", rect: Rect | null) => (
    <div
      className="wg-handle"
      data-edge={edge}
      hidden={!rect}
      style={
        rect
          ? {
              left: `${((edge === "start" ? rect.from.col : rect.to.col) / shape.cols) * 100}%`,
              top: `${((edge === "start" ? rect.from.row : rect.to.row + 1) / shape.rows) * 100}%`,
            }
          : undefined
      }
    />
  );

  return (
    <div className="wg">
      <div
        className="wg-scroller"
        ref={scroller}
        data-mode={mode}
        style={{ "--cols": shape.cols, "--rows": shape.rows } as CSSProperties}
      >
        <div className="wg-header" ref={header} aria-hidden>
          <div className="wg-corner" />
          {columns.map((column) => (
            <div key={column}>{column}</div>
          ))}
        </div>
        <div className="wg-main">
          <div className="wg-side" aria-hidden>
            {rows.map((row, i) => (
              <div key={i}>{row}</div>
            ))}
          </div>
          <div
            className="wg-body"
            ref={body}
            role="grid"
            aria-label={props.label}
            aria-multiselectable
            onFocus={(event) => {
              const index = (event.target as HTMLElement).dataset.cell;
              if (index) setFocused(Number(index));
            }}
          >
            {rows.map((_, row) => (
              <div role="row" key={row}>
                {columns.map((_, col) => {
                  const cell = { col, row };
                  const index = toIndex(cell, shape);
                  return (
                    <div
                      key={col}
                      role="gridcell"
                      className="wg-cell"
                      data-cell={index}
                      tabIndex={index === focused ? 0 : -1}
                      aria-label={props.cellLabel(cell)}
                      aria-selected={shown.has(index)}
                      aria-disabled={!isSelectable(cell) || undefined}
                    >
                      {props.cellText?.(cell)}
                    </div>
                  );
                })}
              </div>
            ))}
            {handle("start", handles)}
            {handle("end", handles)}
          </div>
        </div>
      </div>
    </div>
  );
}
