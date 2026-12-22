import { fromBase64url, toBase64url } from "#/lib/base64url";

// timingSafeEqual は Workers の独自機能で、画面のために読み込む DOM の型には含まれない
declare global {
  interface SubtleCrypto {
    timingSafeEqual(a: ArrayBuffer | ArrayBufferView, b: ArrayBuffer | ArrayBufferView): boolean;
  }
}

const algorithm = "pbkdf2-sha256";

// Workers の PBKDF2 の上限。手元の workerd は上限を確認しないので、増やすと本番だけでエラーになる
const iterations = 100_000;

const derive = async (
  secret: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array> => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256),
  );
};

/** ハッシュを「方式$反復回数$ソルト$ハッシュ」の形で返す。反復回数を変えても、保存済みのハッシュを照合できる */
export const hashSecret = async (secret: string): Promise<string> => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(secret, salt, iterations);
  return [algorithm, iterations, toBase64url(salt), toBase64url(hash)].join("$");
};

export const verifySecret = async (secret: string, stored: string): Promise<boolean> => {
  const [storedAlgorithm, storedIterations, salt, hash] = stored.split("$");
  if (storedAlgorithm !== algorithm || !storedIterations || !salt || !hash) {
    throw new Error("ハッシュの形式が正しくありません");
  }
  const actual = await derive(secret, fromBase64url(salt), Number(storedIterations));
  return crypto.subtle.timingSafeEqual(actual, fromBase64url(hash));
};
