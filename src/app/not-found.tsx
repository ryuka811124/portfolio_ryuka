import { FlowLink } from "@/components/Transition";

export default function NotFound() {
  return (
    <section className="case-head" data-shot="case">
      <h1 className="statement">Nothing has taken form here</h1>
      <p className="lede">This page doesn’t exist, or it has moved.</p>
      <p className="row"><FlowLink className="button" href="/">Back to the start</FlowLink></p>
    </section>
  );
}
