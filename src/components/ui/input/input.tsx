import type { ComponentProps } from "react";
import "./input.css";

// 見た目は input.css が当てる。ここは属性を出すだけ
export type InputProps = Omit<ComponentProps<"input">, "size"> & {
  emphasis?: "outline" | "subtle";
  /** 下線だけの形にする */
  flushed?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  invalid?: boolean;
};

function Input({
  emphasis,
  flushed,
  size,
  invalid,
  "aria-invalid": ariaInvalid,
  readOnly,
  ...props
}: InputProps) {
  return (
    <input
      aria-invalid={invalid ? "true" : ariaInvalid}
      data-emphasis={emphasis}
      data-flushed={flushed ? "" : undefined}
      data-size={size}
      {...props}
      // Hono JSX のサーバー側では、false を渡しても属性が出て、読み取り専用になる
      readOnly={readOnly || undefined}
      data-scope="input"
      data-part="root"
    />
  );
}

export { Input };
