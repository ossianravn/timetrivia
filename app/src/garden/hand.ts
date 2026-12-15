// The card in hand: a closed bud low on the screen, the tendril it reaches the stem with, and the three
// fireflies that are the player's lives.

import { flower, HUE, mix, rgba } from "./flora.ts";
import { lerp, smooth } from "./motion.ts";
import type { Scene } from "./scene.ts";

type Point = [x: number, y: number];

function bezier(points: Point[], a: Point, b: Point, c: Point, d: Point, n: number, from: number) {
  for (let i = from; i <= n; i++) {
    const k = i / n;
    const q = 1 - k;
    const at = (j: 0 | 1) => q ** 3 * a[j] + 3 * q * q * k * b[j] + 3 * q * k * k * c[j] + k ** 3 * d[j];
    points.push([at(0), at(1)]);
  }
}

/** From the bud, out to the right of the words, up, and in to the chosen gap. */
function tendril(s: Scene, time: number): Point[] {
  const { W, S } = s;
  const [bx, by] = s.bud;
  let end: Point = [W - 46 + Math.sin(time * 0.9) * 9, s.FY + S * 1.25 + Math.cos(time * 0.7) * 10];
  if (s.gap !== null) {
    const r = smooth(s.reach);
    const p = s.cam - s.tipLag;
    end = [lerp(end[0], s.xOf(p, time) + 7, r), lerp(end[1], s.yOf(p), r)];
  }
  const [ex, ey] = end;
  const sway = s.calm ? 0 : Math.sin(time * 0.8) * 5;
  const bend: Point = [W - 9 - Math.abs(sway) * 0.5, ey + S * 0.66];
  const points: Point[] = [];
  bezier(points, [bx, by + 19], [W - 12, by + 44], [bend[0] + sway, lerp(bend[1], by, 0.55)], bend, 28, 0);
  bezier(points, bend, [bend[0] - sway * 0.4, ey + S * 0.2], [lerp(ex, bend[0], 0.55), ey + 4], end, 20, 1);
  return points;
}

export function drawHand(s: Scene, time: number, dt: number) {
  const { c, hand, charge, calm, company } = s;
  const now = performance.now();
  const [bx, by] = s.bud;
  if (hand) {
    const arrived = smooth((now - hand.born) / 700);
    const gone = hand.gone ? smooth((now - hand.gone) / 420) : 0;
    const seen = arrived * (1 - gone);
    const hue = HUE[hand.species];
    const points = tendril(s, time);
    const shown = Math.floor(points.length * arrived);
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let k = 0; k < 4; k++) {
      c.strokeStyle = rgba(k < 2 ? mix(hue.mid, [255, 255, 255], 0.25) : hue.light, (k === 0 ? 0.95 : 0.34) * seen);
      c.lineWidth = k === 0 ? 1.7 + charge * 1.6 : 0.8;
      c.beginPath();
      for (let i = 0; i < shown; i++) {
        const o = k ? Math.sin(i * 0.42 + k * 2.1 + time * 0.8) * 3.4 * Math.sin((i / points.length) * Math.PI) : 0;
        c.lineTo(points[i][0] + o, points[i][1] + o * 0.5);
      }
      c.stroke();
    }
    // Light climbs it while the bud is held.
    const head = charge * (points.length - 1);
    for (let i = 0; i < head; i += 2) s.light(hand.species, points[i][0], points[i][1], 12, 0.2 * charge + 0.1);
    if (charge > 0.02) { const [x, y] = points[Math.round(head)]; s.light("white", x, y, 16 + charge * 16, 0.9); }
    // The place it would grow: the stem glows where the tendril holds it.
    if (s.gap !== null && seen > 0) {
      const [x, y] = points[points.length - 1];
      const beat = calm ? 0.8 : 0.75 + 0.25 * Math.sin(time * 2.6);
      s.light(hand.species, x - 5, y, 40 + charge * 50, smooth(s.reach) * seen * (0.55 * beat + charge * 0.5));
      s.light("white", x - 5, y, 9 + charge * 10, smooth(s.reach) * seen * 0.95);
    }
    const B = s.small ? 52 : 64;
    const r = (0.8 + 0.2 * arrived) * (1 + charge * 0.16) * (1 - gone * 0.55);
    s.light(hand.species, bx, by - 8, B * r * (2.3 + charge * 1.2), seen * (0.42 + charge * 0.4));
    c.globalCompositeOperation = "source-over";
    c.save();
    c.globalAlpha = seen;
    c.translate(bx + (charge > 0.05 && !calm ? Math.sin(time * 60) * charge * 1.2 : 0), by + 20 - gone * 30);
    c.rotate(calm ? 0 : Math.sin(time * 1.1) * 0.035);
    // The bud opens a little as it is held, in ten steps that are each painted once.
    const step = Math.round(charge * 10);
    const [bud] = s.keep(`bud/${hand.id}/${step}`, B * 2.6, B * 2.2, (d) => { d.translate(B * 1.3, B * 1.5); flower(d, hand.species, hand.id, B, 0.1 + step * 0.022); });
    const breath = r * (calm ? 1 : 1 + 0.022 * Math.sin(time * 1.7));
    c.drawImage(bud, -B * 1.3 * breath, -B * 1.5 * breath, B * 2.6 * breath, B * 2.2 * breath);
    c.restore();
  }
  // The lives. The last one burns amber and beats.
  const alone = s.flies.filter((f) => !f.gone).length === 1;
  c.globalCompositeOperation = "lighter";
  s.flies.forEach((f, i) => {
    if (f.gone) {
      const k = (now - f.gone) / 1500;
      if (k >= 1) return;
      f.x += (f.vx += (Math.random() - 0.5) * 30 * dt) * dt * 60;
      f.y -= (1.2 + k * 2) * dt * 60;
      s.light("white", f.x, f.y, 11 * (1 - k * 0.5), (1 - k) * 0.9);
      return;
    }
    const a = time * (calm ? 0 : 0.7 + i * 0.05) + (i * 6.283) / 3;
    f.x = bx + Math.cos(a) * (58 + 5 * Math.sin(time * 1.3 + i * 2));
    f.y = by - 8 + Math.sin(a) * 21 + Math.sin(time * 1.9 + i) * 5;
    f.vx = 0;
    const beat = alone && !calm ? 1 + 0.35 * Math.sin(time * 5.2) ** 8 : 1;
    if (alone) s.light("inv", f.x, f.y, 24 * beat, 0.8 * company);
    s.light("white", f.x, f.y, 10 * beat, 0.95 * company);
    s.light("white", f.x, f.y, 3.4, company);
  });
  c.globalCompositeOperation = "source-over";
}
