// The garden on its canvas: how the view moves, and the order a frame is painted in.

import { clamp, lerp, reduced, smooth } from "./motion.ts";
import { drawHand } from "./hand.ts";
import { createWhisper, drawFlower, drawLabel, drawLeaves, drawPulses, drawRoots, drawStem, drawTip } from "./plant.ts";
import { NEAR, Scene } from "./scene.ts";
import { createSky } from "./sky.ts";

export interface Garden {
  scene: Scene;
  /** When the plant was last shown whole; the first hint that it can be touched comes a while after. */
  wholeSince: number;
  /** Frames a second, over the last second. */
  fps: number;
  measure(): void;
  /** Fits the plant into `scene.room`. */
  fit(): void;
  stop(): void;
}

/** `beforeFrame` runs first in every frame, with its length in seconds. */
export function createGarden(canvas: HTMLCanvasElement, root: HTMLElement, beforeFrame: (now: number, dt: number) => void, onMeasure: () => void): Garden {
  const s = new Scene(canvas);
  const sky = createSky(s);
  const whisper = createWhisper(s);
  const { c } = s;
  const garden: Garden = { scene: s, wholeSince: 0, fps: 60, measure, fit, stop };
  let alive = true;
  let measured = false;
  let raf = 0;
  let last = 0;
  let before = 0;
  let frames = 0;
  let slow = 0;
  let counted = { at: 0, frames: 0 };

  function measure() {
    const box = root.getBoundingClientRect();
    if (!box.width || !box.height) return;
    measured = true;
    s.measure(box.width, box.height, window.devicePixelRatio || 1);
    sky.measure();
    root.style.setProperty("--col", `${s.W}px`);
    root.style.setProperty("--margin", `${s.X}px`);
    onMeasure();
  }

  function fit() {
    const { top, bottom } = s.room;
    const n = s.flowers.length;
    if (s.view === "home") s.zoomTo = clamp((bottom - top) / ((n + 0.5) * s.S), 0.2, 0.66);
    if (s.view === "whole") s.zoomTo = Math.min(0.62, (bottom - top - 92) / ((n + 1.6) * s.S));
  }

  function step(now: number, dt: number) {
    const whole = s.view === "whole";
    const home = s.view === "home";
    // The view: held by a finger, or settling like something with weight.
    if (s.camTo !== null) {
      if (s.calm) { s.cam = s.camTo; s.camV = 0; } else {
        const k = (6.283 / s.camR) ** 2;
        const damp = (4 * Math.PI * 0.94) / s.camR;
        const h = dt / 4;
        for (let i = 0; i < 4; i++) { s.camV += (-k * (s.cam - s.camTo) - damp * s.camV) * h; s.cam += s.camV * h; }
      }
    }
    const speed = Math.abs(s.cam - before) / Math.max(dt, 0.001);
    before = s.cam;
    // Moving fast through time pulls the view back, so the way ahead can be seen.
    if (!whole && !home) s.zoomTo = s.calm ? NEAR : lerp(NEAR, 0.38, smooth((speed - 2.5) / 11)) * (s.holding ? 1.04 : 1);
    const ease = (from: number, to: number, rate: number) => from + (to - from) * Math.min(1, dt * rate);
    s.zoom = ease(s.zoom, s.zoomTo, home ? 2.6 : whole ? 1.5 + s.flowers.length * 0.015 : s.zoomTo < s.zoom ? 5 : s.view === "walk" ? 2.6 : 3.4);
    const middle = home || whole ? (s.room.top + s.room.bottom) / 2 : s.FY;
    s.shift = ease(s.shift, middle - s.FY, whole ? 1.6 : 2.8);
    s.shade = ease(s.shade, home ? 0.5 : whole ? 0.55 : 1, 2);
    s.shadeTop = ease(s.shadeTop, home ? s.room.bottom - 40 : whole ? s.room.bottom - 100 : s.floor - 96, s.over || home ? 3 : 30);
    s.closeUp = ease(s.closeUp, s.view === "walk" ? 1 : 0, 3);
    s.company = ease(s.company, s.view === "run" ? 1 : 0, 3);
    s.tipLag = ease(s.tipLag, s.camV * 0.05, 9);
    s.reach = ease(s.reach, s.gap === null ? 0 : 1, 6);
    s.shiver = Math.max(0, s.shiver - dt * 2);
    for (const q of s.pulses) { q.r += dt * q.speed; q.power *= 1 - dt * 0.9; }
    s.pulses = s.pulses.filter((q) => q.power > 0.03);
    for (const n of s.flowers) if (!n.travels) n.p = ease(n.p, n.at, 7);
    s.sort();
  }

  function draw(now: number, dt: number) {
    const time = now / 1000;
    s.prepare();
    c.setTransform(s.D, 0, 0, s.D, s.X * s.D, 0);
    sky.air(time);
    drawRoots(s, time);
    drawLeaves(s, time);
    drawStem(s, time);
    drawTip(s, time);
    for (const n of s.flowers) drawFlower(s, n, time);
    drawPulses(s, time);
    for (const n of s.flowers) drawLabel(s, n, time, false);
    sky.near(time);
    sky.shade();
    sky.life(time, dt);
    drawHand(s, time, dt);
    if (s.view === "run") sky.brow(84);
    if (s.view === "home") sky.brow(s.room.top + 120);
    sky.glow();
    for (const n of s.flowers) drawLabel(s, n, time, true);
    whisper(now, garden.wholeSince);
    sky.last();
  }

  function frame(now: number) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    if (!measured) return;
    const took = last ? (now - last) / 1000 : 0.016;
    const dt = Math.min(0.04, took);
    last = now;
    // A phone that falls behind for a while gets a coarser picture.
    slow = took > 0.024 && took < 0.5 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && s.fine > 1.3) { s.fine -= 0.4; slow = 0; measure(); }
    if ((frames++ & 31) === 0) s.calm = reduced(); // asking costs a millisecond
    if (now - counted.at > 1000) { garden.fps = Math.round(((frames - counted.frames) * 1000) / (now - counted.at)); counted = { at: now, frames }; }
    beforeFrame(now, dt);
    step(now, dt);
    draw(now, dt);
  }

  const sizes = new ResizeObserver(measure);
  sizes.observe(root);
  function stop() {
    alive = false;
    cancelAnimationFrame(raf);
    sizes.disconnect();
  }
  raf = requestAnimationFrame(frame);
  return garden;
}
