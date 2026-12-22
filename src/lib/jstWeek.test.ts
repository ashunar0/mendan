import { describe, expect, it } from "vitest";
import {
  CELL_DURATION,
  cellToTime,
  formatDate,
  formatMonthDay,
  formatRowTime,
  formatWeekday,
  isWithinDisplayedHours,
  ROWS,
  startOfWeek,
  timeToCell,
  WEEK_DURATION,
} from "#/lib/jstWeek";

const jst = (dateTime: string) => Date.parse(`${dateTime}:00+09:00`);
const monday = jst("2026-12-21T00:00");

it("テストは日本時間でない環境で実行している", () => {
  expect(new Date(monday).getTimezoneOffset()).not.toBe(-540);
});

describe("startOfWeek", () => {
  it.each([
    ["月曜 0:00", "2026-12-21T00:00"],
    // UTC では月曜の前日になる時刻
    ["月曜 8:59", "2026-12-21T08:59"],
    ["火曜", "2026-12-22T17:00"],
    ["日曜 23:59", "2026-12-27T23:59"],
  ])("%s は、その週の月曜 0:00 になる", (_, dateTime) => {
    expect(startOfWeek(jst(dateTime))).toBe(monday);
  });

  it("月曜 0:00 の直前は、前の週になる", () => {
    expect(startOfWeek(monday - 1)).toBe(monday - WEEK_DURATION);
  });

  it("年をまたぐ週でも、月曜 0:00 になる", () => {
    expect(startOfWeek(jst("2027-01-01T12:00"))).toBe(jst("2026-12-28T00:00"));
  });
});

describe("セルと日時の変換", () => {
  it("最初のセルは月曜 8:00、最後のセルは日曜 23:30", () => {
    expect(cellToTime(monday, { col: 0, row: 0 })).toBe(jst("2026-12-21T08:00"));
    expect(cellToTime(monday, { col: 6, row: ROWS - 1 })).toBe(jst("2026-12-27T23:30"));
  });

  it("最後の行の終わりは、翌日の 0:00（24:00）", () => {
    expect(cellToTime(monday, { col: 1, row: ROWS - 1 }) + CELL_DURATION).toBe(
      jst("2026-12-23T00:00"),
    );
  });

  it("年をまたぐ週の金曜は、翌年の1月1日", () => {
    const weekStart = startOfWeek(jst("2026-12-31T12:00"));
    expect(cellToTime(weekStart, { col: 4, row: 4 })).toBe(jst("2027-01-01T10:00"));
  });

  it("すべてのセルが、日時に変換して戻すと同じセルになる", () => {
    for (let col = 0; col < 7; col++) {
      for (let row = 0; row < ROWS; row++) {
        expect(timeToCell(monday, cellToTime(monday, { col, row }))).toEqual({ col, row });
      }
    }
  });

  it.each([
    ["24:00（翌日の 0:00）", "2026-12-23T00:00"],
    ["8:00 より前", "2026-12-22T07:30"],
    ["前の週の日曜", "2026-12-20T23:30"],
    ["次の週の月曜", "2026-12-28T08:00"],
  ])("%s は、表の外になる", (_, dateTime) => {
    expect(timeToCell(monday, jst(dateTime))).toBeNull();
  });
});

describe("isWithinDisplayedHours", () => {
  it.each([
    ["8:00 から 24:00 まで", "2026-12-22T08:00", "2026-12-23T00:00", true],
    ["UTC で日付が変わる 9:00 をまたぐ", "2026-12-22T08:30", "2026-12-22T09:30", true],
    ["8:00 より前に始まる", "2026-12-22T07:30", "2026-12-22T09:00", false],
    ["0:00 に始まる", "2026-12-22T00:00", "2026-12-22T00:30", false],
    ["24:00 を過ぎて終わる", "2026-12-22T23:30", "2026-12-23T00:30", false],
    ["翌日の 8:00 以降に終わる", "2026-12-22T20:00", "2026-12-23T09:00", false],
  ])("%s", (_, startsAt, endsAt, expected) => {
    expect(isWithinDisplayedHours(jst(startsAt), jst(endsAt))).toBe(expected);
  });
});

describe("表示", () => {
  it("行の時刻は 8:00 から始まり、24:00 で終わる", () => {
    expect(formatRowTime(0)).toBe("8:00");
    expect(formatRowTime(5)).toBe("10:30");
    expect(formatRowTime(ROWS)).toBe("24:00");
  });

  it("日付と曜日は、日本時間で表示する", () => {
    const newYear = jst("2027-01-01T00:00");
    expect([formatDate(newYear), formatMonthDay(newYear), formatWeekday(newYear)]).toEqual([
      "2027/1/1",
      "1/1",
      "金",
    ]);
    expect(formatDate(newYear - 1)).toBe("2026/12/31");
    expect([formatWeekday(monday), formatWeekday(monday - 1)]).toEqual(["月", "日"]);
  });
});
