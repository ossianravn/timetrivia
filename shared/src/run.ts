import type { Card, Deck } from "./card.ts";
import { createRandom, fits, tooClose, trueGap, type Placed } from "./rules.ts";

/** One Endless run: the dealer, the lives and the score (PRD 6.3, 6.7). */

export const LIVES = 3;

export interface RunState {
  readonly deck: Deck;
  /** In order of year. */
  timeline: Placed[];
  /** The card waiting to be placed. */
  hand: Card | null;
  lives: number;
  /** Cards placed right (P4). */
  score: number;
  /** Right placements in a row. */
  row: number;
  /** Cards placed, right or wrong; the first card of a run is not one of them. */
  placed: number;
  over: boolean;
  /** Every card the deck could deal has been placed (END-7). */
  deckDone: boolean;
}

export interface Placement {
  card: Card;
  /** The gap the player chose. */
  chosen: number;
  /** Where the card now stands. */
  at: number;
  right: boolean;
}

/** A run put away as plain data (END-6). Cards are named by id, so a corrected card comes back corrected. */
export interface SavedRun {
  v: 1;
  deck: Deck;
  random: number;
  timeline: [id: string, miss: 0 | 1][];
  hand: string | null;
  lives: number;
  score: number;
  row: number;
}

export interface Run {
  readonly state: Readonly<RunState>;
  /** The next card, or null when the run is over. */
  deal(): Card | null;
  /** Commits the hand card to a gap. It joins the timeline where it belongs. */
  place(gap: number): Placement;
  save(): SavedRun;
}

export interface RunOptions {
  cards: readonly Card[];
  deck: Deck;
  /** The same seed, deck, cards and `recent` always give the same cards in the same order (DEAL-1). */
  seed: number;
  /** Ids this device was dealt lately; other cards come first (DEAL-6). */
  recent?: ReadonlySet<string>;
}

const inDeck = (cards: readonly Card[], deck: Deck) => cards.filter((card) => deck === "all" || card.category === deck);

function play(pool: readonly Card[], state: RunState, random: ReturnType<typeof createRandom>, recent: ReadonlySet<string>): Run {
  const used = new Set([...state.timeline.map((p) => p.card.id), ...(state.hand ? [state.hand.id] : [])]);

  // The cards the next one is drawn from: first those that fit how far the run has come, then the fresh ones.
  function candidates(): readonly Card[] {
    const free = pool.filter((card) => !used.has(card.id) && !state.timeline.some((p) => tooClose(p.card, card)));
    const hardest = state.placed < 3 ? 1 : state.placed < 8 ? 2 : 3;
    const narrow = (from: readonly Card[], keep: (card: Card) => boolean) => { const some = from.filter(keep); return some.length ? some : from; };
    return narrow(narrow(free, (card) => card.tier <= hardest), (card) => !recent.has(card.id));
  }

  return {
    state,
    deal() {
      if (state.hand) return state.hand;
      if (state.over) return null;
      const list = state.lives > 0 ? candidates() : [];
      const card = list[Math.floor(random.next() * list.length)] ?? null;
      if (card) { used.add(card.id); state.hand = card; return card; }
      state.over = true;
      state.deckDone = state.lives > 0;
      return null;
    },
    place(gap) {
      const card = state.hand;
      if (!card) throw new Error("There is no card in hand.");
      const chosen = Math.max(0, Math.min(state.timeline.length, gap));
      const right = fits(state.timeline, chosen, card);
      const at = right ? chosen : trueGap(state.timeline, card, chosen);
      state.timeline.splice(at, 0, { card, miss: !right });
      state.hand = null;
      state.placed += 1;
      if (right) { state.score += 1; state.row += 1; } else { state.lives -= 1; state.row = 0; }
      return { card, chosen, at, right };
    },
    save: () => ({
      v: 1,
      deck: state.deck,
      random: random.state,
      timeline: state.timeline.map((p) => [p.card.id, p.miss ? 1 : 0]),
      hand: state.hand?.id ?? null,
      lives: state.lives,
      score: state.score,
      row: state.row,
    }),
  };
}

/** A new run, with its first card on the timeline (PLAY-1): well known and with an exact year (DEAL-3). */
export function createRun({ cards, deck, seed, recent = new Set() }: RunOptions): Run {
  const pool = inDeck(cards, deck);
  const random = createRandom(seed);
  const known = pool.filter((card) => card.tier === 1 && !card.margin);
  const from = known.length ? known : pool;
  const anchor = from[Math.floor(random.next() * from.length)];
  if (!anchor) throw new Error(`The deck ${deck} has no cards.`);
  return play(pool, { deck, timeline: [{ card: anchor, miss: false }], hand: null, lives: LIVES, score: 0, row: 0, placed: 0, over: false, deckDone: false }, random, recent);
}

/**
 * Takes up a run that was put away. Null when it cannot be: it is from another version, it was over,
 * or a card on it has since left the bank or been moved out of order by a correction.
 */
export function resumeRun(saved: SavedRun | null | undefined, cards: readonly Card[], recent: ReadonlySet<string> = new Set()): Run | null {
  if (saved?.v !== 1 || !Array.isArray(saved.timeline) || !(saved.lives > 0) || !saved.timeline.length) return null;
  const pool = inDeck(cards, saved.deck);
  const byId = new Map(pool.map((card) => [card.id, card]));
  const timeline: Placed[] = [];
  for (const [id, miss] of saved.timeline) {
    const card = byId.get(id);
    const before = timeline.at(-1);
    if (!card || (before && before.card.year > card.year)) return null;
    timeline.push({ card, miss: miss === 1 });
  }
  const hand = saved.hand === null ? null : byId.get(saved.hand);
  if (hand === undefined) return null;
  const { deck, lives, score, row } = saved;
  return play(pool, { deck, timeline, hand, lives, score, row, placed: timeline.length - 1, over: false, deckDone: false }, createRandom(saved.random), recent);
}
