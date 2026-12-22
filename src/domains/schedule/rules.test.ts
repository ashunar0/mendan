import { describe, expect, it } from "vitest";
import {
  type Availability,
  deriveCandidates,
  findAvailableMentors,
  mergeRanges,
  togglePreference,
} from "#/domains/schedule/rules";

const jst = (time: string, date = "2027-01-10") => Date.parse(`${date}T${time}:00+09:00`);
const slot = (mentorName: string, from: string, to: string): Availability => ({
  mentorName,
  startsAt: jst(from),
  endsAt: jst(to),
});

const past = jst("00:00");
// 02-domain.md の例
const example = [slot("A", "19:00", "21:00"), slot("B", "19:30", "21:30")];

describe("候補日時", () => {
  it("間隔が1時間なら、空き枠ごとに開始日時から1時間ずつずらして集める（仕様書の例）", () => {
    expect(deriveCandidates(example, 60, past)).toEqual(
      ["19:00", "19:30", "20:00", "20:30"].map((time) => jst(time)),
    );
  });

  it("間隔が30分なら、30分ずつずらし、重なった日時は1つにまとめる", () => {
    expect(deriveCandidates(example, 30, past)).toEqual(
      ["19:00", "19:30", "20:00", "20:30", "21:00"].map((time) => jst(time)),
    );
  });

  it("終了日時ちょうどは含めない", () => {
    expect(deriveCandidates([slot("A", "19:00", "20:00")], 60, past)).toEqual([jst("19:00")]);
  });

  it("終了日時まで間隔より短くても、終了日時より前なら含める", () => {
    expect(deriveCandidates([slot("A", "19:00", "20:30")], 60, past)).toEqual([
      jst("19:00"),
      jst("20:00"),
    ]);
  });

  it("現在より前の日時は含めず、現在と同じ日時は含める", () => {
    const availabilities = [slot("A", "19:00", "21:00")];

    expect(deriveCandidates(availabilities, 60, jst("20:00"))).toEqual([jst("20:00")]);
    expect(deriveCandidates(availabilities, 60, jst("20:00") + 1)).toEqual([]);
  });

  it("空き枠が開始済みでも、現在時刻ではなく開始日時からずらす", () => {
    expect(deriveCandidates([slot("A", "19:00", "22:00")], 60, jst("19:30"))).toEqual([
      jst("20:00"),
      jst("21:00"),
    ]);
  });

  it("空き枠の並びに関係なく、早い順に返す", () => {
    expect(deriveCandidates(example.toReversed(), 60, past)).toEqual(
      deriveCandidates(example, 60, past),
    );
  });

  it("空き枠がなければ空", () => {
    expect(deriveCandidates([], 60, past)).toEqual([]);
  });
});

describe("希望日時ごとの空いているメンター", () => {
  it("開始日時ちょうどは含め、終了日時ちょうどは含めない", () => {
    expect(findAvailableMentors(example, jst("19:00"))).toEqual(["A"]);
    expect(findAvailableMentors(example, jst("20:30"))).toEqual(["A", "B"]);
    expect(findAvailableMentors(example, jst("21:00"))).toEqual(["B"]);
  });

  it("同じメンターの空き枠が重なっていても、名前は1回だけ返す", () => {
    const availabilities = [slot("A", "19:00", "21:00"), slot("A", "20:00", "22:00")];

    expect(findAvailableMentors(availabilities, jst("20:00"))).toEqual(["A"]);
  });

  it("空いているメンターがいなければ空", () => {
    expect(findAvailableMentors(example, jst("22:00"))).toEqual([]);
    expect(findAvailableMentors([], jst("19:00"))).toEqual([]);
  });
});

describe("時間帯をまとめる処理", () => {
  const range = (from: string, to: string) => ({ startsAt: jst(from), endsAt: jst(to) });

  it("連続する時間帯は、並びに関係なく1つにまとめる", () => {
    expect(
      mergeRanges([range("19:30", "20:00"), range("19:00", "19:30"), range("20:00", "20:30")]),
    ).toEqual([range("19:00", "20:30")]);
  });

  it("間が空いていれば分け、早い順に返す", () => {
    expect(mergeRanges([range("21:00", "21:30"), range("19:00", "19:30")])).toEqual([
      range("19:00", "19:30"),
      range("21:00", "21:30"),
    ]);
  });

  it("重なる時間帯と、含まれる時間帯もまとめる", () => {
    expect(
      mergeRanges([range("19:00", "21:00"), range("19:30", "20:00"), range("20:30", "21:30")]),
    ).toEqual([range("19:00", "21:30")]);
  });

  it("元の配列を書き換えない", () => {
    const ranges = [range("19:00", "19:30"), range("19:30", "20:00")];
    mergeRanges(ranges);

    expect(ranges).toEqual([range("19:00", "19:30"), range("19:30", "20:00")]);
  });
});

describe("希望日時の選択", () => {
  it("選択した順に並べ、日時の早い順には並べ替えない", () => {
    expect(togglePreference([], 2)).toEqual([2]);
    expect(togglePreference([2], 1)).toEqual([2, 1]);
  });

  it("選択済みの日時は外し、後ろの順位を繰り上げる", () => {
    expect(togglePreference([3, 1, 2], 3)).toEqual([1, 2]);
    expect(togglePreference([3, 1, 2], 1)).toEqual([3, 2]);
  });

  it("3件選択済みなら、4件目は選択できない", () => {
    expect(togglePreference([3, 1, 2], 4)).toBeNull();
  });
});
