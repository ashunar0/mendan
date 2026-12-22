// 時間帯の一覧と、週のカレンダーの選択の変換
import { fromIndex, type Selection, toIndex } from "#/components/shared/weekGrid/grid";
import type { Availability } from "#/domains/schedule/rules";
import { CELL_DURATION, cellToTime, COLS, ROWS, timeToCell } from "#/lib/jstWeek";

export type TimeRange = Pick<Availability, "startsAt" | "endsAt">;

export const shape = { cols: COLS, rows: ROWS };

/** 時間帯を30分ごとに分けた、開始日時の集合。表示していない週や時間帯のものも含む */
export const toCellTimes = (ranges: readonly TimeRange[]): Set<number> => {
  const times = new Set<number>();
  for (const { startsAt, endsAt } of ranges) {
    for (let at = startsAt; at < endsAt; at += CELL_DURATION) times.add(at);
  }
  return times;
};

/** 30分ごとの時間帯の一覧。連続する時間帯はサーバーでまとめる */
export const toRanges = (times: ReadonlySet<number>): TimeRange[] =>
  [...times]
    .sort((a, b) => a - b)
    .map((startsAt) => ({ startsAt, endsAt: startsAt + CELL_DURATION }));

/** 表示している週の選択 */
export const selectionOfWeek = (times: ReadonlySet<number>, weekStart: number): Selection => {
  const selection = new Set<number>();
  for (const at of times) {
    const cell = timeToCell(weekStart, at);
    if (cell) selection.add(toIndex(cell, shape));
  }
  return selection;
};

/** 表示している週のセルだけを置き換える。それ以外の日時は残す */
export const replaceWeek = (
  times: ReadonlySet<number>,
  weekStart: number,
  selection: Selection,
): Set<number> => {
  const next = new Set([...times].filter((at) => !timeToCell(weekStart, at)));
  for (const index of selection) next.add(cellToTime(weekStart, fromIndex(index, shape)));
  return next;
};

export const isSame = (a: ReadonlySet<number>, b: ReadonlySet<number>): boolean =>
  a.size === b.size && a.isSubsetOf(b);
