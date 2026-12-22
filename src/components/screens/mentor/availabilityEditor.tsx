import { useEffect, useState } from "react";
import { Button } from "#/components/ui/button";
import { Heading } from "#/components/ui/heading";
import { AvailabilityCalendar } from "./availabilityCalendar";
import { MentorNameField } from "./mentorNameField";
import { isSame, type TimeRange, toCellTimes, toRanges } from "./weekSelection";

/** expired は、Cookie の有効期限が切れて 403 になったとき */
export type Failure = "expired" | "other";

export type AvailabilityEditorProps = {
  mentorNames: string[];
  /** 選択中のメンター名。未選択なら null */
  mentorName: string | null;
  /** 選択中のメンター名の、保存済みの空き枠 */
  saved: TimeRange[];
  /** 保存していない変更を含む空き枠。変更がなければ null */
  draft: TimeRange[] | null;
  errors: Partial<Record<string, string>>;
  failure: Failure | null;
  submitting: boolean;
  /** 直前の保存が成功したか */
  succeeded: boolean;
  /** 合言葉を入力する画面の URL */
  passphraseUrl: string;
  onChange: (draft: TimeRange[] | null) => void;
  onSave: () => void;
  onSelectMentor: (mentorName: string) => void;
};

export function AvailabilityEditor(props: AvailabilityEditorProps) {
  const { mentorNames, mentorName, saved, draft, errors, failure } = props;
  const changed = draft !== null;
  /** 変更を破棄するか確認中の、切り替え先のメンター名 */
  const [pendingName, setPendingName] = useState<string | null>(null);

  // 再読み込みやタブを閉じる操作は画面の中で止められないので、ブラウザの確認を出す
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const selectMentor = (name: string) => {
    if (name === mentorName) return setPendingName(null);
    if (changed) setPendingName(name);
    else props.onSelectMentor(name);
  };

  return (
    <section className="flex flex-col gap-4">
      <Heading as="h2" size="lg">
        空き枠
      </Heading>
      <MentorNameField
        mentorNames={mentorNames}
        mentorName={mentorName}
        error={errors.mentorName}
        onSelect={selectMentor}
      />
      {changed && pendingName !== null && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-md border border-warning-border bg-warning-subtle p-3"
        >
          <p className="text-sm wrap-anywhere">
            保存していない変更があります。変更を破棄して「{pendingName}」に切り替えますか？
          </p>
          <div className="flex gap-2">
            <Button size="sm" tone="danger" onClick={() => props.onSelectMentor(pendingName)}>
              破棄して切り替え
            </Button>
            <Button size="sm" emphasis="outline" onClick={() => setPendingName(null)}>
              キャンセル
            </Button>
          </div>
        </div>
      )}
      {mentorName !== null && (
        <>
          <AvailabilityCalendar
            times={toCellTimes(draft ?? saved)}
            onChange={(times) =>
              props.onChange(isSame(times, toCellTimes(saved)) ? null : toRanges(times))
            }
          />
          <div className="flex items-center gap-3">
            <Button disabled={!changed} loading={props.submitting} onClick={props.onSave}>
              保存
            </Button>
            <p role="status" className="text-sm">
              {changed ? "保存していない変更があります" : props.succeeded && "保存しました"}
            </p>
          </div>
        </>
      )}
      <div role="alert" className="text-sm text-danger-fg empty:hidden">
        {errors.availabilities && <p>{errors.availabilities}</p>}
        {failure === "other" && <p>エラーが発生しました。時間をおいて再度お試しください。</p>}
        {failure === "expired" && (
          <p>
            合言葉の有効期限が切れたため、保存できませんでした。
            <a className="underline" href={props.passphraseUrl} target="_blank" rel="noreferrer">
              合言葉を入力
            </a>
            してから、この画面で再度保存してください。
          </p>
        )}
      </div>
    </section>
  );
}
