import type { Mode } from "#/components/shared/weekGrid/controller";
import type { Cell, IsSelectable, Selection } from "#/components/shared/weekGrid/grid";
import { WeekGrid } from "#/components/shared/weekGrid/index";
import { Button } from "#/components/ui/button";
import {
  cellToTime,
  COLS,
  formatDate,
  formatMonthDay,
  formatRowTime,
  formatWeekday,
  ROWS,
  WEEK_DURATION,
} from "#/lib/jstWeek";

type Props = {
  label: string;
  /** 表示する週の、月曜 0:00 */
  weekStart: number;
  onWeekChange: (weekStart: number) => void;
  /** 週を表示したときに、いちばん上に表示する行 */
  initialRow?: number;
  cellLabel: (cell: Cell) => string;
  cellText?: (cell: Cell) => string | undefined;
  selection: Selection;
  isSelectable: IsSelectable;
} & Mode;

const rowLabels = Array.from({ length: ROWS }, (_, row) => (row % 2 ? "" : formatRowTime(row)));

/** 日本時間の1週間のカレンダー。「前の週」「次の週」で移動する */
export function WeekCalendar({ weekStart, onWeekChange, ...grid }: Props) {
  const days = Array.from({ length: COLS }, (_, col) => cellToTime(weekStart, { col, row: 0 }));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Button
          emphasis="outline"
          size="sm"
          onClick={() => onWeekChange(weekStart - WEEK_DURATION)}
        >
          前の週
        </Button>
        <p aria-live="polite" className="text-sm">
          {formatDate(days[0]!)}〜{formatDate(days[COLS - 1]!)}
        </p>
        <Button
          emphasis="outline"
          size="sm"
          onClick={() => onWeekChange(weekStart + WEEK_DURATION)}
        >
          次の週
        </Button>
      </div>
      <div className="h-[65dvh]">
        <WeekGrid
          {...grid}
          columns={days.map((day) => `${formatMonthDay(day)}\n${formatWeekday(day)}`)}
          rows={rowLabels}
        />
      </div>
    </div>
  );
}
