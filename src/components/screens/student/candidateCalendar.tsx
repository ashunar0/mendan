import { useState } from "react";
import { WeekCalendar } from "#/components/shared/weekCalendar/index";
import { type Cell, toIndex } from "#/components/shared/weekGrid/grid";
import { formatDateTime } from "#/lib/formatDateTime";
import { cellToTime, COLS, ROWS, startOfWeek, timeToCell } from "#/lib/jstWeek";

type Props = {
  /** 候補日時。早い順で、1件以上 */
  candidates: number[];
  /** 選択中の希望日時。第1希望から順に並べる */
  preferences: number[];
  onToggle: (startsAt: number) => void;
};

const shape = { cols: COLS, rows: ROWS };

export function CandidateCalendar({ candidates, preferences, onToggle }: Props) {
  const now = Date.now();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(candidates[0]!));

  const toCells = (times: number[]) =>
    times.map((at) => timeToCell(weekStart, at)).filter((cell) => cell !== null);
  const candidateCells = toCells(candidates);
  const candidateSet = new Set(candidates);
  // 画面を開いたまま過ぎた日時は、候補日時に残っていても選択できない
  const isCandidate = (at: number) => candidateSet.has(at) && at >= now;
  /** 選択していなければ 0 */
  const rankOf = (cell: Cell) => preferences.indexOf(cellToTime(weekStart, cell)) + 1;

  return (
    <WeekCalendar
      label="候補日時"
      weekStart={weekStart}
      onWeekChange={setWeekStart}
      initialRow={
        candidateCells.length > 0 ? Math.min(...candidateCells.map(({ row }) => row)) : undefined
      }
      cellLabel={(cell) => {
        const rank = rankOf(cell);
        return `${formatDateTime(cellToTime(weekStart, cell))}${rank ? `、第${rank}希望` : ""}`;
      }}
      cellText={(cell) => {
        const rank = rankOf(cell);
        if (rank) return `第${rank}`;
        return isCandidate(cellToTime(weekStart, cell)) ? "○" : undefined;
      }}
      mode="single"
      selection={new Set(toCells(preferences).map((cell) => toIndex(cell, shape)))}
      // 選択したあとに候補日時でなくなった日時も、外せるようにする
      isSelectable={(cell) => rankOf(cell) > 0 || isCandidate(cellToTime(weekStart, cell))}
      onToggle={(cell) => onToggle(cellToTime(weekStart, cell))}
    />
  );
}
