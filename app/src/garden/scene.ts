// The garden's state: how large the window is, where the view is in time, what grows, and where a
// point of the plant stands on the screen. The other files in this folder draw it; play/game.ts moves it.
//
// Places along the plant are counted in flowers: 0 is the oldest, 1 the next. The plant and the words
// keep to a column of phone width in the middle of the window; x is counted from the column's left
// edge, and the garden fills the margins (X pixels) on either side.

import type { Deck } from "@timetrivia/shared";
import { flower, glowPicture, HUE, leaf, picture, rgba, type RGB } from "./flora.ts";
import { clamp, lerp, reduced, smooth } from "./motion.ts";
import { drawNumber, numberWidth } from "./numerals.ts";

export const NEAR = 0.88; // how close the view is at rest
export const ROOT = -1.15; // where the roots begin

/** One flower on the plant: a card of the run, or on Home a deck. */
export interface Flower {
  id: string;
  species: Deck;
  miss: boolean;
  seed: number;
  year: number;
  /** The year as it is shown; null for a deck, whose name is HTML. */
  label: { circa: string; num: string; era: string } | null;
  title: string;
  /** Where it is, and where it is going. */
  p: number;
  at: number;
  side: number;
  /** How far it has opened, and how much of its year has been written. */
  open: number;
  grow: number;
  travels: boolean;
  /** On Home: how much it stands out as the chosen deck, 0 to 1. */
  lift: number | null;
  /** Where it was last drawn, and how wide its title is. */
  x?: number;
  y?: number;
  wide?: number;
}

export type View = "home" | "run" | "whole" | "walk";
export type Light = Deck | "lost" | "white";

export interface Hand { id: string; species: Deck; born: number; gone: number }
export interface Firefly { x: number; y: number; vx: number; gone: number }

/** A picture kept at three sizes: full, half and a quarter. */
type Kept = [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];

export class Scene {
  /** What is being painted on: the window's canvas, or for a while another (`onto`). */
  c: CanvasRenderingContext2D;
  // The window, in points.
  W = 390;
  H = 844;
  X = 0;
  /** Pixels to a point, and the most it may be; lowered on a phone that cannot keep up. */
  D = 2;
  fine = 2;
  /** The distance between two flowers, and how far down the chosen gap stands. */
  S = 150;
  FY = 290;

  // The view.
  view: View = "home";
  cam = 0;
  camV = 0;
  /** Where it is settling, or null while something holds it. */
  camTo: number | null = 0;
  camR = 0.42;
  zoom = 0.5;
  zoomTo = 0.5;
  /** Moves the middle of the view down, to show a whole plant. */
  shift = 0;
  /** 1 while looking back flower by flower. */
  closeUp = 0;
  /** How far down the way out and the score reach, at the top corners; 0 when they are not there. */
  corner = 0;
  /** The room a whole plant has: below what stands at the top, above what stands at the bottom. */
  room = { top: 0, bottom: 600 };
  /** Where the words begin, and how dark it is under them. */
  floor = 480;
  shade = 0;
  shadeTop = 600;
  veil: { color: RGB; alpha: number } = { color: [5, 10, 20], alpha: 0 };

  // What lives in it.
  flowers: Flower[] = [];
  hand: Hand | null = null;
  gap: number | null = null;
  charge = 0;
  holding = false;
  reach = 0;
  tipLag = 0;
  shiver = 0;
  flies: Firefly[] = [];
  /** How present the fireflies are: they fade in with a run. */
  company = 0;
  pulses: { p: number; r: number; speed: number; power: number }[] = [];
  sparks: { x: number; y: number; vx: number; vy: number; r: number; life: number; span: number; light: Light }[] = [];

  calm = reduced();
  /** A large plant on the move is drawn with thinner lines, which cost far less (`line` in plant.ts). */
  draft = false;
  private kept = new Map<string, Kept>();
  private glow: Record<Light, HTMLCanvasElement>;
  private inOrder: Flower[] = [];

  constructor(readonly canvas: HTMLCanvasElement) {
    this.c = canvas.getContext("2d", { alpha: false })!;
    const light = (kind: Deck | "lost") => glowPicture(HUE[kind].mid);
    this.glow = { inv: light("inv"), sci: light("sci"), his: light("his"), art: light("art"), obj: light("obj"), all: light("all"), lost: light("lost"), white: glowPicture([255, 244, 220]) };
  }

  get full() { return this.W + this.X * 2; }
  get over() { return this.view === "whole" || this.view === "walk"; }
  get small() { return this.H < 700; }
  /** Whether the plant, seen whole, is large enough to show its years. */
  get keepsYears() { return this.zoomTo >= 0.46; }

