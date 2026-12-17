// The game: what a finger or a key does, and what follows from it in the garden. The rules are in
// `shared`, the picture in `garden/`, and the words in the views, which read `view` from here.

import { createRun, DECKS, LIVES, type Card, type Deck, type Placed, type Run } from "@timetrivia/shared";
import { CARDS } from "virtual:cards";
import { COPY, cardLine, yearParts } from "../copy.ts";
import { bestOf, dealtNow, keepRun, keptRun, recentCards, setBest, type Settings } from "../device.ts";
import { hash, HUE, mix } from "../garden/flora.ts";
import { createGarden } from "../garden/garden.ts";
import { clamp, lerp, outBack, project, smooth, tracker } from "../garden/motion.ts";
import type { Flower } from "../garden/scene.ts";
import type { Sound } from "./sound.ts";

const HOLD = 620; // how long the bud is held before the card is committed, in ms (PLAY-4)
const SETTLE = 1300; // a tap meant to skip the last card must not land on the end screen (END-11)

/** Home's plant from its roots up: the five categories, and all of them mixed at the top. */
export const HOME_PLANT: readonly Deck[] = [...DECKS.slice(1), "all"];
const HOME_YEARS = [-2600, 700, 1600, 1830, 1905, 1955]; // the air beside each: earth below, dusk at the top

export interface View {
  place: "home" | "play" | "end";
  /** The card whose words are shown: its clue while it is in hand, its fact once it is placed. */
  words: { card: Card; told: boolean } | null;
  /** Whether "Hold" stands beside the bud, and how many times it was let go too early. */
  hold: boolean;
  nudges: number;
  /** For a screen reader: what just changed. */
  said: string;
  score: number;
  row: number;
  lives: number;
  timeline: readonly Placed[];
  end: { score: number; best: number; newBest: boolean; deckDone: boolean } | null;
  /** Looking back through the plant after a run. */
  walking: boolean;
  /** Where the names on Home go: the stem beside each flower, and the side the flower is on. */
  names: { x: number; y: number; side: number }[];
}

