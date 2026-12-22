import { and, eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { availabilities, preferences, responses, schedules } from "#/db/schema";

export const insertSchedule = (db: DrizzleD1Database, schedule: typeof schedules.$inferInsert) =>
  db.insert(schedules).values(schedule);

export const insertResponse = (db: DrizzleD1Database, response: typeof responses.$inferInsert) =>
  db.insert(responses).values(response);

export const insertPreferences = (
  db: DrizzleD1Database,
  rows: (typeof preferences.$inferInsert)[],
) => db.insert(preferences).values(rows);

export const deleteMentorAvailabilities = (
  db: DrizzleD1Database,
  scheduleId: string,
  mentorName: string,
) =>
  db
    .delete(availabilities)
    .where(and(eq(availabilities.scheduleId, scheduleId), eq(availabilities.mentorName, mentorName)));

/** D1 は1つの SQL に渡せる値が100個までなので、5列 × 20行ずつに分ける */
const rowsPerInsert = 20;

export const insertAvailabilities = (
  db: DrizzleD1Database,
  rows: (typeof availabilities.$inferInsert)[],
) =>
  Array.from({ length: Math.ceil(rows.length / rowsPerInsert) }, (_, i) =>
    db.insert(availabilities).values(rows.slice(i * rowsPerInsert, (i + 1) * rowsPerInsert)),
  );
