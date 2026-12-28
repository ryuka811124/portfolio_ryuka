import type { ReactNode } from "react";
import { Scrim } from "@/components/ui/Text";

/** The opening screen of a case study, and of the page that isn't there. */
export function CaseHead({ as: Tag = "header", children }: { as?: "header" | "section"; children: ReactNode }) {
  return (
    <Tag data-shot="case" className="relative flex min-h-[92svh] flex-col items-start justify-end px-gutter pt-32 pb-[clamp(3rem,9vh,6rem)]">
      <Scrim shade="scrim-case" />
      {children}
    </Tag>
  );
}
