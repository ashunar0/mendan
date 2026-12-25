import { env } from "cloudflare:workers";
import type { PageObject } from "@hono/inertia";
import { and, asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { describe, expect, it } from "vitest";
import { availabilities, preferences, responses, schedules } from "#/db/schema";
import app from "#/main";

const db = drizzle(env.DB);

/** Inertia のブラウザ側と同じ形で送る。Referer は届かないことがあるので付けない */
const send = (method: string, path: string, body?: unknown, cookie?: string) =>
  app.request(
    path,
    {
      method,
      headers: {
        "X-Inertia": "true",
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(cookie && { Cookie: cookie }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );

const create = async () => {
  const res = await send("POST", "/schedules", {
    title: "初回面談",
    intervalMinutes: 60,
    passphrase: "ひみつの合言葉です",
  });
  const path = res.headers.get("Location")!;
  const cookie = res.headers.get("Set-Cookie")!.split(";")[0]!;
  const { id } = (await db
    .select()
    .from(schedules)
    .where(eq(schedules.mentorToken, path.replace("/m/", "")))
    .get())!;

  return {
    id,
    path,
    cookie,
    put: (mentorName: unknown, ranges: unknown, by: string | undefined = cookie) =>
      send("PUT", `${path}/availabilities`, { mentorName, availabilities: ranges }, by),
    open: async (query = "") =>
      (await send("GET", `${path}${query}`, undefined, cookie)).json<PageObject>(),
    rows: (mentorName: string) =>
      db
        .select({ startsAt: availabilities.startsAt, endsAt: availabilities.endsAt })
        .from(availabilities)
        .where(and(eq(availabilities.scheduleId, id), eq(availabilities.mentorName, mentorName)))
        .orderBy(asc(availabilities.startsAt)),
  };
};

const jst = (time: string, date = "2027-01-10") => Date.parse(`${date}T${time}:00+09:00`);
const range = (from: string, to: string, date?: string) => ({
  startsAt: jst(from, date),
  endsAt: jst(to, date),
});

describe("API-05 PUT /m/:mentorToken/availabilities", () => {
  it("空き枠を保存し、そのメンター名の画面にリダイレクトする", async () => {
    const schedule = await create();
    const res = await schedule.put(" 山田 A&B ", [range("19:00", "21:00")]);

    expect(res.status).toBe(303);
    expect(res.headers.get("Location")).toBe(
      `${schedule.path}?mentor=${encodeURIComponent("山田 A&B")}`,
    );
    expect(await schedule.rows("山田 A&B")).toEqual([range("19:00", "21:00")]);
  });

  it("連続したセルは、1つの空き枠にまとめて保存する", async () => {
    const schedule = await create();
    await schedule.put("A", [
      range("19:30", "20:00"),
      range("19:00", "19:30"),
      range("21:00", "21:30"),
    ]);

    expect(await schedule.rows("A")).toEqual([range("19:00", "20:00"), range("21:00", "21:30")]);
  });

  it("保存済みの空き枠を、まるごと置き換える", async () => {
    const schedule = await create();
    await schedule.put("A", [range("10:00", "11:00"), range("19:00", "21:00")]);
    await schedule.put("A", [range("19:00", "20:00")]);

    expect(await schedule.rows("A")).toEqual([range("19:00", "20:00")]);
  });

  it("過去の空き枠も、送られた内容のとおりに残す", async () => {
    const schedule = await create();
    const past = range("10:00", "11:00", "2020-01-06");
    await schedule.put("A", [past, range("19:00", "20:00")]);

    expect(await schedule.rows("A")).toEqual([past, range("19:00", "20:00")]);
  });

  it("空の一覧を保存すると、そのメンター名の空き枠がなくなる", async () => {
    const schedule = await create();
    await schedule.put("A", [range("19:00", "21:00")]);
    await schedule.put("A", []);

    expect(await schedule.rows("A")).toEqual([]);
    expect((await schedule.open("?mentor=A")).props).toMatchObject({
      mentorNames: [],
      mentorName: "A",
      availabilities: [],
    });
  });

  it("ほかのメンター名と、ほかの日程調整の空き枠は変わらない", async () => {
    const [mine, other] = [await create(), await create()];
    const before = [range("19:00", "21:00")];
    await mine.put("A", before);
    await mine.put("B", before);
    await other.put("A", before);
    await mine.put("A", []);

    expect(await mine.rows("A")).toEqual([]);
    expect(await mine.rows("B")).toEqual(before);
    expect(await other.rows("A")).toEqual(before);
  });

  it("1つの SQL に渡せる値の上限を超える件数でも保存できる", async () => {
    const schedule = await create();
    // 1日に5件ずつ、41日分
    const ranges = Array.from({ length: 205 }, (_, i) => {
      const startsAt = jst("10:00") + (Math.floor(i / 5) * 24 + (i % 5)) * 60 * 60 * 1000;
      return { startsAt, endsAt: startsAt + 30 * 60 * 1000 };
    });
    await schedule.put("A", ranges);

    expect(await schedule.rows("A")).toEqual(ranges);
  });

  it("INV-08: 8:00 に始まる空き枠と、24:00 ちょうどに終わる空き枠を受け付け、日をまたいでつなげない", async () => {
    const schedule = await create();
    const lateNight = { startsAt: jst("23:00"), endsAt: jst("00:00", "2027-01-11") };
    const nextMorning = range("08:00", "09:00", "2027-01-11");
    await schedule.put("A", [nextMorning, lateNight]);

    expect(await schedule.rows("A")).toEqual([lateNight, nextMorning]);
  });

  it("メンター名は、前後の空白を除いて100文字まで受け付ける", async () => {
    const schedule = await create();
    const name = "あ".repeat(100);
    await schedule.put(` ${name} `, [range("19:00", "20:00")]);

    expect(await schedule.rows(name)).toEqual([range("19:00", "20:00")]);
  });

  it("メンター名が101文字なら、保存せずに、その名前を選択したまま画面を描き直す", async () => {
    const schedule = await create();
    const name = "あ".repeat(101);
    const res = await schedule.put(name, [range("19:00", "20:00")]);

    expect(await res.json()).toMatchObject({
      component: "Mentor",
      props: {
        mentorName: name,
        errors: { mentorName: "メンター名は100文字以内で入力してください" },
      },
      url: `${schedule.path}?mentor=${encodeURIComponent(name)}`,
    });
    expect(await schedule.rows(name)).toEqual([]);
  });

  const reversed = "空き枠の終了日時は、開始日時より後にしてください";
  const notHalfHour = "空き枠の開始日時と終了日時は、30分単位で指定してください";
  const outOfHours = "空き枠は、8:00〜24:00 の間で指定してください";
  it.each([
    ["INV-01 終了が開始より前", [range("21:00", "19:00")], reversed],
    ["INV-01 終了が開始と同じ", [range("19:00", "19:00")], reversed],
    ["INV-05 開始が30分単位でない", [range("19:15", "20:00")], notHalfHour],
    ["INV-05 終了が30分単位でない", [range("19:00", "20:01")], notHalfHour],
    ["INV-08 8:00 より前に始まる", [range("07:30", "09:00")], outOfHours],
    ["INV-08 0:00 に始まる", [range("00:00", "00:30")], outOfHours],
    [
      "INV-08 24:00 を過ぎて終わる",
      [{ startsAt: jst("23:30"), endsAt: jst("00:30", "2027-01-11") }],
      outOfHours,
    ],
    [
      "INV-08 翌日の 8:00 以降に終わる",
      [{ startsAt: jst("20:00"), endsAt: jst("10:00", "2027-01-11") }],
      outOfHours,
    ],
    ["正しい空き枠に混ざっている", [range("10:00", "11:00"), range("19:15", "20:00")], notHalfHour],
    ["一覧がない", undefined, "空き枠の日時が正しくありません"],
  ])("%s のとき、保存せずに ?mentor= つきの画面を描き直す", async (_, ranges, message) => {
    const schedule = await create();
    const before = [range("12:00", "13:00")];
    await schedule.put("山田", before);
    const res = await schedule.put("山田", ranges);

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      component: "Mentor",
      props: { mentorName: "山田", availabilities: before, errors: { availabilities: message } },
      url: `${schedule.path}?mentor=${encodeURIComponent("山田")}`,
    });
    expect(await schedule.rows("山田")).toEqual(before);
  });

  it.each([["　"], [undefined]])("メンター名が %j なら、保存せずに画面を描き直す", async (name) => {
    const schedule = await create();
    const res = await schedule.put(name, [range("19:00", "20:00")]);

    expect(await res.json()).toMatchObject({
      component: "Mentor",
      props: { mentorName: null, errors: { mentorName: "メンター名を入力してください" } },
      url: schedule.path,
    });
    expect((await schedule.open()).props.mentorNames).toEqual([]);
  });

  it("その日程調整の Cookie がなければ 403 を返し、保存しない", async () => {
    const [mine, other] = [await create(), await create()];
    await mine.put("A", [range("19:00", "21:00")]);

    // "" は Cookie を付けない
    for (const cookie of ["", other.cookie]) {
      expect((await mine.put("A", [], cookie)).status).toBe(403);
    }
    expect(await mine.rows("A")).toEqual([range("19:00", "21:00")]);
  });
});

describe("API-03 GET /m/:mentorToken?mentor=", () => {
  it("メンター名の一覧と、選択中のメンター名の空き枠だけを渡す", async () => {
    const [mine, other] = [await create(), await create()];
    await mine.put("B", [range("10:00", "11:00")]);
    await mine.put("A", [range("21:00", "22:00"), range("19:00", "20:00")]);
    await other.put("C", [range("10:00", "11:00")]);

    expect((await mine.open("?mentor=A")).props).toMatchObject({
      mentorNames: ["A", "B"],
      mentorName: "A",
      availabilities: [range("19:00", "20:00"), range("21:00", "22:00")],
    });
  });

  it.each(["", "?mentor=", "?mentor=%20"])("「%s」なら、未選択にする", async (query) => {
    const schedule = await create();
    await schedule.put("A", [range("19:00", "20:00")]);

    expect((await schedule.open(query)).props).toMatchObject({
      mentorNames: ["A"],
      mentorName: null,
      availabilities: [],
    });
  });
});

describe("API-03 が渡す回答", () => {
  /** 送信日時を指定するため、API を通さずに保存する。希望日時は第1希望から並べる */
  const respond = async (
    scheduleId: string,
    studentName: string,
    submittedAt: number,
    startsAt: number[],
  ) => {
    const id = crypto.randomUUID();
    await db.insert(responses).values({ id, scheduleId, studentName, submittedAt });
    // 保存した順に並んでいるだけでは通らないように、順位の逆順に保存する
    for (const [index, at] of [...startsAt.entries()].toReversed()) {
      await db
        .insert(preferences)
        .values({ responseId: id, rank: (index + 1) as 1 | 2 | 3, startsAt: at });
    }
    return id;
  };

  const preference = (rank: number, time: string, availableMentors: string[]) => ({
    rank,
    startsAt: jst(time),
    availableMentors,
  });

  it("送信日時の新しい順に、希望日時を順位の順で渡し、同じ名前の回答もまとめない", async () => {
    const schedule = await create();
    const second = await respond(schedule.id, "山田", 2000, [jst("20:00")]);
    const third = await respond(schedule.id, "山田", 3000, [
      jst("21:00"),
      jst("19:00"),
      jst("20:00"),
    ]);
    const first = await respond(schedule.id, "佐藤", 1000, [jst("19:00")]);

    expect((await schedule.open()).props.responses).toEqual([
      {
        id: third,
        studentName: "山田",
        submittedAt: 3000,
        preferences: [
          preference(1, "21:00", []),
          preference(2, "19:00", []),
          preference(3, "20:00", []),
        ],
      },
      {
        id: second,
        studentName: "山田",
        submittedAt: 2000,
        preferences: [preference(1, "20:00", [])],
      },
      {
        id: first,
        studentName: "佐藤",
        submittedAt: 1000,
        preferences: [preference(1, "19:00", [])],
      },
    ]);
  });

  it("送信日時が同じ回答でも、希望日時が混ざらない", async () => {
    const schedule = await create();
    const a = await respond(schedule.id, "A", 1000, [jst("19:00"), jst("20:00")]);
    const b = await respond(schedule.id, "B", 1000, [jst("21:00"), jst("22:00")]);
    const found = (await schedule.open()).props.responses as { id: string }[];

    expect(found).toHaveLength(2);
    expect(found.find(({ id }) => id === a)).toMatchObject({
      studentName: "A",
      preferences: [preference(1, "19:00", []), preference(2, "20:00", [])],
    });
    expect(found.find(({ id }) => id === b)).toMatchObject({
      studentName: "B",
      preferences: [preference(1, "21:00", []), preference(2, "22:00", [])],
    });
  });

  it("希望日時ごとに、空いているメンターを名前の順に渡す。終了日時ちょうどは含めない", async () => {
    const schedule = await create();
    await schedule.put("C", [range("19:00", "22:00")]);
    await schedule.put("A", [range("19:00", "20:00")]);
    await schedule.put("B", [range("20:00", "21:00")]);
    await respond(schedule.id, "山田", 1000, [jst("19:00"), jst("20:00"), jst("21:00")]);

    // 選択中のメンター名に関係なく、すべてのメンターから求める
    for (const query of ["", "?mentor=A"]) {
      expect((await schedule.open(query)).props.responses).toMatchObject([
        {
          preferences: [
            preference(1, "19:00", ["A", "C"]),
            preference(2, "20:00", ["B", "C"]),
            preference(3, "21:00", ["C"]),
          ],
        },
      ]);
    }
  });

  it("回答のあとに空き枠が削除されたら、回答は残り、空いているメンターは0人になる", async () => {
    const schedule = await create();
    await schedule.put("A", [range("19:00", "20:00")]);
    await respond(schedule.id, "山田", 1000, [jst("19:00")]);
    await schedule.put("A", []);

    expect((await schedule.open()).props.responses).toMatchObject([
      { studentName: "山田", preferences: [preference(1, "19:00", [])] },
    ]);
  });

  it("ほかの日程調整の回答とメンターは含めない", async () => {
    const [mine, other] = [await create(), await create()];
    await mine.put("A", [range("19:00", "20:00")]);
    await other.put("B", [range("19:00", "20:00")]);
    await respond(mine.id, "山田", 1000, [jst("19:00")]);
    await respond(other.id, "佐藤", 2000, [jst("19:00")]);

    const found = (await mine.open()).props.responses;
    expect(found).toHaveLength(1);
    expect(found).toMatchObject([
      { studentName: "山田", preferences: [preference(1, "19:00", ["A"])] },
    ]);
  });

  it("その日程調整の Cookie がなければ、回答を渡さない", async () => {
    const [mine, other] = [await create(), await create()];
    await respond(mine.id, "受講生の名前", 1000, [jst("19:00")]);

    for (const cookie of ["", other.cookie]) {
      for (const res of [
        await send("GET", `${mine.path}?tab=responses`, undefined, cookie),
        await app.request(`${mine.path}?tab=responses`, { headers: { Cookie: cookie } }, env),
        await mine.put("A", [], cookie),
      ]) {
        const body = await res.text();
        expect(body).not.toContain("受講生の名前");
        expect(body).not.toContain("responses\":");
      }
    }
  });

  it("入力エラーで描き直すときも、回答を渡す", async () => {
    const schedule = await create();
    await schedule.put("A", [range("19:00", "20:00")]);
    await respond(schedule.id, "山田", 1000, [jst("19:00")]);
    const page = await (
      await schedule.put("A", [range("19:15", "20:00")])
    ).json<PageObject>();

    expect(page.props.errors).toHaveProperty("availabilities");
    expect(page.props.responses).toMatchObject([
      { studentName: "山田", preferences: [preference(1, "19:00", ["A"])] },
    ]);
  });

  it("?tab= と ?mentor= のついた URL は、そのまま返す", async () => {
    const schedule = await create();

    for (const query of ["?tab=responses", "?mentor=A&tab=responses", "?tab=unknown"]) {
      expect(await schedule.open(query)).toMatchObject({
        component: "Mentor",
        url: `${schedule.path}${query}`,
      });
    }
  });
});
