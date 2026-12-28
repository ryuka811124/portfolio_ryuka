import type { Ref } from "react";

/** Fixed specks, so the server and the browser draw the same ones. x and y in %, size in px, times in s. */
const DUST = Array.from({ length: 30 }, (_, i) => {
  const f = (k: number) => { const v = Math.sin((i + 1) * k) * 43758.5453; return v - Math.floor(v); };
  const a = f(12.9898) * Math.PI * 2, d = 9 + 38 * Math.sqrt(f(78.233));
  return {
    left: `${(50 + Math.cos(a) * d).toFixed(2)}%`, top: `${(50 + Math.sin(a) * d * 0.8).toFixed(2)}%`,
    width: `${(1 + f(37.719) * 2).toFixed(2)}px`,
    animationDuration: `${(6 + f(4.581) * 7).toFixed(2)}s`, animationDelay: `${(-f(93.989) * 12).toFixed(2)}s`,
  };
});

/**
 * Scene 1. Markup only: the counter writes to the digits directly, so counting never re-renders React.
 * Dust and light are CSS transforms, which keep moving while the main thread builds the 3D scene.
 */
export function LoadingScreen({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="loader">
      <div className="loader-veil" />
      <div className="loader-light" aria-hidden="true" />
      <div className="loader-dust" aria-hidden="true">{DUST.map((s, i) => <i key={i} style={s} />)}</div>
      <div className="loader-count" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
        <span data-digit hidden aria-hidden="true">1</span>
        <span data-digit aria-hidden="true">0</span>
        <span data-digit aria-hidden="true">0</span>
        <span data-percent aria-hidden="true">%</span>
      </div>
      <svg width="0" height="0" aria-hidden="true">
        <filter id="loader-melt" x="-20%" y="-40%" width="140%" height="180%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="2" seed="8" />
          <feDisplacementMap in="SourceGraphic" scale="0" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </div>
  );
}
