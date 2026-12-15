// What grows in the garden: a flower for each category and one for all of them mixed, drawn as light
// through petals; leaves; and the soft shapes of the world around them. Nothing here knows the rules.

import type { Deck } from "@timetrivia/shared";
import { createRandom } from "@timetrivia/shared";

export type RGB = readonly [number, number, number];
export interface Hue { light: RGB; mid: RGB; deep: RGB }
type Ctx = CanvasRenderingContext2D;

export const SPECIES = ["inv", "sci", "his", "art", "obj"] as const;

/** The colour of each category (PRD 7.2). `lost` is a card that was misplaced: pale, like a flower in moonlight. */
export const HUE: Record<Deck | "lost", Hue> = {
  inv: { light: [255, 226, 150], mid: [255, 178, 66], deep: [196, 92, 20] },
  sci: { light: [186, 226, 255], mid: [84, 160, 255], deep: [38, 66, 190] },
  his: { light: [255, 196, 170], mid: [255, 96, 78], deep: [176, 22, 52] },
  art: { light: [246, 200, 255], mid: [204, 104, 250], deep: [106, 34, 170] },
  obj: { light: [214, 255, 232], mid: [92, 222, 176], deep: [14, 122, 112] },
  all: { light: [255, 246, 228], mid: [238, 206, 226], deep: [92, 70, 140] },
  lost: { light: [186, 198, 224], mid: [112, 128, 164], deep: [60, 70, 104] },
};

export const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

interface Ring { n: number; L: number; W: number; fan?: boolean; round?: boolean; ruffle?: number; curl?: number }
interface Kind { rings: Ring[]; fibres: number; stamens: number; stamenL: number; corona?: number; coronaL?: number; globe?: number }

const KINDS: Record<Deck, Kind> = {
  // Two rings of broad, ruffled petals: a poppy.
  his: { rings: [{ n: 5, L: 1, W: 0.6, fan: true, ruffle: 0.035 }, { n: 5, L: 0.74, W: 0.5, fan: true, ruffle: 0.045 }], fibres: 12, stamens: 26, stamenL: 0.3 },
  // Long pointed petals round a corona of fine threads: a passionflower.
  sci: { rings: [{ n: 9, L: 1, W: 0.2 }, { n: 9, L: 0.8, W: 0.17 }], fibres: 6, corona: 64, coronaL: 0.56, stamens: 8, stamenL: 0.24 },
  // Six long petals that bend, and stamens that reach past the middle: a lily.
  art: { rings: [{ n: 3, L: 1, W: 0.36, curl: 0.2 }, { n: 3, L: 0.94, W: 0.3, curl: 0.24 }, { n: 5, L: 0.5, W: 0.2, curl: -0.14 }], fibres: 10, stamens: 6, stamenL: 0.62 },
  // Many rounded petals: a water lily.
  obj: { rings: [{ n: 13, L: 1, W: 0.21, round: true }, { n: 11, L: 0.76, W: 0.19, round: true }, { n: 8, L: 0.5, W: 0.16, round: true }], fibres: 6, stamens: 18, stamenL: 0.2 },
  // A globe of threads with a spark at the end of each: an allium.
  inv: { globe: 120, rings: [{ n: 7, L: 0.5, W: 0.16 }], fibres: 5, stamens: 10, stamenL: 0.16 },
  // All five lights in one flower, a petal of each in turn.
  all: { rings: [{ n: 10, L: 1, W: 0.25, round: true }, { n: 10, L: 0.78, W: 0.2 }, { n: 5, L: 0.46, W: 0.2, round: true }], fibres: 7, stamens: 22, stamenL: 0.24 },
};

interface PetalShape { fan?: boolean; round?: boolean; ruffle?: number; curl?: number }

