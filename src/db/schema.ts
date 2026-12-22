import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { IntervalMinutes, Rank } from "#/domains/schedule/rules";

// 日時はすべて UNIX 時間のミリ秒

/** 日程調整 */
export const schedules = sqliteTable(
  "schedules",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    intervalMinutes: integer("interval_minutes").$type<IntervalMinutes>().notNull(),
    passphraseHash: text("passphrase_hash").notNull(),
    mentorToken: text("mentor_token").notNull().unique(),
    studentToken: text("student_token").notNull().unique(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [check("schedules_interval_minutes", sql`${t.intervalMinutes} IN (30, 60)`)],
);

/** 空き枠 */
export const availabilities = sqliteTable(
  "availabilities",
  {
    id: text("id").primaryKey(),
    scheduleId: text("schedule_id")
      .notNull()
      .references(() => schedules.id, { onDelete: "cascade" }),
    mentorName: text("mentor_name").notNull(),
    startsAt: integer("starts_at").notNull(),
    endsAt: integer("ends_at").notNull(),
  },
  (t) => [
    // INV-01
    check("availabilities_starts_before_ends", sql`${t.startsAt} < ${t.endsAt}`),
    index("availabilities_schedule_mentor").on(t.scheduleId, t.mentorName),
  ],
);

/** 回答 */
export const responses = sqliteTable(
  "responses",
  {
    id: text("id").primaryKey(),
    scheduleId: text("schedule_id")
      .notNull()
      .references(() => schedules.id, { onDelete: "cascade" }),
    studentName: text("student_name").notNull(),
    submittedAt: integer("submitted_at").notNull(),
  },
  (t) => [index("responses_schedule_submitted").on(t.scheduleId, t.submittedAt)],
);

/** 希望日時 */
export const preferences = sqliteTable(
  "preferences",
  {
    responseId: text("response_id")
      .notNull()
      .references(() => responses.id, { onDelete: "cascade" }),
    rank: integer("rank").$type<Rank>().notNull(),
    // 空き枠を参照せず、送った時点の値で持つ
    startsAt: integer("starts_at").notNull(),
  },
  (t) => [
    // INV-03
    primaryKey({ columns: [t.responseId, t.rank] }),
    check("preferences_rank", sql`${t.rank} IN (1, 2, 3)`),
  ],
);
