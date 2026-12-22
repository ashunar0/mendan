import { eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { schedules } from "#/db/schema";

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
