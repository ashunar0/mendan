import { and, eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { availabilities, schedules } from "#/db/schema";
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

/** 空き枠があるメンター名の一覧 */
export const findMentorNames = async (
  db: DrizzleD1Database,
  scheduleId: string,
): Promise<string[]> => {
  const rows = await db
    .selectDistinct({ mentorName: availabilities.mentorName })
    .from(availabilities)
    .where(eq(availabilities.scheduleId, scheduleId))
    .orderBy(availabilities.mentorName);
  return rows.map(({ mentorName }) => mentorName);
};

/** 1つのメンター名の空き枠を、早い順に返す */
export const findMentorAvailabilities = (
  db: DrizzleD1Database,
  scheduleId: string,
  mentorName: string,
): Promise<Pick<Availability, "startsAt" | "endsAt">[]> =>
  db
    .select({ startsAt: availabilities.startsAt, endsAt: availabilities.endsAt })
    .from(availabilities)
    .where(and(eq(availabilities.scheduleId, scheduleId), eq(availabilities.mentorName, mentorName)))
    .orderBy(availabilities.startsAt);
