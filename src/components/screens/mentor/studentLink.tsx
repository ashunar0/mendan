import { useRef, useState } from "react";
import { Button } from "#/components/ui/button";
import { Field } from "#/components/ui/field";

/** 受講生用のリンクの表示とコピー。クリップボードが使えなければ、URL を選択した状態にする */
export function StudentLink({ url }: { url: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  const copy = async () => {
    setResult(null);
    try {
      // https と localhost 以外では navigator.clipboard がなく、ここで例外になる
      await navigator.clipboard.writeText(url);
      setResult("copied");
    } catch {
      setResult("failed");
      input.current?.focus();
    }
  };

  return (
    <Field.Root>
      <Field.Label>受講生用のリンク</Field.Label>
      <div className="flex gap-2">
        <Field.Input
          ref={input}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
        />
        <Button emphasis="outline" className="shrink-0" onClick={copy}>
          コピー
        </Button>
      </div>
      <p role="status" className="text-sm">
        {result === "copied" && "コピーしました"}
        {result === "failed" && "コピーできませんでした。URL を選択してコピーしてください"}
      </p>
    </Field.Root>
  );
}
