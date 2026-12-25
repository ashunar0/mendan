import { drizzle } from "drizzle-orm/d1";
import { type Context, Hono } from "hono";
import { validator } from "hono/validator";
import { z } from "zod";
import {
  findAvailabilities,
  findMentorAvailabilities,
  findMentorNames,
  findResponses,
  saveAvailabilities,
} from "#/domains/schedule/index";
import {
  findAvailableMentors,
  passphraseInput,
  saveAvailabilitiesInput,
} from "#/domains/schedule/rules";
import { fieldErrors } from "#/lib/fieldErrors";
import { verifySecret } from "#/lib/pbkdf2";
import type { ScheduleEnv } from "#/routes/env";
import { issueMentorCookie } from "#/routes/mentorCookie";
import { existingMentorSchedule, mentorSchedule } from "#/routes/middleware";

const renderPassphrase = (c: Context<ScheduleEnv>, errors: Record<string, string>) => {
  const { mentorToken } = c.get("schedule");
  return c.render("Passphrase", { mentorToken, errors }, { url: `/m/${mentorToken}` });
};

const mentorUrl = (mentorToken: string, mentorName: string | null) =>
  `/m/${mentorToken}${mentorName === null ? "" : `?mentor=${encodeURIComponent(mentorName)}`}`;

/** 選択中のメンター名がなければ、mentorName は null。url を省くと、開いた URL のままになる（GET のとき） */
const renderMentor = async (
  c: Context<ScheduleEnv>,
  mentorName: string | null,
  errors: Record<string, string>,
  url?: string,
) => {
  const { id, title, mentorToken, studentToken } = c.get("schedule");
  const db = drizzle(c.env.DB);
  const [mentorNames, availabilities, allAvailabilities, submitted] = await Promise.all([
    findMentorNames(db, id),
    mentorName === null ? [] : findMentorAvailabilities(db, id, mentorName),
    findAvailabilities(db, id),
    findResponses(db, id),
  ]);
  const responses = submitted.map((response) => ({
    ...response,
    preferences: response.preferences.map((preference) => ({
      ...preference,
      availableMentors: findAvailableMentors(allAvailabilities, preference.startsAt).toSorted(),
    })),
  }));
  return c.render(
    "Mentor",
    {
      title,
      mentorToken,
      studentToken,
      mentorNames,
      mentorName,
      availabilities,
      responses,
      errors,
    },
    { url },
  );
};

export const mentorRoutes = new Hono<ScheduleEnv>()
  // API-03
  .get("/:mentorToken", mentorSchedule, (c) =>
    renderMentor(c, c.req.query("mentor")?.trim() || null, {}),
  )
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
      const { success } = await c.env.PASSPHRASE_RATE_LIMITER.limit({ key: schedule.id });
      if (!success) {
        return renderPassphrase(c, {
          passphrase: "試行回数の上限に達しました。1分ほど待ってから再度お試しください",
        });
      }
      if (!(await verifySecret(c.req.valid("json").passphrase, schedule.passphraseHash))) {
        return renderPassphrase(c, { passphrase: "合言葉が正しくありません" });
      }
      await issueMentorCookie(c, schedule);
      return c.redirect(`/m/${schedule.mentorToken}`);
    },
  )
  // API-05
  .put(
    "/:mentorToken/availabilities",
    mentorSchedule,
    validator("json", (value, c: Context<ScheduleEnv>) => {
      const input = saveAvailabilitiesInput.safeParse(value);
      if (input.success) return input.data;
      // 長すぎる名前でも選択中のままにして、編集中の空き枠とエラーを画面に残す
      const name = z.string().trim().min(1).safeParse(value?.mentorName).data ?? null;
      return renderMentor(
        c,
        name,
        fieldErrors(input.error),
        mentorUrl(c.get("schedule").mentorToken, name),
      );
    }),
    async (c) => {
      const { id, mentorToken } = c.get("schedule");
      const input = c.req.valid("json");
      await saveAvailabilities(drizzle(c.env.DB), id, input);
      return c.redirect(mentorUrl(mentorToken, input.mentorName));
    },
  );
