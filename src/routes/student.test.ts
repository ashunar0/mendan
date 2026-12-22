import { env } from "cloudflare:workers";
import type { PageObject } from "@hono/inertia";
import { and, asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { availabilities, preferences, responses, schedules } from "#/db/schema";
import { submitResponse } from "#/domains/schedule/index";
import app from "#/main";

const db = drizzle(env.DB);
const jst = (time: string) => Date.parse(`2027-01-10T${time}:00+09:00`);
const now = jst("18:00");
// 02-domain.md の例の空き枠から求めた候補日時
const candidates = ["19:00", "19:30", "20:00", "20:30"].map(jst);
const [first, second, third, fourth] = candidates as [number, number, number, number];

// 実行した日時に結果が左右されないように、現在時刻を固定する
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now });
});
afterEach(() => {
  vi.useRealTimers();
});

/** Inertia のブラウザ側と同じ形で送る。Referer は届かないことがあるので付けない */
const send = (method: string, path: string, body?: unknown) =>
  app.request(
    path,
    {
      method,
      headers: {
        "X-Inertia": "true",
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );

const pageOf = (res: Response) => res.json<PageObject>();

/** テストの間で D1 を共有するので、毎回新しい日程調整を作る */
const create = async () => {
  const schedule: typeof schedules.$inferInsert = {
    id: crypto.randomUUID(),
    title: "初回面談",
    intervalMinutes: 60,
    passphraseHash: "合言葉のハッシュ",
    mentorToken: crypto.randomUUID(),
    studentToken: crypto.randomUUID(),
    createdAt: 0,
  };
  const slot = (mentorName: string, from: string, to: string) => ({
    id: crypto.randomUUID(),
    scheduleId: schedule.id,
    mentorName,
    startsAt: jst(from),
    endsAt: jst(to),
  });
  await db.insert(schedules).values(schedule);
  await db
    .insert(availabilities)
    .values([slot("メンターA", "19:00", "21:00"), slot("メンターB", "19:30", "21:30")]);
  return { ...schedule, path: `/s/${schedule.studentToken}` };
};

const submit = (path: string, input: { studentName?: unknown; preferences?: unknown } = {}) =>
  send("POST", `${path}/responses`, { studentName: "山田", preferences: [first], ...input });

const savedResponses = (scheduleId: string) =>
  db.select().from(responses).where(eq(responses.scheduleId, scheduleId)).all();

const savedPreferences = (responseId: string) =>
  db
    .select({ rank: preferences.rank, startsAt: preferences.startsAt })
    .from(preferences)
    .where(eq(preferences.responseId, responseId))
    .orderBy(asc(preferences.rank))
    .all();

/** S-20 を描き直し、回答も希望日時も保存していないことを確かめる */
const expectRejected = async (
  schedule: Awaited<ReturnType<typeof create>>,
  request: () => Promise<Response> | Response,
  expected: { errors: Record<string, string>; candidates?: number[] },
) => {
  const preferenceCount = await db.$count(preferences);
  const page = await pageOf(await request());

  expect(page).toMatchObject({ component: "Student", url: schedule.path });
  expect(page.props).toEqual({
    title: "初回面談",
    studentToken: schedule.studentToken,
    candidates,
    ...expected,
  });
  expect(await savedResponses(schedule.id)).toEqual([]);
  expect(await db.$count(preferences)).toBe(preferenceCount);
};

const notCandidate = {
  preferences: "選択できない日時が含まれています。希望日時を選択し直してください",
};

describe("API-06 GET /s/:studentToken", () => {
  it("タイトル、受講生用のリンクの文字列、候補日時だけを渡す", async () => {
    const { path, studentToken } = await create();
    const page = await pageOf(await send("GET", path));

    expect(page).toMatchObject({ component: "Student", url: path });
    // メンター名、メンター用のリンク、合言葉のハッシュは渡さない
    expect(page.props).toEqual({ title: "初回面談", studentToken, candidates, errors: {} });
  });

  it("最初に返す HTML にも、メンター名、メンター用のリンク、合言葉のハッシュが含まれない", async () => {
    const { path, mentorToken, passphraseHash } = await create();
    const html = await (await app.request(path, {}, env)).text();

    expect(html).toContain("初回面談");
    for (const secret of ["メンターA", "メンターB", mentorToken, passphraseHash]) {
      expect(html).not.toContain(secret);
    }
  });

  it("過去の日時は候補日時に含めない", async () => {
    const { path } = await create();
    vi.setSystemTime(second + 1);

    expect((await pageOf(await send("GET", path))).props.candidates).toEqual([third, fourth]);
  });

  it("別の日程調整の空き枠は候補日時に含めない", async () => {
    const [mine, other] = [await create(), await create()];
    await db.delete(availabilities).where(eq(availabilities.scheduleId, mine.id));

    expect((await pageOf(await send("GET", mine.path))).props.candidates).toEqual([]);
    expect((await pageOf(await send("GET", other.path))).props.candidates).toEqual(candidates);
  });
});

describe("API-07 POST /s/:studentToken/responses", () => {
  it("回答と希望日時を保存し、送信完了の画面にリダイレクトする", async () => {
    const { id, path } = await create();
    // 日時の早い順ではなく、送った順が順位になる
    const res = await submit(path, { studentName: " 山田 ", preferences: [third, first, second] });
    const [response, ...rest] = await savedResponses(id);

    expect(rest).toEqual([]);
    expect(response).toMatchObject({ studentName: "山田", submittedAt: now });
    expect(await savedPreferences(response!.id)).toEqual([
      { rank: 1, startsAt: third },
      { rank: 2, startsAt: first },
      { rank: 3, startsAt: second },
    ]);
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(`${path}/responses/${response!.id}`);
  });

  it("第1希望だけでも送信できる", async () => {
    const { id, path } = await create();
    await submit(path, { preferences: [second] });
    const [response] = await savedResponses(id);

    expect(await savedPreferences(response!.id)).toEqual([{ rank: 1, startsAt: second }]);
  });

  it("受講生名は、前後の空白を除いて100文字まで受け付ける", async () => {
    const { id, path } = await create();
    const studentName = "あ".repeat(100);
    await submit(path, { studentName: ` ${studentName} ` });

    expect(await savedResponses(id)).toMatchObject([{ studentName }]);
  });

  it("同じ受講生が送り直すと、別の回答として残る", async () => {
    const { id, path } = await create();
    await submit(path, { preferences: [first] });
    vi.setSystemTime(now + 1000);
    await submit(path, { preferences: [second] });
    const saved = (await savedResponses(id)).toSorted((a, b) => a.submittedAt - b.submittedAt);

    expect(saved).toMatchObject([
      { studentName: "山田", submittedAt: now },
      { studentName: "山田", submittedAt: now + 1000 },
    ]);
    expect(await Promise.all(saved.map((response) => savedPreferences(response.id)))).toEqual([
      [{ rank: 1, startsAt: first }],
      [{ rank: 1, startsAt: second }],
    ]);
  });

  it.each([
    ["INV-02: 希望日時が0件", { preferences: [] }, { preferences: "第1希望を選択してください" }],
    [
      "INV-02: 希望日時がない",
      { preferences: undefined },
      { preferences: "第1希望を選択してください" },
    ],
    [
      "INV-06: 同じ日時が重複",
      { preferences: [first, second, first] },
      { preferences: "同じ日時は重複して選択できません" },
    ],
    [
      "希望日時が4件",
      { preferences: [first, second, third, fourth] },
      { preferences: "希望日時は3件以内で選択してください" },
    ],
    [
      "希望日時の要素が日時でない",
      { preferences: [first, "20:00"] },
      { preferences: "希望日時を選択し直してください" },
    ],
    [
      "希望日時の要素が null（第2希望を空けて第3希望を送る形）",
      { preferences: [first, null, second] },
      { preferences: "希望日時を選択し直してください" },
    ],
    ["受講生名が空", { studentName: "" }, { studentName: "名前を入力してください" }],
    ["受講生名が空白だけ", { studentName: "　 " }, { studentName: "名前を入力してください" }],
    [
      "受講生名が101文字",
      { studentName: "あ".repeat(101) },
      { studentName: "名前は100文字以内で入力してください" },
    ],
    [
      "受講生名と希望日時の両方がない",
      { studentName: undefined, preferences: undefined },
      { studentName: "名前を入力してください", preferences: "第1希望を選択してください" },
    ],
  ])("%s のとき、保存せずに S-20 を描き直す", async (_, input, errors) => {
    const schedule = await create();

    await expectRejected(schedule, () => submit(schedule.path, input), { errors });
  });

  it("INV-04: 候補日時にない日時が1つでもあれば、保存せずに S-20 を描き直す", async () => {
    const schedule = await create();

    // 21:00 は空き枠の中だが、間隔が1時間なので候補日時ではない
    for (const outside of [jst("21:00"), jst("22:00"), first + 1]) {
      await expectRejected(
        schedule,
        () => submit(schedule.path, { preferences: [first, outside] }),
        { errors: notCandidate },
      );
    }
  });

  it("INV-04: 画面を開いたあとに過ぎた日時は受け付けず、残りの候補日時で描き直す", async () => {
    const schedule = await create();
    vi.setSystemTime(first + 1);

    await expectRejected(schedule, () => submit(schedule.path, { preferences: [first] }), {
      errors: notCandidate,
      candidates: [second, third, fourth],
    });
  });

  it("INV-04: 送信する前に空き枠が消された日時は受け付けず、残りの候補日時で描き直す", async () => {
    const schedule = await create();
    expect((await pageOf(await send("GET", schedule.path))).props.candidates).toContain(first);
    await db
      .delete(availabilities)
      .where(
        and(eq(availabilities.scheduleId, schedule.id), eq(availabilities.mentorName, "メンターA")),
      );

    await expectRejected(schedule, () => submit(schedule.path, { preferences: [first] }), {
      errors: notCandidate,
      candidates: [second, fourth],
    });
  });

  it("INV-04: 別の日程調整の候補日時は受け付けない", async () => {
    const [mine] = [await create(), await create()];
    await db.delete(availabilities).where(eq(availabilities.scheduleId, mine.id));

    await expectRejected(mine, () => submit(mine.path), { errors: notCandidate, candidates: [] });
  });

  it("希望日時の保存に失敗したら、回答も残らない", async () => {
    const schedule = await create();

    // 入力チェックを通さずに4件渡し、順位の CHECK 制約で失敗させる
    await expect(
      submitResponse(
        db,
        { id: schedule.id, intervalMinutes: 60 },
        { studentName: "山田", preferences: candidates },
        now,
      ),
    ).rejects.toThrow("CHECK constraint failed: preferences_rank");
    expect(await savedResponses(schedule.id)).toEqual([]);
  });
});

describe("API-08 GET /s/:studentToken/responses/:responseId", () => {
  it("送った希望日時だけを、順位の順に渡す", async () => {
    const { path } = await create();
    const location = (await submit(path, { preferences: [third, first] })).headers.get("Location")!;
    const page = await pageOf(await send("GET", location));

    expect(page).toMatchObject({ component: "StudentResponse", url: location });
    expect(page.props).toEqual({
      preferences: [
        { rank: 1, startsAt: third },
        { rank: 2, startsAt: first },
      ],
    });
  });

  it("別の日程調整の回答と、存在しない回答は 404 の画面を返す", async () => {
    const [mine, other] = [await create(), await create()];
    await submit(other.path);
    const [response] = await savedResponses(other.id);

    for (const responseId of [response!.id, "unknown"]) {
      const res = await send("GET", `${mine.path}/responses/${responseId}`);
      expect(res.status).toBe(404);
      expect(await pageOf(res)).toMatchObject({ component: "NotFound" });
    }
  });
});

describe("受講生用のリンク以外", () => {
  it("メンター用のリンクと存在しないリンクは、どの API も 404 の画面を返す", async () => {
    const { id, path, mentorToken } = await create();
    await submit(path);
    const [response] = await savedResponses(id);

    for (const base of [`/s/${mentorToken}`, "/s/unknown"]) {
      for (const res of [
        await send("GET", base),
        await submit(base),
        await send("GET", `${base}/responses/${response!.id}`),
      ]) {
        expect(res.status).toBe(404);
        expect(await pageOf(res)).toMatchObject({ component: "NotFound" });
      }
    }
    expect(await savedResponses(id)).toHaveLength(1);
  });
});
