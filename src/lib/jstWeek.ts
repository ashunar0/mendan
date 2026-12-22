// 日本時間の週と、30分ごとのセルの変換。
// 日本時間には夏時間がないので、UTC に9時間を足して計算する。ブラウザのタイムゾーンは使わない

/** 週の表の中の位置。col は月曜を0とする曜日、row は FIRST_HOUR から数えた30分ごとの番号 */
export type WeekCell = { col: number; row: number };

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const JST_OFFSET = 9 * HOUR;

/** 1つのセルの長さ（ミリ秒） */
export const CELL_DURATION = 30 * MINUTE;
export const WEEK_DURATION = 7 * DAY;

// カレンダーに表示する時間帯
const FIRST_HOUR = 8;
const LAST_HOUR = 24;
export const COLS = 7;
export const ROWS = ((LAST_HOUR - FIRST_HOUR) * HOUR) / CELL_DURATION;

const WEEKDAYS = ["月", "火", "水", "木", "金", "土", "日"];

/** その日時を含む週の、月曜 0:00 */
export const startOfWeek = (at: number): number => {
  const day = Math.floor((at + JST_OFFSET) / DAY);
  // 1970年1月1日は木曜
  const weekday = (((day + 3) % 7) + 7) % 7;
  return (day - weekday) * DAY - JST_OFFSET;
};

/** セルの開始日時 */
export const cellToTime = (weekStart: number, { col, row }: WeekCell): number =>
  weekStart + col * DAY + FIRST_HOUR * HOUR + row * CELL_DURATION;

/** その日時に始まるセル。表示する週と時間帯の外なら null */
export const timeToCell = (weekStart: number, at: number): WeekCell | null => {
  const col = Math.floor((at - weekStart) / DAY);
  const row = Math.floor((at - weekStart - col * DAY - FIRST_HOUR * HOUR) / CELL_DURATION);
  return col >= 0 && col < COLS && row >= 0 && row < ROWS ? { col, row } : null;
};

/** 日本時間の1日の、表示する時間帯に収まるか。24:00 ちょうどに終わるものは含め、日をまたぐものは含めない */
export const isWithinDisplayedHours = (startsAt: number, endsAt: number): boolean => {
  const midnight = Math.floor((startsAt + JST_OFFSET) / DAY) * DAY - JST_OFFSET;
  return startsAt >= midnight + FIRST_HOUR * HOUR && endsAt <= midnight + LAST_HOUR * HOUR;
};

/** 行の開始時刻。row が ROWS なら 24:00 */
export const formatRowTime = (row: number): string => {
  const minutes = FIRST_HOUR * 60 + (row * CELL_DURATION) / MINUTE;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
};

const jstDate = (at: number) => new Date(at + JST_OFFSET);

/** 例: 12/22 */
export const formatMonthDay = (at: number): string =>
  `${jstDate(at).getUTCMonth() + 1}/${jstDate(at).getUTCDate()}`;

/** 例: 2026/12/22 */
export const formatDate = (at: number): string =>
  `${jstDate(at).getUTCFullYear()}/${formatMonthDay(at)}`;

/** 例: 火 */
export const formatWeekday = (at: number): string => WEEKDAYS[(jstDate(at).getUTCDay() + 6) % 7]!;
