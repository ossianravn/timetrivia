// The garden round the plant: the air and its colour, other plants far off, mist, flowers close to the
// eye, drifting lights, and the shade the words stand on. All of it fills the whole window.

import { farGarden, grain, mist, mix, nearFlower, rgba } from "./flora.ts";
import { clamp, smooth } from "./motion.ts";
import { air, type Scene } from "./scene.ts";

export function createSky(s: Scene) {
  const { c } = s;
  const near = ([["art", 1], ["sci", 2], ["his", 3], ["obj", 4]] as const).map(([species, seed]) => nearFlower(species, seed));
  // The far plants fill the window's width, so how many there are depends on it.
  const FAR = [{ bed: 130, h: 280, seed: 5, tall: 0.92, pace: 0.16, alpha: 0.1, off: -24 }, { bed: 96, h: 210, seed: 17, tall: 1.25, pace: 0.34, alpha: 0.15, off: 30 }];
  let far: HTMLCanvasElement[] = [];
  const haze = [mist(3), mist(8)];
  const noise = c.createPattern(grain(), "repeat")!;
  // The air is soft, so it is painted small and laid out large.
  const small = document.createElement("canvas");
  const sky = small.getContext("2d", { alpha: false })!;
  // A small copy of the picture, laid softly back over it as glow.
  const soft = document.createElement("canvas");
  const softC = soft.getContext("2d")!;
  let motes: { x: number; y: number; depth: number; seed: number; r: number }[] = [];

  const wrap = (v: number, span: number) => ((v % span) + span) % span;

  return {
    measure() {
      far = FAR.map(({ bed, h, seed, tall }, i) => {
        const beds = Math.ceil((s.full + 80) / (((s.H * tall) / h) * bed * 1.06));
        return far[i]?.width === bed * beds ? far[i] : farGarden(bed, h, beds, seed);
      });
      small.width = Math.ceil(s.full / 2.5);
      small.height = Math.ceil(s.H / 2.5);
      soft.width = Math.ceil(s.full / 5);
      soft.height = Math.ceil(s.H / 5);
      motes = Array.from({ length: Math.min(110, Math.round(s.full / 8.5)) }, () => ({
        x: Math.random() * s.full, y: Math.random() * s.H, depth: 0.25 + Math.random() * 1.1, seed: Math.random() * 6.28, r: 0.6 + Math.random() * 1.5,
      }));
    },

    air(time: number) {
      const { H, full } = s;
      sky.setTransform(small.width / full, 0, 0, small.height / H, 0, 0);
      sky.globalCompositeOperation = "source-over";
      sky.globalAlpha = 1;
      // The time at a height of the screen, near enough for a colour.
      const at = (y: number) => air(s.yearAt(s.cam + ((s.FY + s.shift - y) / (s.S * s.zoom)) * 0.86));
      const g = sky.createLinearGradient(0, 0, 0, H);
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, rgba(mix(at((i / 6) * H), [5, 10, 20], 0.2 + 0.06 * i), 1));
      sky.fillStyle = g;
      sky.fillRect(0, 0, full, H);
      const gone = s.cam * s.S * s.zoom; // how far the plant has been pulled, in pixels
      sky.globalCompositeOperation = "lighter";
      FAR.forEach(({ tall, pace, alpha, off }, i) => {
        const h = H * tall;
        const w = h * (far[i].width / far[i].height) * 1.06;
        const x = (full - w) / 2 + off + (s.calm ? 0 : Math.sin(time * 0.13 + i) * 6);
        sky.globalAlpha = alpha;
        for (let y = wrap(gone * pace, h) - h; y < H; y += h) sky.drawImage(far[i], x, y, w, h);
      });
      // The light of the time, from above.
      const top = at(0);
      const lx = full / 2 + s.W * (0.16 + 0.05 * Math.sin(time * 0.1));
      const sun = sky.createRadialGradient(lx, H * 0.04, 0, lx, H * 0.04, Math.max(H * 0.62, full * 0.4));
      sun.addColorStop(0, rgba(mix(top, [255, 206, 150], 0.5), 0.36));
      sun.addColorStop(0.35, rgba(mix(top, [255, 190, 160], 0.26), 0.15));
      sun.addColorStop(1, rgba(top, 0));
      sky.globalAlpha = 1;
      sky.fillStyle = sun;
      sky.fillRect(0, 0, full, H);
      // Mist in two depths, drifting.
      haze.forEach((el, i) => {
        const w = Math.max(s.W * (i ? 2.6 : 1.9), full * 1.05);
        const h = H * (i ? 1 : 0.8);
        const x = wrap(time * (i ? 5 : -3.4), w);
        const y = wrap(gone * (i ? 0.55 : 0.28), h);
        sky.globalAlpha = i ? 0.13 : 0.16;
        for (const xx of [x - w, x]) for (let yy = y - h; yy < H; yy += h) sky.drawImage(el, 2, 2, el.width - 4, el.height - 4, xx, yy, w, h);
      });
      // Onto whatever is being painted: the window, or the picture of a plant at rest.
      s.c.imageSmoothingQuality = "medium";
      // A little past the edges: smoothing thins the picture's outermost row.
      s.c.drawImage(small, -s.X - 3, -3, full + 6, H + 6);
      s.c.imageSmoothingQuality = "low";
    },

    /** Flowers close to the eye, out of focus, moving faster than the plant. */
    near(time: number) {
      const span = s.H * 1.7;
      c.globalCompositeOperation = "lighter";
      ([[-0.1, 0, 3.4], [1.1, 0.27, 4.2], [-0.14, 0.52, 4.6], [1.08, 0.78, 3.2]]).forEach(([fx, fy, k], i) => {
        c.save();
        c.translate(fx < 0.5 ? -s.X + fx * s.W : s.W + s.X + (fx - 1) * s.W, wrap(fy * span + s.cam * s.S * 1.7 * s.zoom, span) - s.H * 0.3);
        c.rotate(i + (s.calm ? 0 : Math.sin(time * 0.3 + i) * 0.05));
        c.globalAlpha = 0.3;
        c.drawImage(near[i], -32 * k, -32 * k, 64 * k, 64 * k);
        c.restore();
      });
      c.globalCompositeOperation = "source-over";
    },

    /** The lower part of the picture falls into shade, for the words to stand on. */
    shade() {
      if (s.shade <= 0.01) return;
      const { H, shade, shadeTop } = s;
      const base = mix(air(s.yearAt(s.cam - 1.4)), [5, 7, 16], 0.72);
      const g = c.createLinearGradient(0, shadeTop, 0, H);
      const k = clamp(96 / (H - shadeTop), 0.05, 0.6);
      g.addColorStop(0, rgba(base, 0));
      g.addColorStop(k * 0.5, rgba(base, 0.42 * shade));
      g.addColorStop(k, rgba(base, 0.86 * shade));
      g.addColorStop(Math.min(0.9, k * 1.5), rgba(base, 0.95 * shade));
      g.addColorStop(1, rgba(base, 0.97 * shade));
      c.fillStyle = g;
      c.fillRect(-s.X, shadeTop, s.full, H - shadeTop);
    },

    /** Darker at the very top, where the score, the way out and the game's name stand. */
    brow(deep: number) {
      const g = c.createLinearGradient(0, 0, 0, deep);
      g.addColorStop(0, "rgba(8,14,28,0.5)");
      g.addColorStop(0.5, "rgba(8,14,28,0.28)");
      g.addColorStop(1, "rgba(8,14,28,0)");
      c.fillStyle = g;
      c.fillRect(-s.X, 0, s.full, deep);
    },

    /** Lights that drift, and sparks that fly. */
    life(time: number, dt: number) {
      c.globalCompositeOperation = "lighter";
      for (const m of motes) {
        if (!s.calm) { m.y -= (3 + m.depth * 5) * dt; m.x += Math.sin(time * 0.6 + m.seed) * 5 * dt; }
        const y = wrap(m.y + s.cam * s.S * m.depth * s.zoom, s.H + 20) - 10;
        s.light("white", wrap(m.x, s.full) - s.X, y, m.r * 3.2, 0.26 + 0.24 * Math.sin(time * 1.3 + m.seed * 3));
      }
      for (const q of s.sparks) {
        q.life -= dt / q.span;
        q.vx *= 1 - 1.8 * dt;
        q.vy = q.vy * (1 - 1.8 * dt) - 14 * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        s.light(q.light, q.x, q.y, q.r * 3.4, q.life * 0.9);
        s.light("white", q.x, q.y, q.r * 1.1, q.life);
      }
      s.sparks = s.sparks.filter((q) => q.life > 0);
      c.globalCompositeOperation = "source-over";
    },

    glow() {
      softC.globalCompositeOperation = "source-over";
      softC.drawImage(s.canvas, 0, 0, soft.width, soft.height);
      softC.globalCompositeOperation = "multiply";
      softC.drawImage(soft, 0, 0);
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.42;
      c.imageSmoothingQuality = "medium";
      c.drawImage(soft, -s.X - 3, -3, s.full + 6, s.H + 6);
      c.imageSmoothingQuality = "low";
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
    },

    /** The wash of colour between two places in the garden, and the grain over everything. */
    last() {
      if (s.veil.alpha > 0.004) {
        c.fillStyle = rgba(s.veil.color, smooth(s.veil.alpha));
        c.fillRect(-s.X, 0, s.full, s.H);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = noise;
      c.fillRect(0, 0, s.canvas.width, s.canvas.height);
    },
  };
}
