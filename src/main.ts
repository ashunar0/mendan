import { inertia } from "@hono/inertia";
import { Hono } from "hono";
import type { AppEnv } from "#/routes/env";
import { mentorRoutes } from "#/routes/mentor";
import { renderNotFound } from "#/routes/middleware";
import { schedulesRoutes } from "#/routes/schedules";
import { studentRoutes } from "#/routes/student";
import { rootView } from "./rootView";

const app = new Hono<AppEnv>()
  .use(inertia({ rootView }))
  .route("/", schedulesRoutes)
  .route("/m", mentorRoutes)
  .route("/s", studentRoutes)
  .all("*", renderNotFound);

export default app;
