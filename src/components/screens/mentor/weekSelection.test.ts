import { describe, expect, it } from "vitest";
import { toIndex } from "#/components/shared/weekGrid/grid";
import { startOfWeek, WEEK_DURATION } from "#/lib/jstWeek";
import {
  isSame,
  replaceWeek,
  selectionOfWeek,
  shape,
  type TimeRange,
  toCellTimes,
  toRanges,
} from "./weekSelection";

const range = (date: string, from: string, to: string): TimeRange => ({
  startsAt: Date.parse(`${date}T${from}:00+09:00`),
  endsAt: Date.parse(`${date}T${to}:00+09:00`),
});
const monday = range("2026-12-21", "00:00", "00:30").startsAt;
const index = (col: number, row: number) => toIndex({ col, row }, shape);

describe("時間帯とカレンダーの選択の変換", () => {
  it("時間帯を30分ごとに分け、終了日時ちょうどは含めない", () => {
    const times = toCellTimes([range("2026-12-22", "10:00", "11:00")]);

    expect(selectionOfWeek(times, monday)).toEqual(new Set([index(1, 4), index(1, 5)]));
    expect(toRanges(times)).toEqual([
      range("2026-12-22", "10:00", "10:30"),
      range("2026-12-22", "10:30", "11:00"),
    ]);
  });

  it("24:00 に終わる時間帯は、その日の最後のセルまでになる", () => {
    const startsAt = range("2026-12-27", "23:30", "23:30").startsAt;
    const times = toCellTimes([{ startsAt, endsAt: monday + WEEK_DURATION }]);

    expect(selectionOfWeek(times, monday)).toEqual(new Set([index(6, 31)]));
    expect(selectionOfWeek(times, monday + WEEK_DURATION).size).toBe(0);
  });

  it("表示している週を置き換えても、ほかの週と、表示しない時間帯は残る", () => {
    const others = [
      range("2020-01-06", "10:00", "10:30"),
      range("2026-12-22", "07:00", "07:30"),
      range("2027-01-01", "10:00", "10:30"),
    ];
    const times = toCellTimes([...others, range("2026-12-22", "10:00", "11:00")]);

    expect(replaceWeek(times, monday, new Set())).toEqual(toCellTimes(others));
    expect(replaceWeek(times, monday, new Set([index(0, 0)]))).toEqual(
      toCellTimes([...others, range("2026-12-21", "08:00", "08:30")]),
    );
  });

  it("年をまたぐ週でも、選択した日時になる", () => {
    const weekStart = startOfWeek(range("2027-01-01", "10:00", "10:30").startsAt);

    expect(toRanges(replaceWeek(new Set(), weekStart, new Set([index(4, 4)])))).toEqual([
      range("2027-01-01", "10:00", "10:30"),
    ]);
  });
});

it("isSame は、順序に関係なく中身を比べる", () => {
  expect(isSame(new Set([1, 2]), new Set([2, 1]))).toBe(true);
  expect(isSame(new Set([1]), new Set([1, 2]))).toBe(false);
  expect(isSame(new Set([1, 3]), new Set([1, 2]))).toBe(false);
});
