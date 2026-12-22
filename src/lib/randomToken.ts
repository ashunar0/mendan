import { toBase64url } from "#/lib/base64url";

/** 推測できない文字列。128 ビットの乱数を base64url にしたもの（22文字） */
export const randomToken = (): string => toBase64url(crypto.getRandomValues(new Uint8Array(16)));
