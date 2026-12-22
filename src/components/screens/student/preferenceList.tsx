import { Button } from "#/components/ui/button";
import { formatDateTime } from "#/lib/formatDateTime";

type Props = {
  /** 選択中の希望日時。第1希望から順に並べる */
  preferences: number[];
  candidates: number[];
  onRemove: (startsAt: number) => void;
};

const ranks = [1, 2, 3];

export function PreferenceList({ preferences, candidates, onRemove }: Props) {
  return (
    <dl className="flex flex-col divide-y divide-border border-y border-border">
      {ranks.map((rank) => {
        const startsAt = preferences[rank - 1];
        return (
          <div key={rank} className="flex min-h-12 items-center gap-3">
            <dt className="shrink-0 text-sm">第{rank}希望</dt>
            {startsAt === undefined ? (
              <dd className="text-sm text-fg-muted">{rank === 1 ? "未選択" : "未選択（任意）"}</dd>
            ) : (
              <dd className="flex flex-1 items-center justify-between gap-3">
                <span>
                  {formatDateTime(startsAt)}
                  {!candidates.includes(startsAt) && (
                    <span className="block text-sm text-danger-fg">選択できない日時です</span>
                  )}
                </span>
                <Button
                  emphasis="outline"
                  size="sm"
                  className="shrink-0"
                  aria-label={`第${rank}希望を解除`}
                  onClick={() => onRemove(startsAt)}
                >
                  解除
                </Button>
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}