export function createGame(root: HTMLElement, canvas: HTMLCanvasElement, sound: Sound, first: Settings) {
  /** The parts of the views the garden makes room for; the views fill these in. */
  const parts: Record<"words" | "end" | "top" | "actions", HTMLElement | null> = { words: null, end: null, top: null, actions: null };
  let settings = first;
  let run: Run | null = null;
  let state: "idle" | "play" | "resolve" | "end" = "idle";
  let walking: number | null = null;
  let endedAt = 0;
  let taught = false; // the player has held a bud to the end
  let holdAt = 0;
  let skip: (() => void) | null = null;
  let arriving = false; // Home's plant has been set out and not yet fitted to the views
  let turn = 0; // goes up when the player moves on, so what was still under way lets go

  let view: View = { place: "home", words: null, hold: false, nudges: 0, said: "", score: 0, row: 0, lives: LIVES, timeline: [], end: null, walking: false, names: [] };
  const listeners = new Set<() => void>();
  const show = (change: Partial<View>) => { view = { ...view, ...change }; for (const fn of listeners) fn(); };

  const garden = createGarden(canvas, root, beforeFrame, () => arrange());
  const s = garden.scene;
  const copy = () => COPY[settings.lang];

  // ----- time -----

  const pause = (ms: number) => new Promise<void>((resolve) => {
    const id = setTimeout(done, s.calm ? Math.min(ms, 900) : ms);
    function done() { clearTimeout(id); skip = null; resolve(); }
    skip = done;
  });
  /** Runs `fn` with 0 to 1 over `ms`, for as long as the player stays where they are. */
  const animate = (ms: number, fn: (k: number) => void) => new Promise<void>((resolve) => {
    const mine = turn;
    const t0 = performance.now();
    const go = (now: number) => {
      if (mine !== turn) return resolve();
      const k = clamp((now - t0) / (s.calm ? 1 : ms), 0, 1);
      fn(k);
      if (k < 1) requestAnimationFrame(go); else resolve();
    };
    requestAnimationFrame(go);
  });

  function beforeFrame(now: number, dt: number) {
    if (s.holding) {
      s.charge = Math.min(1, (now - holdAt) / HOLD);
      if (s.charge >= 1) void commit();
    } else if (state === "play") s.charge = Math.max(0, s.charge - dt * 3.4);
    if (parts.words && view.words) s.floor += (parts.words.offsetTop - s.floor) * Math.min(1, dt * 8);
    if (s.flowers[0]?.lift != null) s.flowers.forEach((n, i) => { n.lift! += ((HOME_PLANT[i] === settings.deck ? 1 : 0) - n.lift!) * Math.min(1, dt * 7); });
  }

  /** Fits a whole plant between what the views have at the top and at the bottom. */
  function arrange() {
    s.corner = s.view === "run" && parts.top ? parts.top.offsetTop + parts.top.offsetHeight : 0;
    if (s.view === "home" && parts.top && parts.actions) {
      s.room = { top: parts.top.offsetTop + parts.top.offsetHeight, bottom: parts.actions.offsetTop };
      garden.fit();
      if (arriving) {
        arriving = false;
        s.zoom = s.zoomTo * (s.calm ? 1 : 0.86);
        s.shift = (s.room.top + s.room.bottom) / 2 - s.FY;
        s.shadeTop = s.room.bottom - 40;
      }
      const names = s.flowers.map((n, i) => ({ ...s.restOf(i), side: n.side }));
      if (JSON.stringify(names) !== JSON.stringify(view.names)) show({ names });
    } else if (s.over && parts.end) {
      s.room = { top: 0, bottom: parts.end.offsetTop };
      garden.fit();
    }
  }

  /** Over to another place in the garden, behind a wash of its colour. */
  async function pass(to: Deck, swap: () => void) {
    const mine = ++turn;
    skip = null;
    s.holding = false;
    s.veil.color = mix(HUE[to].deep, [5, 10, 20], 0.5);
    const from = s.veil.alpha;
    const fade = (ms: number, fn: (k: number) => void) => new Promise<void>((resolve) => {
      const t0 = performance.now();
      const go = (now: number) => {
        if (mine !== turn) return resolve();
        const k = clamp((now - t0) / (s.calm ? ms * 0.4 : ms), 0, 1);
        fn(k);
        if (k < 1) requestAnimationFrame(go); else resolve();
      };
      requestAnimationFrame(go);
    });
    await fade(460, (k) => { s.veil.alpha = lerp(from, 1, k); });
    if (mine !== turn) return;
    swap();
    void fade(820, (k) => { s.veil.alpha = 1 - k; });
  }

  // ----- Home -----

  function plantHome() {
    s.forget();
    run = null;
    state = "idle";
    walking = null;
    s.flowers = HOME_PLANT.map((deck, i) => ({
      id: `deck/${deck}`, species: deck, miss: false, seed: hash(deck) % 97, year: HOME_YEARS[i], label: null, title: "",
      p: i, at: i, side: i % 2 ? -1 : 1, open: 1, grow: 1, travels: false, lift: deck === settings.deck ? 1 : 0,
    }));
    s.hand = null;
    s.gap = null;
    s.flies = [];
    s.pulses = [];
    s.view = "home";
    s.cam = s.camTo = (HOME_PLANT.length - 1) / 2;
    s.camV = 0;
    arriving = true;
    show({ place: "home", words: null, hold: false, said: "", end: null, walking: false, timeline: [] });
    arrange();
  }

  // ----- a run -----

  const flowerOf = ({ card, miss }: Placed, i: number): Flower => ({
    id: card.id, species: card.category, miss, seed: hash(card.id) % 97, year: card.year,
    label: yearParts(card, settings.lang), title: card[settings.lang].title,
    p: i, at: i, side: i % 2 ? -1 : 1, open: 1, grow: 1, travels: false, lift: null,
  });
  /** A new flower takes the side its neighbours leave free. */
  function freeSide(i: number) {
    const before = s.flowers[i - 1]?.side;
    const after = s.flowers[i + 1]?.side;
    return after ? -after : before ? -before : 1;
  }
  const settleOrder = () => s.flowers.forEach((n, i) => { n.at = i; });

  function begin(next: Run) {
    run = next;
    const { timeline, lives, score, row } = run.state;
    s.forget();
    s.flowers = timeline.map(flowerOf);
    s.flies = Array.from({ length: lives }, () => ({ x: 0, y: 0, vx: 0, gone: 0 }));
    s.hand = null;
    s.gap = null;
    s.charge = 0;
    s.reach = 0;
    s.company = 0;
    s.pulses = [];
    s.sparks = [];
    s.cam = s.camTo = timeline.length === 1 ? 0 : Math.floor(timeline.length / 2) - 0.5;
    s.camV = 0;
    s.view = "run";
    s.zoom = s.calm ? 0.88 : 1.5;
    s.shift = 0;
    s.shade = 1;
    s.floor = s.H * 0.62;
    walking = null;
    show({ place: "play", words: null, hold: false, end: null, walking: false, score, row, lives, timeline: [...timeline] });
    const n = s.flowers[0];
    if (timeline.length === 1 && !s.calm) {
      n.open = n.grow = 0;
      void animate(1300, (k) => { n.open = k < 1 ? outBack(k) : 1; n.grow = k; });
    }
    deal();
  }

  function deal() {
    if (!run) return;
    const card = run.deal();
    if (!card) return end();
    dealtNow(card.id);
    keepRun(run.state.deck, run.save());
    state = "play";
    s.charge = 0;
    s.holding = false;
    s.hand = { id: card.id, species: card.category, born: performance.now(), gone: 0 };
    sound.play("deal");
    s.gap = null;
    show({ words: { card, told: false }, hold: false });
    if (s.flowers.length === 1) s.camTo = 0; else choose(gapOf(s.cam + 0.01), 0.6);
  }

  const gapOf = (place: number) => clamp(Math.round(place + 0.5), 0, s.flowers.length);
  function choose(to: number, response = 0.42) {
    if (state !== "play") return;
    const gap = clamp(to, 0, s.flowers.length);
    if (gap !== s.gap) take(gap);
    s.camTo = gap - 0.5;
    s.camR = response;
  }
  /** The gap under the tendril changes; the view stays with whoever moves it. */
  function take(gap: number) {
    if (!run) return;
    s.gap = gap;
    sound.play("pluck", gap / s.flowers.length);
    const before = run.state.timeline[gap - 1]?.card;
    const after = run.state.timeline[gap]?.card;
    const name = (card: Card) => cardLine(card, settings.lang);
    const t = copy();
    show({ hold: !taught, said: before && after ? t.between(name(before), name(after)) : before ? `${t.later}: ${name(before)}` : `${t.earlier}: ${name(after!)}` });
  }

  async function commit() {
    if (state !== "play" || s.gap === null || !s.hand || !run) return;
    const mine = turn;
    state = "resolve";
    taught = true;
    s.holding = false;
    s.charge = 1;
    const { card, chosen, at, right } = run.place(s.gap);
    const { deck, row, lives, score, timeline } = run.state;
    keepRun(deck, lives ? run.save() : null);
    s.hand.gone = performance.now();
    const n: Flower = { ...flowerOf({ card, miss: !right }, chosen), p: chosen - 0.5, open: 0, grow: 0 };
    s.flowers.splice(chosen, 0, n);
    settleOrder();
    n.side = freeSide(chosen);
    s.camTo = chosen;
    s.camR = 0.6;
    const t = copy();
    show({ words: { card, told: true }, hold: false, score, row, lives, timeline: [...timeline], said: `${right ? t.right : `${t.wrong}. ${t.lives(lives)}`}. ${cardLine(card, settings.lang)}. ${card[settings.lang].fact}` });
    sound.play("lock");
    const spark = (kind: Deck | "lost", count: number, power: number) => { if (n.x !== undefined) s.burst(n.x, n.y!, kind, count, power); };
    if (right) {
      sound.play("right", row);
      s.pulses.push({ p: chosen, r: 0, speed: 5 + Math.min(6, row), power: 1 });
      void animate(1250, (k) => { n.grow = k; });
      await animate(950, (k) => { n.open = k < 1 ? clamp(outBack(k), 0, 1.06) : 1; });
      if (mine !== turn) return;
      spark(card.category, 26 + Math.min(40, row * 7), 1);
      await pause(1500);
    } else {
      sound.play("wrong");
      if (lives === 1) sound.play("lastLife");
      s.shiver = s.calm ? 0 : 1;
      const fly = s.flies.findLast((f) => !f.gone);
      if (fly) fly.gone = performance.now();
      void animate(1200, (k) => { n.grow = k; });
      await animate(420, (k) => { n.open = k * 0.3; });
      await pause(620);
      if (mine !== turn) return;
      // It is carried along the stem to where it belongs, and the view goes with it (REV-3).
      s.flowers.splice(s.flowers.indexOf(n), 1);
      s.flowers.splice(at, 0, n);
      settleOrder();
      const from = n.p;
      const side = at === chosen ? n.side : freeSide(at);
      n.travels = true;
      s.camTo = null;
      s.camV = 0;
      await animate(Math.min(2600, 700 + Math.abs(at - from) * 260), (k) => {
        n.p = s.cam = lerp(from, at, k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
        if (k > 0.5) n.side += (side - n.side) * 0.12;
        if (Math.random() < 0.5) spark("lost", 1, 0.3);
      });
      if (mine !== turn) return;
      n.travels = false;
      n.side = side;
      n.p = s.camTo = at;
      sound.play("land");
      await animate(700, (k) => { n.open = lerp(0.3, 1, smooth(k)); });
      if (mine !== turn) return;
      await pause(1350);
    }
    if (mine === turn) deal();
  }

  function end() {
    if (!run) return;
    const mine = turn;
    const { deck, score, deckDone } = run.state;
    const before = bestOf(deck);
    const newBest = score > before;
    if (newBest) setBest(deck, score);
    keepRun(deck, null);
    state = "end";
    s.hand = null;
    s.gap = null;
    s.view = "whole";
    s.camTo = (s.flowers.length - 1) / 2;
    s.camR = 1.5;
    endedAt = garden.wholeSince = performance.now();
    const great = newBest || deckDone;
    sound.play("over", great);
    show({ place: "end", words: null, hold: false, end: { score, best: Math.max(before, score), newBest, deckDone } });
    // Light climbs the whole plant, from its roots to its newest flower; after a great run the flowers answer it.
    setTimeout(() => {
      if (mine !== turn || s.view !== "whole") return;
      const speed = Math.max(5, s.flowers.length / 1.6);
      s.pulses.push({ p: 0, r: 0, speed, power: 1.6 });
      // A large plant shares one shower of sparks among its flowers: a full one from each would hide them in light.
      const each = Math.max(3, Math.round(14 * Math.min(1, 64 / s.flowers.length)));
      if (great && !s.calm) s.flowers.forEach((n, i) => setTimeout(() => { if (mine === turn && n.x !== undefined) s.burst(n.x, n.y!, n.miss ? "lost" : n.species, each, 0.7); }, (i / speed) * 1000));
    }, 900);
  }

  // ----- looking back (END-11) -----

  const nearestTo = (place: number) => clamp(Math.round(place), 0, s.flowers.length - 1);
  function look(place: number, response = 0.45) {
    if (!run) return;
    const to = nearestTo(place);
    s.view = "walk";
    if (to !== walking) {
      walking = to;
      const { card } = run.state.timeline[to];
      sound.play("pluck", to / Math.max(1, s.flowers.length - 1));
      show({ walking: true, words: { card, told: true }, said: `${cardLine(card, settings.lang)}. ${card[settings.lang].fact}` });
    }
    s.camTo = to;
    s.camR = response;
  }
  function showWhole() {
    if (state !== "end") return;
    walking = null;
    drag = null;
    s.view = "whole";
    s.camTo = (s.flowers.length - 1) / 2;
    s.camR = 1.1;
    garden.wholeSince = performance.now() - SETTLE;
    show({ walking: false, words: null, said: "" });
  }
  const settled = () => performance.now() - endedAt > SETTLE;

  // ----- fingers, mouse and keys -----

  interface Drag { id: number; y: number; last: number; moved: boolean; bud: boolean; flying: boolean; track: ReturnType<typeof tracker> }
  let drag: Drag | null = null;
  const local = (e: PointerEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left - s.X, e.clientY - r.top]; };
  const ours = (e: Event) => !(e.target as Element).closest("[data-ui]");
  const loose = () => { s.camTo = null; s.camV = 0; };

  function onDown(e: PointerEvent) {
    if (!e.isPrimary || e.button > 0 || !ours(e)) return;
    if (state === "resolve") { skip?.(); return; }
    if (state !== "play" && state !== "end") return;
    if (s.view === "whole" && !settled()) return;
    const [x, y] = local(e);
    const bud = state === "play" && Math.hypot(x - s.bud[0], y - s.bud[1]) < 62;
    drag = { id: e.pointerId, y: e.clientY, last: e.clientY, moved: false, bud, flying: Math.abs(s.camV) > 1.2, track: tracker() };
    drag.track.add(e.clientY);
    if (bud) {
      if (s.gap === null) return nudge();
      s.holding = true;
      holdAt = performance.now() - s.charge * HOLD;
      sound.play("charge", HOLD);
    } else if (s.view !== "whole") loose();
    try { root.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
  }

  function onMove(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id || (state !== "play" && state !== "end")) return;
    const dy = e.clientY - drag.y;
    // Pulling at the whole plant goes in to the flower under the finger.
    if (s.view === "whole") { if (Math.abs(dy) > 14) { drag = null; look(under(e), 0.9); } return; }
    drag.track.add(e.clientY);
    if (!drag.moved) {
      if (Math.abs(dy) < (drag.bud ? 22 : 6)) return;
      drag.moved = true;
      drag.last = e.clientY;
      if (s.holding) { s.holding = false; sound.play("release"); }
      loose();
      return;
    }
    // The finger pulls the plant; pulled back, it moves further for the same finger.
    const ends = state === "end" ? [0, s.flowers.length - 1] : [-0.5, s.flowers.length - 0.5];
    s.cam = clamp(s.cam + (e.clientY - drag.last) / (s.S * s.zoom), ends[0] - 0.35, ends[1] + 0.35);
    drag.last = e.clientY;
    if (state === "end") { if (nearestTo(s.cam) !== walking) { look(s.cam); loose(); } return; }
    const gap = gapOf(s.cam);
    if (gap !== s.gap) take(gap);
  }

  function onUp(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    const was = drag;
    drag = null;
    const lifted = e.type === "pointerup";
    if (s.holding) { s.holding = false; sound.play("release"); if (s.charge < 0.6) nudge(); }
    const speed = lifted && was.moved ? was.track.velocity : 0;
    const ahead = project(speed) / s.S;
    const carry = clamp(0.42 + Math.abs(ahead) * 0.07, 0.42, 1.25);
    const [, y] = local(e);
    const touched = s.cam + (s.FY - y) / s.S / 1.2; // the place under the finger, near enough
    if (state === "end") {
      if (walking === null) { if (lifted) look(under(e), 0.9); return; }
      if (was.moved) { s.camV = speed / s.S; return look(s.cam + ahead, carry); }
      return look(!lifted || was.flying ? s.cam : walking + clamp(Math.round(touched - s.cam), -2, 3), 0.5);
    }
    if (state !== "play" || (was.bud && !was.moved)) return;
    if (was.moved) { s.camV = speed / s.S; return choose(gapOf(s.cam + ahead), carry); }
    // A tap above or below steps that way; one that stops a flight only stops it.
    if (!lifted || was.flying) return choose(gapOf(s.cam));
    if (s.gap === null) return choose(y < s.FY ? 1 : 0, 0.5);
    const off = touched - s.cam;
    choose(Math.abs(off) < 0.3 ? s.gap : s.gap + Math.sign(off) * Math.max(1, Math.round(Math.abs(off) - 0.1)), 0.5);
  }
  /** The flower nearest a finger on the whole plant. */
  function under(e: PointerEvent) {
    const [x, y] = local(e);
    const far = s.flowers.map((n) => Math.hypot((n.x ?? 1e4) - x, (n.y ?? 1e4) - y));
    return far.indexOf(Math.min(...far));
  }
  function nudge() { taught = false; show({ hold: true, nudges: view.nudges + 1 }); }

  function step(way: number) {
    if (state === "end") look(walking === null ? s.cam : walking + way);
    else choose(s.gap === null ? (way > 0 ? 1 : 0) : s.gap + way);
  }
  let wheel = 0;
  let wheelAt = 0;
  function onWheel(e: WheelEvent) {
    if (!ours(e)) return;
    e.preventDefault();
    const now = performance.now();
    if (now - wheelAt > 240) wheel = 0;
    wheel += e.deltaY;
    if (Math.abs(wheel) < 30 || now - wheelAt < 90) return;
    step(-Math.sign(wheel));
    wheel = 0;
    wheelAt = now;
  }
  function onKey(e: KeyboardEvent) {
    const way = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (state === "idle" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (way) { e.preventDefault(); step(way); return; }
    if (e.key === "Escape") return showWhole();
    if ((e.key !== "Enter" && e.key !== " ") || e.repeat || !ours(e)) return;
    if (state === "resolve") skip?.();
    if (state === "play") { e.preventDefault(); void commit(); }
  }
  const noMenu = (e: Event) => e.preventDefault();
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerup", onUp);
  root.addEventListener("pointercancel", onUp);
  root.addEventListener("contextmenu", noMenu);
  root.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKey);

  return {
    parts,
    garden,
    get view() { return view; },
    /** For looking at the game from a script. */
    get state() { return state; },
    get run() { return run; },
    subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); },
    arrange,
    use(next: Settings) { settings = next; sound.set(next.sound, next.vibration); },
    /** To Home; at once when the page opens there. */
    goHome(atOnce = false) {
      if (atOnce) { garden.measure(); plantHome(); return; }
      const from = run?.state.deck ?? settings.deck;
      state = "idle";
      if (s.view === "walk") show({ walking: false, words: null });
      void pass(from, plantHome);
    },
    /** Into a run in the chosen deck: the one left there, or a new one. */
    enter({ fresh = false, atOnce = false } = {}) {
      const { deck } = settings;
      const start = () => begin((!fresh && keptRun(deck)) || createRun({ cards: CARDS, deck, seed: Math.floor(Math.random() * 2 ** 32), recent: recentCards() }));
      if (atOnce) { garden.measure(); start(); return; }
      // Into the flower that was chosen.
      if (s.view === "home") { s.view = "walk"; s.camTo = HOME_PLANT.indexOf(deck); s.camR = 0.9; }
      state = "idle";
      sound.play("enter");
      void pass(deck, start);
    },
    showWhole,
    settled,
    step,
    commit,
    stop() {
      turn++;
      garden.stop();
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("contextmenu", noMenu);
      root.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    },
  };
}
export type Game = ReturnType<typeof createGame>;
