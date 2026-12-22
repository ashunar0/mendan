import { env } from "cloudflare:workers";
import type { PageObject } from "@hono/inertia";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { inertia } from "@hono/inertia";
import { describe, expect, it } from "vitest";
import { schedules } from "#/db/schema";
import app from "#/main";
import type { ScheduleEnv } from "#/routes/env";
import { mentorSchedule, studentSchedule } from "#/routes/middleware";

const db = drizzle(env.DB);
const passphrase = "ひみつの合言葉";
const validInput = { title: "初回面談", intervalMinutes: 60, passphrase };

type Fetcher = Pick<typeof app, "request">;

/** Inertia のブラウザ側と同じ形で送る。Referer は届かないことがあるので付けない */
const send = (
  method: string,
  path: string,
  { body, cookie, to = app }: { body?: unknown; cookie?: string; to?: Fetcher } = {},
) =>
  to.request(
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

const pageOf = (res: Response) => res.json<PageObject>();

/** Set-Cookie から、ブラウザが送り返す「名前=値」だけを取り出す */
const cookieOf = (res: Response) => res.headers.get("Set-Cookie")!.split(";")[0]!;

const create = async (input: Partial<typeof validInput> = {}) => {
  const res = await send("POST", "/schedules", { body: { ...validInput, ...input } });
  const path = res.headers.get("Location")!;
  const row = await db
    .select()
    .from(schedules)
    .where(eq(schedules.mentorToken, path.replace("/m/", "")))
    .get();
  return { res, path, cookie: cookieOf(res), row: row! };
};

describe("API-01 GET /", () => {
  it("日程調整の作成の画面を返す", async () => {
    const res = await app.request("/", {}, env);

    expect(res.status).toBe(200);
    expect(await res.text()).toContain('"component":"NewSchedule"');
  });
});

describe("API-02 POST /schedules", () => {
  it("日程調整を保存し、メンターの画面にリダイレクトする", async () => {
    const before = Date.now();
    const { res, path, row } = await create({ title: " 初回面談 " });

    expect(res.status).toBe(302);
    expect(path).toBe(`/m/${row.mentorToken}`);
    expect(row).toMatchObject({ title: "初回面談", intervalMinutes: 60 });
    expect(row.createdAt).toBeGreaterThanOrEqual(before);
  });

  it("リンクの文字列は、128 ビットの base64url で、メンター用と受講生用で異なる", async () => {
    const { row } = await create();

    expect(row.mentorToken).toMatch(/^[\w-]{22}$/);
    expect(row.studentToken).toMatch(/^[\w-]{22}$/);
    expect(row.mentorToken).not.toBe(row.studentToken);
  });

  it("平文の合言葉を保存しない", async () => {
    const { row } = await create();

    expect(row.passphraseHash).toMatch(/^pbkdf2-sha256\$/);
    expect(JSON.stringify(row)).not.toContain(passphrase);
  });

  it("作成した人は、合言葉を入力せずにメンターの画面を開ける", async () => {
    const { path, cookie } = await create();

    expect(await pageOf(await send("GET", path, { cookie }))).toMatchObject({
      component: "Mentor",
      props: { title: "初回面談" },
    });
  });

  it("Cookie は HttpOnly、Secure、SameSite=Lax で、有効期限は30日、その日程調整のメンター用のパスに限る", async () => {
    const { res, path } = await create();
    const attributes = res.headers.get("Set-Cookie")!.split("; ").slice(1);

    expect(attributes.toSorted()).toEqual(
      ["HttpOnly", "Max-Age=2592000", `Path=${path}`, "SameSite=Lax", "Secure"].toSorted(),
    );
  });

  it("タイトルと合言葉は、100文字まで受け付ける", async () => {
    const title = "あ".repeat(100);
    const longPassphrase = "い".repeat(100);
    const { path, row } = await create({ title: ` ${title} `, passphrase: longPassphrase });
    const res = await send("POST", `${path}/passphrase`, { body: { passphrase: longPassphrase } });

    expect(row.title).toBe(title);
    expect(res.headers.get("Location")).toBe(path);
  });

  it.each([
    [{ title: "あ".repeat(101) }, { title: "タイトルは100文字以内で入力してください" }],
    [{ passphrase: "い".repeat(101) }, { passphrase: "合言葉は100文字以内で入力してください" }],
    [{ title: "" }, { title: "タイトルを入力してください" }],
    [{ title: "　 " }, { title: "タイトルを入力してください" }],
    [{ intervalMinutes: null }, { intervalMinutes: "間隔を選択してください" }],
    [{ intervalMinutes: 45 }, { intervalMinutes: "間隔を選択してください" }],
    [{ passphrase: "" }, { passphrase: "合言葉を入力してください" }],
    [
      { title: undefined, intervalMinutes: undefined, passphrase: undefined },
      {
        title: "タイトルを入力してください",
        intervalMinutes: "間隔を選択してください",
        passphrase: "合言葉を入力してください",
      },
    ],
  ])("入力エラー %j のとき、保存せずに / の画面を描き直す", async (input, errors) => {
    const count = await db.$count(schedules);
    const res = await send("POST", "/schedules", { body: { ...validInput, ...input } });

    expect(res.headers.get("Set-Cookie")).toBeNull();
    expect(await pageOf(res)).toMatchObject({
      component: "NewSchedule",
      props: { errors },
      url: "/",
    });
    expect(await db.$count(schedules)).toBe(count);
  });
});

describe("API-03 GET /m/:mentorToken", () => {
  it("Cookie がなければ、合言葉の入力の画面を返す", async () => {
    const { path, row } = await create();
    const page = await pageOf(await send("GET", path));

    expect(page).toMatchObject({ component: "Passphrase", url: path });
    // 合言葉のハッシュ、タイトル、受講生用のリンクは渡さない
    expect(page.props).toEqual({ mentorToken: row.mentorToken, errors: {} });
  });

  it("Cookie があれば、メンターの画面に必要なものだけを渡す", async () => {
    const { path, cookie, row } = await create();
    const page = await pageOf(await send("GET", path, { cookie }));

    expect(page.props).toEqual({
      title: "初回面談",
      mentorToken: row.mentorToken,
      studentToken: row.studentToken,
      mentorNames: [],
      mentorName: null,
      availabilities: [],
      errors: {},
    });
  });

  it("別の日程調整の Cookie では開けない", async () => {
    const [mine, other] = [await create(), await create()];

    expect(await pageOf(await send("GET", mine.path, { cookie: other.cookie }))).toMatchObject({
      component: "Passphrase",
    });
  });

  it("改ざんした Cookie では開けない", async () => {
    const [mine, other] = [await create(), await create()];
    const signature = decodeURIComponent(other.cookie).split(".")[1]!;
    const forged = [
      // 別の日程調整の署名のまま、ID だけを差し替える
      `mentor=${encodeURIComponent(`${mine.row.id}.${signature}`)}`,
      // 署名がない
      `mentor=${mine.row.id}`,
      `mentor=${mine.row.id}.`,
      "mentor=false",
    ];

    for (const cookie of forged) {
      expect(await pageOf(await send("GET", mine.path, { cookie }))).toMatchObject({
        component: "Passphrase",
      });
    }
  });

  it("存在しないリンクは 404 の画面を返す", async () => {
    const { row } = await create();

    for (const path of ["/m/unknown", `/m/${row.studentToken}`]) {
      const res = await send("GET", path);
      expect(res.status).toBe(404);
      expect(await pageOf(res)).toMatchObject({ component: "NotFound" });
    }
  });
});

describe("API-04 POST /m/:mentorToken/passphrase", () => {
  it("合言葉が合えば、Cookie を発行してメンターの画面にリダイレクトする", async () => {
    const { path } = await create();
    const res = await send("POST", `${path}/passphrase`, { body: { passphrase } });

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(path);
    expect(res.headers.get("Set-Cookie")).toContain("Max-Age=2592000;");
    expect(res.headers.get("Set-Cookie")).toContain(`Path=${path};`);
    expect(await pageOf(await send("GET", path, { cookie: cookieOf(res) }))).toMatchObject({
      component: "Mentor",
    });
  });

  it.each([
    ["違う合言葉", "合言葉が正しくありません"],
    ["", "合言葉を入力してください"],
  ])("合言葉が「%s」なら、Cookie を発行せずに /m/:mentorToken の画面を描き直す", async (wrong, message) => {
    const { path } = await create();
    const res = await send("POST", `${path}/passphrase`, { body: { passphrase: wrong } });

    expect(res.headers.get("Set-Cookie")).toBeNull();
    expect(await pageOf(res)).toMatchObject({
      component: "Passphrase",
      props: { errors: { passphrase: message } },
      url: path,
    });
  });

  it("別の日程調整の合言葉では開けない", async () => {
    const { path } = await create();
    await create({ passphrase: "別の合言葉" });
    const res = await send("POST", `${path}/passphrase`, { body: { passphrase: "別の合言葉" } });

    expect(res.headers.get("Set-Cookie")).toBeNull();
  });

  it("存在しないリンクは 404 の画面を返す", async () => {
    const res = await send("POST", "/m/unknown/passphrase", { body: { passphrase } });

    expect(res.status).toBe(404);
    expect(await pageOf(res)).toMatchObject({ component: "NotFound" });
  });
});

// 使う API はまだないので、ミドルウェアだけを付けたルートで確かめる
const guarded = new Hono<ScheduleEnv>()
  .use(inertia())
  .put("/m/:mentorToken/availabilities", mentorSchedule, (c) => c.text(c.get("schedule").id))
  .get("/s/:studentToken", studentSchedule, (c) => c.text(c.get("schedule").id));

describe("mentorSchedule", () => {
  it("更新は、その日程調整の Cookie がなければ 403 を返す", async () => {
    const [mine, other] = [await create(), await create()];
    const put = (cookie?: string) =>
      send("PUT", `${mine.path}/availabilities`, { cookie, to: guarded });

    expect((await put()).status).toBe(403);
    expect((await put(other.cookie)).status).toBe(403);

    const res = await put(mine.cookie);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(mine.row.id);
  });

  it("存在しないリンクの更新は 404 を返す", async () => {
    const { cookie } = await create();
    const res = await send("PUT", "/m/unknown/availabilities", { cookie, to: guarded });

    expect(res.status).toBe(404);
  });
});

describe("studentSchedule", () => {
  it("受講生用のリンクなら、Cookie なしで通す", async () => {
    const { row } = await create();
    const res = await send("GET", `/s/${row.studentToken}`, { to: guarded });

    expect(await res.text()).toBe(row.id);
  });

  it("存在しないリンクとメンター用のリンクは 404 を返す", async () => {
    const { row } = await create();

    for (const token of ["unknown", row.mentorToken]) {
      expect((await send("GET", `/s/${token}`, { to: guarded })).status).toBe(404);
    }
  });
});
