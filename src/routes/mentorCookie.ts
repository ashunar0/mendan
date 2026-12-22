import type { Context } from "hono";
import { getSignedCookie, setSignedCookie } from "hono/cookie";
import type { AppEnv } from "#/routes/env";

const name = "mentor";

/** 有効期限（秒）。発行した時点から30日で、開くたびに延ばすことはしない */
const maxAge = 30 * 24 * 60 * 60;

type MentorSchedule = { id: string; mentorToken: string };

/** その日程調整のメンター用のパスだけに送られる、署名つきの Cookie を発行する */
export const issueMentorCookie = <E extends AppEnv>(
  c: Context<E>,
  { id, mentorToken }: MentorSchedule,
) =>
  setSignedCookie(c, name, id, c.env.COOKIE_SECRET, {
    path: `/m/${mentorToken}`,
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    maxAge,
  });

/** Path はブラウザが送る範囲を決めるだけなので、値がその日程調整のものかも確かめる */
export const hasMentorCookie = async <E extends AppEnv>(
  c: Context<E>,
  { id }: Pick<MentorSchedule, "id">,
): Promise<boolean> => (await getSignedCookie(c, c.env.COOKIE_SECRET, name)) === id;
