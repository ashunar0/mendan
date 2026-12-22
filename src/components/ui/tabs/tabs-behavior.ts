// Tabs のキーボード操作と、Tab で止まる所。React にも Hono にも依存しない。選択中の値は持たず、setValue で頼む

/** 描き直しで変わるので、呼ぶたびに最新のものを渡す */
export type TabsConfig = {
  orientation: "horizontal" | "vertical";
  /** manual にすると、矢印キーではフォーカスだけを動かし、Enter か Space で選ぶ */
  activationMode: "automatic" | "manual";
  setValue: (value: string) => void;
};

// 進める向き。Home と End は別に扱う
const STEPS: Record<
  TabsConfig["orientation"],
  Partial<Record<string, number>>
> = {
  horizontal: { ArrowLeft: -1, ArrowRight: 1 },
  vertical: { ArrowUp: -1, ArrowDown: 1 },
};

/** role="tablist" の要素の keydown で呼ぶ。利用側が preventDefault していたら何もしない */
export function onTabsKeyDown(
  event: KeyboardEvent,
  list: HTMLElement,
  { orientation, activationMode, setValue }: TabsConfig,
) {
  // Alt + ← はブラウザの「戻る」
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey)
    return;
  const tabs = [
    ...list.querySelectorAll<HTMLElement>('[role="tab"]:not(:disabled)'),
  ];
  const current = tabs.findIndex((tab) => tab === event.target);
  if (current < 0) return;

  let next = STEPS[orientation][event.key];
  if (event.key === "Home") next = 0;
  else if (event.key === "End") next = tabs.length - 1;
  else if (next === undefined) return;
  else {
    const rtl =
      orientation === "horizontal" &&
      getComputedStyle(list).direction === "rtl";
    next = (current + (rtl ? -next : next) + tabs.length) % tabs.length;
  }

  event.preventDefault();
  const tab = tabs[next]!;
  tab.focus();
  const value = tab.dataset.value;
  if (activationMode === "automatic" && value !== undefined) setValue(value);
}

/**
 * Tab で止まるタブを、いつも 1 つにする。選択中のタブが無いか無効なら、先頭の押せるタブにする。
 * role="tablist" の要素に 1 回だけ呼ぶ。返す関数でやめる
 */
export function watchTabStop(list: HTMLElement) {
  const update = () => {
    const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
    const enabled = tabs.filter((tab) => !tab.matches(":disabled"));
    const stop =
      enabled.find((tab) => tab.ariaSelected === "true") ?? enabled[0];
    for (const tab of tabs) tab.tabIndex = tab === stop ? 0 : -1;
  };
  update();
  // タブが増減したとき、無効になったとき、選択が変わったとき
  const observer = new MutationObserver(update);
  observer.observe(list, {
    subtree: true,
    childList: true,
    attributeFilter: ["disabled", "aria-selected"],
  });
  return () => observer.disconnect();
}
