import type { DrizzleD1Database } from "drizzle-orm/d1";
import { insertPreferences, insertResponse } from "../mutations";
import { findAvailabilities, type Schedule } from "../queries";
import {
  deriveCandidates,
  type Rank,
  type SubmitResponseFailure,
  type SubmitResponseInput,
} from "../rules";

export const submitResponse = async (
  db: DrizzleD1Database,
  { id: scheduleId, intervalMinutes }: Pick<Schedule, "id" | "intervalMinutes">,
  { studentName, preferences }: SubmitResponseInput,
  now: number,
): Promise<{ ok: true; responseId: string } | { ok: false; error: SubmitResponseFailure }> => {
  // INV-04。確かめたあとに空き枠が消されることは許容する（docs/06-database.md）
  const candidates = new Set(
    deriveCandidates(await findAvailabilities(db, scheduleId), intervalMinutes, now),
  );
  if (!preferences.every((startsAt) => candidates.has(startsAt))) {
    return { ok: false, error: "PREFERENCE_NOT_CANDIDATE" };
  }

  const responseId = crypto.randomUUID();
  await db.batch([
    insertResponse(db, { id: responseId, scheduleId, studentName, submittedAt: now }),
    insertPreferences(
      db,
      preferences.map((startsAt, index) => ({ responseId, rank: (index + 1) as Rank, startsAt })),
    ),
  ]);
  return { ok: true, responseId };
};
