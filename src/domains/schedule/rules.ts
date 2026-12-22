import { z } from "zod";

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

/** 日程調整の作成の入力 */
export const createScheduleInput = z.object({
  title: z
    .string("タイトルを入力してください")
    .trim()
    .min(1, "タイトルを入力してください")
    .max(100, "タイトルは100文字以内で入力してください"),
  intervalMinutes: z.literal([30, 60], "間隔を選択してください"),
  passphrase: z
    .string("合言葉を入力してください")
    .min(1, "合言葉を入力してください")
    .max(100, "合言葉は100文字以内で入力してください"),
});
export type CreateScheduleInput = z.infer<typeof createScheduleInput>;

/** 合言葉の入力 */
export const passphraseInput = createScheduleInput.pick({ passphrase: true });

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
    .max(3, "希望日時は3件以内で選択してください")
    // INV-06
    .refine(
      (preferences) => new Set(preferences).size === preferences.length,
      "同じ日時は重複して選択できません",
    ),
});
export type SubmitResponseInput = z.infer<typeof submitResponseInput>;

/** 回答を送信できない理由。候補日時にない希望日時が含まれている（INV-04） */
export type SubmitResponseFailure = "PREFERENCE_NOT_CANDIDATE";
