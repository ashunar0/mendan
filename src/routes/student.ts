import { drizzle } from "drizzle-orm/d1";
import { type Context, Hono } from "hono";
import { validator } from "hono/validator";
import { findAvailabilities, findPreferences, submitResponse } from "#/domains/schedule/index";
import { deriveCandidates, submitResponseInput } from "#/domains/schedule/rules";
import { fieldErrors } from "#/lib/fieldErrors";
import type { ScheduleEnv } from "#/routes/env";
import { renderNotFound, studentSchedule } from "#/routes/middleware";

/** 受講生に渡すのは、タイトル、受講生用のリンクの文字列、候補日時だけ。メンター名は渡さない（D-03） */
const renderStudent = async (c: Context<ScheduleEnv>, errors: Record<string, string>) => {
  const { id, title, intervalMinutes, studentToken } = c.get("schedule");
  const availabilities = await findAvailabilities(drizzle(c.env.DB), id);
  const candidates = deriveCandidates(availabilities, intervalMinutes, Date.now());
  return c.render("Student", { title, studentToken, candidates, errors }, { url: `/s/${studentToken}` });
};

export const studentRoutes = new Hono<ScheduleEnv>()
  // API-06
  .get("/:studentToken", studentSchedule, (c) => renderStudent(c, {}))
  // API-07
  .post(
    "/:studentToken/responses",
    studentSchedule,
    validator("json", (value, c: Context<ScheduleEnv>) => {
      const input = submitResponseInput.safeParse(value);
      return input.success ? input.data : renderStudent(c, fieldErrors(input.error));
    }),
    async (c) => {
      const schedule = c.get("schedule");
      const result = await submitResponse(
        drizzle(c.env.DB),
        schedule,
        c.req.valid("json"),
        Date.now(),
      );
      if (!result.ok) {
        return renderStudent(c, {
          preferences: "選択できない日時が含まれています。希望日時を選択し直してください",
        });
      }
      return c.redirect(`/s/${schedule.studentToken}/responses/${result.responseId}`);
    },
  )
  // API-08
  .get("/:studentToken/responses/:responseId", studentSchedule, async (c) => {
    const preferences = await findPreferences(
      drizzle(c.env.DB),
      c.get("schedule").id,
      c.req.param("responseId"),
    );
    return preferences ? c.render("StudentResponse", { preferences }) : renderNotFound(c);
  });
