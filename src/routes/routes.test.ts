import { env } from "cloudflare:workers";
import type { PageObject } from "@hono/inertia";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { schedules } from "#/db/schema";
import app from "#/main";

const db = drizzle(env.DB);
const passphrase = "ひみつの合言葉です";
const validInput = { title: "初回面談", intervalMinutes: 60, passphrase };

/** Inertia のブラウザ側と同じ形で送る。Referer は届かないことがあるので付けない */
const send = (
  method: string,
  path: string,
  { body, cookie }: { body?: unknown; cookie?: string } = {},
) =>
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
    [{ passphrase: "　 " }, { passphrase: "合言葉を入力してください" }],
    [{ passphrase: "1234567" }, { passphrase: "合言葉は8文字以上で入力してください" }],
    // 前後の空白は数えない
    [{ passphrase: " 1234567　" }, { passphrase: "合言葉は8文字以上で入力してください" }],
    // 絵文字は、length では14になる
    [{ passphrase: "🍣".repeat(7) }, { passphrase: "合言葉は8文字以上で入力してください" }],
    // 濁点を分けた表記（NFD）は、正規化すると7文字になる
    [
      { passphrase: "がぎぐげござじ".normalize("NFD") },
      { passphrase: "合言葉は8文字以上で入力してください" },
    ],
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
      responses: [],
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
    await create({ passphrase: "別の日程調整の合言葉" });
    const res = await send("POST", `${path}/passphrase`, { body: { passphrase: "別の日程調整の合言葉" } });

    expect(res.headers.get("Set-Cookie")).toBeNull();
  });

  it("存在しないリンクは 404 の画面を返す", async () => {
    const res = await send("POST", "/m/unknown/passphrase", { body: { passphrase } });

    expect(res.status).toBe(404);
    expect(await pageOf(res)).toMatchObject({ component: "NotFound" });
  });
});

describe("合言葉の正規化", () => {
  it.each([
    ["8文字", "12345678", "12345678"],
    ["絵文字8文字", "🍣".repeat(8), "🍣".repeat(8)],
    ["絵文字100文字", "🍣".repeat(100), "🍣".repeat(100)],
    ["作成のときだけ前後に空白がある", " 　12345678　 ", "12345678"],
    ["照合のときだけ前後に空白がある", "12345678", " 　12345678　 "],
    ["照合のときだけ NFD", "がぎぐげござじず", "がぎぐげござじず".normalize("NFD")],
    ["作成のときだけ NFD", "がぎぐげござじず".normalize("NFD"), "がぎぐげござじず"],
  ])("%s でも、作成した合言葉と一致する", async (_, created, entered) => {
    const { path } = await create({ passphrase: created });
    const res = await send("POST", `${path}/passphrase`, { body: { passphrase: entered } });

    expect(res.headers.get("Location")).toBe(path);
  });

  it("途中の空白は除かない", async () => {
    const { path } = await create({ passphrase: "1234 5678" });
    const res = await send("POST", `${path}/passphrase`, { body: { passphrase: "12345678" } });

    expect(res.headers.get("Set-Cookie")).toBeNull();
  });

  it("最低文字数は照合では確かめず、短い合言葉も照合する", async () => {
    const { path } = await create();
    const res = await send("POST", `${path}/passphrase`, { body: { passphrase: "1" } });

    expect((await pageOf(res)).props.errors).toEqual({ passphrase: "合言葉が正しくありません" });
  });
});

describe("合言葉の試行回数の制限", () => {
  const limited = {
    component: "Passphrase",
    props: {
      errors: { passphrase: "試行回数の上限に達しました。1分ほど待ってから再度お試しください" },
    },
  };
  const enter = (path: string, entered: string) =>
    send("POST", `${path}/passphrase`, { body: { passphrase: entered } });
  const useUp = async (path: string) => {
    for (let i = 0; i < 10; i++) {
      expect((await pageOf(await enter(path, "違う合言葉"))).props.errors).toEqual({
        passphrase: "合言葉が正しくありません",
      });
    }
  };

  // 手元の Rate Limiting は毎分0秒に回数を戻す。テストの途中で戻らないように、残りが短ければ次の1分まで待つ
  beforeEach(async () => {
    const rest = 60_000 - (Date.now() % 60_000);
    if (rest < 10_000) await new Promise((resolve) => setTimeout(resolve, rest + 100));
  }, 15_000);
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("11回目は、正しい合言葉でも照合せず、Cookie を発行せずに画面を描き直す", async () => {
    const { path } = await create();
    const derive = vi.spyOn(crypto.subtle, "deriveBits");
    await useUp(path);
    expect(derive).toHaveBeenCalledTimes(10);
    const res = await enter(path, passphrase);

    expect(derive).toHaveBeenCalledTimes(10);
    expect(res.status).toBe(200);
    expect(res.headers.get("Set-Cookie")).toBeNull();
    expect(await pageOf(res)).toMatchObject({ ...limited, url: path });
  });

  it("別の日程調整と、Cookie を持つメンターには影響しない", async () => {
    const [mine, other] = [await create(), await create()];
    await useUp(mine.path);
    expect(await pageOf(await enter(mine.path, passphrase))).toMatchObject(limited);

    expect((await enter(other.path, passphrase)).headers.get("Location")).toBe(other.path);
    expect(await pageOf(await send("GET", mine.path, { cookie: mine.cookie }))).toMatchObject({
      component: "Mentor",
    });
    const saved = await send("PUT", `${mine.path}/availabilities`, {
      cookie: mine.cookie,
      body: { mentorName: "A", availabilities: [] },
    });
    expect(saved.status).toBe(303);
  });

  it("入力エラーは試行回数に数えない", async () => {
    const { path } = await create();
    for (let i = 0; i < 11; i++) await enter(path, "");

    expect((await enter(path, passphrase)).headers.get("Location")).toBe(path);
  });
});

describe("mentorSchedule", () => {
  it("存在しないリンクの更新は 404 を返す", async () => {
    const { cookie } = await create();
    const res = await send("PUT", "/m/unknown/availabilities", { cookie });

    expect(res.status).toBe(404);
  });
});
