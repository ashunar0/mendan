import { Button } from "#/components/ui/button";
import { Field } from "#/components/ui/field";
import { Heading } from "#/components/ui/heading";
import type { SubmitResponseInput } from "#/domains/schedule/rules";
import { CandidateCalendar } from "./candidateCalendar";
import { PreferenceList } from "./preferenceList";

type Props = {
  title: string;
  /** 候補日時。早い順 */
  candidates: number[];
  values: SubmitResponseInput;
  errors: Partial<Record<keyof SubmitResponseInput, string>>;
  /** 上限まで選択済みで、直前にタップした日時を選択できなかったか */
  limitReached: boolean;
  /** 通信やサーバーのエラーで送信できなかったか */
  failed: boolean;
  submitting: boolean;
  onStudentNameChange: (studentName: string) => void;
  onToggle: (startsAt: number) => void;
  onSubmit: () => void;
};

export function Student(props: Props) {
  const { title, candidates, values, errors } = props;
  const { studentName, preferences } = values;

  return (
    <main className="mx-auto max-w-3xl p-4">
      <Heading as="h1" className="wrap-anywhere">
        {title}
      </Heading>
      <form
        className="mt-6 flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          props.onSubmit();
        }}
      >
        <section className="flex flex-col gap-3">
          <Heading as="h2" size="lg">
            希望日時
          </Heading>
          {candidates.length > 0 ? (
            <CandidateCalendar
              candidates={candidates}
              preferences={preferences}
              onToggle={props.onToggle}
            />
          ) : (
            <p>選択できる日時がありません</p>
          )}
          <div role="alert" className="text-sm text-danger-fg empty:hidden">
            {props.limitReached && (
              <p>希望日時は3件まで選択できます。変更する場合は、選択中の日時を解除してください。</p>
            )}
            {errors.preferences && <p>{errors.preferences}</p>}
          </div>
          {(candidates.length > 0 || preferences.length > 0) && (
            <PreferenceList
              preferences={preferences}
              candidates={candidates}
              onRemove={props.onToggle}
            />
          )}
        </section>
        <Field.Root invalid={Boolean(errors.studentName)}>
          <Field.Label>名前</Field.Label>
          <Field.Input
            autoComplete="name"
            value={studentName}
            onChange={(event) => props.onStudentNameChange(event.target.value)}
          />
          <Field.ErrorText>{errors.studentName}</Field.ErrorText>
        </Field.Root>
        <Button type="submit" disabled={candidates.length === 0} loading={props.submitting}>
          送信
        </Button>
        <div role="alert" className="text-sm text-danger-fg empty:hidden">
          {props.failed && <p>エラーが発生しました。時間をおいて再度お試しください。</p>}
        </div>
      </form>
    </main>
  );
}
