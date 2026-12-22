import type { ComponentProps } from "react";
// 入力欄の見た目は単体の Input と同じなので、CSS を共有する
import "../input/input.css";
import "./textarea.css";

// 見た目は input.css と textarea.css が当てる。ここは属性を出すだけ
export type TextareaProps = ComponentProps<"textarea"> & {
  emphasis?: "outline" | "subtle";
  /** 下線だけの形にする */
  flushed?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  invalid?: boolean;
};

function Textarea({
  emphasis,
  flushed,
  size,
  invalid,
  "aria-invalid": ariaInvalid,
  readOnly,
  ...props
}: TextareaProps) {
  return (
    <textarea
      aria-invalid={invalid ? "true" : ariaInvalid}
      data-emphasis={emphasis}
      data-flushed={flushed ? "" : undefined}
      data-size={size}
      {...props}
      // Hono JSX のサーバー側では、false を渡しても属性が出て、読み取り専用になる
      readOnly={readOnly || undefined}
      data-scope="textarea"
      data-part="root"
    />
  );
}

export { Textarea };
