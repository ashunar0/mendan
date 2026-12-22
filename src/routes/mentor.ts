import { type Context, Hono } from "hono";
import { validator } from "hono/validator";
import { passphraseInput } from "#/domains/schedule/rules";
import { fieldErrors } from "#/lib/fieldErrors";
import { verifySecret } from "#/lib/pbkdf2";
import type { ScheduleEnv } from "#/routes/env";
import { issueMentorCookie } from "#/routes/mentorCookie";
import { existingMentorSchedule, mentorSchedule } from "#/routes/middleware";

const renderPassphrase = (c: Context<ScheduleEnv>, errors: Record<string, string>) => {
  const { mentorToken } = c.get("schedule");
  return c.render("Passphrase", { mentorToken, errors }, { url: `/m/${mentorToken}` });
};

export const mentorRoutes = new Hono<ScheduleEnv>()
  // API-03
  .get("/:mentorToken", mentorSchedule, (c) => {
    const { title, studentToken } = c.get("schedule");
    return c.render("Mentor", { title, studentToken });
  })
  // API-04
  .post(
    "/:mentorToken/passphrase",
    existingMentorSchedule,
    validator("json", (value, c: Context<ScheduleEnv>) => {
      const input = passphraseInput.safeParse(value);
      return input.success ? input.data : renderPassphrase(c, fieldErrors(input.error));
    }),
    async (c) => {
      const schedule = c.get("schedule");
      if (!(await verifySecret(c.req.valid("json").passphrase, schedule.passphraseHash))) {
        return renderPassphrase(c, { passphrase: "合言葉が正しくありません" });
      }
      await issueMentorCookie(c, schedule);
      return c.redirect(`/m/${schedule.mentorToken}`);
    },
  );
