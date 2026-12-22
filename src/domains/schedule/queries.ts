import { and, asc, desc, eq } from "drizzle-orm";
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

export type SubmittedResponse = Pick<
  typeof responses.$inferSelect,
  "id" | "studentName" | "submittedAt"
> & {
  /** 順位の順 */
  preferences: Preference[];
};

/** 日程調整の回答を、送信日時の新しい順に返す */
export const findResponses = async (
  db: DrizzleD1Database,
  scheduleId: string,
): Promise<SubmittedResponse[]> => {
  const rows = await db
    .select({
      id: responses.id,
      studentName: responses.studentName,
      submittedAt: responses.submittedAt,
      rank: preferences.rank,
      startsAt: preferences.startsAt,
    })
    .from(responses)
    .innerJoin(preferences, eq(preferences.responseId, responses.id))
    .where(eq(responses.scheduleId, scheduleId))
    .orderBy(desc(responses.submittedAt), asc(preferences.rank))
    .all();
  // 送信日時が同じ回答は行が交互に並ぶので、隣り合う行ではなく ID でまとめる
  const found = new Map<string, SubmittedResponse>();
  for (const { id, studentName, submittedAt, ...preference } of rows) {
    const response = found.get(id);
    if (response) response.preferences.push(preference);
    else found.set(id, { id, studentName, submittedAt, preferences: [preference] });
  }
  return [...found.values()];
};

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
