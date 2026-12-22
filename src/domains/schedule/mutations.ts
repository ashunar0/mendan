import type { DrizzleD1Database } from "drizzle-orm/d1";
import { preferences, responses, schedules } from "#/db/schema";

export const insertSchedule = (db: DrizzleD1Database, schedule: typeof schedules.$inferInsert) =>
  db.insert(schedules).values(schedule);

export const insertResponse = (db: DrizzleD1Database, response: typeof responses.$inferInsert) =>
  db.insert(responses).values(response);

export const insertPreferences = (
  db: DrizzleD1Database,
  rows: (typeof preferences.$inferInsert)[],
) => db.insert(preferences).values(rows);
