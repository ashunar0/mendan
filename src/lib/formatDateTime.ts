const formatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "long",
  day: "numeric",
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});

/** UNIX 時間のミリ秒を「1月10日(日) 19:00」の形にする。実行環境のタイムゾーンに関係なく日本時間 */
export const formatDateTime = (time: number): string => formatter.format(time);
