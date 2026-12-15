// PROTOTYPE. What grows in direction D: five kinds of flower, one a category, drawn as light through
// petals; leaves; and the soft shapes of the world around them. Nothing here knows the rules.

export const HUE = {
  inv: { light: [255, 226, 150], mid: [255, 178, 66], deep: [196, 92, 20] },
  sci: { light: [186, 226, 255], mid: [84, 160, 255], deep: [38, 66, 190] },
  his: { light: [255, 196, 170], mid: [255, 96, 78], deep: [176, 22, 52] },
  art: { light: [246, 200, 255], mid: [204, 104, 250], deep: [106, 34, 170] },
  obj: { light: [214, 255, 232], mid: [92, 222, 176], deep: [14, 122, 112] },
  // A card that was misplaced opens pale, like a flower in moonlight.
  lost: { light: [186, 198, 224], mid: [112, 128, 164], deep: [60, 70, 104] },
};
export const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KINDS = {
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
};

function petal(c, L, W, hue, fibres, o, rnd, body, lit = 1) {
  const steps = 14;
  const phase = rnd() * 6.28;
  const at = (f, s) => {
    const wide = o.fan ? s ** 0.66 * (1 - 0.16 * s ** 6) : o.round ? s ** 0.72 * (1 - s ** 5) ** 0.5 : Math.sin(Math.PI * s ** 0.82) ** 0.9;
    const ruffle = (o.ruffle || 0) * L * Math.sin(f * 7 + phase) * s ** 3;
    const x = f * W * L * wide + (o.curl || 0) * L * s * s;
    const y = -L * s * (1 - (o.fan ? 0.26 : 0.04) * f * f * s) + ruffle;
    return [x, y];
  };
  const edge = () => {
    c.beginPath();
    for (let i = 0; i <= steps; i++) c.lineTo(...at(-1, i / steps));
    if (o.fan) for (let i = -11; i <= 11; i++) c.lineTo(...at(i / 12, 1));
    for (let i = steps; i >= 0; i--) c.lineTo(...at(1, i / steps));
  };
  const g = c.createRadialGradient(0, 0, L * 0.04, 0, 0, L);
  g.addColorStop(0, rgba(hue.deep, 0.75 * body));
  g.addColorStop(0.45, rgba(hue.mid, 0.4 * body));
  g.addColorStop(0.9, rgba(hue.light, 0.26 * body));
  g.addColorStop(1, rgba(hue.light, 0.1 * body));
  c.globalCompositeOperation = 'source-over';
  edge();
  c.fillStyle = g;
  c.fill();
  c.globalCompositeOperation = 'lighter';
  const v = c.createRadialGradient(0, 0, L * 0.1, 0, 0, L);
  v.addColorStop(0, rgba(hue.mid, 0.04 * lit));
  v.addColorStop(0.5, rgba(hue.mid, 0.2 * lit));
  v.addColorStop(1, rgba(hue.light, 0.26 * lit));
  c.strokeStyle = v;
  c.lineWidth = 0.7;
  for (let k = -fibres; k <= fibres; k++) {
    const f = (k / fibres) * 0.96;
    c.beginPath();
    for (let i = 1; i <= steps; i++) c.lineTo(...at(f, i / steps));
    c.stroke();
  }
  edge();
  c.strokeStyle = rgba(hue.light, 0.3 * lit);
  c.lineWidth = 0.7;
  c.stroke();
}

/**
 * Draws a flower round 0, 0 facing up, with petals R long. `open` runs from a closed bud (0) to a
 * full flower (1). `lost` draws the pale one that hangs its head.
 */
