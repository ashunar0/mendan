// フォームのリセットを、状態を持つ入力の部品に伝える。React にも Hono にも依存しない

type Entry = { inputId: string; reset: () => void };
const entries = new Set<Entry>();

// 呼ぶ相手を先に決めてから、続けて呼ぶ。1 つずつ document で待つと、1 つ目の reset で描き直されたときに、
// 残りの部品の登録が入れ替わり、呼ばれなくなる
function onReset(event: Event) {
  if (event.defaultPrevented) return;
  const targets = [...entries].filter(({ inputId }) => {
    const input = document.getElementById(inputId) as HTMLInputElement | null;
    return input?.form && input.form === event.target;
  });
  for (const { reset } of targets) reset();
}

/**
 * inputId の入力欄が入っているフォームがリセットされたら reset を呼ぶ。返り値は後片付け。
 * ブラウザが入力欄を戻す前に呼ぶ。form 属性の変更や入力欄の作り直しに付いていけるよう、document で待つ
 */
export function onFormReset(inputId: string, reset: () => void) {
  const entry = { inputId, reset };
  entries.add(entry);
  // 同じ関数なので、何度呼んでも 1 つしか付かない
  document.addEventListener("reset", onReset);
  return () => {
    entries.delete(entry);
    if (entries.size === 0) document.removeEventListener("reset", onReset);
  };
}