function petal(c: Ctx, L: number, W: number, hue: Hue, fibres: number, o: PetalShape, rnd: () => number, body: number, lit = 1) {
  const steps = 14;
  const phase = rnd() * 6.28;
  const at = (f: number, s: number): [number, number] => {
    const wide = o.fan ? s ** 0.66 * (1 - 0.16 * s ** 6) : o.round ? s ** 0.72 * (1 - s ** 5) ** 0.5 : Math.sin(Math.PI * s ** 0.82) ** 0.9;
    const ruffle = (o.ruffle ?? 0) * L * Math.sin(f * 7 + phase) * s ** 3;
    return [f * W * L * wide + (o.curl ?? 0) * L * s * s, -L * s * (1 - (o.fan ? 0.26 : 0.04) * f * f * s) + ruffle];
  };
  const edge = () => {
    c.beginPath();
    for (let i = 0; i <= steps; i++) c.lineTo(...at(-1, i / steps));
    if (o.fan) for (let i = -11; i <= 11; i++) c.lineTo(...at(i / 12, 1));
    for (let i = steps; i >= 0; i--) c.lineTo(...at(1, i / steps));
  };
  const fill = c.createRadialGradient(0, 0, L * 0.04, 0, 0, L);
  fill.addColorStop(0, rgba(hue.deep, 0.75 * body));
  fill.addColorStop(0.45, rgba(hue.mid, 0.4 * body));
  fill.addColorStop(0.9, rgba(hue.light, 0.26 * body));
  fill.addColorStop(1, rgba(hue.light, 0.1 * body));
  c.globalCompositeOperation = "source-over";
  edge();
  c.fillStyle = fill;
  c.fill();
  c.globalCompositeOperation = "lighter";
  const veins = c.createRadialGradient(0, 0, L * 0.1, 0, 0, L);
  veins.addColorStop(0, rgba(hue.mid, 0.04 * lit));
  veins.addColorStop(0.5, rgba(hue.mid, 0.2 * lit));
  veins.addColorStop(1, rgba(hue.light, 0.26 * lit));
  c.strokeStyle = veins;
  c.lineWidth = 0.7;
  for (let k = -fibres; k <= fibres; k++) {
    c.beginPath();
    for (let i = 1; i <= steps; i++) c.lineTo(...at((k / fibres) * 0.96, i / steps));
    c.stroke();
  }
  edge();
  c.strokeStyle = rgba(hue.light, 0.3 * lit);
  c.lineWidth = 0.7;
  c.stroke();
}

/**
 * Draws a flower round 0, 0 facing up, with petals R long. `open` runs from a closed bud (0) to a
 * full flower (1). `lost` draws the pale one that hangs its head. The same id always gives the same flower.
 */
