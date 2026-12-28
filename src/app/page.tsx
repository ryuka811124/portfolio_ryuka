import { CopyEmail, Reveal, WakeButton } from "@/components/Controls";
import { Figure } from "@/components/Figure";
import { FlowLink } from "@/components/Transition";
import { disciplines, principles, site } from "@/content/site";
import { findWork, work } from "@/content/work";

export default function Home() {
  return (
    <>
      <Reveal />
      <section className="hero" data-shot="hero" aria-labelledby="title">
        <h1 id="title" className="hero-title">RYUKA</h1>
        <div className="hero-foot">
          <p className="hero-tagline" data-rise>Where Technology<br />Takes Form.</p>
          <div className="hero-side" data-rise>
            <p>Systems, applications, automation and bots, designed and built as one body.</p>
            <div className="row"><a className="button" href="#work">See the work</a><WakeButton /></div>
          </div>
        </div>
      </section>

      <section id="philosophy" className="philosophy" data-shot="flank" aria-labelledby="philosophy-title">
        <h2 id="philosophy-title" className="statement" data-rise>Fluid enough to fit the problem. Strong enough to hold.</h2>
        <p className="lede" data-rise>
          RYUKA is the practice of one engineer. I take a system from its data model to the last detail of its interface,
          and I borrow from two things that never lose themselves in motion: water and the dragon.
        </p>
        <dl className="principles">
          {principles.map((p) => (
            <div key={p.element} data-rise>
              <dt><span>{p.element}</span>{p.title}</dt>
              <dd>{p.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="expertise" className="expertise" aria-labelledby="expertise-title">
        <div className="expertise-intro" data-shot="study">
          <h2 id="expertise-title" className="title" data-rise>Four disciplines, one&nbsp;body</h2>
          <ul className="index" data-rise>
            {disciplines.map((d) => <li key={d.id}><a href={`#${d.id}`} data-focus={d.id}><span>{d.title}</span><small>{d.anatomy}</small></a></li>)}
          </ul>
        </div>
        {disciplines.map((d) => {
          const project = findWork(d.project)!;
          return (
            <article key={d.id} id={d.id} className="discipline" data-shot={d.shot} data-topic={d.id} aria-labelledby={`${d.id}-title`}>
              <div className="discipline-body">
                <p className="anatomy" data-rise>{d.anatomy}</p>
                <h3 id={`${d.id}-title`} className="title" data-rise>{d.title}</h3>
                <p className="lede" data-rise>{d.text}</p>
                <ul className="builds" data-rise>{d.builds.map((b) => <li key={b}>{b}</li>)}</ul>
                <FlowLink className="link" data-focus={d.id} href={`/work/${project.slug}`} data-rise>See it in {project.title}</FlowLink>
              </div>
            </article>
          );
        })}
      </section>

      <section id="work" className="work" data-shot="work" aria-labelledby="work-title">
        <h2 id="work-title" className="statement" data-rise>Selected work</h2>
        <ol className="plates">
          {work.map((w) => (
            <li key={w.slug} data-rise>
              <FlowLink href={`/work/${w.slug}`} className="plate" data-solid data-focus={disciplines.find((d) => d.project === w.slug)?.id}>
                <div className="plate-text">
                  <h3>{w.title}</h3>
                  <p className="plate-kind">{w.kind}</p>
                  <p>{w.summary}</p>
                  <p className="plate-meta"><span>{w.discipline}</span><span>{w.status}</span></p>
                </div>
                <Figure name={w.figure} caption={w.figureCaption} />
              </FlowLink>
            </li>
          ))}
        </ol>
      </section>

      <section id="contact" className="contact" data-shot="ring" aria-labelledby="contact-title">
        <div className="contact-body">
          <h2 id="contact-title" className="statement" data-rise>Bring the problem. We’ll find its form.</h2>
          <p className="lede" data-rise>Write a few lines about what you need, who will use it and when. A rough idea is enough to start.</p>
          <p className="mail" data-rise><a href={`mailto:${site.email}`}>{site.email}</a></p>
          <div className="row" data-rise><a className="button" href={`mailto:${site.email}?subject=${encodeURIComponent("A project for RYUKA")}`}>Write an email</a><CopyEmail email={site.email} /></div>
        </div>
      </section>
    </>
  );
}
