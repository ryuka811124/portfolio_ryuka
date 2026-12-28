import type { ComponentProps } from "react";
import { FlowLink } from "@/components/Transition";

export const styles = {
  button:
    "relative isolate inline-flex min-h-13 items-center overflow-hidden rounded-drop bg-linear-to-b/srgb from-[#f4f9fb] to-[#b9c8d2] px-[1.9rem] py-[.4rem] font-medium text-void no-underline active:translate-y-px " +
    "before:absolute before:inset-0 before:-z-1 before:bg-linear-to-b/srgb before:from-[#dff4fe] before:to-[#7cc4e8] before:transition-[clip-path] before:duration-700 before:ease-flow before:[clip-path:circle(0_at_12%_100%)] hover:before:[clip-path:circle(150%_at_12%_100%)]",
  link: "inline-block py-[.55rem] text-white underline decoration-ice-deep decoration-1 underline-offset-[.45em] transition-colors duration-300 hover:text-ice hover:decoration-current",
  text: "inline-flex min-h-11 items-center gap-[.7rem] text-silver transition-colors duration-300 hover:text-white",
} as const;

type Props = Omit<ComponentProps<"a">, "ref"> & { href: string; variant?: "button" | "link" };

/** Every call to action. Internal pages travel under water, other sites open in a new tab and say so. */
export function Action({ href, variant = "button", className = "", children, ...rest }: Props) {
  const all = { ...rest, className: `${styles[variant]} ${className}`, ...(variant === "button" ? { "data-button": "" } : {}) };
  if (href.startsWith("/")) return <FlowLink href={href} {...all}>{children}</FlowLink>;
  if (/^https?:/.test(href)) return <a href={href} target="_blank" rel="noopener noreferrer" {...all}>{children}<span className="sr-only"> (opens in a new tab)</span></a>;
  return <a href={href} {...all}>{children}</a>;
}

export function ActionRow({ as: Tag = "div", className = "", ...rest }: ComponentProps<"div"> & { as?: "div" | "p" }) {
  return <Tag className={`flex flex-wrap items-center gap-x-7 gap-y-4 ${className}`} {...(rest as object)} />;
}
