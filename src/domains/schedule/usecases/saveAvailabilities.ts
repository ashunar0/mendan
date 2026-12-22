import type { DrizzleD1Database } from "drizzle-orm/d1";
import { deleteMentorAvailabilities, insertAvailabilities } from "../mutations";
import { mergeRanges, type SaveAvailabilitiesInput } from "../rules";

/** そのメンター名の空き枠を、入力の内容にまるごと置き換える */
export const saveAvailabilities = async (
  db: DrizzleD1Database,
  scheduleId: string,
  { mentorName, availabilities }: SaveAvailabilitiesInput,
): Promise<void> => {
  const rows = mergeRanges(availabilities).map((range) => ({
    id: crypto.randomUUID(),
    scheduleId,
    mentorName,
    ...range,
  }));
  await db.batch([
    deleteMentorAvailabilities(db, scheduleId, mentorName),
    ...insertAvailabilities(db, rows),
  ]);
};
