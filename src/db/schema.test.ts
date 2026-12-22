import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { describe, expect, it } from "vitest";
import { availabilities, preferences, responses, schedules } from "#/db/schema";

const db = drizzle(env.DB);
const startsAt = Date.parse("2027-01-10T19:00:00+09:00");
const endsAt = Date.parse("2027-01-10T21:00:00+09:00");

// テストの間で D1 を共有するので、毎回新しい行を作る
const newSchedule = (): typeof schedules.$inferInsert => ({
  id: crypto.randomUUID(),
  title: "初回面談",
  intervalMinutes: 60,
  passphraseHash: "hash",
  mentorToken: crypto.randomUUID(),
  studentToken: crypto.randomUUID(),
  createdAt: 0,
});

const addSchedule = async () => {
  const schedule = newSchedule();
  await db.insert(schedules).values(schedule);
  return schedule;
};

const addResponse = async (scheduleId: string) => {
  const id = crypto.randomUUID();
  await db.insert(responses).values({ id, scheduleId, studentName: "山田", submittedAt: 0 });
  return id;
};

const newAvailability = (scheduleId: string): typeof availabilities.$inferInsert => ({
  id: crypto.randomUUID(),
  scheduleId,
  mentorName: "A",
  startsAt,
  endsAt,
});

/** 制約違反の内容は、drizzle のエラーの cause に入る */
const failsWith = (message: string) => ({
  cause: { message: expect.stringContaining(message) as string },
});

describe("schedules", () => {
  it("間隔は30分と1時間だけを受け付ける", async () => {
    await db.insert(schedules).values({ ...newSchedule(), intervalMinutes: 30 });
    await expect(
      db.insert(schedules).values({ ...newSchedule(), intervalMinutes: 45 as 30 }),
    ).rejects.toMatchObject(failsWith("CHECK constraint failed: schedules_interval_minutes"));
  });

  it("リンクの文字列は重複しない", async () => {
    const { mentorToken, studentToken } = await addSchedule();

    await expect(
      db.insert(schedules).values({ ...newSchedule(), mentorToken }),
    ).rejects.toMatchObject(failsWith("UNIQUE constraint failed: schedules.mentor_token"));
    await expect(
      db.insert(schedules).values({ ...newSchedule(), studentToken }),
    ).rejects.toMatchObject(failsWith("UNIQUE constraint failed: schedules.student_token"));
  });
});

describe("availabilities", () => {
  it("INV-01: 開始日時が終了日時より前でなければ保存できない", async () => {
    const { id } = await addSchedule();
    const violation = failsWith("CHECK constraint failed: availabilities_starts_before_ends");

    await db.insert(availabilities).values(newAvailability(id));
    await expect(
      db.insert(availabilities).values({ ...newAvailability(id), endsAt: startsAt }),
    ).rejects.toMatchObject(violation);
    await expect(
      db.insert(availabilities).values({ ...newAvailability(id), endsAt: startsAt - 1 }),
    ).rejects.toMatchObject(violation);
  });
});

describe("preferences", () => {
  it("INV-03: 1つの回答の中で、同じ順位は保存できない", async () => {
    const { id } = await addSchedule();
    const responseId = await addResponse(id);
    const otherResponseId = await addResponse(id);

    await db.insert(preferences).values([
      { responseId, rank: 1, startsAt },
      { responseId, rank: 2, startsAt: endsAt },
      { responseId: otherResponseId, rank: 1, startsAt },
    ]);
    await expect(
      db.insert(preferences).values({ responseId, rank: 1, startsAt: endsAt }),
    ).rejects.toMatchObject(
      failsWith("UNIQUE constraint failed: preferences.response_id, preferences.rank"),
    );
  });

  it("順位は1〜3だけを受け付ける", async () => {
    const { id } = await addSchedule();
    const responseId = await addResponse(id);

    await db.insert(preferences).values({ responseId, rank: 3, startsAt });
    for (const rank of [0, 4]) {
      await expect(
        db.insert(preferences).values({ responseId, rank: rank as 1, startsAt }),
      ).rejects.toMatchObject(failsWith("CHECK constraint failed: preferences_rank"));
    }
  });
});

describe("ON DELETE CASCADE", () => {
  it("日程調整を消すと、その空き枠・回答・希望日時だけが消える", async () => {
    const add = async () => {
      const { id } = await addSchedule();
      await db.insert(availabilities).values(newAvailability(id));
      const responseId = await addResponse(id);
      await db.insert(preferences).values({ responseId, rank: 1, startsAt });
      return { id, responseId };
    };
    const count = async ({ id, responseId }: Awaited<ReturnType<typeof add>>) => [
      await db.$count(availabilities, eq(availabilities.scheduleId, id)),
      await db.$count(responses, eq(responses.scheduleId, id)),
      await db.$count(preferences, eq(preferences.responseId, responseId)),
    ];
    const deleted = await add();
    const kept = await add();

    await db.delete(schedules).where(eq(schedules.id, deleted.id));

    expect(await count(deleted)).toEqual([0, 0, 0]);
    expect(await count(kept)).toEqual([1, 1, 1]);
  });
});
