import { describe, expect, it } from "vitest";
import { hashSecret, verifySecret } from "#/lib/pbkdf2";

describe("hashSecret / verifySecret", () => {
  it("同じ文字列だけが一致する", async () => {
    const stored = await hashSecret("ひみつの合言葉");

    expect(await verifySecret("ひみつの合言葉", stored)).toBe(true);
    expect(await verifySecret("ひみつの合言棄", stored)).toBe(false);
    expect(await verifySecret("", stored)).toBe(false);
  });

  it("ソルトが毎回変わるので、同じ文字列でもハッシュは異なる", async () => {
    expect(await hashSecret("secret")).not.toBe(await hashSecret("secret"));
  });

  it("Workers の上限の 100,000 回で計算し、方式・反復回数・ソルトをまとめて返す", async () => {
    // ソルト 16 バイト、ハッシュ 32 バイトの base64url
    expect(await hashSecret("secret")).toMatch(
      /^pbkdf2-sha256\$100000\$[\w-]{22}\$[\w-]{43}$/,
    );
  });

  it("保存した時点の反復回数で照合する", async () => {
    // Node.js の crypto.pbkdf2Sync("secret", Buffer.alloc(16, 1), 1000, 32, "sha256") の結果
    const stored = "pbkdf2-sha256$1000$AQEBAQEBAQEBAQEBAQEBAQ$s7RzcaFM0gAtckIM2WGUOaemaGE2BmTEtCO54HlYH1M";

    expect(await verifySecret("secret", stored)).toBe(true);
    expect(await verifySecret("other", stored)).toBe(false);
  });
});
