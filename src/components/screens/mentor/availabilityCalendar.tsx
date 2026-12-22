import { useState } from "react";
import { WeekGrid } from "#/components/shared/weekGrid/index";
import type { Cell } from "#/components/shared/weekGrid/grid";
import { Button } from "#/components/ui/button";
import {
  cellToTime,
  COLS,
  formatDate,
  formatMonthDay,
  formatRowTime,
  formatWeekday,
  ROWS,
  startOfWeek,
  WEEK_DURATION,
} from "#/lib/jstWeek";
import { replaceWeek, selectionOfWeek } from "./weekSelection";

type Props = {
  /** 選択中の、30分ごとの開始日時 */
  times: ReadonlySet<number>;
  onChange: (times: Set<number>) => void;
};

const rowLabels = Array.from({ length: ROWS }, (_, row) => (row % 2 ? "" : formatRowTime(row)));

export function AvailabilityCalendar({ times, onChange }: Props) {
  const now = Date.now();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(now));

  const days = Array.from({ length: COLS }, (_, col) => cellToTime(weekStart, { col, row: 0 }));
  const cellLabel = ({ col, row }: Cell) =>
    `${formatMonthDay(days[col]!)}(${formatWeekday(days[col]!)}) ${formatRowTime(row)}〜${formatRowTime(row + 1)}`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Button
          emphasis="outline"
          size="sm"
          onClick={() => setWeekStart(weekStart - WEEK_DURATION)}
        >
          前の週
        </Button>
        <p aria-live="polite" className="text-sm">
          {formatDate(days[0]!)}〜{formatDate(days[COLS - 1]!)}
        </p>
        <Button
          emphasis="outline"
          size="sm"
          onClick={() => setWeekStart(weekStart + WEEK_DURATION)}
        >
          次の週
        </Button>
      </div>
      <div className="h-[65dvh]">
        <WeekGrid
          label="空き枠"
          columns={days.map((day) => `${formatMonthDay(day)}\n${formatWeekday(day)}`)}
          rows={rowLabels}
          cellLabel={cellLabel}
          mode="range"
          selection={selectionOfWeek(times, weekStart)}
          isSelectable={(cell) => cellToTime(weekStart, cell) >= now}
          onSelect={(selection) => onChange(replaceWeek(times, weekStart, selection))}
        />
      </div>
    </div>
  );
}
