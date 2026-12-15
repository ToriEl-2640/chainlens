export const DURATION = 45;

export interface Scene {
  id: 'digital' | 'blockchain' | 'footprint' | 'research' | 'introducing' | 'reveal';
  start: number;
  end: number;
  caption: string | null;
}

/** Scene timing and on-screen text follow the ChainLens animatic brief. */
export const SCENES: Scene[] = [
  { id: 'digital', start: 0, end: 6, caption: 'THE WORLD IS GOING DIGITAL.' },
  { id: 'blockchain', start: 6, end: 12, caption: 'BLOCKCHAIN IS REDEFINING FINANCE.' },
  { id: 'footprint', start: 12, end: 19, caption: 'BUT WHAT IS ITS ENVIRONMENTAL FOOTPRINT?' },
  { id: 'research', start: 19, end: 26, caption: 'TURNING COMPLEX DATA INTO CLEARER INSIGHTS.' },
  { id: 'introducing', start: 26, end: 35, caption: null },
  { id: 'reveal', start: 35, end: 45, caption: null },
];

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth01 = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
export const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
/** Smoothstep ramp from 0 at `a` to 1 at `b`. */
export const ramp = (t: number, a: number, b: number) => smooth01((t - a) / (b - a));
/** Fade in over a..b, hold, fade out over c..d. */
export const window4 = (t: number, a: number, b: number, c: number, d: number) => ramp(t, a, b) * (1 - ramp(t, c, d));

export function sceneAt(t: number): Scene {
  return SCENES.find((s) => t >= s.start && t < s.end) ?? SCENES[SCENES.length - 1];
}

/** Piecewise value with smooth easing between keyframes [time, value]. */
export function keyframes(t: number, pts: Array<[number, number]>): number {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (t <= pts[i][0]) {
      const [t0, v0] = pts[i - 1];
      const [t1, v1] = pts[i];
      return lerp(v0, v1, smooth01((t - t0) / (t1 - t0)));
    }
  }
  return pts[pts.length - 1][1];
}

export function captionAlpha(scene: Scene, t: number): number {
  return window4(t, scene.start + 0.5, scene.start + 1.3, scene.end - 0.9, scene.end - 0.1);
}