export function flower(c: Ctx, species: Deck, id: string, R: number, open = 1, lost = false) {
  const kind = KINDS[species];
  const hue = lost ? HUE.lost : HUE[species];
  const rnd = createRandom(hash(id)).next;
  const o = Math.max(0, open);
  const k = Math.min(1, o);
  const gather = 0.1 + 0.9 * k;
  const spin = rnd() * 0.6 - 0.3;
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  c.rotate(lost ? Math.PI * 0.92 * k : 0);
  // Seen a little from the side, each at its own angle.
  const turn = rnd() * 3.1;
  c.rotate(turn * k);
  c.scale(1, 1 - 0.24 * k);
  c.rotate(-turn * k);
  if (lost) c.scale(0.8, 0.94);
  const span = lost ? 0.46 : 1; // a lost flower stays half closed, its petals hanging
  if (kind.globe) {
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < kind.globe; i++) {
      // Points spread evenly over a ball, seen from the front.
      const y = 1 - (2 * (i + 0.5)) / kind.globe;
      const ring = Math.sqrt(1 - y * y);
      const a = i * 2.39996 + spin;
      const z = Math.sin(a) * ring;
      const px = Math.cos(a) * ring * (0.22 + 0.78 * k) * span;
      const py = y * (0.55 + 0.45 * k) - (1 - k) * 0.35 - (lost ? 0.3 : 0);
      const r = R * (0.84 + rnd() * 0.16) * (0.62 + 0.38 * k);
      const near = 0.35 + (0.65 * (z + 1)) / 2;
      c.strokeStyle = rgba(hue.mid, 0.3 * near);
      c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(px * r * 0.5, py * r * 0.34, px * r, py * r);
      c.stroke();
      c.fillStyle = rgba(hue.light, 0.9 * near);
      c.beginPath();
      c.arc(px * r, py * r, (0.8 + 1.1 * near) * (R / 56), 0, 7);
      c.fill();
    }
  }
  kind.rings.forEach((ring, ri) => {
    const petals = Array.from({ length: ring.n }, (_, i) => {
      const a = ((i + (ri % 2) * 0.5) / ring.n) * Math.PI * 2 + spin + (rnd() - 0.5) * 0.16;
      return { i, a: ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI };
    }).sort((p, q) => Math.abs(q.a) - Math.abs(p.a));
    for (const { i, a } of petals) {
      c.save();
      c.rotate(a * gather * span);
      const L = R * ring.L * (0.72 + 0.28 * o) * (0.93 + rnd() * 0.12);
      const own = species === "all" && !lost ? HUE[SPECIES[(i * 2 + ri * 3) % 5]] : hue;
      petal(c, L, ring.W * (0.42 + 0.58 * k), own, kind.fibres, { ...ring, curl: (ring.curl ?? 0) * (a < 0 ? -1 : 1) * k }, rnd, 0.9 + ri * 0.12, (0.28 + 0.72 * k) * (lost ? 0.5 : 1));
      c.restore();
    }
  });
  c.globalCompositeOperation = "lighter";
  if (kind.corona && kind.coronaL && k > 0.1) {
    for (let i = 0; i < kind.corona; i++) {
      const a = (i / kind.corona) * Math.PI * 2;
      const l = R * kind.coronaL * k * (0.9 + 0.1 * Math.sin(i * 3)) * (lost ? 0.5 : 1);
      const x = Math.cos(a) * l;
      const y = Math.sin(a) * l;
      const g = c.createLinearGradient(0, 0, x, y);
      g.addColorStop(0.2, rgba(hue.deep, 0.1));
      g.addColorStop(0.62, rgba([235, 240, 255], 0.55));
      g.addColorStop(1, rgba(hue.mid, 0.75));
      c.strokeStyle = g;
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(x * 0.2, y * 0.2);
      c.lineTo(x, y);
      c.stroke();
    }
  }
  if (!lost) {
    for (let i = 0; i < (k > 0.4 ? kind.stamens : 0); i++) {
      const a = (i / kind.stamens) * Math.PI * 2 + rnd() * 0.3;
      const l = R * kind.stamenL * k * (0.65 + rnd() * 0.35);
      const x = Math.cos(a) * l;
      const y = Math.sin(a) * l;
      c.strokeStyle = rgba([255, 244, 214], 0.45);
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(x * 0.3, y * 0.8, x, y);
      c.stroke();
      c.fillStyle = rgba([255, 240, 196], 0.95);
      c.beginPath();
      c.arc(x, y, 1.3 * (R / 56), 0, 7);
      c.fill();
    }
    const heart = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.34);
    heart.addColorStop(0, rgba([255, 246, 222], 0.75 * k + 0.1));
    heart.addColorStop(1, rgba(hue.mid, 0));
    c.fillStyle = heart;
    c.beginPath();
    c.arc(0, 0, R * 0.34, 0, 7);
    c.fill();
  }
  c.restore();
}

/** A leaf from 0, 0 pointing up, L long. */
export function leaf(c: Ctx, L: number, seed: number) {
  const rnd = createRandom(seed).next;
  const tint = mix([46, 138, 122], [116, 150, 92], rnd());
  const hue: Hue = { light: mix(tint, [235, 255, 225], 0.55), mid: tint, deep: mix(tint, [6, 34, 46], 0.72) };
  petal(c, L, 0.15 + rnd() * 0.06, hue, 7, { curl: 0.2 + rnd() * 0.22 }, rnd, 1.2, 0.8);
  c.strokeStyle = rgba(hue.light, 0.5);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(L * 0.02, -L * 0.5, L * 0.28, -L * 0.96);
  c.stroke();
}

export function picture(w: number, h: number, draw: (c: Ctx) => void): HTMLCanvasElement {
  const el = document.createElement("canvas");
  el.width = Math.max(1, Math.ceil(w));
  el.height = Math.max(1, Math.ceil(h));
  draw(el.getContext("2d")!);
  return el;
}

/** The same picture at another size, smoothed: going small and back is the blur. */
const resized = (from: HTMLCanvasElement, w: number, h: number) => picture(w, h, (c) => {
  c.imageSmoothingQuality = "high";
  c.drawImage(from, 0, 0, c.canvas.width, c.canvas.height);
});

