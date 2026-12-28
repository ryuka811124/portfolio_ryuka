/** Line drawings that explain each project. Silver is structure, ice is the thing being followed. */
export type FigureName = "record" | "scan" | "pipeline" | "day";

function Record() {
  const nodes = [["Customer", 90, 210], ["Booking", 245, 110], ["Invoice", 400, 210], ["Payment", 555, 110], ["Report", 710, 210]] as const;
  return (
    <>
      <path className="f-flow" d="M90 210C150 210 185 110 245 110S340 210 400 210S495 110 555 110S650 210 710 210" />
      <path className="f-thin" d="M710 210C700 330 130 340 90 210" strokeDasharray="2 7" />
      {nodes.map(([label, x, y], i) => (
        <g key={label}>
          <circle className="f-solid" cx={x} cy={y} r={i === 4 ? 34 : 26} />
          <circle className="f-dot" cx={x} cy={y} r="4" />
          <text x={x} y={y + (i % 2 ? -42 : 62)}>{label}</text>
        </g>
      ))}
    </>
  );
}

function Scan() {
  const flagged = new Set([27, 28, 61]);
  return (
    <>
      {Array.from({ length: 84 }, (_, i) => {
        const col = i % 14, row = Math.floor(i / 14), w = 18 + ((i * 37) % 23);
        return <rect key={i} className={flagged.has(i) ? "f-flag" : "f-cell"} x={64 + col * 49} y={66 + row * 36} width={w} height="7" rx="1" style={{ opacity: col < 9 ? 1 : 0.28 }} />;
      })}
      <path className="f-flow" d="M500 36V300" />
      <path className="f-thin" d="M64 322H736" />
      <text x="64" y="346" className="f-start">read</text>
      <text x="736" y="346" className="f-end">not yet read</text>
    </>
  );
}

function Pipeline() {
  const steps = ["Source API", "Raw", "Models", "Forecast"];
  return (
    <>
      {steps.map((s, i) => (
        <g key={s}>
          {Array.from({ length: 4 - i }, (_, k) => <rect key={k} className="f-solid" x={60 + i * 150} y={86 + k * 42 + i * 21} width="96" height="28" rx="2" />)}
          <text x={108 + i * 150} y="322">{s}</text>
        </g>
      ))}
      {[0, 1, 2].map((i) => <path key={i} className="f-thin" d={`M${160 + i * 150} 163H${206 + i * 150}`} />)}
      <path className="f-band" d="M606 163C650 150 690 104 748 78V216C690 200 650 178 606 163Z" />
      <path className="f-flow" d="M606 163C650 162 690 150 748 142" />
    </>
  );
}

function Day() {
  const x = (h: number) => 60 + (h / 48) * 680;
  return (
    <>
      {Array.from({ length: 49 }, (_, h) => <path key={h} className="f-thin" d={`M${x(h)} ${h % 12 ? 214 : 206}V222`} />)}
      <rect className="f-solid" x={x(0)} y="130" width="680" height="58" rx="2" />
      <rect className="f-fill" x={x(15)} y="130" width={x(19) - x(15)} height="58" />
      <rect className="f-fill" x={x(20)} y="130" width={x(24) - x(20) - 1.5} height="58" />
      <rect className="f-fill" x={x(24) + 1.5} y="130" width={x(27) - x(24)} height="58" />
      <path className="f-flow" d={`M${x(24)} 92V244`} />
      <text x={x(24)} y="76">midnight</text>
      <text x={x(21)} y="274" className="f-mid">8 h</text>
      <text x={x(25.6)} y="274" className="f-mid">3 h</text>
      <text x={x(0)} y="248" className="f-start">00:00</text>
      <text x={x(48)} y="248" className="f-end">24:00</text>
    </>
  );
}

const parts = { record: Record, scan: Scan, pipeline: Pipeline, day: Day };

export function Figure({ name, caption }: { name: FigureName; caption: string }) {
  const Drawing = parts[name];
  return (
    <svg className="figure" viewBox="0 0 800 370" role="img" aria-label={caption}>
      <Drawing />
    </svg>
  );
}
