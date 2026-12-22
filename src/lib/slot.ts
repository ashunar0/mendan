import {
  Children,
  cloneElement,
  isValidElement,
  type ReactNode,
} from "react";

type SlotProps = {
  children?: ReactNode;
  className?: string;
  [key: string]: unknown;
};

export function Slot({ children, ...slotProps }: SlotProps) {
  if (!isValidElement<Record<string, unknown>>(children)) {
    return null;
  }
  const child = Children.only(children);
  return cloneElement(child, mergeProps(slotProps, child.props ?? {}));
}

function mergeProps(
  slot: Record<string, unknown>,
  child: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...slot };
  for (const [key, value] of Object.entries(child)) {
    if (key === "className") {
      merged.className =
        [slot.className, value].filter(Boolean).join(" ") || undefined;
    } else if (
      key.startsWith("on") &&
      typeof value === "function" &&
      typeof slot[key] === "function"
    ) {
      const slotHandler = slot[key] as (...args: unknown[]) => unknown;
      const childHandler = value as (...args: unknown[]) => unknown;
      // 子のものを先に呼ぶ。利用側が preventDefault したら、部品は動作しない
      merged[key] = (...args: unknown[]) => {
        childHandler(...args);
        slotHandler(...args);
      };
    } else if (value !== undefined) {
      merged[key] = value;
    }
  }
  // undefined を渡すと、受け取った props を自分の className の後ろに広げる部品で、className が消える
  if (merged.className === undefined) delete merged.className;
  return merged;
}