/** A soft round light, drawn at any size. */
export const glowPicture = (color: RGB) => picture(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, rgba(color, 1));
  g.addColorStop(0.25, rgba(color, 0.42));
  g.addColorStop(0.6, rgba(color, 0.09));
  g.addColorStop(1, rgba(color, 0));
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});

/** A flower close to the eye and out of focus. */
export const nearFlower = (species: Deck, seed: number) => {
  const sharp = picture(64, 64, (c) => { c.translate(32, 32); flower(c, species, `near${seed}`, 20); });
  return resized(resized(sharp, 11, 11), 64, 64);
};

/** Other plants, far off in the haze: `beds` times four of them, side by side. The strip repeats from top to bottom. */
export const farGarden = (bed: number, h: number, beds: number, seed: number) => {
  const w = bed * beds;
  const sharp = picture(w, h, (c) => {
    const rnd = createRandom(seed).next;
    Array.from({ length: beds * 4 }, (_, i) => Math.floor(i / 4) + [0.07, 0.3, 0.71, 0.95][i % 4]).forEach((place, i) => {
      const x0 = bed * place + rnd() * 5;
      const turns = 1 + (i % 2);
      const amp = 5 + rnd() * 7;
      const x = (y: number) => x0 + Math.sin((y / h) * Math.PI * 2 * turns + i) * amp;
      c.globalCompositeOperation = "source-over";
      c.strokeStyle = "rgba(170,226,214,0.5)";
      c.lineWidth = 0.9;
      c.beginPath();
      for (let y = 0; y <= h; y += 4) c.lineTo(x(y), y);
      c.stroke();
      for (let j = 0; j < 4; j++) {
        const y = h * ((j + 0.2 + rnd() * 0.75) / 4.2);
        const fx = x(y) + (j % 2 ? 1 : -1) * (7 + rnd() * 6);
        c.strokeStyle = "rgba(170,226,214,0.45)";
        c.beginPath();
        c.moveTo(x(y + 6), y + 6);
        c.quadraticCurveTo(x(y), y, fx, y);
        c.stroke();
        c.save();
        c.translate(fx, y);
        c.globalAlpha = 0.8;
        flower(c, SPECIES[Math.floor(rnd() * 5)], `far${i}-${j}`, 3.5 + rnd() * rnd() * 9);
        c.restore();
      }
    });
  });
  return resized(resized(sharp, w / 2.2, h / 2.2), w, h);
};

/** Mist: slow, soft noise that repeats, white with its density in alpha. Its outer two pixels are there to be sampled past the edge. */
export const mist = (seed: number) => {
  const N = 96;
  const rnd = createRandom(seed).next;
  const ease = (k: number) => k * k * (3 - 2 * k);
  const layer = (n: number) => {
    const v = Array.from({ length: n * n }, rnd);
    const at = (i: number, j: number) => v[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
    return (x: number, y: number) => {
      const x0 = Math.floor(x * n);
      const y0 = Math.floor(y * n);
      const u = ease(x * n - x0);
      const w = ease(y * n - y0);
      return (at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - w) + (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * w;
    };
  };
  const [a, b, d] = [layer(3), layer(6), layer(12)];
  const M = N + 4;
  return picture(M, M, (c) => {
    const data = c.createImageData(M, M);
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const u = (x - 2 + N) / N;
      const w = (y - 2 + N) / N;
      const thick = Math.max(0, (a(u, w) * 0.55 + b(u, w) * 0.3 + d(u, w) * 0.15 - 0.42) * 2.6);
      const i = (y * M + x) * 4;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = 255;
      data.data[i + 3] = Math.min(255, thick * 190);
    }
    c.putImageData(data, 0, 0);
  });
};

/** Fine grain, so the long dark gradients never show bands. */
export const grain = () => picture(256, 256, (c) => {
  const data = c.createImageData(256, 256);
  for (let i = 0; i < data.data.length; i += 4) {
    data.data[i] = data.data[i + 1] = data.data[i + 2] = Math.random() * 255;
    data.data[i + 3] = 9;
  }
  c.putImageData(data, 0, 0);
});
