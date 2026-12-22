import type { DrizzleD1Database } from "drizzle-orm/d1";
import { hashSecret } from "#/lib/pbkdf2";
import { randomToken } from "#/lib/randomToken";
import { insertSchedule } from "../mutations";
import type { CreateScheduleInput } from "../rules";

export const createSchedule = async (
  db: DrizzleD1Database,
  { title, intervalMinutes, passphrase }: CreateScheduleInput,
  now: number,
): Promise<{ id: string; mentorToken: string }> => {
  const id = crypto.randomUUID();
  const mentorToken = randomToken();
  await insertSchedule(db, {
    id,
    title,
    intervalMinutes,
    passphraseHash: await hashSecret(passphrase),
    mentorToken,
    studentToken: randomToken(),
    createdAt: now,
  });
  return { id, mentorToken };
};
