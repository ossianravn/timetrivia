// The plant: its roots, the stem woven from five threads of light, leaves, flowers on threads of their
// own, and the year and title across from each flower.

import { flower, HUE, mix, rgba, SPECIES, type RGB } from "./flora.ts";
import { clamp, lerp, smooth } from "./motion.ts";
import { drawNumber, numberWidth } from "./numerals.ts";
import { ROOT, yearColor, type Flower, type Scene } from "./scene.ts";

const FONT = '"Hanken Grotesk", system-ui, sans-serif';

/**
 * Sets the colour and width of a line. One wider than a pixel costs many times one that is not, so
 * while a large plant moves (`draft`) a thin line is drawn a pixel wide and as much stronger: the same
 * light, a little crisper. At rest the plant is painted as it is.
 */
function line(s: Scene, color: RGB, alpha: number, width: number) {
  const pixels = width * s.D;
  const thin = s.draft && pixels > 1 && pixels < 2.4;
  s.c.strokeStyle = rgba(color, thin ? Math.min(1, alpha * pixels) : alpha);
  s.c.lineWidth = thin ? 0.999 / s.D : width;
}

/** Leaves are drawn before the stem, so it runs in front of them. */
export function drawLeaves(s: Scene, time: number) {
  const { c, S, zoom, calm } = s;
  for (const n of s.flowers) {
    const y = s.yOf(n.p);
    if (y < -S || y > s.H + S) continue;
    const sway = calm ? 0 : Math.sin(time * 0.7 + n.seed) * 0.06;
    for (let i = 0; i < 4; i++) {
      // Clear of the year, which stands across from the flower.
      const p = n.p + [-0.5, -0.22, 0.36, 0.2][i] + ((n.seed * (i + 3)) % 10) * 0.01;
      if (p < ROOT + 0.3) continue;
      const own = ((n.seed * 7 + i * 31) % 10) / 10;
      const L = S * 0.5 * zoom ** 0.4 * smooth(n.open * 1.3 - 0.15 - i * 0.05) * (0.42 + own * 0.5) * (0.55 + 0.45 * s.thick(p));
      if (L < 2) continue;
      const dir = i % 2 ? n.side : -n.side;
      c.save();
      c.translate(s.xOf(p, time), s.yOf(p));
      c.rotate(dir * (0.72 + own * 0.62) + sway * (1 + i * 0.3));
      if (dir < 0) c.scale(-1, 1);
      c.globalAlpha = 0.92;
      c.drawImage(s.leafPicture((n.seed + i * 3) % 9, L * 1.1), -L * 0.45, -L * 1.05, L * 1.1, L * 1.1);
      c.restore();
    }
    // Here and there a tendril of its own, curled.
    if (n.seed % 3 !== 1 || zoom < 0.5) continue;
    const x = s.xOf(n.p + 0.36, time);
    const ty = s.yOf(n.p + 0.36);
    c.strokeStyle = `rgba(150,226,200,${0.55 * smooth(n.open)})`;
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(x, ty);
    for (let j = 0; j <= 40; j++) {
      const k = j / 40;
      const a = 1.2 + k * 9;
      const r = 9 * (1 - k * 0.8) * smooth(n.open);
      c.lineTo(x + n.side * (k * 26 + 6 + Math.cos(a) * r - 4), ty - 12 * Math.min(1, k * 3) + Math.sin(a + sway * 4) * r);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
}

export function drawStem(s: Scene, time: number) {
  const { c, zoom } = s;
  const seen = (s.H / (s.S * zoom)) * 1.1;
  const from = Math.max(ROOT, s.cam - seen);
  const to = Math.min(s.tip, s.cam + seen);
  // On the move, a large plant's stem has no two points closer than one point of the screen.
  const step = Math.max(clamp(0.045 / Math.sqrt(zoom), 0.045, 0.14), s.draft ? 1 / (s.S * zoom) : 0);
  const points: { p: number; x: number; y: number; thin: number }[] = [];
  for (let p = from; p <= to + step * 0.5; p += step) {
    const q = Math.min(p, to);
    points.push({ p: q, x: s.xOf(q, time), y: s.yOf(q), thin: s.thick(q) });
  }
  if (points.length < 2) return;
  const w = 5.2 * zoom ** 0.42;
  c.lineCap = "round";
  c.lineJoin = "round";
  // A soft light round the whole of it.
  c.globalCompositeOperation = "lighter";
  for (const [wide, a] of [[w * 9, 0.016], [w * 5, 0.026], [w * 2.8, 0.045]]) {
    c.strokeStyle = rgba([128, 226, 206], a);
    c.lineWidth = wide;
    c.beginPath();
    for (const q of points) c.lineTo(q.x, q.y);
    c.stroke();
  }
  c.globalCompositeOperation = "source-over";
  // Its body, dark green, so the threads lie on something. Drawn in twelve lengths, each a little thinner.
  c.strokeStyle = "rgba(14,50,52,0.78)";
  c.lineCap = "butt";
  const part = Math.max(4, Math.ceil(points.length / 12));
  for (let i = 0; i < points.length - 1; i += part) {
    c.lineWidth = w * 2 * points[Math.min(points.length - 1, i + (part >> 1))].thin;
    c.beginPath();
    for (let j = i; j <= Math.min(points.length - 1, i + part); j++) c.lineTo(points[j].x, points[j].y);
    c.stroke();
  }
  c.lineCap = "round";
  // The threads: bright where they pass in front, dim where they pass behind.
  const flow = s.calm ? 0 : time * 0.14;
  for (const front of [false, true]) {
    for (let k = 0; k < (zoom < 0.5 ? 5 : 10); k++) {
      const main = k < 5;
      const color: RGB = main ? mix(HUE[SPECIES[k]].mid, [196, 255, 232], 0.22) : [150, 220, 196];
      const phase = (k / 5) * 6.283 + (main ? 0 : 0.6) + flow;
      const out = w * (main ? 1 : 1.25);
      let drawing = false;
      line(s, color, (front ? 0.92 : 0.26) * (main ? 1 : 0.36), (main ? 1.45 : 0.7) * Math.max(0.62, zoom ** 0.36));
      c.beginPath();
      for (const q of points) {
        const a = q.p * (main ? 4.1 : 6.3) + phase;
        const here = Math.cos(a) > -0.12 === front;
        const x = q.x + Math.sin(a) * out * q.thin;
        if (drawing) c.lineTo(x, q.y); else if (here) c.moveTo(x, q.y);
        drawing = here;
      }
      c.stroke();
    }
  }
}

export function drawRoots(s: Scene, time: number) {
  const { c, zoom } = s;
  const y0 = s.yOf(ROOT);
  if (y0 > s.H + 60) return;
  const x0 = s.xOf(ROOT, time);
  c.lineCap = "round";
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 13; i++) {
    const a = (i / 12 - 0.5) * 2.5;
    const length = s.S * zoom ** 0.7 * (0.75 + ((i * 37) % 10) * 0.07);
    const color = mix(HUE[SPECIES[i % 5]].mid, [255, 220, 180], 0.35);
    let x = x0;
    let y = y0 - 4;
    let dir = a * 0.34;
    for (let j = 0; j < 12; j++) {
      line(s, color, 0.5 * (1 - j / 12) ** 1.3, Math.max(0.5, 1.7 * (1 - j / 13)) * Math.max(0.6, zoom ** 0.4));
      c.beginPath();
      c.moveTo(x, y);
      dir = lerp(dir, a, 0.2) + Math.sin(j * 1.7 + i * 2.1) * 0.22;
      x += (Math.sin(dir) * length) / 12;
      y += (Math.cos(dir) * length) / 12;
      c.lineTo(x, y);
      c.stroke();
    }
  }
  c.globalCompositeOperation = "source-over";
}

/** Where the plant is still growing: a young frond, curled. */
export function drawTip(s: Scene, time: number) {
  const { c, zoom } = s;
  const y = s.yOf(s.tip);
  if (y < -80) return;
  const x = s.xOf(s.tip, time);
  const r = 13 * zoom ** 0.36;
  const sway = s.calm ? 0 : Math.sin(time * 0.9) * 0.12;
  c.globalCompositeOperation = "lighter";
  for (let k = 0; k < 3; k++) {
    c.strokeStyle = rgba(k ? [130, 214, 186] : [196, 246, 214], k ? 0.3 : 0.8);
    c.lineWidth = k ? 0.7 : 1.5 * Math.max(0.7, zoom ** 0.3);
    c.beginPath();
    c.moveTo(x, y);
    for (let i = 1; i <= 46; i++) {
      const a = (i / 46) * (10.4 + sway);
      const rr = r * (1 - i / 50) + k * 1.4;
      c.lineTo(x + r - Math.cos(a) * rr, y - Math.sin(a) * rr);
    }
    c.stroke();
  }
  s.light("obj", x + r, y, r * 1.8, 0.3);
  c.globalCompositeOperation = "source-over";
}

/** Draws a flower and leaves its place on it; a flower out of view has none. */
export function drawFlower(s: Scene, n: Flower, time: number) {
  const { c, zoom, calm, away } = s;
  const y = s.yOf(n.p);
  const size = s.sizeOf(n);
  n.x = n.y = undefined;
  if (y < -size * 3 || y > s.H + size * 3) return;
  const sway = calm ? 0 : Math.sin(time * 0.8 + n.seed) * 0.05 + Math.sin(time * 0.43 + n.seed * 2) * 0.04;
  // Seen from far away a flower rises from lower down, so the whole plant reaches upward.
  const foot = Math.max(ROOT + 0.25, n.p - lerp(0.4, 0.8 + s.flowers.length * 0.14, away));
  const stemX = s.xOf(foot, time);
  const stemY = s.yOf(foot);
  const out = s.outOf(n) * lerp(0.25, 1, smooth(n.open));
  const x = s.xOf(n.p, time) + n.side * out + sway * 60 * zoom;
  const hue = n.miss ? HUE.lost : HUE[n.species];
  // The flower's own thread leaves the stem and bends out to it.
  for (let k = 0; k < 3; k++) {
    line(s, mix(hue.mid, [150, 230, 196], lerp(0.4, 0.72, away)), (k ? 0.34 : 0.95) * lerp(1, 0.62, away), k ? 0.7 : 1.6 * Math.max(0.55, zoom ** 0.36));
    const rise = stemY - y;
    c.beginPath();
    c.moveTo(stemX + k * n.side, stemY);
    c.bezierCurveTo(stemX + n.side * (4 + k * 3), stemY - rise * 0.5, x - n.side * out * 0.34, y + rise * 0.26 + k * 2, x, y);
    c.stroke();
  }
  let lit = (n.lift ?? 0) * (calm ? 0.8 : 0.8 + 0.2 * Math.sin(time * 1.4));
  for (const q of s.pulses) lit = Math.max(lit, q.power * Math.exp(-(((Math.abs(n.p - q.p) - q.r) * 1.5) ** 2)));
  c.globalCompositeOperation = "lighter";
  s.light(n.miss ? "lost" : n.species, x, y, size * (2 + lit), (n.miss ? 0.12 : 0.26) * smooth(n.open) + lit * 0.45);
  c.globalCompositeOperation = "source-over";
  c.save();
  c.translate(x, y);
  c.rotate(n.side * 0.34 + sway * 1.4);
  const shown = size * (calm ? 1 : 1 + Math.sin(time * 0.7 + n.seed) * 0.012) * (1 + (n.lift === null ? lit * 0.09 : 0));
  if (n.open >= 0.999) s.drawFlower(n, shown);
  else flower(c, n.species, n.id, shown * (0.55 + 0.45 * Math.max(0, n.open)), n.open, n.miss);
  c.restore();
  c.globalCompositeOperation = "source-over";
  n.x = x;
  n.y = y;
}

/** Light running along the stem from where it was lit. */
export function drawPulses(s: Scene, time: number) {
  s.c.globalCompositeOperation = "lighter";
  for (const q of s.pulses) for (const way of [-1, 1]) {
    const p = q.p + way * q.r;
    if (p > ROOT && p < s.tip) s.light("white", s.xOf(p, time), s.yOf(p), 22 * s.zoom ** 0.5, q.power);
  }
  s.c.globalCompositeOperation = "source-over";
}

/** Lines no wider than `width`. A long word may break where the card has a soft hyphen. */
function wrapped(c: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let open = ""; // what joins the next piece to the line: a space, or nothing inside a word
  for (const piece of text.split(/(?<=[ \u00ad])/)) {
    const part = piece.slice(0, /[ \u00ad]$/.test(piece) ? -1 : undefined);
    const inside = piece.endsWith("\u00ad");
    const line = lines.at(-1);
    if (line !== undefined && c.measureText(line + open + part + (inside ? "-" : "")).width <= width) lines[lines.length - 1] = line + open + part;
    else {
      if (line !== undefined && open === "") lines[lines.length - 1] = `${line}-`;
      lines.push(part);
    }
    open = inside ? "" : " ";
  }
  return lines;
}

/**
 * The year and the title across the stem from a flower. Called twice a frame: the year goes under the
 * glow, and `titles` (with "c." and "BC") over it, where small text stays sharp.
 */
export function drawLabel(s: Scene, n: Flower, time: number, titles: boolean) {
  if (n.x === undefined || n.y === undefined || !n.label || n.grow <= 0) return;
  const { c, W, S, zoom, floor, over } = s;
  const at = n.y;
  let inView = smooth((floor - 14 - at) / 46) * smooth((at - 34) / 44);
  // A small plant seen whole keeps its years; a larger one lets go of them on the way out.
  const near = !over ? smooth((zoom - 0.3) / 0.16) : s.keepsYears ? smooth((zoom - 0.4) / 0.06) : smooth((zoom - 0.5) / 0.1);
  if (near <= 0) return;
  const focus = Math.exp(-((n.p - s.cam) ** 2) * 0.9);
  const { circa, num, era } = n.label;
  const side = -n.side; // the year stands across the stem from its flower
  const inset = 28 * (W / 390) * Math.max(0.7, zoom);
  const stem = s.xOf(n.p, time);
  const widths = (h: number) => {
    c.font = `500 ${Math.round(h * 0.42)}px ${FONT}`;
    const w = numberWidth(num, h);
    const before = circa ? c.measureText(circa).width + 7 : 0;
    return { w, before, total: before + w + (era ? c.measureText(era).width + 7 : 0) };
  };
  let h = lerp(27, 40, focus) * clamp(zoom ** 0.5, 0.62, 1) * (S / 150);
  // "c. 2600 BC" is long: it is written smaller rather than over the stem.
  h *= Math.min(1, ((side > 0 ? W - stem : stem) - 16 - inset * 0.55) / widths(h).total);
  const { w, before, total } = widths(h);
  const x = clamp(side > 0 ? stem + inset : stem - inset - total, 16, W - 16 - total);
  // It gives way to the score and the way out in the corners above it.
  const wide = Math.max(total, n.wide ?? 0);
  if (s.corner && (side > 0 ? x + wide > W - 100 : s.X + x + total - wide < 64)) inView *= smooth((at - s.corner - 22) / 30);
  const show = near * lerp(1, inView, over ? s.closeUp : 1);
  if (show <= 0) return;
  const titled = smooth((zoom - 0.66) / 0.24) * smooth((n.grow - 0.55) / 0.45) * lerp(1, smooth((floor - 44 - at) / 34), over ? s.closeUp : 1);
  const y = at - h * 0.5 - 12 * titled;
  const alpha = show * (n.miss ? 0.72 : 1);
  if (!titles) {
    if (n.grow >= 1) s.drawYear(n, num, x + before, y, h, alpha);
    else drawNumber(c, num, x + before, y, h, { grow: n.grow, weight: lerp(1.5, 2.2, focus), color: yearColor(n), alpha, glow: 0.8 });
    return;
  }
  c.textBaseline = "alphabetic";
  c.textAlign = "left";
  c.fillStyle = `rgba(255,250,240,${0.82 * alpha * smooth(n.grow * 1.6 - 0.5)})`;
  if (circa) c.fillText(circa, x, y + h);
  if (era) c.fillText(era, x + before + w + 7, y + h);
  if (titled <= 0) return;
  // Kept as a picture: its soft shadow is costly to draw each frame.
  const size = 16.5 * (S / 150) ** 0.5;
  const room = W * 0.5 - 28 * (W / 390) - 38;
  const high = (size + 3.5) * 3 + 16;
  const [title] = s.keep(`title/${n.id}/${side}`, room + 24, high, (d) => {
    let px = size;
    const font = () => { d.font = `500 ${px}px ${FONT}`; };
    font();
    const longest = Math.max(...n.title.split(/[ \u00ad]/).map((word) => d.measureText(word).width));
    if (longest > room) { px *= Math.max(0.74, room / longest); font(); }
    d.textBaseline = "alphabetic";
    d.textAlign = side > 0 ? "left" : "right";
    d.shadowColor = "rgba(0,10,20,0.6)";
    d.shadowBlur = 6 * s.D;
    d.fillStyle = "rgba(255,252,246,0.96)";
    const lines = wrapped(d, n.title, room).slice(0, 3);
    lines.forEach((line, i) => d.fillText(line, side > 0 ? 12 : room + 12, size + 6 + i * (px + 3.5)));
    n.wide = Math.max(...lines.map((line) => d.measureText(line).width));
  });
  c.globalAlpha = titled * alpha;
  c.drawImage(title, side > 0 ? Math.min(x + 1, W - 20 - (n.wide ?? 0)) - 12 : x + total - room - 12, y + h + 15 - size, room + 24, high);
  c.globalAlpha = 1;
}

/** Seen whole, the plant now and then lets one flower light up and say its year: it can be touched. */
export function createWhisper(s: Scene) {
  let now_: { n: Flower; at: number; under: boolean } | null = null;
  return (now: number, since: number) => {
    const { c, W } = s;
    if (s.view !== "whole" || now - since < 3400 || s.keepsYears) { now_ = null; return; }
    const h = 19;
    if (!now_ || now - now_.at > 3300) {
      const rest = s.flowers.filter((n) => n !== now_?.n && n.x !== undefined && n.label);
      const n = rest[Math.floor(Math.random() * rest.length)];
      if (!n) return;
      // Above or below the flower, wherever the others leave more room.
      const free = (y: number) => Math.min(...s.flowers.map((m) => (m === n || m.x === undefined ? 1e4 : Math.hypot((m.x - n.x!) * 0.7, m.y! - y - h / 2))));
      const r = s.sizeOf(n) * 0.95;
      now_ = { n, at: now, under: free(n.y! + r) > free(n.y! - r - h) };
    }
    const { n, at, under } = now_;
    const k = (now - at) / 2700;
    if (k >= 1 || n.x === undefined || n.y === undefined || !n.label) return;
    const a = smooth(k / 0.22) * smooth((1 - k) / 0.3);
    const { circa, num, era } = n.label;
    c.font = `500 ${h * 0.62}px ${FONT}`;
    const before = circa ? c.measureText(circa).width + 4 : 0;
    const w = numberWidth(num, h);
    const total = before + w + (era ? c.measureText(era).width + 4 : 0);
    const x = clamp(n.x - total / 2, 14, W - 14 - total);
    const r = s.sizeOf(n) * 0.95;
    const y = under ? n.y + r : n.y - r - h;
    c.globalCompositeOperation = "lighter";
    s.light(n.miss ? "lost" : n.species, n.x, n.y, s.sizeOf(n) * 2.6, 0.75 * a);
    c.globalCompositeOperation = "source-over";
    // A breath of dark behind the year, so it reads over other flowers.
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(10,14,34,${0.62 * a})`);
    g.addColorStop(0.55, `rgba(10,14,34,${0.4 * a})`);
    g.addColorStop(1, "rgba(10,14,34,0)");
    c.save();
    c.translate(x + total / 2, y + h / 2);
    c.scale(total * 0.95, h * 1.5);
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
    c.fillStyle = `rgba(255,250,240,${0.9 * a})`;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    if (circa) c.fillText(circa, x, y + h);
    if (era) c.fillText(era, x + before + w + 4, y + h);
    drawNumber(c, num, x + before, y, h, { weight: 1.5, color: yearColor(n), alpha: a, glow: 0.5 });
  };
}
