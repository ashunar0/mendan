import type { DrizzleD1Database } from "drizzle-orm/d1";
import { schedules } from "#/db/schema";

export const insertSchedule = (db: DrizzleD1Database, schedule: typeof schedules.$inferInsert) =>
  db.insert(schedules).values(schedule);
