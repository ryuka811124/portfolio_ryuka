/**
 * Finds the ink of the counter on screen, so droplets can condense exactly where the digits stood.
 * `height` is the height of the drawing canvas, which on phones is taller than the visible page.
 * Returns `count` points as x, y pairs in clip space (-1..1).
 */
export function sampleInk(cells: Iterable<HTMLElement>, count: number, height: number): Float32Array {
  const out = new Float32Array(count * 2);
  const w = innerWidth, h = height;
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const c = canvas.getContext("2d", { willReadFrequently: true });
  if (!c) return out;
  c.fillStyle = "#fff";
  c.textAlign = "center";
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (const cell of cells) {
    const r = cell.getBoundingClientRect();
    if (!r.width) continue;
    const s = getComputedStyle(cell);
    c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const m = c.measureText(cell.textContent ?? "");
    const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
    c.fillText(cell.textContent ?? "", r.left + r.width / 2, r.top + (r.height - asc - desc) / 2 + asc);
    x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom);
  }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
  const iw = Math.min(w, Math.ceil(x1)) - x0, ih = Math.min(h, Math.ceil(y1)) - y0;
  if (iw < 1 || ih < 1) return out;
  const data = c.getImageData(x0, y0, iw, ih).data;
  const ink: number[] = [];
  for (let y = 0; y < ih; y += 2) for (let x = 0; x < iw; x += 2) if (data[(y * iw + x) * 4 + 3] > 140) ink.push(x, y);
  const points = ink.length / 2;
  if (!points) return out;
  for (let i = 0; i < count; i++) {
    const k = Math.floor(((i + Math.random()) / count) * points) * 2; // spread evenly over the ink
    out[i * 2] = ((x0 + ink[k]) / w) * 2 - 1;
    out[i * 2 + 1] = 1 - ((y0 + ink[k + 1]) / h) * 2;
  }
  return out;
}
