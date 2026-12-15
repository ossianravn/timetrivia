import type { Card } from "./card.ts";

/** The rules of a timeline, with no screen and no storage. */

/** A card on the timeline. A miss stands where it belongs, not where it was put (REV-3). */
export interface Placed {
  card: Card;
  miss: boolean;
}

/**
 * Whether a card may stand in a gap (PLAY-6). A gap is numbered by the card after it: gap 0 is before
 * the first card, gap n after the last. Cards of the same year are right in either order.
 */
export function fits(timeline: readonly Placed[], gap: number, card: Card): boolean {
  const before = timeline[gap - 1];
  const after = timeline[gap];
  return (!before || before.card.year <= card.year) && (!after || card.year <= after.card.year);
}

/** The gap a card belongs in. Cards of the same year leave more than one; the nearest to the chosen gap wins. */
export function trueGap(timeline: readonly Placed[], card: Card, chosen = 0): number {
  let best = 0;
  let found = false;
  for (let gap = 0; gap <= timeline.length; gap++) {
    if (!fits(timeline, gap, card)) continue;
    if (!found || Math.abs(gap - chosen) < Math.abs(best - chosen)) best = gap;
    found = true;
  }
  return best;
}

/** Two cards whose order could be argued: either has a margin, and the years lie within the margins (DEAL-2). */
export const tooClose = (a: Card, b: Card): boolean => a.margin + b.margin > 0 && Math.abs(a.year - b.year) <= a.margin + b.margin;

/** A small seeded random number generator (mulberry32). Its state is one number, so a run can be put away and taken up again. */
export function createRandom(seed: number) {
  let state = seed >>> 0;
  return {
    get state() { return state; },
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}