export function flower(c, cat, id, R, open = 1, lost = false) {
  const kind = KINDS[cat];
  const hue = lost ? HUE.lost : HUE[cat];
  const rnd = seeded(hash(id));
  const o = Math.max(0, open);
  const k = Math.min(1, o);
  const gather = 0.1 + 0.9 * k;
  const droop = lost ? Math.PI * 0.92 : 0;
  const spin = rnd() * 0.6 - 0.3;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.rotate(droop * k);
  // Seen a little from the side, each at its own angle.
  const turn = rnd() * 3.1;
  c.rotate(turn * k);
  c.scale(1, 1 - 0.24 * k);
  c.rotate(-turn * k);
  if (lost) c.scale(0.8, 0.94);
  const span = lost ? 0.46 : 1; // a lost flower stays half closed, its petals hanging
  if (kind.globe) {
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < kind.globe; i++) {
      // Points spread evenly over a ball, seen from the front.
      const y = 1 - (2 * (i + 0.5)) / kind.globe;
      const ring = Math.sqrt(1 - y * y);
      const a = i * 2.39996 + spin;
      const z = Math.sin(a) * ring;
      const px = Math.cos(a) * ring * (0.22 + 0.78 * k) * span;
      const py = y * (0.55 + 0.45 * k) - (1 - k) * 0.35 - (lost ? 0.3 : 0);
      const r = R * (0.84 + rnd() * 0.16) * (0.62 + 0.38 * k);
      const near = 0.35 + 0.65 * (z + 1) / 2;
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
    const list = Array.from({ length: ring.n }, (_, i) => {
      let a = ((i + (ri % 2) * 0.5) / ring.n) * Math.PI * 2 + spin + (rnd() - 0.5) * 0.16;
      a = ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      return a;
    }).sort((a, b) => Math.abs(b) - Math.abs(a));
    for (const a of list) {
      c.save();
      c.rotate(a * gather * span);
      const L = R * ring.L * (0.72 + 0.28 * o) * (0.93 + rnd() * 0.12);
      petal(c, L, ring.W * (0.42 + 0.58 * k), hue, kind.fibres, { ...ring, curl: (ring.curl || 0) * (a < 0 ? -1 : 1) * k }, rnd, 0.9 + ri * 0.12, (0.28 + 0.72 * k) * (lost ? 0.5 : 1));
      c.restore();
    }
  });
  c.globalCompositeOperation = 'lighter';
  if (kind.corona && k > 0.1) {
    for (let i = 0; i < kind.corona; i++) {
      const a = (i / kind.corona) * Math.PI * 2;
      const l = R * kind.coronaL * k * (0.9 + 0.1 * Math.sin(i * 3)) * (lost ? 0.5 : 1);
      const g = c.createLinearGradient(0, 0, Math.cos(a) * l, Math.sin(a) * l);
      g.addColorStop(0.2, rgba(hue.deep, 0.1));
      g.addColorStop(0.62, rgba([235, 240, 255], 0.55));
      g.addColorStop(1, rgba(hue.mid, 0.75));
      c.strokeStyle = g;
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(Math.cos(a) * l * 0.2, Math.sin(a) * l * 0.2);
      c.lineTo(Math.cos(a) * l, Math.sin(a) * l);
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
    const g = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.34);
    g.addColorStop(0, rgba([255, 246, 222], 0.75 * k + 0.1));
    g.addColorStop(1, rgba(hue.mid, 0));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, R * 0.34, 0, 7);
    c.fill();
  }
  c.restore();
}

/** A leaf from 0, 0 pointing up, L long. */
export function leaf(c, L, seed) {
  const rnd = seeded(seed);
  const tint = mix([46, 138, 122], [116, 150, 92], rnd());
  const hue = { light: mix(tint, [235, 255, 225], 0.55), mid: tint, deep: mix(tint, [6, 34, 46], 0.72) };
  petal(c, L, 0.15 + rnd() * 0.06, hue, 7, { curl: 0.2 + rnd() * 0.22 }, rnd, 1.2, 0.8);
  c.strokeStyle = rgba(hue.light, 0.5);
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(L * 0.02, -L * 0.5, L * 0.28, -L * 0.96);
  c.stroke();
}

const sprite = (w, h, draw) => {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d'));
  return el;
};

/** A soft round light, white; drawn at any size and tinted by what is under it. */
export const glowSprite = (color) => sprite(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, rgba(color, 1));
  g.addColorStop(0.25, rgba(color, 0.42));
  g.addColorStop(0.6, rgba(color, 0.09));
  g.addColorStop(1, rgba(color, 0));
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});

