import { drizzle } from "drizzle-orm/d1";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { findScheduleByMentorToken, findScheduleByStudentToken } from "#/domains/schedule/index";
import type { ScheduleEnv } from "#/routes/env";
import { hasMentorCookie } from "#/routes/mentorCookie";

export const renderNotFound = (c: Context) => {
  c.status(404);
  return c.render("NotFound");
};

/** メンター用のリンクの日程調整があれば通す。Cookie は確かめない */
export const existingMentorSchedule = createMiddleware<ScheduleEnv, "/:mentorToken">(
  async (c, next) => {
    const schedule = await findScheduleByMentorToken(
      drizzle(c.env.DB),
      c.req.param("mentorToken"),
    );
    if (!schedule) return renderNotFound(c);
    c.set("schedule", schedule);
    await next();
  },
);

/** メンター用のリンクの日程調整があり、その日程調整の Cookie が正しければ通す */
export const mentorSchedule = createMiddleware<ScheduleEnv, "/:mentorToken">((c, next) =>
  existingMentorSchedule(c, async () => {
    const schedule = c.get("schedule");
    if (await hasMentorCookie(c, schedule)) return next();
    c.res =
      c.req.method === "GET"
        ? await c.render("Passphrase", { mentorToken: schedule.mentorToken, errors: {} })
        : c.text("合言葉の入力が必要です", 403);
  }),
);

/** 受講生用のリンクの日程調整があれば通す */
export const studentSchedule = createMiddleware<ScheduleEnv, "/:studentToken">(async (c, next) => {
  const schedule = await findScheduleByStudentToken(
    drizzle(c.env.DB),
    c.req.param("studentToken"),
  );
  if (!schedule) return renderNotFound(c);
  c.set("schedule", schedule);
  await next();
});
