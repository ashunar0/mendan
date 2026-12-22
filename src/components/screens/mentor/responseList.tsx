import { Heading } from "#/components/ui/heading";
import type { Preference, SubmittedResponse } from "#/domains/schedule/index";
import { formatDateTime } from "#/lib/formatDateTime";

export type ResponseListProps = {
  /** 送信日時の新しい順 */
  responses: (Omit<SubmittedResponse, "preferences"> & {
    preferences: (Preference & { availableMentors: string[] })[];
  })[];
};

export function ResponseList({ responses }: ResponseListProps) {
  if (responses.length === 0) return <p>回答はまだありません</p>;

  return (
    <ul className="flex flex-col gap-8">
      {responses.map(({ id, studentName, submittedAt, preferences }) => (
        <li key={id} className="flex flex-col gap-2">
          <Heading as="h2" size="lg" className="wrap-anywhere">
            {studentName}
          </Heading>
          <p className="text-sm text-fg-muted">送信日時：{formatDateTime(submittedAt)}</p>
          <dl className="flex flex-col divide-y divide-border border-y border-border">
            {preferences.map(({ rank, startsAt, availableMentors }) => (
              <div key={rank} className="flex gap-3 py-3">
                <dt className="shrink-0 text-sm leading-6">第{rank}希望</dt>
                <dd className="min-w-0">
                  <p>{formatDateTime(startsAt)}</p>
                  <p className="text-sm wrap-anywhere">
                    空いているメンター：
                    {availableMentors.length > 0 ? availableMentors.join("、") : "なし"}
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
