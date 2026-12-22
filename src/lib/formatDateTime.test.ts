import { describe, expect, it } from "vitest";
import { formatDateTime } from "#/lib/formatDateTime";

describe("formatDateTime", () => {
  it("実行環境のタイムゾーンが日本でなくても、日本時間で表示する", () => {
    // テストの実行環境が日本時間だと、timeZone の指定がなくても通ってしまう
    expect(new Date(0).getTimezoneOffset()).not.toBe(-540);

    expect(formatDateTime(Date.parse("2027-01-10T10:00:00Z"))).toBe("1月10日(日) 19:00");
  });

  it("協定世界時と日付が異なる時刻も、日本時間の日付と曜日で表示する", () => {
    expect(formatDateTime(Date.parse("2026-12-31T23:30:00Z"))).toBe("1月1日(金) 8:30");
    expect(formatDateTime(Date.parse("2027-01-10T15:00:00Z"))).toBe("1月11日(月) 0:00");
  });
});
