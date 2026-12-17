// The garden on its canvas: how the view moves, and the order a frame is painted in.

import { clamp, lerp, reduced, smooth } from "./motion.ts";
import { drawHand } from "./hand.ts";
import { createWhisper, drawFlower, drawLabel, drawLeaves, drawPulses, drawRoots, drawStem, drawTip } from "./plant.ts";
import { NEAR, Scene } from "./scene.ts";
import { createSky } from "./sky.ts";

/** More flowers than this, all in view, cost more than a frame has. Such a plant is helped: see `still`. */
const MANY = 64;
/** How many flowers of a still picture are painted in one frame, and how long one picture takes to give way to the next. */
const PART = 40;
const GIVE = 220;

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
  // A large plant seen whole and at rest is not painted every frame. It is painted a part each frame
  // onto a picture of its own, sky and all, exactly as it would be here, and the picture shown gives
  // way softly to the next. Its slow swaying needs no more, and the frame is left to everything else.
  const stills = [0, 1].map(() => document.createElement("canvas").getContext("2d", { alpha: false })!);
  /** `shown` is the picture on screen, `since` when it began to show, `at` the next flower to paint on the other (-1: not begun). */
  const still = { on: false, shown: 0, since: 0, at: -1, time: 0 };
  let ends = [0, 0];
  let quiet = 0;

  function measure() {
    const box = root.getBoundingClientRect();
    if (!box.width || !box.height) return;
    measured = true;
    still.on = false;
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
    // How long the plant has stood still on the screen, by its two ends.
    const now_ = [s.yOf(0), s.yOf(s.flowers.length - 1)];
    quiet = Math.max(Math.abs(now_[0] - ends[0]), Math.abs(now_[1] - ends[1])) < 1.5 * dt ? quiet + 1 : 0;
    ends = now_;
  }

  /** Whether the plant is large, seen whole, and the same from one frame to the next but for its swaying. */
  function resting() {
    const n = s.flowers.length;
    if (s.view !== "whole" || n <= MANY || quiet < 8 || s.shiver) return false;
    // Not while a light runs through its flowers, or one of them is still opening.
    return s.pulses.every((q) => q.r > Math.max(q.p, n - 1 - q.p) + 2) && s.flowers.every((f) => f.open >= 0.999 && !f.travels);
  }

  /** The sky and the plant up to its flowers, which follow one by one. */
  function plant(time: number) {
    sky.air(time);
    drawRoots(s, time);
    drawLeaves(s, time);
    drawStem(s, time);
    drawTip(s, time);
  }

  function showStill(now: number) {
    const other = stills[1 - still.shown];
    if (now - still.since >= GIVE) {
      s.onto(other, () => {
        other.setTransform(s.D, 0, 0, s.D, s.X * s.D, 0);
        if (still.at < 0) {
          still.time = now / 1000;
          plant(still.time);
          still.at = 0;
        } else {
          const to = Math.min(s.flowers.length, still.at + PART);
          for (let i = still.at; i < to; i++) drawFlower(s, s.flowers[i], still.time);
          still.at = to;
        }
      });
      if (still.at >= s.flowers.length) Object.assign(still, { shown: 1 - still.shown, since: now, at: -1 });
    }
    const given = Math.min(1, (now - still.since) / GIVE);
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (given < 1) c.drawImage(stills[1 - still.shown].canvas, 0, 0);
    c.globalAlpha = given;
    c.drawImage(stills[still.shown].canvas, 0, 0);
    c.globalAlpha = 1;
    c.setTransform(s.D, 0, 0, s.D, s.X * s.D, 0);
  }

  function draw(now: number, dt: number) {
    const time = now / 1000;
    s.prepare();
    c.setTransform(s.D, 0, 0, s.D, s.X * s.D, 0);
    if (still.on && !resting()) still.on = false;
    // Back in a run or at Home, the two pictures give their memory back.
    if (!s.over) for (const { canvas } of stills) if (canvas.width) canvas.width = canvas.height = 0;
    if (still.on) showStill(now);
    else {
      s.draft = s.flowers.length > MANY && s.away > 0.95;
      plant(time);
      for (const n of s.flowers) drawFlower(s, n, time);
      s.draft = false;
      if (resting()) {
        // It has come to rest: this frame is the first still picture, and the next is painted in full.
        for (const { canvas } of stills) if (canvas.width !== s.canvas.width || canvas.height !== s.canvas.height) { canvas.width = s.canvas.width; canvas.height = s.canvas.height; }
        stills[0].setTransform(1, 0, 0, 1, 0, 0);
        stills[0].drawImage(s.canvas, 0, 0);
        Object.assign(still, { on: true, shown: 0, since: now - GIVE, at: -1 });
      }
    }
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
