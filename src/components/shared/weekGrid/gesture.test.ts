import { describe, expect, test } from "vitest";
import { draftOf, edgeSpeed, judge, startDrag, startResize, type Gesture } from "./gesture";
import { rectOf, toIndex, type Cell, type IsSelectable } from "./grid";

const shape = { cols: 7, rows: 32 };
const cell = (col: number, row: number): Cell => ({ col, row });
const select = (...cells: Cell[]) => new Set(cells.map((c) => toIndex(c, shape)));
const all = () => true;
const dragTo = (g: Gesture, current: Cell, isSelectable: IsSelectable = all) => {
  if (g.type !== "dragging") throw new Error("ドラッグ中ではない");
  return draftOf({ ...g, current }, shape, isSelectable);
};
/** 1つの列の、from 行から to 行まで */
const rows = (col: number, from: number, to: number) =>
  select(...Array.from({ length: to - from + 1 }, (_, i) => cell(col, from + i)));

describe("ドラッグとスクロールの判定", () => {
  test("マウスは、方向に関係なくドラッグになる", () => {
    expect(judge("mouse", 0, 8)).toBe("drag");
    expect(judge("mouse", 2, 2)).toBe("wait");
  });
  test("指の小さなずれでは、まだ判定しない", () => {
    expect(judge("touch", 6, 6)).toBe("wait");
  });
  test("指は、横に動かすとドラッグ、縦に動かすとスクロールになる", () => {
    expect(judge("touch", 12, 5)).toBe("drag");
    expect(judge("touch", -12, 5)).toBe("drag");
    expect(judge("touch", 5, 12)).toBe("scroll");
  });
});

describe("範囲のドラッグ", () => {
  test("選択していないセルから始めると選択、選択済みのセルから始めると解除になる", () => {
    const base = rows(1, 4, 5);
    expect(dragTo(startDrag(1, cell(1, 6), base, shape), cell(1, 7))).toEqual(rows(1, 4, 7));
    expect(dragTo(startDrag(1, cell(1, 5), base, shape), cell(1, 9))).toEqual(rows(1, 4, 4));
  });
  test("広げてから戻すと、通り過ぎたセルは元の状態に戻る", () => {
    const g = startDrag(1, cell(0, 0), select(cell(0, 5)), shape);
    expect(dragTo(g, cell(0, 8))).toEqual(rows(0, 0, 8));
    expect(dragTo(g, cell(0, 1))).toEqual(select(cell(0, 0), cell(0, 1), cell(0, 5)));
  });
  test("選択できないセルが範囲に含まれても、そのセルは選択されない", () => {
    const isSelectable = ({ col, row }: Cell) => col > 0 && row !== 5;
    const g = startDrag(1, cell(1, 4), new Set(), shape);
    expect(dragTo(g, cell(0, 6), isSelectable)).toEqual(select(cell(1, 4), cell(1, 6)));
  });
});

describe("範囲の端のドラッグ", () => {
  const run = rectOf(cell(2, 10), cell(2, 12));
  const base = rows(2, 10, 12);
  test("下の端で、広げる・縮める", () => {
    const g = startResize(1, run, "end", base, shape, all);
    expect(dragTo(g, cell(2, 15))).toEqual(rows(2, 10, 15));
    expect(dragTo(g, cell(2, 10))).toEqual(rows(2, 10, 10));
  });
  test("上の端は、下の端を固定して動く。反対側を越えてもよい", () => {
    const g = startResize(1, run, "start", base, shape, all);
    expect(dragTo(g, cell(2, 8))).toEqual(rows(2, 8, 12));
    expect(dragTo(g, cell(2, 14))).toEqual(rows(2, 12, 14));
  });
  test("選択できないセルを含む範囲を縮めても、そのセルの選択は残る", () => {
    const isSelectable = ({ row }: Cell) => row >= 12;
    const g = startResize(1, run, "end", base, shape, isSelectable);
    expect(dragTo(g, cell(2, 10), isSelectable)).toEqual(rows(2, 10, 11));
  });
});

describe("自動スクロールの速さ", () => {
  const speed = (pos: number, start: number) => edgeSpeed(pos, start, 100, 500, 50);
  test("端の近くでだけ動き、端に近いほど速い", () => {
    expect(speed(300, 200)).toBe(0);
    expect(speed(460, 300)).toBeGreaterThan(0);
    expect(speed(490, 300)).toBeGreaterThan(speed(460, 300));
    expect(speed(110, 300)).toBeLessThan(0);
  });
  test("端を越えても、速さは上限で止まる", () => {
    expect(speed(9999, 300)).toBe(speed(500, 300));
  });
  test("端の近くで押し始めたときは、端に近づくまで動かない", () => {
    expect(speed(480, 480)).toBe(0);
    expect(speed(470, 480)).toBe(0);
    expect(speed(485, 480)).toBeGreaterThan(0);
  });
});
