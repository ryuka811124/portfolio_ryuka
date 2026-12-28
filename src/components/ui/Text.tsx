import type { ComponentProps, ElementType } from "react";

const SIZES = {
  statement: "font-display text-statement text-white",
  title: "font-display text-title text-white",
  heading: "font-display text-heading text-white",
} as const;

/** A heading in the display face. `as` sets its level in the document, `size` how it looks. */
export function Heading<T extends ElementType = "h2">({ as, size = "title", className = "", ...rest }: { as?: T; size?: keyof typeof SIZES } & Omit<ComponentProps<T>, "as" | "size">) {
  const Tag: ElementType = as ?? "h2";
  return <Tag className={`${SIZES[size]} ${className}`} {...rest} />;
}

export function Lede({ measure = "max-w-[36em]", className = "", ...rest }: ComponentProps<"p"> & { measure?: string }) {
  return <p className={`text-lede ${measure} ${className}`} {...rest} />;
}

/** Shades the dragon behind text. `shade` is one of the scrim-* utilities. */
export function Scrim({ shade }: { shade: string }) {
  return <div aria-hidden="true" className={`pointer-events-none absolute -z-1 ${shade}`} />;
}
