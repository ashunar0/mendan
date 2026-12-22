import { cloneElement, isValidElement, type ComponentProps } from "react";
import { Slot } from "#/lib/slot";
// 処理中のくるくるの形は Spinner と同じなので、CSS を共有する
import "../spinner/spinner.css";
import "./button.css";

// 見た目は button.css が data-* 属性に当てる。ここは属性を出すだけ
export type ButtonTone =
  | "neutral"
  | "accent"
  | "success"
  | "danger"
  | "warning"
  | "info";
export type ButtonEmphasis =
  | "solid"
  | "subtle"
  | "outline"
  | "surface"
  | "ghost"
  | "plain";
export type ButtonSize = "xs" | "sm" | "md" | "lg" | "xl";

export type ButtonProps = ComponentProps<"button"> & {
  tone?: ButtonTone;
  emphasis?: ButtonEmphasis;
  size?: ButtonSize;
  /** 処理中。くるくるは CSS が描く。aria-disabled を付け、フォーカスを残したまま押せなくする */
  loading?: boolean;
  /** アイコンだけの正方形のボタン。名前は aria-label で渡す */
  icon?: boolean;
  /** 右上に点を出す（未読など）。hisui の CSS は描かない */
  indicator?: boolean;
  asChild?: boolean;
};

// 真偽の属性は、真なら空文字で付け、偽なら付けない
const flag = (value: boolean | undefined) => (value ? "" : undefined);

const block = (event: { preventDefault: () => void }) => event.preventDefault();
const blocking: object = { onClick: block };

function Button({
  tone,
  emphasis,
  size,
  loading = false,
  icon,
  indicator,
  asChild = false,
  disabled,
  type,
  onClick,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  // 処理中は disabled にしない（フォーカスを残す）。asChild で渡したリンクは disabled が効かない。
  // どちらも、Enter / Space での押下をここで止める
  const blocked = loading || (asChild && disabled);
  return (
    <Comp
      data-tone={tone}
      data-emphasis={emphasis}
      data-size={size}
      data-loading={flag(loading)}
      aria-busy={loading ? "true" : undefined}
      aria-disabled={blocked ? "true" : undefined}
      data-icon={flag(icon)}
      data-indicator={flag(indicator)}
      disabled={disabled}
      onClick={blocked ? block : onClick}
      {...(asChild ? {} : { type: type ?? "button" })}
      {...props}
      // Ark の Trigger などに asChild で渡すと、Ark の data-scope / data-part が props で来る。
      // 契約の部品として CSS が当たるよう、props より後ろに書いて契約の値を優先する
      data-scope="button"
      data-part="root"
    >
      {/* Slot は子の onClick を先に呼ぶので、押せないときは子の分も置き換える */}
      {asChild && blocked && isValidElement(children)
        ? cloneElement(children, blocking)
        : children}
    </Comp>
  );
}

export { Button };
