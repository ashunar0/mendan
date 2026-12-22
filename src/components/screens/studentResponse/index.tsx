import { Heading } from "#/components/ui/heading";
import type { Preference } from "#/domains/schedule/index";
import { formatDateTime } from "#/lib/formatDateTime";

type Props = { preferences: Preference[] };

/** 仮の画面 */
export function StudentResponse({ preferences }: Props) {
  return (
    <main className="mx-auto max-w-md p-4">
      <Heading as="h1">送信完了</Heading>
      <dl className="mt-6 flex flex-col gap-2">
        {preferences.map(({ rank, startsAt }) => (
          <div key={rank} className="flex gap-4">
            <dt>第{rank}希望</dt>
            <dd>{formatDateTime(startsAt)}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
