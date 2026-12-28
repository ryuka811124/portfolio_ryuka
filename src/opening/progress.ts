import { WEIGHTS } from "./config";

export type Asset = keyof typeof WEIGHTS;

/** Combines the critical assets into one number that only ever rises. */
export class LoadProgress {
  private parts = Object.fromEntries(Object.keys(WEIGHTS).map((k) => [k, 0])) as Record<Asset, number>;

  constructor(private onChange: (total: number) => void) {}

  set(asset: Asset, fraction: number) {
    const next = Math.min(1, Math.max(this.parts[asset], fraction));
    if (next === this.parts[asset]) return;
    this.parts[asset] = next;
    this.onChange(this.total);
  }

  finish() {
    for (const k of Object.keys(this.parts) as Asset[]) this.parts[k] = 1;
    this.onChange(1);
  }

  get total() {
    const sum = (Object.keys(WEIGHTS) as Asset[]).reduce((a, k) => a + this.parts[k] * WEIGHTS[k], 0);
    return sum > 0.9999 ? 1 : sum;
  }
}
