"use client";

import { createContext, useContext } from "react";

// Field.Root が中の入力欄に渡す値。Field 本体や CSS に依存せずに読めるよう、ここだけ分けている
export type FieldContextValue = {
  controlId?: string;
  labelId: string;
  helperTextId: string;
  errorTextId: string;
  /** 補足文とエラー文の id。aria-describedby に入れる */
  describedBy?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  readOnly?: boolean;
};

export const FieldContext = createContext<FieldContextValue | null>(null);

/** Fieldset.Root の disabled。中の Field.Root が受け継ぐ */
export const FieldsetDisabledContext = createContext<boolean | undefined>(
  undefined,
);

type ControlProps = {
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: unknown;
};

/**
 * 素の input / textarea / select に渡す props を作る。
 * 部品に直接渡した値を Field の値より優先する。Field の外では何も変えない
 */
export function useFieldControlProps<P extends ControlProps>(props: P): P {
  const field = useContext(FieldContext);
  if (!field) return props;
  // id を直接渡すと Label の for と合わなくなるので、名前だけは aria-labelledby で結び付ける
  const labelledBy =
    props.id && field.controlId && props.id !== field.controlId
      ? props["aria-label"]
        ? undefined
        : field.labelId
      : undefined;
  return {
    ...props,
    id: props.id ?? field.controlId,
    disabled: props.disabled ?? field.disabled,
    required: props.required ?? field.required,
    invalid:
      props.invalid ??
      (props["aria-invalid"] === undefined ? field.invalid : undefined),
    "aria-labelledby": props["aria-labelledby"] ?? labelledBy,
    "aria-describedby":
      [field.describedBy, props["aria-describedby"]].filter(Boolean).join(" ") ||
      undefined,
  };
}

type ArkRootProps = {
  ids?: object;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  readOnly?: boolean;
};

/**
 * Ark UI の部品の Root に渡す props を作る。Ark の Field がしていた受け渡しの代わり。
 * controlKey は、その部品の ids の中で、Field.Label が指す要素（実際に操作する要素）のキー。
 * フォームの送信用の、表示しない入力欄は指さない。ids で決められない部品では省略し、部品の側で id を付ける
 * omit には、その部品の Root が受け取らないもの（渡すと DOM に出てしまうもの）を書く
 */
export function useArkFieldProps<P extends ArkRootProps>(
  props: P,
  controlKey?: "input" | "trigger",
  omit?: "invalid" | "readOnly",
): P {
  const field = useContext(FieldContext);
  if (!field) return props;
  const state = {
    disabled: props.disabled ?? field.disabled,
    invalid: props.invalid ?? field.invalid,
    required: props.required ?? field.required,
    readOnly: props.readOnly ?? field.readOnly,
  };
  if (omit) delete state[omit];
  return {
    ...props,
    ...state,
    ids: {
      label: field.labelId,
      ...(controlKey && { [controlKey]: field.controlId }),
      ...props.ids,
    },
  };
}

/** Ark UI の部品の、実際に操作する要素に渡す aria-describedby */
export function useFieldDescribedBy(): string | undefined {
  return useContext(FieldContext)?.describedBy;
}