/** A flower close to the eye and out of focus: drawn small and shown large, which is the blur. */
export const nearFlower = (cat, seed) => sprite(64, 64, (c) => {
  c.translate(32, 32);
  flower(c, cat, `near${seed}`, 20, 1);
  const t = sprite(11, 11, (d) => { d.imageSmoothingQuality = 'high'; d.drawImage(c.canvas, 0, 0, 11, 11); });
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, 64, 64);
  c.imageSmoothingQuality = 'high';
  c.drawImage(t, 0, 0, 64, 64);
});

/** Other plants, far off in the haze. The strip repeats from top to bottom. */
export const farGarden = (w, h, seed) => sprite(w, h, (c) => {
  const rnd = seeded(seed);
  const cats = ['inv', 'sci', 'his', 'art', 'obj'];
  for (let i = 0; i < 4; i++) {
    const x0 = w * [0.07, 0.3, 0.71, 0.95][i] + rnd() * 5;
    const turns = 1 + (i % 2);
    const amp = 5 + rnd() * 7;
    const x = (y) => x0 + Math.sin((y / h) * Math.PI * 2 * turns + i) * amp;
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = 'rgba(170,226,214,0.5)';
    c.lineWidth = 0.9;
    c.beginPath();
    for (let y = 0; y <= h; y += 4) c.lineTo(x(y), y);
    c.stroke();
    for (let j = 0; j < 4; j++) {
      const y = h * ((j + 0.2 + rnd() * 0.75) / 4.2);
      const s = j % 2 ? 1 : -1;
      const fx = x(y) + s * (7 + rnd() * 6);
      c.strokeStyle = 'rgba(170,226,214,0.45)';
      c.beginPath();
      c.moveTo(x(y + 6), y + 6);
      c.quadraticCurveTo(x(y), y, fx, y);
      c.stroke();
      c.save();
      c.translate(fx, y);
      c.globalAlpha = 0.8;
      flower(c, cats[Math.floor(rnd() * 5)], `far${i}-${j}`, 3.5 + rnd() * rnd() * 9, 1);
      c.restore();
    }
  }
  // Softened once more, by going small and back.
  const t = sprite(Math.ceil(w / 2.2), Math.ceil(h / 2.2), (d) => { d.imageSmoothingQuality = 'high'; d.drawImage(c.canvas, 0, 0, d.canvas.width, d.canvas.height); });
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, w, h);
  c.imageSmoothingQuality = 'high';
  c.drawImage(t, 0, 0, w, h);
});

/** Mist: slow, soft noise that repeats, white with its density in alpha. */
export const mist = (seed) => {
  const N = 96;
  const rnd = seeded(seed);
  const layer = (n) => { const v = Array.from({ length: n * n }, rnd); return (x, y) => {
    const fx = x * n; const fy = y * n; const x0 = Math.floor(fx); const y0 = Math.floor(fy);
    const s = (k) => k * k * (3 - 2 * k); const u = s(fx - x0); const w = s(fy - y0);
    const g = (i, j) => v[((j % n) + n) % n * n + ((i % n) + n) % n];
    return (g(x0, y0) * (1 - u) + g(x0 + 1, y0) * u) * (1 - w) + (g(x0, y0 + 1) * (1 - u) + g(x0 + 1, y0 + 1) * u) * w;
  }; };
  const l = [layer(3), layer(6), layer(12)];
  const M = N + 4;
  return sprite(M, M, (c) => {
    const d = c.createImageData(M, M);
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const u = (x - 2 + N) / N; const w = (y - 2 + N) / N;
      const k = l[0](u, w) * 0.55 + l[1](u, w) * 0.3 + l[2](u, w) * 0.15;
      const a = Math.max(0, (k - 0.42) * 2.6);
      const i = (y * M + x) * 4;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
      d.data[i + 3] = Math.min(255, a * 190);
    }
    c.putImageData(d, 0, 0);
  });
};

/** Fine grain, so the long dark gradients never show bands. */
export const grain = () => sprite(256, 256, (c) => {
  const d = c.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 9;
  }
  c.putImageData(d, 0, 0);
});