  measure(width: number, height: number, density: number) {
    const before = [this.W, this.S, this.D];
    this.H = height;
    this.W = Math.min(width, clamp(height * 0.54, 360, 460));
    this.X = (width - this.W) / 2;
    // A large window is drawn a little coarser rather than slower.
    this.D = Math.min(this.fine, density, Math.max(1, Math.sqrt(4e6 / (width * height))));
    this.canvas.width = Math.round(width * this.D);
    this.canvas.height = Math.round(height * this.D);
    this.S = clamp(height * 0.182, 116, 156);
    this.FY = height * (this.small ? 0.335 : 0.35);
    // Pictures painted for another size are painted again. Ones that are only finer than now needed are
    // kept: a phone that has fallen behind must not stop to paint every flower once more.
    if (this.W !== before[0] || this.S !== before[1] || this.D > before[2]) this.kept.clear();
  }

  // ----- where things are -----

  /** The space round the view's middle opens up, so the two flowers beside the chosen gap part for it. */
  private up(d: number, zoom: number) { return (d + (0.3 * zoom * d) / Math.sqrt(d * d + 0.22)) * this.S * zoom; }
  yOf(p: number) { return this.FY + this.shift - this.up(p - this.cam, this.zoom); }
  /** Where a flower will stand when a whole plant has come to rest in its room: what is laid over it goes by this. */
  restOf(p: number) {
    const middle = (this.flowers.length - 1) / 2;
    return { x: this.vine(p), y: (this.room.top + this.room.bottom) / 2 - this.up(p - middle, this.zoomTo) };
  }
  /** The plant on Home leans towards each of its flowers, which leaves their names room on the other side. */
  private vine(p: number) { return this.W * 0.5 + Math.cos(Math.PI * p) * 20 * (this.W / 390); }
  private wind(p: number, time: number) {
    return this.calm ? 0 : (Math.sin(time * 0.55 + p * 0.9) * 5 + Math.sin(time * 0.31 + p * 2.3) * 3) * Math.sqrt(this.zoom);
  }
  /** 0 close by, 1 when the whole plant is seen from far away. */
  get away() { return 1 - smooth((this.zoom - 0.1) / 0.6); }
  xOf(p: number, time: number) {
    if (this.flowers[0]?.lift != null) return this.vine(p) + this.wind(p, time) * 0.7;
    const near = (Math.sin(p * 1.2 + 0.7) * 27 + Math.sin(p * 0.47 + 2.2) * 24) * this.zoom ** 0.36;
    const far = Math.sin((p / Math.max(6, this.flowers.length)) * 5.4 + 0.5) * 24 + Math.sin(p * 0.9) * 3;
    const shaken = this.shiver ? Math.sin(time * 46 + p * 3) * this.shiver * 5 * Math.exp(-((p - this.cam) ** 2)) : 0;
    return this.W * 0.5 + lerp(near, far, this.away ** 2) * (this.W / 390) + this.wind(p, time) + shaken;
  }
  get tip() { return this.flowers.length - 1 + (this.flowers[0]?.lift != null ? 0.46 : 1.2); }
  /** How thick the stem is, from its root to its tip. */
  thick(p: number) { return 0.3 + 0.7 * smooth((this.tip - p) / Math.max(2.4, this.flowers.length * 0.5)); }

