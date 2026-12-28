import type { Metadata } from "next";
import { CaseHead } from "@/components/case/CaseHead";
import { Action } from "@/components/ui/Action";
import { Heading, Lede } from "@/components/ui/Text";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <CaseHead as="section">
      <Heading as="h1" size="statement" className="mt-12 max-w-[12em]">Nothing has taken form here</Heading>
      <Lede>This page doesn’t exist, or it has moved.</Lede>
      <p className="mt-8"><Action href="/">Back to the start</Action></p>
    </CaseHead>
  );
}
