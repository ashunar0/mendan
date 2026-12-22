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
