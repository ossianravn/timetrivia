// Small helpers for movement: easing, and how fast a finger was going when it let go.

export const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (k: number) => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };
export const outBack = (k: number) => { const x = clamp(k, 0, 1) - 1; return 1 + 2.1 * x ** 3 + 1.1 * x ** 2; };

/** The speed of a finger up or down, in pixels a second, from its last few places. */
export function tracker() {
  const points: { y: number; t: number }[] = [];
  return {
    add(y: number) {
      points.push({ y, t: performance.now() });
      if (points.length > 6) points.shift();
    },
    get velocity() {
      const a = points[0];
      const b = points.at(-1);
      if (!a || !b || a === b || performance.now() - b.t > 90) return 0;
      return (b.y - a.y) / ((b.t - a.t) / 1000 || 0.016);
    },
  };
}

/** How far a flick carries after the finger has let go. */
export const project = (velocity: number, decay = 0.9978) => ((velocity / 1000) * decay) / (1 - decay);

/** Whether movement is reduced, by the phone or by the game's own switch. */
export const reduced = () => document.documentElement.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;
