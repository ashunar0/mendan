import { Heading } from "#/components/ui/heading";
import type { Preference } from "#/domains/schedule/index";
import { formatDateTime } from "#/lib/formatDateTime";

type Props = { preferences: Preference[] };

export function StudentResponse({ preferences }: Props) {
  return (
    <main className="mx-auto max-w-md p-4">
      <Heading as="h1">送信完了</Heading>
      <dl className="mt-6 flex flex-col divide-y divide-border border-y border-border">
        {preferences.map(({ rank, startsAt }) => (
          <div key={rank} className="flex min-h-12 items-center gap-3">
            <dt className="shrink-0 text-sm">第{rank}希望</dt>
            <dd>{formatDateTime(startsAt)}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