  /** The year at a place on the plant, between the flowers round it. */
  yearAt(p: number) {
    const line = this.inOrder;
    const first = line[0];
    const last = line.at(-1);
    if (!first || !last) return 1900;
    if (p <= first.p) return first.year - (first.p - p) * 260;
    if (p >= last.p) return Math.min(2030, last.year + (p - last.p) * 60);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1];
      const b = line[i];
      if (p <= b.p) return lerp(a.year, b.year, (p - a.p) / (b.p - a.p || 1));
    }
    return last.year;
  }
  /** Once a frame: a flower on its way to its true place is out of the array's order. */
  sort() { this.inOrder = [...this.flowers].sort((a, b) => a.p - b.p); }

  /** How long a petal is, and how far out from the stem a flower stands. From far away the plant keeps its fullness. */
  get petal() { return this.S * 0.36; }
  sizeOf(n: Flower) {
    const own = n.lift === null ? lerp(1, 0.78 + ((n.seed * 5) % 13) / 26, this.away) : lerp(0.86, 1.16, n.lift);
    return this.petal * this.zoom ** 0.38 * own;
  }
  outOf(n: Flower) {
    if (n.lift !== null) return (58 + 4 * n.lift) * (this.W / 390);
    const own = 0.2 + 0.8 * (((n.seed * 13) % 23) / 22);
    const high = clamp(n.p / Math.max(1, this.flowers.length - 1), 0, 1);
    const crown = Math.sin(Math.PI * (0.26 + 0.6 * high)) ** 0.9;
    return lerp(62, 26 + crown * own * clamp(this.flowers.length * 8.5, 40, 128), this.away) * (this.W / 390);
  }
  get bud(): [x: number, y: number] { return [this.W * 0.5, this.H - (this.small ? 58 : 76)]; }

  /** Paints on another canvas, as it would be painted here. */
  onto(other: CanvasRenderingContext2D, paint: () => void) {
    const here = this.c;
    this.c = other;
    try { paint(); } finally { this.c = here; }
  }

  // ----- pictures painted once and kept -----

  keep(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Kept {
    let set = this.kept.get(key);
    if (!set) {
      const full = picture(w * this.D, h * this.D, (c) => { c.scale(this.D, this.D); draw(c); });
      const halved = (from: HTMLCanvasElement) => picture(from.width / 2, from.height / 2, (c) => { c.imageSmoothingQuality = "high"; c.drawImage(from, 0, 0, c.canvas.width, c.canvas.height); });
      const half = halved(full);
      set = [full, half, halved(half)];
      this.kept.set(key, set);
    }
    return set;
  }
  /** The kept size nearest above the width it is shown at. */
  sized(set: Kept, w: number) { return set.find((el, i) => i === 2 || w * this.D > (set[i + 1]?.width ?? 0) * 1.1)!; }

  private flowerKept(n: Pick<Flower, "id" | "species" | "miss">) {
    const R = this.petal;
    return this.keep(`${n.id}${n.miss ? "/miss" : ""}`, R * 2.5, R * 2.5, (c) => { c.translate(R * 1.25, R * 1.25); flower(c, n.species, n.id, R, 1, n.miss); });
  }
  drawFlower(n: Flower, size: number) { this.c.drawImage(this.sized(this.flowerKept(n), size * 2.5), -size * 1.25, -size * 1.25, size * 2.5, size * 2.5); }
  leafPicture(i: number, w: number) {
    const L = this.S * 0.5;
    return this.sized(this.keep(`leaf/${i}`, L * 1.1, L * 1.1, (c) => { c.translate(L * 0.45, L * 1.05); leaf(c, L, i * 131 + 7); }), w);
  }
  /** A year that has been written, `h` high. */
  drawYear(n: Flower, num: string, x: number, y: number, h: number, alpha: number) {
    const PAD = 14;
    const full = 40 * (this.S / 150);
    const w = numberWidth(num, full);
    const set = this.keep(`year/${n.id}${n.miss ? "/miss" : ""}`, w + PAD * 2, full + PAD * 2, (c) => drawNumber(c, num, PAD, PAD, full, { weight: 2.1, color: yearColor(n), glow: 0.8 }));
    const k = h / full;
    this.c.globalAlpha = alpha;
    this.c.drawImage(this.sized(set, (w + PAD * 2) * k), x - PAD * k, y - PAD * k, (w + PAD * 2) * k, (full + PAD * 2) * k);
    this.c.globalAlpha = 1;
  }
  /** Painted ahead of need, one a frame, so a flight through time never waits for a flower. */
  prepare() {
    for (const n of this.flowers) if (!this.kept.has(`${n.id}${n.miss ? "/miss" : ""}`)) { this.flowerKept(n); return; }
    for (let i = 0; i < 9; i++) if (!this.kept.has(`leaf/${i}`)) { this.leafPicture(i, 1); return; }
    if (this.hand && !this.kept.has(this.hand.id)) this.flowerKept({ ...this.hand, miss: false });
  }
  /** The pictures of a run that is gone. */
  forget() { for (const key of this.kept.keys()) if (!key.startsWith("leaf/")) this.kept.delete(key); }

  light(kind: Light, x: number, y: number, r: number, alpha: number) {
    if (alpha <= 0.003) return;
    this.c.globalAlpha = Math.min(1, alpha);
    this.c.drawImage(this.glow[kind], x - r, y - r, r * 2, r * 2);
    this.c.globalAlpha = 1;
  }
  burst(x: number, y: number, light: Light, n: number, power: number) {
    if (this.calm) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const v = (30 + Math.random() * 150) * power;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, r: 0.8 + Math.random() * 1.8, life: 1, span: 0.8 + Math.random() * 1.5, light });
    }
  }
}

export const yearColor = (n: Flower) => (n.miss ? "214,222,240" : "255,250,238");

/** The colour of the air at a time: earth, moss, deep water, dusk, dawn. */
const AIR: [year: number, RGB][] = [
  [-3000, [40, 22, 14]], [-400, [58, 38, 22]], [900, [26, 54, 42]], [1500, [12, 60, 66]], [1780, [16, 58, 88]],
  [1880, [30, 50, 98]], [1945, [60, 54, 104]], [1985, [100, 66, 100]], [2020, [146, 88, 92]],
];
export function air(year: number): RGB {
  const i = AIR.findIndex(([y]) => year <= y);
  if (i === 0) return AIR[0][1];
  if (i < 0) return AIR[AIR.length - 1][1];
  const [from, a] = AIR[i - 1];
  const [to, b] = AIR[i];
  const k = (year - from) / (to - from);
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
}
export { rgba };
