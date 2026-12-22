import { useState } from "react";
import { WeekCalendar } from "#/components/shared/weekCalendar/index";
import type { Cell } from "#/components/shared/weekGrid/grid";
import {
  cellToTime,
  formatMonthDay,
  formatRowTime,
  formatWeekday,
  startOfWeek,
} from "#/lib/jstWeek";
import { replaceWeek, selectionOfWeek } from "./weekSelection";

type Props = {
  /** 選択中の、30分ごとの開始日時 */
  times: ReadonlySet<number>;
  onChange: (times: Set<number>) => void;
};

export function AvailabilityCalendar({ times, onChange }: Props) {
  const now = Date.now();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(now));

  const cellLabel = (cell: Cell) => {
    const at = cellToTime(weekStart, cell);
    return `${formatMonthDay(at)}(${formatWeekday(at)}) ${formatRowTime(cell.row)}〜${formatRowTime(cell.row + 1)}`;
  };

  return (
    <WeekCalendar
      label="空き枠"
      weekStart={weekStart}
      onWeekChange={setWeekStart}
      cellLabel={cellLabel}
      mode="range"
      selection={selectionOfWeek(times, weekStart)}
      isSelectable={(cell) => cellToTime(weekStart, cell) >= now}
      onSelect={(selection) => onChange(replaceWeek(times, weekStart, selection))}
    />
  );
}
