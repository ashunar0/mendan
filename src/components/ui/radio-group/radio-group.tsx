"use client";

import {
  createContext,
  useContext,
  useId,
  type ChangeEvent,
  type ComponentProps,
} from "react";
import { FieldContext } from "../field-context";
import { undoToggle } from "../field-context/read-only";
import "./radio-group.css";

// 見た目は radio-group.css が素の <input type="radio"> に当てる。状態は :checked などの疑似クラスで見る。
// 1 つだけ選べることと矢印キーの移動は、同じ name の radio としてブラウザに任せる
type GroupContextValue = {
  name?: string;
  value?: string | null;
  defaultValue?: string;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  labelId?: string;
};

export const RadioGroupContext = createContext<GroupContextValue>({});
export const RadioItemContext = createContext<{
  value?: string;
  disabled?: boolean;
}>({});

export type RadioGroupRootProps = Omit<
  ComponentProps<"div">,
  "onChange" | "defaultValue"
> & {
  /** フォームで送る名前。省略すると自動で付ける */
  name?: string;
  /** 選択中の値。どれも選択していないときは null */
  value?: string | null;
  defaultValue?: string;
  /** 選択した radio の change イベント。値は event.target.value で読む */
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  invalid?: boolean;
  readOnly?: boolean;
  required?: boolean;
  orientation?: "horizontal" | "vertical";
};

/** Root の props を、中の radio に渡す値と、枠の要素に付ける属性に分ける。SegmentGroup と RatingGroup も使う */
export function useRadioGroupRoot({
  name,
  value,
  defaultValue,
  onChange,
  disabled,
  invalid,
  readOnly,
  required,
  orientation,
  ...props
}: RadioGroupRootProps) {
  const field = useContext(FieldContext);
  const id = useId();
  const labelId = `${id}-label`;
  const isInvalid = invalid ?? field?.invalid;
  const isRequired = required ?? field?.required;
  const isDisabled = disabled ?? field?.disabled;
  const isReadOnly = readOnly ?? field?.readOnly;
  const context: GroupContextValue = {
    name: name ?? id,
    value,
    defaultValue,
    onChange,
    disabled: isDisabled,
    readOnly: isReadOnly,
    required: isRequired,
    labelId,
  };
  const rootProps: ComponentProps<"div"> = {
    role: "radiogroup",
    "aria-orientation": orientation,
    "aria-disabled": isDisabled ? "true" : undefined,
    "aria-invalid": isInvalid ? "true" : undefined,
    "aria-readonly": isReadOnly ? "true" : undefined,
    "aria-required": isRequired ? "true" : undefined,
    // 中に Label があるかは描画の時点では分からないので、いつも指す。
    // 指した先が無い id は、ブラウザが無視する
    "aria-labelledby": props["aria-label"]
      ? undefined
      : [field?.labelId, labelId].filter(Boolean).join(" "),
    "aria-describedby": field?.describedBy,
    ...props,
  };
  return { context, rootProps };
}

export type RadioInputProps = Omit<
  ComponentProps<"input">,
  "type" | "size" | "name" | "value" | "checked" | "defaultChecked"
>;

/** Root と Item の値から、1 つの radio の props を作る。SegmentGroup と RatingGroup も使う */
export function useRadioInputProps({
  disabled,
  onClick,
  onChange,
  onKeyDown,
  ...props
}: RadioInputProps): ComponentProps<"input"> {
  const group = useContext(RadioGroupContext);
  const item = useContext(RadioItemContext);
  return {
    required: group.required,
    ...props,
    type: "radio",
    name: group.name,
    value: item.value,
    disabled: disabled || item.disabled || group.disabled,
    // 指定があるものだけを渡す（checked と defaultChecked の両方は渡せない）
    ...(group.value !== undefined
      ? { checked: group.value === item.value }
      : group.defaultValue !== undefined
        ? { defaultChecked: group.defaultValue === item.value }
        : {}),
    onKeyDown: (event) => {
      onKeyDown?.(event);
      // Firefox は、矢印キーで移った先の click を断ると、元の選択も外す
      if (group.readOnly && event.key.startsWith("Arrow"))
        event.preventDefault();
    },
    onClick: (event) => {
      onClick?.(event);
      if (group.readOnly) event.preventDefault();
    },
    onChange: (event) => {
      if (group.readOnly) return undoToggle(event);
      onChange?.(event);
      group.onChange?.(event);
    },
  };
}

function Root(props: RadioGroupRootProps) {
  const { context, rootProps } = useRadioGroupRoot(props);
  return (
    <RadioGroupContext.Provider value={context}>
      <div {...rootProps} data-scope="radio-group" data-part="root" />
    </RadioGroupContext.Provider>
  );
}

function Label(props: ComponentProps<"span">) {
  return (
    <span
      id={useContext(RadioGroupContext).labelId}
      {...props}
      data-scope="radio-group"
      data-part="label"
    />
  );
}

export type RadioItemProps = ComponentProps<"label"> & {
  value: string;
  disabled?: boolean;
};

// <label> なので、中の ItemControl と ItemText は id なしで結び付く
function Item({ value, disabled, ...props }: RadioItemProps) {
  return (
    <RadioItemContext.Provider value={{ value, disabled }}>
      <label {...props} data-scope="radio-group" data-part="item" />
    </RadioItemContext.Provider>
  );
}

function ItemControl(props: RadioInputProps) {
  return (
    <input
      {...useRadioInputProps(props)}
      data-scope="radio-group"
      data-part="item-control"
    />
  );
}

function ItemText(props: ComponentProps<"span">) {
  return <span {...props} data-scope="radio-group" data-part="item-text" />;
}

export const RadioGroup = {
  Root,
  Label,
  Item,
  ItemControl,
  ItemText,
};
