import type { Schedule } from "#/domains/schedule/index";

export type AppEnv = { Bindings: Env };

/** 日程調整を引くミドルウェアを通ったあとの Env */
export type ScheduleEnv = AppEnv & { Variables: { schedule: Schedule } };
