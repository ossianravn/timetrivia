// PROTOTYPE. The rules of a run, with no screen: is a placement right, where a card belongs, and
// the dealer. The same seed, deck and cards always give the same run. This is the seed of the
// rules module the PRD puts in `shared` (section 10).

export const LIVES = 3;
export const DAILY_CARDS = 10;

// A small seeded random number generator (mulberry32).
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A gap is numbered by the timeline entry after it: gap 0 is before the first card, gap n after the last.
// A card fits a gap when its year is no earlier than the card before and no later than the card after.
export function fits(timeline, gap, card) {
  const before = timeline[gap - 1];
  const after = timeline[gap];
  return (!before || before.card.year <= card.year) && (!after || card.year <= after.card.year);
}

// The gap a card belongs in. Cards of the same year leave more than one; the nearest to the chosen gap wins.
export function trueGap(timeline, card, chosen = 0) {
  let best = -1;
  for (let g = 0; g <= timeline.length; g++) {
    if (fits(timeline, g, card) && (best < 0 || Math.abs(g - chosen) < Math.abs(best - chosen))) best = g;
  }
  return best;
}

// Two cards whose order could be argued: either has a margin and the years lie within the margins.
export const tooClose = (a, b) => Boolean(a.margin || b.margin) && Math.abs(a.year - b.year) <= (a.margin || 0) + (b.margin || 0);

const bestKey = (deck) => `timetrivia.proto.best.${deck}`;
function readBest(deck) {
  try { return Number(localStorage.getItem(bestKey(deck))) || 0; } catch { return 0; }
}
function writeBest(deck, n) {
  try { localStorage.setItem(bestKey(deck), String(n)); } catch { /* kept for this visit only */ }
}

/**
 * One run. `mode` is 'endless' (three lives, ends on the third miss) or 'daily' (ten cards, no lives).
 * `fill` places that many cards before play starts, to try a long timeline.
 * The screen calls start(), then for each card preview(gap), lock() and, once it has shown the
 * resolve, next().
 */
export function createRun({ cards, mode = 'endless', deck = 'all', seed = Date.now(), fill = 0 }) {
  const listeners = new Set();
  const emit = (e) => listeners.forEach((fn) => fn(e));
  const random = rng(seed);
  const pool = cards.filter((c) => deck === 'all' || c.cat === deck);
  const used = new Set();
  const pick = (list) => list[Math.floor(random() * list.length)];

  const state = {
    mode,
    deck,
    seed,
    timeline: [], // { card, miss, anchor } in order of year
    hand: null,
    preview: null, // the gap the hand card is shown in, or null
    lives: mode === 'endless' ? LIVES : null,
    total: mode === 'daily' ? DAILY_CARDS : null,
    dealt: 0,
    score: 0,
    row: 0, // right placements in a row
    results: [], // one of 'right' | 'near' | 'miss' per card placed
    last: null, // { card, chosen, at, right } for the card just locked
    over: false,
    deckDone: false,
    best: mode === 'endless' ? readBest(deck) : 0,
    newBest: false,
    perfect: false,
  };
  let ending = false;

  function candidates() {
    const free = pool.filter((c) => !used.has(c.id) && !state.timeline.some((p) => tooClose(p.card, c)));
    const n = state.timeline.length - 1;
    const cap = n < 3 ? 1 : n < 8 ? 2 : 3; // well-known cards first, the specialist ones later
    const eased = free.filter((c) => c.tier <= cap);
    return eased.length ? eased : free;
  }
  function draw() {
    const list = candidates();
    if (!list.length) return null;
    const card = pick(list);
    used.add(card.id);
    return card;
  }

  const anchors = pool.filter((c) => c.tier === 1 && !c.margin);
  const anchor = pick(anchors.length ? anchors : pool);
  used.add(anchor.id);
  state.timeline.push({ card: anchor, miss: false, anchor: true });
  for (let i = 0; i < fill; i++) {
    const card = draw();
    if (!card) break;
    state.timeline.splice(trueGap(state.timeline, card), 0, { card, miss: false, anchor: false });
  }

  function finish() {
    state.over = true;
    state.hand = null;
    state.preview = null;
    if (mode === 'endless') {
      state.newBest = state.score > state.best;
      if (state.newBest) { state.best = state.score; writeBest(deck, state.score); }
    } else {
      state.perfect = state.results.length > 0 && state.results.every((r) => r === 'right');
    }
    emit({ type: 'over', newBest: state.newBest, perfect: state.perfect, deckDone: state.deckDone });
  }

  function deal() {
    if (mode === 'daily' && state.dealt >= state.total) return finish();
    const card = draw();
    if (!card) { state.deckDone = true; return finish(); }
    state.hand = card;
    state.preview = null;
    state.dealt += 1;
    emit({ type: 'deal', card });
  }

  return {
    state,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    start() { if (!state.hand && !state.over) deal(); },
    /** Show the hand card in a gap. Nothing is decided yet. */
    preview(gap) {
      if (!state.hand) return;
      const g = Math.max(0, Math.min(state.timeline.length, gap));
      if (g === state.preview) return;
      state.preview = g;
      emit({ type: 'preview', gap: g });
    },
    clearPreview() {
      if (state.preview === null) return;
      state.preview = null;
      emit({ type: 'preview', gap: null });
    },
    /** Commit the hand card to the previewed gap. The card joins the timeline where it belongs. */
    lock() {
      const card = state.hand;
      if (!card || state.preview === null) return null;
      const chosen = state.preview;
      const right = fits(state.timeline, chosen, card);
      const at = right ? chosen : trueGap(state.timeline, card, chosen);
      state.timeline.splice(at, 0, { card, miss: !right, anchor: false });
      state.hand = null;
      state.preview = null;
      state.last = { card, chosen, at, right };
      state.results.push(right ? 'right' : Math.abs(at - chosen) === 1 ? 'near' : 'miss');
      emit({ type: 'lock', ...state.last });
      if (right) {
        state.score += 1;
        state.row += 1;
        emit({ type: 'right', row: state.row, ...state.last });
      } else {
        state.row = 0;
        if (mode === 'endless') {
          state.lives -= 1;
          if (state.lives === 0) ending = true;
        }
        emit({ type: 'wrong', lives: state.lives, ...state.last });
      }
      return state.last;
    },
    /** Called when the screen has finished showing the resolve: the next card, or the end. */
    next() {
      if (state.over || state.hand) return;
      if (ending) finish(); else deal();
    },
    destroy() { listeners.clear(); },
  };
}
