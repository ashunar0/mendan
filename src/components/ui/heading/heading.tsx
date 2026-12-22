import type { ComponentProps } from "react";
import "./heading.css";

// 見た目は heading.css が data-* 属性に当てる。ここは属性を出すだけ
type HeadingSize =
  | "xs"
  | "sm"
  | "md"
  | "lg"
  | "xl"
  | "2xl"
  | "3xl"
  | "4xl";

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

type HeadingProps = ComponentProps<"h3"> & {
  size?: HeadingSize;
  as?: HeadingTag;
};

function Heading({ size, as: Tag = "h2", ...props }: HeadingProps) {
  return (
    <Tag data-size={size} {...props} data-scope="heading" data-part="root" />
  );
}

export { Heading };
