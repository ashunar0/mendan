"use client";

import { useContext, useId, type ComponentProps } from "react";
import {
  FieldContext,
  FieldsetDisabledContext,
  useFieldControlProps,
} from "../field-context";
import type { InputProps } from "../input";
import type { TextareaProps } from "../textarea";
// 入力欄の見た目は単体の Input / Textarea と同じなので、CSS を共有する
import "../input/input.css";
import "../textarea/textarea.css";
import "./field.css";

// 見た目は field.css と input.css が当てる。ここは id の結び付けと属性だけ。
// context と useId だけで組み、DOM を読まない（サーバー側の描画だけでも結び付くように）
type RootProps = Omit<ComponentProps<"div">, "id"> & {
  /** 入力欄の id。Label の for などもこれに合わせる。省略すると自動で付ける */
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  readOnly?: boolean;
};

// 真偽の属性は、真なら空文字で付け、偽なら付けない
const flag = (value: boolean | undefined) => (value ? "" : undefined);

function useField() {
  return useContext(FieldContext);
}

function Root({
  id,
  disabled,
  invalid,
  required,
  readOnly,
  ...props
}: RootProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const fieldsetDisabled = useContext(FieldsetDisabledContext);
  const isDisabled = disabled ?? fieldsetDisabled;
  const helperTextId = `${controlId}-helper-text`;
  const errorTextId = `${controlId}-error-text`;
  return (
    <FieldContext.Provider
      value={{
        controlId,
        labelId: `${controlId}-label`,
        helperTextId,
        errorTextId,
        // 中に HelperText があるかは描画の時点では分からないので、いつも指す。
        // 指した先が無い id は、ブラウザが無視する
        describedBy: invalid ? `${errorTextId} ${helperTextId}` : helperTextId,
        disabled: isDisabled,
        invalid,
        required,
        readOnly,
      }}
    >
      <div
        data-disabled={flag(isDisabled)}
        data-invalid={flag(invalid)}
        data-readonly={flag(readOnly)}
        {...props}
        data-scope="field"
        data-part="root"
      />
    </FieldContext.Provider>
  );
}

function Label({ onClick, ...props }: ComponentProps<"label">) {
  const field = useField();
  return (
    <label
      id={field?.labelId}
      htmlFor={field?.controlId}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        // Select のように、ボタンを操作する部品では、ラベルを押すとボタンも押されて開いてしまう。フォーカスだけを移す。
        // for の指す要素が無いとき（入力欄を置かない ColorPicker）は、このラベルを名前にしている要素を探す
        const { id, control: labelled } =
          event.currentTarget as HTMLLabelElement;
        const control =
          labelled ?? document.querySelector(`[aria-labelledby~="${id}"]`);
        if (!(control instanceof HTMLButtonElement)) return;
        event.preventDefault();
        control.focus();
      }}
      data-scope="field"
      data-part="label"
    />
  );
}

function HelperText(props: ComponentProps<"span">) {
  return (
    <span
      id={useField()?.helperTextId}
      {...props}
      data-scope="field"
      data-part="helper-text"
    />
  );
}

/** Root が invalid のときだけ表示する */
function ErrorText(props: ComponentProps<"span">) {
  const field = useField();
  if (!field?.invalid) return null;
  return (
    <span
      id={field.errorTextId}
      aria-live="polite"
      {...props}
      data-scope="field"
      data-part="error-text"
    />
  );
}

/** Root が required のときだけ表示する */
function RequiredIndicator({
  children = "*",
  ...props
}: ComponentProps<"span">) {
  if (!useField()?.required) return null;
  return (
    <span
      aria-hidden="true"
      {...props}
      data-scope="field"
      data-part="required-indicator"
    >
      {children}
    </span>
  );
}

// props も見た目も単体の Input と同じ
function Input({
  emphasis,
  flushed,
  size,
  invalid: invalidProp,
  ...rest
}: InputProps) {
  const fieldReadOnly = useField()?.readOnly;
  const {
    invalid,
    "aria-invalid": ariaInvalid,
    ...props
  } = useFieldControlProps({ invalid: invalidProp, ...rest });
  return (
    <input
      aria-invalid={invalid ? "true" : ariaInvalid}
      data-emphasis={emphasis}
      data-flushed={flag(flushed)}
      data-size={size}
      {...props}
      readOnly={(props.readOnly ?? fieldReadOnly) || undefined}
      data-scope="field"
      data-part="input"
    />
  );
}

// props も見た目も単体の Textarea と同じ
function Textarea({
  emphasis,
  flushed,
  size,
  invalid: invalidProp,
  ...rest
}: TextareaProps) {
  const fieldReadOnly = useField()?.readOnly;
  const {
    invalid,
    "aria-invalid": ariaInvalid,
    ...props
  } = useFieldControlProps({ invalid: invalidProp, ...rest });
  return (
    <textarea
      aria-invalid={invalid ? "true" : ariaInvalid}
      data-emphasis={emphasis}
      data-flushed={flag(flushed)}
      data-size={size}
      {...props}
      readOnly={(props.readOnly ?? fieldReadOnly) || undefined}
      data-scope="field"
      data-part="textarea"
    />
  );
}

// emphasis などは単体の Input と同じ
type SelectProps = Omit<ComponentProps<"select">, "size"> &
  Pick<InputProps, "emphasis" | "flushed" | "size" | "invalid">;

// 矢印は、select の ::after が使えないので外側の枠に描く
function Select({
  emphasis,
  flushed,
  size,
  invalid: invalidProp,
  ...rest
}: SelectProps) {
  const {
    invalid,
    "aria-invalid": ariaInvalid,
    ...props
  } = useFieldControlProps({ invalid: invalidProp, ...rest });
  return (
    <div data-scope="field" data-part="select-control">
      <select
        aria-invalid={invalid ? "true" : ariaInvalid}
        data-emphasis={emphasis}
        data-flushed={flag(flushed)}
        data-size={size}
        {...props}
        data-scope="field"
        data-part="select"
      />
    </div>
  );
}

export const Field = {
  Root,
  Label,
  HelperText,
  ErrorText,
  RequiredIndicator,
  Input,
  Textarea,
  Select,
};
