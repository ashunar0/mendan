// セルの位置と範囲の計算。DOM にも React にも依存しない

export type Cell = { col: number; row: number };
export type Shape = { cols: number; rows: number };
export type Rect = { from: Cell; to: Cell };
/** 選択中のセルの番号（列 × 行数 + 行）の集合 */
export type Selection = ReadonlySet<number>;
export type IsSelectable = (cell: Cell) => boolean;

export const toIndex = (cell: Cell, shape: Shape) => cell.col * shape.rows + cell.row;
export const fromIndex = (index: number, shape: Shape): Cell => ({
  col: Math.floor(index / shape.rows),
  row: index % shape.rows,
});

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

/** セルの領域の左上を原点とする座標から、セルを求める。領域の外は端のセルにする */
export function cellAt(x: number, y: number, width: number, height: number, shape: Shape): Cell {
  return {
    col: clamp(Math.floor((x / width) * shape.cols), 0, shape.cols - 1),
    row: clamp(Math.floor((y / height) * shape.rows), 0, shape.rows - 1),
  };
}

/** 2つのセルを対角とする長方形。どちらが先でもよい */
export const rectOf = (a: Cell, b: Cell): Rect => ({
  from: { col: Math.min(a.col, b.col), row: Math.min(a.row, b.row) },
  to: { col: Math.max(a.col, b.col), row: Math.max(a.row, b.row) },
});

/** 長方形の中のセルを、一括で選択または解除する。選択できないセルは元の状態のまま残す */
export function applyRect(
  base: Selection,
  rect: Rect,
  value: boolean,
  shape: Shape,
  isSelectable: IsSelectable,
): Selection {
  const next = new Set(base);
  for (let col = rect.from.col; col <= rect.to.col; col++) {
    for (let row = rect.from.row; row <= rect.to.row; row++) {
      if (!isSelectable({ col, row })) continue;
      const index = toIndex({ col, row }, shape);
      if (value) next.add(index);
      else next.delete(index);
    }
  }
  return next;
}

/** 指定したセルを含む、同じ列で縦に連続した選択の範囲。選択されていなければ null */
export function runAt(selection: Selection, cell: Cell, shape: Shape): Rect | null {
  const has = (row: number) =>
    row >= 0 && row < shape.rows && selection.has(toIndex({ col: cell.col, row }, shape));
  if (!has(cell.row)) return null;
  let top = cell.row;
  let bottom = cell.row;
  while (has(top - 1)) top--;
  while (has(bottom + 1)) bottom++;
  return { from: { col: cell.col, row: top }, to: { col: cell.col, row: bottom } };
}

/** キー操作での移動先。移動のキーでなければ null */
export function moveByKey(cell: Cell, key: string, shape: Shape): Cell | null {
  const to = (col: number, row: number): Cell => ({
    col: clamp(col, 0, shape.cols - 1),
    row: clamp(row, 0, shape.rows - 1),
  });
  switch (key) {
    case "ArrowUp":
      return to(cell.col, cell.row - 1);
    case "ArrowDown":
      return to(cell.col, cell.row + 1);
    case "ArrowLeft":
      return to(cell.col - 1, cell.row);
    case "ArrowRight":
      return to(cell.col + 1, cell.row);
    case "Home":
      return to(0, cell.row);
    case "End":
      return to(shape.cols - 1, cell.row);
    case "PageUp":
      return to(cell.col, 0);
    case "PageDown":
      return to(cell.col, shape.rows - 1);
    default:
      return null;
  }
}
