"use client";

import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { onTabsKeyDown, watchTabStop, type TabsConfig } from "./tabs-behavior";
import "./tabs.css";

// 素の button と role で作る。見た目は tabs.css、キーボード操作は tabs-behavior.ts。
// ここは、選択中の値を持つことと、HTML を出すことだけをする
type Emphasis = "subtle" | "plain";

type TabsContextValue = TabsConfig & {
  id: string;
  value: string | undefined;
  emphasis?: Emphasis;
};

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs() {
  const context = useContext(TabsContext);
  if (!context) throw new Error("Tabs の部品は Tabs.Root の中に置く");
  return context;
}

// aria-controls などは空白で区切って複数の id を書くので、id に空白を入れない
const idPart = (value: string) =>
  value.replace(/\s/g, (space) => `_${space.charCodeAt(0)}_`);
const triggerId = (id: string, value: string) =>
  `${id}-trigger-${idPart(value)}`;
const contentId = (id: string, value: string) =>
  `${id}-content-${idPart(value)}`;

type RootProps = Omit<ComponentProps<"div">, "defaultValue"> &
  Partial<Pick<TabsConfig, "orientation" | "activationMode">> & {
    value?: string;
    defaultValue?: string;
    onValueChange?: (details: { value: string }) => void;
    emphasis?: Emphasis;
  };

function Root({
  value: valueProp,
  defaultValue,
  onValueChange,
  orientation = "horizontal",
  activationMode = "automatic",
  emphasis,
  ...props
}: RootProps) {
  const generatedId = useId();
  const [valueState, setValueState] = useState(defaultValue);
  const value = valueProp ?? valueState;
  const setValue = (next: string) => {
    if (next === value) return;
    setValueState(next);
    onValueChange?.({ value: next });
  };
  return (
    <TabsContext.Provider
      value={{
        id: props.id ?? generatedId,
        value,
        setValue,
        orientation,
        activationMode,
        emphasis,
      }}
    >
      <div {...props} data-scope="tabs" data-part="root" />
    </TabsContext.Provider>
  );
}

function List({ ref, onKeyDown, ...props }: ComponentProps<"div">) {
  const tabs = useTabs();
  const listRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (listRef.current) return watchTabStop(listRef.current);
  }, []);
  return (
    <div
      role="tablist"
      aria-orientation={tabs.orientation}
      data-emphasis={tabs.emphasis}
      {...props}
      ref={(node) => {
        listRef.current = node;
        if (typeof ref === "function") return ref(node);
        if (ref) ref.current = node;
      }}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(event);
        onTabsKeyDown(event.nativeEvent, event.currentTarget, tabs);
      }}
      data-scope="tabs"
      data-part="list"
    />
  );
}

/** 選択中のタブに重なる背景（plain では下線）。List の直下に置く */
function Indicator(props: ComponentProps<"div">) {
  return (
    <div
      data-emphasis={useTabs().emphasis}
      {...props}
      data-scope="tabs"
      data-part="indicator"
    />
  );
}

type TriggerProps = ComponentProps<"button"> & { value: string };

function Trigger({ value, onClick, ...props }: TriggerProps) {
  const { id, value: current, setValue } = useTabs();
  const selected = value === current;
  return (
    <button
      type="button"
      id={triggerId(id, value)}
      {...props}
      role="tab"
      aria-selected={selected ? "true" : "false"}
      // 選択中でない content は隠れていて、読み上げソフトが移れない
      aria-controls={selected ? contentId(id, value) : undefined}
      // Tab で止まるのは選択中のタブだけ。ほかへは矢印キーで移る。選択中のタブに止まれないときは watchTabStop が決める
      tabIndex={selected || current === undefined ? 0 : -1}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        // Safari はクリックしたボタンにフォーカスを置かないので、続けて矢印キーで移れない
        event.currentTarget.focus();
        setValue(value);
      }}
      data-value={value}
      data-scope="tabs"
      data-part="trigger"
    />
  );
}

type ContentProps = ComponentProps<"div"> & { value: string };

function Content({ value, ...props }: ContentProps) {
  const { id, value: current } = useTabs();
  return (
    <div
      tabIndex={0}
      aria-labelledby={triggerId(id, value)}
      {...props}
      id={contentId(id, value)}
      role="tabpanel"
      hidden={value !== current}
      data-scope="tabs"
      data-part="content"
    />
  );
}

/** 選択中の値を読む */
function Context({
  children,
}: {
  children: (
    context: Pick<TabsContextValue, "value" | "setValue">,
  ) => ReactNode;
}) {
  const { value, setValue } = useTabs();
  return children({ value, setValue });
}

export const Tabs = { Root, List, Indicator, Trigger, Content, Context };
