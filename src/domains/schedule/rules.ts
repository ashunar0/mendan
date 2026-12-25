import { z } from "zod";
import { formatRowTime, isWithinDisplayedHours, ROWS } from "#/lib/jstWeek";

/** 候補日時を並べる間隔（分） */
export type IntervalMinutes = 30 | 60;

/** 希望日時の順位 */
export type Rank = 1 | 2 | 3;

/** 空き枠。日時は UNIX 時間のミリ秒 */
export type Availability = {
  mentorName: string;
  startsAt: number;
  endsAt: number;
};

/** 候補日時を早い順に返す。now と同じ日時は含める */
export const deriveCandidates = (
  availabilities: readonly Pick<Availability, "startsAt" | "endsAt">[],
  intervalMinutes: IntervalMinutes,
  now: number,
): number[] => {
  const step = intervalMinutes * 60 * 1000;
  const candidates = new Set<number>();
  for (const { startsAt, endsAt } of availabilities) {
    for (let at = startsAt; at < endsAt; at += step) {
      if (at >= now) candidates.add(at);
    }
  }
  return [...candidates].sort((a, b) => a - b);
};

/** 希望日時に空いているメンター名を、重複なしで返す。並びは空き枠の並びに従う */
export const findAvailableMentors = (
  availabilities: readonly Availability[],
  preferredAt: number,
): string[] => {
  const names = availabilities
    .filter(({ startsAt, endsAt }) => startsAt <= preferredAt && preferredAt < endsAt)
    .map(({ mentorName }) => mentorName);
  return [...new Set(names)];
};

/** 文字数をコードポイントで数える。length では、絵文字などが1文字で2になる */
const countCharacters = (value: string) => [...value].length;

/**
 * 合言葉。作成と照合の両方で、前後の空白を除いて NFC に正規化する。
 * 同じ文字でも、端末によって内部の表現が異なり、ハッシュが一致しないことがあるため
 */
const passphraseText = z
  .string("合言葉を入力してください")
  .trim()
  .normalize("NFC")
  .min(1, "合言葉を入力してください")
  .refine(
    (passphrase) => countCharacters(passphrase) <= 100,
    "合言葉は100文字以内で入力してください",
  );

/** 日程調整の作成の入力 */
export const createScheduleInput = z.object({
  title: z
    .string("タイトルを入力してください")
    .trim()
    .min(1, "タイトルを入力してください")
    .max(100, "タイトルは100文字以内で入力してください"),
  intervalMinutes: z.literal([30, 60], "間隔を選択してください"),
  passphrase: passphraseText.refine(
    (passphrase) => countCharacters(passphrase) >= 8,
    "合言葉は8文字以上で入力してください",
  ),
});
export type CreateScheduleInput = z.infer<typeof createScheduleInput>;

/** 合言葉の入力。最低文字数は作成のときだけ確かめる */
export const passphraseInput = z.object({ passphrase: passphraseText });

/** 選択できる希望日時の件数 */
const maxPreferences = 3;

/**
 * 候補日時を選択した順に、第1希望から並べる。選択済みなら外し、後ろの順位を繰り上げる。
 * 上限まで選択済みで、新しく選択できなければ null
 */
export const togglePreference = (
  preferences: readonly number[],
  startsAt: number,
): number[] | null => {
  if (preferences.includes(startsAt)) return preferences.filter((at) => at !== startsAt);
  return preferences.length < maxPreferences ? [...preferences, startsAt] : null;
};

/** 回答の入力。preferences は希望日時の開始日時を第1希望から順に並べたもので、順位は配列の位置で決まる（INV-03、INV-07） */
export const submitResponseInput = z.object({
  studentName: z
    .string("名前を入力してください")
    .trim()
    .min(1, "名前を入力してください")
    .max(100, "名前は100文字以内で入力してください"),
  preferences: z
    .array(z.int("希望日時を選択し直してください"), "第1希望を選択してください")
    // INV-02
    .min(1, "第1希望を選択してください")
    .max(maxPreferences, `希望日時は${maxPreferences}件以内で選択してください`)
    // INV-06
    .refine(
      (preferences) => new Set(preferences).size === preferences.length,
      "同じ日時は重複して選択できません",
    ),
});
export type SubmitResponseInput = z.infer<typeof submitResponseInput>;

/** 回答を送信できない理由。候補日時にない希望日時が含まれている（INV-04） */
export type SubmitResponseFailure = "PREFERENCE_NOT_CANDIDATE";

/** 空き枠の開始日時と終了日時の単位（ミリ秒）。日本時間の毎時 0分と30分は、UNIX 時間でもこの倍数になる */
const availabilityUnit = 30 * 60 * 1000;

const invalidDateTime = "空き枠の日時が正しくありません";

/** 空き枠の保存の入力。そのメンター名の空き枠をすべて渡す */
export const saveAvailabilitiesInput = z.object({
  mentorName: z
    .string("メンター名を入力してください")
    .trim()
    .min(1, "メンター名を入力してください")
    .max(100, "メンター名は100文字以内で入力してください"),
  availabilities: z
    .array(
      z.object({ startsAt: z.int(invalidDateTime), endsAt: z.int(invalidDateTime) }, invalidDateTime),
      invalidDateTime,
    )
    // INV-01
    .refine(
      (ranges) => ranges.every(({ startsAt, endsAt }) => startsAt < endsAt),
      "空き枠の終了日時は、開始日時より後にしてください",
    )
    // INV-05
    .refine(
      (ranges) =>
        ranges.every(
          ({ startsAt, endsAt }) =>
            startsAt % availabilityUnit === 0 && endsAt % availabilityUnit === 0,
        ),
      "空き枠の開始日時と終了日時は、30分単位で指定してください",
    )
    // INV-08
    .refine(
      (ranges) => ranges.every(({ startsAt, endsAt }) => isWithinDisplayedHours(startsAt, endsAt)),
      `空き枠は、${formatRowTime(0)}〜${formatRowTime(ROWS)} の間で指定してください`,
    ),
});
export type SaveAvailabilitiesInput = z.infer<typeof saveAvailabilitiesInput>;

/** 連続する時間帯と重なる時間帯を1つにまとめ、早い順に返す */
export const mergeRanges = (
  ranges: readonly Pick<Availability, "startsAt" | "endsAt">[],
): Pick<Availability, "startsAt" | "endsAt">[] => {
  const merged: Pick<Availability, "startsAt" | "endsAt">[] = [];
  for (const { startsAt, endsAt } of ranges.toSorted((a, b) => a.startsAt - b.startsAt)) {
    const last = merged.at(-1);
    if (last && startsAt <= last.endsAt) last.endsAt = Math.max(last.endsAt, endsAt);
    else merged.push({ startsAt, endsAt });
  }
  return merged;
};
