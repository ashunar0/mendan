// 読み取り専用の checkbox と radio。React にも Hono にも依存しない。
// HTML の readonly はテキストの入力欄だけのものなので、click を preventDefault して変えさせない

/**
 * click を preventDefault した checkbox と radio の change で呼ぶ。
 * React は、断った click でも onChange を呼び、変わったあとの値を覚える。ここで戻しておかないと、
 * 読み取り専用をやめたあとの 1 回目の操作で onChange が呼ばれない
 */
export function undoToggle(event: { currentTarget: unknown }) {
  const input = event.currentTarget as HTMLInputElement;
  input.checked = !input.checked;
}
