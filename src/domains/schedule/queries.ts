import { and, asc, eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { availabilities, preferences, responses, schedules } from "#/db/schema";
import type { Availability } from "./rules";

export type Schedule = typeof schedules.$inferSelect;

export const findScheduleByMentorToken = (
  db: DrizzleD1Database,
  mentorToken: string,
): Promise<Schedule | undefined> =>
  db.select().from(schedules).where(eq(schedules.mentorToken, mentorToken)).get();

export const findScheduleByStudentToken = (
  db: DrizzleD1Database,
  studentToken: string,
): Promise<Schedule | undefined> =>
  db.select().from(schedules).where(eq(schedules.studentToken, studentToken)).get();

/** 日程調整の空き枠を、すべてのメンターの分まとめて返す */
export const findAvailabilities = (
  db: DrizzleD1Database,
  scheduleId: string,
): Promise<Availability[]> =>
  db
    .select({
      mentorName: availabilities.mentorName,
      startsAt: availabilities.startsAt,
      endsAt: availabilities.endsAt,
    })
    .from(availabilities)
    .where(eq(availabilities.scheduleId, scheduleId))
    .all();

export type Preference = Pick<typeof preferences.$inferSelect, "rank" | "startsAt">;

/** 回答の希望日時を順位の順に返す。その日程調整の回答でなければ undefined */
export const findPreferences = async (
  db: DrizzleD1Database,
  scheduleId: string,
  responseId: string,
): Promise<Preference[] | undefined> => {
  const rows = await db
    .select({ rank: preferences.rank, startsAt: preferences.startsAt })
    .from(preferences)
    .innerJoin(responses, eq(preferences.responseId, responses.id))
    .where(and(eq(responses.id, responseId), eq(responses.scheduleId, scheduleId)))
    .orderBy(asc(preferences.rank))
    .all();
  // 回答は希望日時を1件以上持つ（INV-02）ので、0件なら回答がない
  return rows.length > 0 ? rows : undefined;
};
