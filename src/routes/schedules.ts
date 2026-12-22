import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { validator } from "hono/validator";
import { createSchedule } from "#/domains/schedule/index";
import { createScheduleInput } from "#/domains/schedule/rules";
import { fieldErrors } from "#/lib/fieldErrors";
import type { AppEnv } from "#/routes/env";
import { issueMentorCookie } from "#/routes/mentorCookie";

export const schedulesRoutes = new Hono<AppEnv>()
  // API-01
  .get("/", (c) => c.render("NewSchedule", { errors: {} as Record<string, string> }))
  // API-02
  .post(
    "/schedules",
    validator("json", (value, c) => {
      const input = createScheduleInput.safeParse(value);
      if (input.success) return input.data;
      return c.render("NewSchedule", { errors: fieldErrors(input.error) }, { url: "/" });
    }),
    async (c) => {
      const schedule = await createSchedule(drizzle(c.env.DB), c.req.valid("json"), Date.now());
      await issueMentorCookie(c, schedule);
      return c.redirect(`/m/${schedule.mentorToken}`);
    },
  );
