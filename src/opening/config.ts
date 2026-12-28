/** Everything you would want to tune in the opening, in one place. Times are seconds. */

/** Share of the counter each critical asset is worth. Adds up to 1. */
export const WEIGHTS = { engine: 0.12, fonts: 0.06, models: 0.62, shaders: 0.2 } as const;

/** The scene is given up, and the still image shown, after this long without any progress… */
export const STALL = 12;
/** …or after this long in total. */
export const CEILING = 45;
/** The page does not wait longer than this for the display font. */
export const FONT_PATIENCE = 3;

/** Wall-clock limits for the animation itself: a machine that cannot keep up is hurried along, then released. */
export const HURRY_AFTER = 8;
export const END_AFTER = 10;

export const DROPS = { full: 420, light: 170 } as const;

/** Seconds a final droplet needs to reach the lens. */
export const TRAVEL = 1;
/** Where the final droplets hit the lens: x and y from the bottom left (0..1), then the moment of impact. */
export const IMPACTS: [number, number, number][] = [
  [0.52, 0.5, 0], [0.24, 0.66, 0.16], [0.78, 0.36, 0.27], [0.66, 0.82, 0.4], [0.3, 0.2, 0.5],
];
/** The rings have cleared the whole screen this long after the first impact. */
export const CLEARED = 1.9;
