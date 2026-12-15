// PROTOTYPE. Direction D, the bloom. Time is one living plant: the oldest things flower down by the
// roots in the dark earth, today is up in the dawn. The timeline is the stem, woven from five
// threads of light, one a category. The card in hand is a closed bud that reaches for the stem with
// a tendril; moving through time moves the tendril; holding the bud lets it grow into the gap.
// Everything is drawn on one canvas; only the words of the card in hand are HTML.

import { yearParts, yearText, esc, shareText } from '../shared/text.js';
import { tracker, project, reduced } from '../shared/spring.js';
import { onTap } from '../shared/tap.js';
import { drawNumber, numberWidth } from '../shared/filament.js';
import { HUE, rgba, mix, hash, flower, leaf, glowSprite, nearFlower, farGarden, mist, grain } from './d-flora.js';

const CATS = ['inv', 'sci', 'his', 'art', 'obj'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };
const outBack = (k) => { const x = clamp(k, 0, 1) - 1; return 1 + 2.1 * x ** 3 + 1.1 * x ** 2; };
const NEAR = 0.88; // how close the view is at rest
const HOLD = 620; // how long the bud is held before it is committed, in ms

// The colour of the air at a time: earth, moss, deep water, dusk, dawn.
const AIR = [
  [-3000, [40, 22, 14]], [-400, [58, 38, 22]], [900, [26, 54, 42]], [1500, [12, 60, 66]], [1780, [16, 58, 88]],
  [1880, [30, 50, 98]], [1945, [60, 54, 104]], [1985, [100, 66, 100]], [2020, [146, 88, 92]],
];
function air(year) {
  if (year <= AIR[0][0]) return AIR[0][1];
  for (let i = 1; i < AIR.length; i++) {
    if (year <= AIR[i][0]) return mix(AIR[i - 1][1], AIR[i][1], (year - AIR[i - 1][0]) / (AIR[i][0] - AIR[i - 1][0]));
  }
  return AIR[AIR.length - 1][1];
}

function mount({ app, lang, t, sound, newRun, setTheme }) {
  app.innerHTML = `
    <div class="bloom-d">
      <canvas></canvas>
      <div class="said" aria-live="polite"></div>
      <div class="words"></div>
      <button class="bud" aria-label="${t.lock}"></button>
      <div class="hint"></div>
      <div class="fin" hidden></div>
      <button class="whole" hidden>${t.whole}</button>
    </div>`;
  const root = app.firstElementChild;
  const canvas = root.querySelector('canvas');
  const c = canvas.getContext('2d', { alpha: false });
  const words = root.querySelector('.words');
  const said = root.querySelector('.said');
  const budEl = root.querySelector('.bud');
  const hintEl = root.querySelector('.hint');
  const fin = root.querySelector('.fin');
  const wholeEl = root.querySelector('.whole');
  const soft = document.createElement('canvas'); // a small copy of the frame, laid back over it as glow
  const softC = soft.getContext('2d');
  const glow = Object.fromEntries([...CATS, 'lost'].map((k) => [k, glowSprite(HUE[k].mid)]));
  glow.white = glowSprite([255, 244, 220]);
  const noise = c.createPattern(grain(), 'repeat');
  const near = [['art', 1], ['sci', 2], ['his', 3], ['obj', 4]].map(([k, i]) => nearFlower(k, i));
  const far = [farGarden(130, 280, 5), farGarden(96, 210, 17)];
  const haze = [mist(3), mist(8)];

  let W = 390; let H = 844; let D = 2;
  let S = 150; // the distance between two flowers
  let FY = 290; // where on the screen the chosen gap is
  let alive = true;
  let raf = 0;
  let run = null;
  let nodes = []; // { id, card, miss, p, at, side, open, grow, born }
  let cam = 0; // where in the timeline the view is, counted in flowers
  let camV = 0;
  let camTo = null; // where it is settling, or null while a finger holds it
  let camR = 0.42; // how quickly it settles
  let fine = 2; // pixels to a point; lowered on a phone that cannot keep up
  let zoom = NEAR; let zoomTo = NEAR;
  let hand = null; // { card, born, gone }
  let gap = null; // the chosen gap
  let state = 'idle'; // 'idle' | 'play' | 'resolve' | 'over'
  let walking = null; // after a run: the flower being looked at, or null while the whole plant is shown
  let closeUp = 0; // eases to 1 while walking
  let endedAt = 0;
  let finTop = 560; // where the score begins: the whole plant stands above it
  let charge = 0; let holding = null;
  let reach = 0; // how far the tendril has reached the stem
  let tipLag = 0; // the tendril trails the view a little
  let shiver = 0;
  let floor = 480; // the height where the words begin
  let pulses = []; // light running along the stem
  let flies = []; // the three lives
  let motes = [];
  let sparks = [];
  let taught = { move: false, hold: false };
  let skip = null;
  const sprites = new Map();
  let still = reduced(); // asked once in a while: the question itself costs a millisecond a frame
  const calm = () => still;

  // ----- size -----

  function measure() {
    const r = root.getBoundingClientRect();
    W = r.width; H = r.height;
    D = Math.min(fine, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * D); canvas.height = Math.round(H * D);
    soft.width = Math.ceil(W / 5); soft.height = Math.ceil(H / 5);
    sky.width = Math.ceil(W / 2.5); sky.height = Math.ceil(H / 2.5);
    S = clamp(H * 0.182, 116, 156);
    FY = H * (H < 700 ? 0.335 : 0.35);
    sprites.clear();
    motes = Array.from({ length: 46 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, d: 0.25 + Math.random() * 1.1, s: Math.random() * 6.28, r: 0.6 + Math.random() * 1.5, i }));
  }
  const R = () => S * 0.36;

  // ----- where things are -----

  // The space round the view's middle opens up, so the two flowers beside the chosen gap part for it.
  const part = (d) => d + 0.3 * zoom * d / Math.sqrt(d * d + 0.22);
  const whole = () => state === 'over' && walking === null;
  const yOf = (p) => FY + focusShift - part(p - cam) * S * zoom;
  let focusShift = 0; // the end of a run moves the middle of the view down, to show the whole plant
  const wind = (p, time) => (calm() ? 0 : Math.sin(time * 0.55 + p * 0.9) * 5 + Math.sin(time * 0.31 + p * 2.3) * 3) * Math.sqrt(zoom);
  const awayNow = () => 1 - smooth((zoom - 0.1) / 0.6);
  const xOf = (p, time) => W * 0.5 + lerp((Math.sin(p * 1.2 + 0.7) * 27 + Math.sin(p * 0.47 + 2.2) * 24) * zoom ** 0.36, Math.sin((p / Math.max(6, nodes.length)) * 5.4 + 0.5) * 24 + Math.sin(p * 0.9) * 3, awayNow() ** 2) * (W / 390)
    + wind(p, time) + (shiver ? Math.sin(time * 46 + p * 3) * shiver * 5 * Math.exp(-((p - cam) ** 2)) : 0);

  const rootAt = -1.15;
  const tipAt = () => nodes.length - 1 + 1.2;
  const yearAt = (p) => {
    if (!nodes.length) return 1900;
    const s = [...nodes].sort((a, b) => a.p - b.p);
    if (p <= s[0].p) return s[0].card.year - (s[0].p - p) * 260;
    const last = s[s.length - 1];
    if (p >= last.p) return Math.min(2030, last.card.year + (p - last.p) * 60);
    for (let i = 1; i < s.length; i++) if (p <= s[i].p) return lerp(s[i - 1].card.year, s[i].card.year, (p - s[i - 1].p) / (s[i].p - s[i - 1].p || 1));
    return last.card.year;
  };

  // ----- drawing -----

  function keep(key, w, h, draw) {
    let set = sprites.get(key);
    if (!set) {
      const full = document.createElement('canvas');
      full.width = Math.ceil(w * D); full.height = Math.ceil(h * D);
      const d = full.getContext('2d');
      d.scale(D, D);
      draw(d);
      set = [full];
      for (let i = 0; i < 2; i++) {
        const from = set[i]; const el = document.createElement('canvas');
        el.width = Math.ceil(from.width / 2); el.height = Math.ceil(from.height / 2);
        const e = el.getContext('2d');
        e.imageSmoothingQuality = 'high';
        e.drawImage(from, 0, 0, el.width, el.height);
        set.push(el);
      }
      sprites.set(key, set);
    }
    return set;
  }
  // The size nearest above the one it is shown at.
  const sized = (set, w) => (w * D > set[0].width * 0.55 ? set[0] : w * D > set[1].width * 0.55 ? set[1] : set[2]);
  const flowerSet = (n) => keep(`${n.id}${n.miss ? 'x' : ''}`, R() * 2.5, R() * 2.5, (d) => { d.translate(R() * 1.25, R() * 1.25); flower(d, n.card.cat, n.id, R(), 1, n.miss); });
  const flowerSprite = (n, size) => c.drawImage(sized(flowerSet(n), size * 2.5), -size * 1.25, -size * 1.25, size * 2.5, size * 2.5);
  const leafSprite = (i, w) => { const L = S * 0.5; return sized(keep(`leaf${i}`, L * 1.1, L * 1.1, (d) => { d.translate(L * 0.45, L * 1.05); leaf(d, L, i * 131 + 7); }), w); };
  // A year that has grown, kept at its largest; `h` is its height now.
  const PAD = 14;
  function yearSprite(n, num, x, y, h, alpha) {
    const full = 40 * (S / 150); const w = numberWidth(num, full);
    const set = keep(`y${n.id}${n.miss ? 'x' : ''}`, w + PAD * 2, full + PAD * 2, (d) => drawNumber(d, num, PAD, PAD, full, { weight: 2.1, color: n.miss ? '214,222,240' : '255,250,238', glow: 0.8 }));
    const k = h / full;
    c.globalAlpha = alpha;
    c.drawImage(sized(set, (w + PAD * 2) * k), x - PAD * k, y - PAD * k, (w + PAD * 2) * k, (full + PAD * 2) * k);
    c.globalAlpha = 1;
  }
  // Painted ahead of need, one a frame, so a flight through time never waits for a flower.
  function prepare() {
    for (const n of nodes) if (!sprites.has(`${n.id}${n.miss ? 'x' : ''}`)) { flowerSet(n); return; }
    for (let i = 0; i < 9; i++) if (!sprites.has(`leaf${i}`)) { leafSprite(i, 1); return; }
    if (hand && !sprites.has(hand.card.id)) flowerSet({ id: hand.card.id, card: hand.card, miss: false });
  }
  const light = (kind, x, y, r, a) => {
    if (a <= 0.003) return;
    c.globalAlpha = Math.min(1, a);
    c.drawImage(glow[kind], x - r, y - r, r * 2, r * 2);
    c.globalAlpha = 1;
  };

  const sky = document.createElement('canvas');
  function drawAir(time) {
    const c = sky.getContext('2d', { alpha: false });
    c.setTransform(sky.width / W, 0, 0, sky.height / H, 0, 0);
    c.imageSmoothingQuality = 'low';
    const at = (y) => {
      // The time at a height of the screen, near enough for a colour.
      const d = (FY + focusShift - y) / (S * zoom);
      return air(yearAt(cam + d * 0.86));
    };
    const g = c.createLinearGradient(0, 0, 0, H);
    for (let i = 0; i <= 6; i++) {
      const k = i / 6;
      g.addColorStop(k, rgba(mix(at(k * H), [5, 10, 20], 0.2 + 0.36 * k), 1));
    }
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // Other plants, far off.
    c.globalCompositeOperation = 'lighter';
    far.forEach((el, i) => {
      const h = H * (i ? 1.25 : 0.92); const w = h * (el.width / el.height) * (W / H) * 2.3;
      const y = (((cam * S * zoom * (i ? 0.34 : 0.16)) % h) + h) % h;
      c.globalAlpha = i ? 0.15 : 0.1;
      for (const yy of [y - h, y]) c.drawImage(el, (W - w) / 2 + (i ? 30 : -24) + (calm() ? 0 : Math.sin(time * 0.13 + i) * 6), yy, w, h);
    });
    // The light of the time, from above.
    const top = at(0);
    const lx = W * (0.66 + 0.05 * Math.sin(time * 0.1));
    const s = c.createRadialGradient(lx, H * 0.04, 0, lx, H * 0.04, H * 0.62);
    s.addColorStop(0, rgba(mix(top, [255, 206, 150], 0.5), 0.36));
    s.addColorStop(0.35, rgba(mix(top, [255, 190, 160], 0.26), 0.15));
    s.addColorStop(1, rgba(top, 0));
    c.globalAlpha = 1;
    c.fillStyle = s;
    c.fillRect(0, 0, W, H);
    // Mist in two depths, drifting.
    haze.forEach((el, i) => {
      const w = W * (i ? 2.6 : 1.9); const h = H * (i ? 1.0 : 0.8);
      const x = (((time * (i ? 5 : -3.4)) % w) + w) % w;
      const y = (((cam * S * zoom * (i ? 0.55 : 0.28)) % h) + h) % h;
      c.globalAlpha = i ? 0.13 : 0.16;
      for (const xx of [x - w, x]) for (const yy of [y - h, y]) c.drawImage(el, 2, 2, el.width - 4, el.height - 4, xx, yy, w, h);
    });
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    blit();
  }
  const blit = () => { c.imageSmoothingQuality = 'medium'; c.drawImage(sky, 0, 0, W, H); c.imageSmoothingQuality = 'low'; };

  // Flowers close to the eye, out of focus, moving faster than the plant.
  function drawNear(time) {
    c.globalCompositeOperation = 'lighter';
    [[-0.1, 0, 3.4], [1.1, 0.27, 4.2], [-0.14, 0.52, 4.6], [1.08, 0.78, 3.2]].forEach(([fx, fy, k], i) => {
      const span = H * 1.7;
      const y = ((fy * span + cam * S * 1.7 * zoom) % span + span) % span - H * 0.3;
      c.save();
      c.translate(fx * W, y);
      c.rotate(i + (calm() ? 0 : Math.sin(time * 0.3 + i) * 0.05));
      c.globalAlpha = 0.3;
      c.drawImage(near[i], -32 * k, -32 * k, 64 * k, 64 * k);
      c.restore();
    });
    c.globalCompositeOperation = 'source-over';
  }

  // The stem: five threads, each a category, turning round one another.
  const thick = (p) => 0.3 + 0.7 * smooth((tipAt() - p) / Math.max(2.4, nodes.length * 0.5));
  function drawStem(time) {
    const reachP = H / (S * zoom);
    const from = Math.max(rootAt, cam - reachP * 1.1);
    const to = Math.min(tipAt(), cam + reachP * 1.1);
    const step = clamp(0.045 / Math.sqrt(zoom), 0.045, 0.14);
    const pts = [];
    for (let p = from; p <= to + step * 0.5; p += step) {
      const q = Math.min(p, to);
      pts.push([q, xOf(q, time), yOf(q), thick(q)]);
    }
    if (pts.length < 2) return;
    const w = 5.2 * zoom ** 0.42;
    c.lineCap = 'round'; c.lineJoin = 'round';
    // A soft light round the whole of it.
    c.globalCompositeOperation = 'lighter';
    for (const [lw, a] of [[w * 9, 0.016], [w * 5, 0.026], [w * 2.8, 0.045]]) {
      c.strokeStyle = rgba([128, 226, 206], a);
      c.lineWidth = lw;
      c.beginPath();
      pts.forEach(([, x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
    // Its body, dark green, so the threads lie on something.
    c.strokeStyle = 'rgba(14,50,52,0.78)';
    c.lineCap = 'butt';
    const run12 = Math.max(4, Math.ceil(pts.length / 12));
    for (let i = 0; i < pts.length - 1; i += run12) {
      c.lineWidth = w * 2 * pts[Math.min(pts.length - 1, i + (run12 >> 1))][3];
      c.beginPath();
      for (let j = i; j <= Math.min(pts.length - 1, i + run12); j++) { if (j === i) c.moveTo(pts[j][1], pts[j][2]); else c.lineTo(pts[j][1], pts[j][2]); }
      c.stroke();
    }
    c.lineCap = 'round';
    // The threads: bright where they pass in front, dim where they pass behind.
    const flow = calm() ? 0 : time * 0.14;
    for (const front of [false, true]) {
      for (let k = 0; k < (zoom < 0.5 ? 5 : 10); k++) {
        const main = k < 5;
        const hue = main ? mix(HUE[CATS[k]].mid, [196, 255, 232], 0.22) : [150, 220, 196];
        const turn = main ? 4.1 : 6.3;
        const ph = (k / 5) * 6.283 + (main ? 0 : 0.6);
        const amp = w * (main ? 1 : 1.25);
        let open = false;
        c.strokeStyle = rgba(hue, (front ? 0.92 : 0.26) * (main ? 1 : 0.36));
        c.lineWidth = (main ? 1.45 : 0.7) * Math.max(0.62, zoom ** 0.36);
        c.beginPath();
        pts.forEach(([p, x, y, thin]) => {
          const a = p * turn + ph + flow;
          const isFront = Math.cos(a) > -0.12;
          const xx = x + Math.sin(a) * amp * thin;
          if (isFront === front) { if (open) c.lineTo(xx, y); else c.moveTo(xx, y); open = true; } else { if (open) c.lineTo(xx, y); open = false; }
        });
        c.stroke();
      }
    }
  }

  function drawRoots(time) {
    const y0 = yOf(rootAt);
    if (y0 > H + 60) return;
    const x0 = xOf(rootAt, time);
    const k = S * zoom ** 0.7;
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 13; i++) {
      const a = (i / 12 - 0.5) * 2.5;
      const len = k * (0.75 + ((i * 37) % 10) * 0.07);
      let x = x0; let y = y0 - 4;
      let dir = a * 0.34;
      const hue = mix(HUE[CATS[i % 5]].mid, [255, 220, 180], 0.35);
      for (let j = 0; j < 12; j++) {
        c.strokeStyle = rgba(hue, 0.5 * (1 - j / 12) ** 1.3);
        c.lineWidth = Math.max(0.5, 1.7 * (1 - j / 13)) * Math.max(0.6, zoom ** 0.4);
        c.beginPath();
        c.moveTo(x, y);
        dir = lerp(dir, a, 0.2) + Math.sin(j * 1.7 + i * 2.1) * 0.22;
        x += Math.sin(dir) * len / 12; y += Math.cos(dir) * len / 12;
        c.lineTo(x, y);
        c.stroke();
      }
    }
    c.globalCompositeOperation = 'source-over';
  }

  // Where the plant is still growing: a young frond, curled.
  function drawTip(time) {
    const p = tipAt();
    const y = yOf(p); const x = xOf(p, time);
    if (y < -80) return;
    const r = 13 * zoom ** 0.36;
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = rgba(k ? [130, 214, 186] : [196, 246, 214], k ? 0.3 : 0.8);
      c.lineWidth = k ? 0.7 : 1.5 * Math.max(0.7, zoom ** 0.3);
      c.beginPath();
      for (let i = 0; i <= 46; i++) {
        const a = (i / 46) * 10.4;
        const rr = r * (1 - i / 50) + k * 1.4;
        const sway = calm() ? 0 : Math.sin(time * 0.9) * 0.12;
        const px = x + r - Math.cos(a + sway * (i / 46)) * rr;
        const py = y - Math.sin(a + sway * (i / 46)) * rr;
        if (i) c.lineTo(px, py); else c.moveTo(x, y);
      }
      c.stroke();
    }
    light('obj', x + r, y, r * 1.8, 0.3);
    c.globalCompositeOperation = 'source-over';
  }

  // How big a flower is and how far out it stands. Seen from far away the plant keeps its fullness.
  const sizeNow = (n) => R() * zoom ** 0.38 * lerp(1, 0.78 + ((n.seed * 5) % 13) / 26, awayNow());
  const outOf = (n) => {
    const away = awayNow();
    const own = 0.2 + 0.8 * (((n.seed * 13) % 23) / 22);
    const high = clamp(n.p / Math.max(1, nodes.length - 1), 0, 1);
    const crown = Math.sin(Math.PI * (0.26 + 0.6 * high)) ** 0.9;
    return lerp(62, 26 + crown * own * clamp(nodes.length * 8.5, 40, 128), away) * (W / 390);
  };

  // Leaves are drawn before the stem, so it runs in front of them.
  function drawLeaves(time) {
    for (const n of nodes) {
      const y = yOf(n.p);
      if (y < -S || y > H + S) continue;
      const sway = calm() ? 0 : Math.sin(time * 0.7 + n.seed) * 0.06;
      for (let i = 0; i < 4; i++) {
        // Clear of the year, which stands across from the flower.
        const lp = n.p + [-0.5, -0.22, 0.36, 0.2][i] + ((n.seed * (i + 3)) % 10) * 0.01;
        if (lp < rootAt + 0.3) continue;
        const own = ((n.seed * 7 + i * 31) % 10) / 10;
        const L = S * 0.5 * zoom ** 0.4 * smooth(n.open * 1.3 - 0.15 - i * 0.05) * (0.42 + own * 0.5) * (0.55 + 0.45 * thick(lp));
        if (L < 2) continue;
        const dir = (i % 2 ? n.side : -n.side);
        c.save();
        c.translate(xOf(lp, time), yOf(lp));
        c.rotate(dir * (0.72 + own * 0.62) + sway * (1 + i * 0.3));
        if (dir < 0) c.scale(-1, 1);
        c.globalAlpha = 0.92;
        c.drawImage(leafSprite((n.seed + i * 3) % 9 | 0, L * 1.1), -L * 0.45, -L * 1.05, L * 1.1, L * 1.1);
        c.restore();
      }
      // Here and there a tendril of its own, curled.
      if (n.seed % 3 !== 1 || zoom < 0.5) continue;
      const tp = n.p + 0.36;
      const tx = xOf(tp, time); const ty = yOf(tp); const dir = n.side;
      c.strokeStyle = `rgba(150,226,200,${0.55 * smooth(n.open)})`;
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(tx, ty);
      for (let j = 0; j <= 40; j++) {
        const k = j / 40; const a = 1.2 + k * 9; const r = 9 * (1 - k * 0.8) * smooth(n.open);
        c.lineTo(tx + dir * (k * 26 + 6 + Math.cos(a) * r - 4), ty - 12 * Math.min(1, k * 3) + Math.sin(a + sway * 4) * r);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  function drawNode(n, time) {
    const y = yOf(n.p);
    const size = sizeNow(n);
    if (y < -size * 3 || y > H + size * 3) return null;
    const sway = calm() ? 0 : Math.sin(time * 0.8 + n.seed) * 0.05 + Math.sin(time * 0.43 + n.seed * 2) * 0.04;
    // Seen from far away a flower rises from lower down, so the whole plant reaches upward.
    const foot = Math.max(rootAt + 0.25, n.p - lerp(0.4, 0.8 + nodes.length * 0.14, awayNow()));
    const stemX = xOf(foot, time);
    const stemY = yOf(foot);
    const out = outOf(n) * lerp(0.25, 1, smooth(n.open));
    const x = xOf(n.p, time) + n.side * out + sway * 60 * zoom;
    const hue = n.miss ? HUE.lost : HUE[n.card.cat];
    // The flower's own thread leaves the stem and bends out to it.
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = rgba(mix(hue.mid, [150, 230, 196], lerp(0.4, 0.72, awayNow())), (k ? 0.34 : 0.95) * lerp(1, 0.62, awayNow()));
      c.lineWidth = k ? 0.7 : 1.6 * Math.max(0.55, zoom ** 0.36);
      c.beginPath();
      c.moveTo(stemX + k * n.side, stemY);
      const rise = stemY - y;
      c.bezierCurveTo(stemX + n.side * (4 + k * 3), stemY - rise * 0.5, x - n.side * out * 0.34, y + rise * 0.26 + k * 2, x, y);
      c.stroke();
    }
    let lit = 0;
    for (const q of pulses) lit = Math.max(lit, q.power * Math.exp(-(((Math.abs(n.p - q.p) - q.r) * 1.5) ** 2)));
    const breathe = calm() ? 1 : 1 + Math.sin(time * 0.7 + n.seed) * 0.012;
    c.globalCompositeOperation = 'lighter';
    light(n.miss ? 'lost' : n.card.cat, x, y, size * (2 + lit), (n.miss ? 0.12 : 0.26) * smooth(n.open) + lit * 0.45);
    c.globalCompositeOperation = 'source-over';
    c.save();
    c.translate(x, y);
    c.rotate(n.side * 0.34 + sway * 1.4);
    const s = size * breathe * (1 + lit * 0.09);
    if (n.open >= 0.999) flowerSprite(n, s);
    else flower(c, n.card.cat, n.id, s * (0.55 + 0.45 * Math.max(0, n.open)), n.open, n.miss);
    c.restore();
    c.globalCompositeOperation = 'source-over';
    return { x, y, size, lit };
  }

  function wrapped(c, text, width) {
    const lines = [''];
    for (const w of text.split(' ')) {
      const cur = lines[lines.length - 1];
      if (cur && c.measureText(`${cur} ${w}`).width > width) lines.push(w); else lines[lines.length - 1] = cur ? `${cur} ${w}` : w;
    }
    return lines;
  }

  function drawLabel(n, at, time, titles) {
    if (!at || n.grow <= 0) return;
    const show = smooth((zoom - (state === 'over' ? 0.4 : 0.3)) / (state === 'over' ? 0.1 : 0.16)) * lerp(1, smooth((floor - 14 - at.y) / 46) * smooth((at.y - (run.state.mode === 'daily' && state !== 'over' ? 62 : 34)) / 44), state === 'over' ? closeUp : 1);
    if (show <= 0) return;
    const d = Math.abs(n.p - cam);
    const focus = Math.exp(-(d * d) * 0.9);
    const h = lerp(27, 40, focus) * clamp(zoom ** 0.5, 0.62, 1) * (S / 150);
    const p = yearParts(n.card, lang);
    const w = numberWidth(p.num, h);
    const side = -n.side; // the year stands across the stem from its flower
    const stem = xOf(n.p, time);
    c.font = `500 ${Math.round(h * 0.42)}px "Hanken Grotesk", system-ui, sans-serif`;
    const era = p.era ? c.measureText(p.era).width + 7 : 0;
    const circa = p.circa ? c.measureText(p.circa).width + 7 : 0;
    const total = w + era + circa;
    const inset = 28 * (W / 390) * Math.max(0.7, zoom);
    let x = side > 0 ? stem + inset : stem - inset - total;
    x = clamp(x, 16, W - 16 - total);
    const titleA = smooth((zoom - 0.66) / 0.24) * smooth((n.grow - 0.55) / 0.45) * lerp(1, smooth((floor - 44 - at.y) / 34), state === 'over' ? closeUp : 1);
    const y = at.y - h * 0.5 - (titleA > 0 ? 12 * titleA : 0);
    const alpha = show * (n.miss ? 0.72 : 1);
    c.textBaseline = 'alphabetic';
    if (titles) {
      c.fillStyle = `rgba(255,250,240,${0.82 * alpha * smooth(n.grow * 1.6 - 0.5)})`;
      c.textAlign = 'left';
      if (circa) c.fillText(p.circa, x, y + h);
      if (era) c.fillText(p.era, x + circa + w + 7, y + h);
    } else if (n.grow >= 1) yearSprite(n, p.num, x + circa, y, h, alpha);
    else drawNumber(c, p.num, x + circa, y, h, { grow: n.grow, weight: lerp(1.5, 2.2, focus), color: n.miss ? '214,222,240' : '255,250,238', alpha, glow: 0.8 });
    if (titles && titleA > 0) {
      // Kept as a picture: its soft shadow is costly to draw each frame.
      const size = 16.5 * (S / 150) ** 0.5;
      const room = W * 0.5 - 28 * (W / 390) - 38;
      const high = (size + 3.5) * 3 + 16;
      const set = keep(`t${n.id}${side}`, room + 24, high, (d) => {
        let px = size;
        const font = () => { d.font = `500 ${px}px "Hanken Grotesk", system-ui, sans-serif`; };
        font();
        const longest = Math.max(...n.card[lang].title.split(' ').map((q) => d.measureText(q).width));
        if (longest > room) { px *= Math.max(0.74, room / longest); font(); }
        const lines = wrapped(d, n.card[lang].title, room).slice(0, 3);
        d.textBaseline = 'alphabetic';
        d.textAlign = side > 0 ? 'left' : 'right';
        d.shadowColor = 'rgba(0,10,20,0.6)';
        d.shadowBlur = 6 * D;
        d.fillStyle = 'rgba(255,252,246,0.96)';
        lines.forEach((l, i) => d.fillText(l, side > 0 ? 12 : room + 12, size + 6 + i * (px + 3.5)));
        n.wide = Math.max(...lines.map((l) => d.measureText(l).width));
      });
      c.globalAlpha = titleA * alpha;
      const tx = side > 0 ? Math.min(x + 1, W - 20 - (n.wide || 0)) - 12 : x + total - room - 12;
      c.drawImage(set[0], tx, y + h + 15 - size, room + 24, high);
      c.globalAlpha = 1;
    }
  }

  // Seen whole, the plant now and then lets one flower light up and say its year: it can be touched.
  let whisper = null;
  function drawWhisper(now) {
    if (!whole() || now - endedAt < 3400 || zoom > 0.42) { whisper = null; return; }
    if (!whisper || now - whisper.at > 3300) {
      const rest = nodes.filter((n) => n !== whisper?.n && n.x !== undefined);
      whisper = { n: rest[Math.floor(Math.random() * rest.length)], at: now };
    }
    const { n, at } = whisper; const k = (now - at) / 2700;
    if (!n || k >= 1) return;
    const a = smooth(k / 0.22) * smooth((1 - k) / 0.3);
    const p = yearParts(n.card, lang); const h = 19;
    c.font = `500 ${h * 0.62}px "Hanken Grotesk", system-ui, sans-serif`;
    const before_ = p.circa ? c.measureText(p.circa).width + 4 : 0; const after = p.era ? c.measureText(p.era).width + 4 : 0;
    const w = numberWidth(p.num, h); const total = before_ + w + after;
    const x = clamp(n.x - total / 2, 14, W - 14 - total);
    const r = sizeNow(n);
    const free = (y) => Math.min(...nodes.map((m) => (m === n || m.x === undefined ? 1e4 : Math.hypot((m.x - n.x) * 0.7, m.y - y - h / 2))));
    whisper.under ??= free(n.y + r * 0.95) > free(n.y - r * 0.95 - h);
    const y = whisper.under ? n.y + r * 0.95 : n.y - r * 0.95 - h;
    c.globalCompositeOperation = 'lighter';
    light(n.miss ? 'lost' : n.card.cat, n.x, n.y, sizeNow(n) * 2.6, 0.75 * a);
    c.globalCompositeOperation = 'source-over';
    // A breath of dark behind the year, so it reads over other flowers.
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(10,14,34,${0.62 * a})`); g.addColorStop(0.55, `rgba(10,14,34,${0.4 * a})`); g.addColorStop(1, 'rgba(10,14,34,0)');
    c.save(); c.translate(x + total / 2, y + h / 2); c.scale(total * 0.95, h * 1.5); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
    c.fillStyle = `rgba(255,250,240,${0.9 * a})`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    if (p.circa) c.fillText(p.circa, x, y + h);
    if (p.era) c.fillText(p.era, x + before_ + w + 4, y + h);
    drawNumber(c, p.num, x + before_, y, h, { weight: 1.5, color: '255,250,238', alpha: a, glow: 0.5 });
  }

  // ----- the bud in hand -----

  const budAt = () => [W * 0.5, H - (H < 700 ? 58 : 76)];
  function tendril(time) {
    // From the bud, out to the right of the words, up, and in to the chosen gap.
    const [bx, by] = budAt();
    const top = by + 19;
    const side = W - 22;
    let ex; let ey;
    const target = gap === null ? null : [xOf(cam - tipLag, time) + 7, yOf(cam - tipLag)];
    const idle = [W - 46 + Math.sin(time * 0.9) * 9, FY + S * 1.25 + Math.cos(time * 0.7) * 10];
    const r = smooth(reach);
    if (target) { ex = lerp(idle[0], target[0], r); ey = lerp(idle[1], target[1], r); } else [ex, ey] = idle;
    const sway = calm() ? 0 : Math.sin(time * 0.8) * 5;
    const pts = [];
    const bend = [W - 9 - Math.abs(sway) * 0.5, ey + S * 0.66];
    const curve = (a, b, cc, d, n, from) => {
      for (let i = from; i <= n; i++) {
        const k = i / n; const q = 1 - k;
        pts.push([
          q ** 3 * a[0] + 3 * q * q * k * b[0] + 3 * q * k * k * cc[0] + k ** 3 * d[0],
          q ** 3 * a[1] + 3 * q * q * k * b[1] + 3 * q * k * k * cc[1] + k ** 3 * d[1],
        ]);
      }
    };
    curve([bx, top], [side + 10, by + 44], [bend[0] + sway, lerp(bend[1], by, 0.55)], bend, 28, 0);
    curve(bend, [bend[0] - sway * 0.4, ey + S * 0.2], [lerp(ex, bend[0], 0.55), ey + 4], [ex, ey], 20, 1);
    return pts;
  }

  function drawHand(time, dt) {
    if (!hand) return;
    const [bx, by] = budAt();
    const inK = smooth((performance.now() - hand.born) / 700);
    const gone = hand.gone ? smooth((performance.now() - hand.gone) / 420) : 0;
    const hue = HUE[hand.card.cat];
    const vis = inK * (1 - gone);
    const pts = tendril(time);
    const shown = Math.floor(pts.length * inK);
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      c.strokeStyle = rgba(k < 2 ? mix(hue.mid, [255, 255, 255], 0.25) : hue.light, (k === 0 ? 0.95 : 0.34) * vis);
      c.lineWidth = k === 0 ? 1.7 + charge * 1.6 : 0.8;
      c.beginPath();
      for (let i = 0; i < shown; i++) {
        const o = k ? Math.sin(i * 0.42 + k * 2.1 + time * 0.8) * 3.4 * Math.sin((i / pts.length) * Math.PI) : 0;
        if (i) c.lineTo(pts[i][0] + o, pts[i][1] + o * 0.5); else c.moveTo(pts[i][0], pts[i][1]);
      }
      c.stroke();
    }
    // Light climbs it while the bud is held.
    const head = charge * (pts.length - 1);
    for (let i = 0; i < head; i += 2) light(hand.card.cat, pts[i][0], pts[i][1], 12, 0.2 * charge + 0.1);
    if (charge > 0.02) { const q = pts[Math.round(head)]; light('white', q[0], q[1], 16 + charge * 16, 0.9); }
    // The place it would grow: the stem glows where the tendril holds it.
    if (gap !== null && vis > 0) {
      const e = pts[pts.length - 1];
      const beat = calm() ? 0.8 : 0.75 + 0.25 * Math.sin(time * 2.6);
      light(hand.card.cat, e[0] - 5, e[1], 40 + charge * 50, smooth(reach) * vis * (0.55 * beat + charge * 0.5));
      light('white', e[0] - 5, e[1], 9 + charge * 10, smooth(reach) * vis * 0.95);
    }
    const r = (H < 700 ? 52 : 64) * (0.8 + 0.2 * inK) * (1 + charge * 0.16) * (1 - gone * 0.55);
    light(hand.card.cat, bx, by - 8, r * (2.3 + charge * 1.2), vis * (0.42 + charge * 0.4));
    c.globalCompositeOperation = 'source-over';
    c.save();
    c.globalAlpha = vis;
    c.translate(bx + (charge > 0.05 && !calm() ? Math.sin(time * 60) * charge * 1.2 : 0), by + 20 - gone * 30);
    c.rotate(calm() ? 0 : Math.sin(time * 1.1) * 0.035);
    // The bud opens a little as it is held, in ten steps that are each painted once.
    const step = Math.round(charge * 10);
    const B = H < 700 ? 52 : 64;
    const set = keep(`b${hand.card.id}${step}`, B * 2.6, B * 2.2, (d) => { d.translate(B * 1.3, B * 1.5); flower(d, hand.card.cat, hand.card.id, B, 0.1 + step * 0.022); });
    const breath = r / B * (calm() ? 1 : 1 + 0.022 * Math.sin(time * 1.7));
    c.drawImage(set[0], -B * 1.3 * breath, -B * 1.5 * breath, B * 2.6 * breath, B * 2.2 * breath);
    c.restore();
    c.globalCompositeOperation = 'source-over';
    // Lives: three small lights that keep the bud company.
    c.globalCompositeOperation = 'lighter';
    flies.forEach((f, i) => {
      if (f.gone) {
        const k = (performance.now() - f.gone) / 1500;
        if (k >= 1) return;
        f.x += (f.vx += (Math.random() - 0.5) * 30 * dt) * dt * 60;
        f.y -= (1.2 + k * 2) * dt * 60;
        light('white', f.x, f.y, 11 * (1 - k * 0.5), (1 - k) * 0.9);
        return;
      }
      const a = time * (0.7 + i * 0.05) + (i * 6.283) / 3;
      const fx = bx + Math.cos(a) * (58 + 5 * Math.sin(time * 1.3 + i * 2));
      const fy = by - 8 + Math.sin(a) * 21 + Math.sin(time * 1.9 + i) * 5;
      f.x = fx; f.y = fy; f.vx = 0;
      light('white', fx, fy, 10, 0.95 * inK);
      light('white', fx, fy, 3.4, 1 * inK);
    });
    c.globalCompositeOperation = 'source-over';
  }

  function drawLife(time, dt) {
    c.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      if (!calm()) { m.y -= (3 + m.d * 5) * dt; m.x += Math.sin(time * 0.6 + m.s) * 5 * dt; }
      const y = (((m.y + cam * S * m.d * zoom) % (H + 20)) + H + 20) % (H + 20) - 10;
      const x = ((m.x % W) + W) % W;
      light('white', x, y, m.r * 3.2, 0.26 + 0.24 * Math.sin(time * 1.3 + m.s * 3));
    }
    sparks = sparks.filter((s) => s.life > 0);
    for (const s of sparks) {
      s.life -= dt / s.span;
      s.vx *= 1 - 1.8 * dt; s.vy = s.vy * (1 - 1.8 * dt) - 14 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      light(s.cat, s.x, s.y, s.r * 3.4, s.life * 0.9);
      light('white', s.x, s.y, s.r * 1.1, s.life);
    }
    c.globalCompositeOperation = 'source-over';
  }

  // The lower part of the picture falls into shade, for the words to stand on.
  let shade = 1; let shadeTop = 400;
  function drawShade() {
    if (shade <= 0.01) return;
    const base = mix(air(yearAt(cam - 1.4)), [5, 7, 16], 0.72);
    const y0 = shadeTop;
    const g = c.createLinearGradient(0, y0, 0, H);
    g.addColorStop(0, rgba(base, 0));
    const k = 96 / (H - y0);
    g.addColorStop(k * 0.5, rgba(base, 0.42 * shade));
    g.addColorStop(k, rgba(base, 0.86 * shade));
    g.addColorStop(Math.min(0.9, k * 1.5), rgba(base, 0.95 * shade));
    g.addColorStop(1, rgba(base, 0.97 * shade));
    c.fillStyle = g;
    c.fillRect(0, y0, W, H - y0);
  }

  function drawHud(time) {
    if (state === 'over') return;
    const veil = c.createLinearGradient(0, 0, 0, 84);
    veil.addColorStop(0, 'rgba(8,14,28,0.5)');
    veil.addColorStop(1, 'rgba(8,14,28,0)');
    c.fillStyle = veil;
    c.fillRect(0, 0, W, 84);
    const s = run.state;
    const y = 22;
    if (s.mode === 'daily') {
      // Ten seeds: each opens in its card's colour when it was placed right, and stays a ring when not.
      c.globalCompositeOperation = 'lighter';
      const step = Math.min(24, (W - 56) / s.total);
      for (let i = 0; i < s.total; i++) {
        const x = W / 2 + (i - (s.total - 1) / 2) * step;
        const r = s.results[i];
        const cat = run.placed?.[i]?.cat;
        if (r === 'right') { light(cat || 'obj', x, y + 8, 13, 0.9); light('white', x, y + 8, 5, 1); } else {
          c.strokeStyle = `rgba(255,250,240,${r ? 0.75 : 0.34})`;
          c.lineWidth = 1.2;
          c.beginPath(); c.arc(x, y + 8, r ? 4.2 : 2, 0, 7); c.stroke();
        }
      }
      c.globalCompositeOperation = 'source-over';
    } else if (s.score) {
      const h = 25;
      const w = numberWidth(s.score, h);
      drawNumber(c, s.score, W - 24 - w, y, h, { weight: 1.7, grow: smooth((performance.now() - scoreAt) / 600), glow: 0.8 });
    }
  }
  let scoreAt = 0;

  // ----- a frame -----

  let last = 0;
  let before = 0;
  let frames = 0;
  let slow = 0;
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.04, last ? (now - last) / 1000 : 0.016);
    last = now;
    const time = now / 1000;
    slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && fine > 1.3) { fine -= 0.4; slow = 0; measure(); }
    if ((frames++ & 31) === 0) still = reduced();
    // The view: held by a finger, or settling like something with weight.
    if (camTo !== null) {
      if (calm()) { cam = camTo; camV = 0; } else {
        const k = (6.283 / camR) ** 2; const damp = (4 * Math.PI * 0.94) / camR;
        for (let i = 0; i < 4; i++) { const h = dt / 4; camV += (-k * (cam - camTo) - damp * camV) * h; cam += camV * h; }
      }
    }
    if (words.firstElementChild) floor += (words.offsetTop - floor) * Math.min(1, dt * 8);
    const speed = Math.abs(cam - before) / Math.max(dt, 0.001);
    before = cam;
    // Moving fast through time pulls the view back, so the way ahead can be seen.
    if (!whole()) zoomTo = calm() ? NEAR : lerp(NEAR, 0.38, smooth((speed - 2.5) / 11)) * (holding ? 1.04 : 1);
    zoom += (zoomTo - zoom) * Math.min(1, dt * (whole() ? 1.5 : zoomTo < zoom ? 5 : state === 'over' ? 2.6 : 3.4));
    focusShift += ((whole() ? finTop * 0.5 - FY : 0) - focusShift) * Math.min(1, dt * (walking === null ? 1.6 : 2.8));
    shade += ((whole() ? 0.55 : 1) - shade) * Math.min(1, dt * 2);
    shadeTop += ((whole() ? finTop - 100 : floor - 96) - shadeTop) * Math.min(1, dt * (state === 'over' ? 3 : 30));
    closeUp += ((walking === null ? 0 : 1) - closeUp) * Math.min(1, dt * 3);
    tipLag += ((camV || 0) * 0.05 - tipLag) * Math.min(1, dt * 9);
    reach += ((gap === null ? 0 : 1) - reach) * Math.min(1, dt * 6);
    shiver = Math.max(0, shiver - dt * 2);
    for (const q of pulses) { q.r += dt * q.speed; q.power *= 1 - dt * 0.9; }
    pulses = pulses.filter((q) => q.power > 0.03);
    for (const n of nodes) {
      if (!n.travel) n.p += (n.at - n.p) * Math.min(1, dt * 7);
    }
    if (holding && !holding.done) {
      charge = Math.min(1, (now - holding.at) / HOLD);
      if (charge >= 1) commit();
    } else if (!holding) charge = Math.max(0, charge - dt * 3.4);

    prepare();
    c.setTransform(D, 0, 0, D, 0, 0);
    drawAir(time);
    drawRoots(time);
    drawLeaves(time);
    drawStem(time);
    if (nodes.length) drawTip(time);
    const at = nodes.map((n) => [n, drawNode(n, time)]);
    c.globalCompositeOperation = 'lighter';
    for (const q of pulses) for (const s of [-1, 1]) {
      const p = q.p + s * q.r;
      if (p > rootAt && p < tipAt()) light('white', xOf(p, time), yOf(p), 22 * zoom ** 0.5, q.power);
    }
    c.globalCompositeOperation = 'source-over';
    for (const [n, a] of at) drawLabel(n, a, time, false);
    drawNear(time);
    drawShade();
    drawLife(time, dt);
    drawHand(time, dt);
    drawHud(time);
    // Glow: a small copy of the picture laid softly over itself.
    softC.globalCompositeOperation = 'source-over';
    softC.drawImage(canvas, 0, 0, soft.width, soft.height);
    softC.globalCompositeOperation = 'multiply';
    softC.drawImage(soft, 0, 0);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.42;
    c.imageSmoothingQuality = 'medium';
    c.drawImage(soft, 0, 0, W, H);
    c.imageSmoothingQuality = 'low';
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    for (const [n, a] of at) { drawLabel(n, a, time, true); n.x = a?.x; n.y = a?.y; }
    drawWhisper(now);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = noise;
    c.fillRect(0, 0, canvas.width, canvas.height);
  }

  // ----- playing -----

  const pause = (ms) => new Promise((resolve) => {
    const id = setTimeout(done, calm() ? Math.min(ms, 900) : ms);
    function done() { clearTimeout(id); skip = null; resolve(); }
    skip = done;
  });
  const animate = (ms, fn) => new Promise((resolve) => {
    const t0 = performance.now();
    const go = (now) => {
      if (!alive) return;
      const k = clamp((now - t0) / (calm() ? 1 : ms), 0, 1);
      fn(k);
      if (k < 1) requestAnimationFrame(go); else resolve();
    };
    requestAnimationFrame(go);
  });

  const makeNode = (entry, i) => {
    const seed = hash(entry.card.id) % 97;
    return { id: entry.card.id, card: entry.card, miss: entry.miss, p: i, at: i, side: 1, open: 1, grow: 1, seed };
  };
  // A new flower takes the side its neighbours leave free.
  const freeSide = (i) => {
    const a = nodes[i - 1]; const b = nodes[i + 1];
    if (a && b && a.side === b.side) return -a.side;
    if (b) return -b.side;
    if (a) return -a.side;
    return 1;
  };

  function showWords(card, { fact = false } = {}) {
    const k = card[lang];
    words.innerHTML = `
      <div class="${fact ? 'told' : 'asked'}" style="--c:${rgba(HUE[card.cat].light, 1)}">
        <p class="kind">${esc(t.cats[card.cat])}</p>
        <h2>${esc(k.title)} <em>${esc(k.marks)}</em></h2>
        <p class="clue">${esc(fact ? k.fact : k.clue)}</p>
      </div>`;
  }

  const gapOf = (x) => clamp(Math.round(x + 0.5), 0, nodes.length);
  function choose(g, response = 0.42) {
    if (state !== 'play') return;
    const to = clamp(g, 0, nodes.length);
    if (to !== gap) { gap = to; run.preview(to); sound.play('pluck', to / Math.max(1, nodes.length)); say(); }
    camTo = gap - 0.5;
    camR = response;
  }
  function say() {
    const a = nodes[gap - 1]?.card; const b = nodes[gap]?.card;
    const name = (k) => `${k[lang].title}, ${yearText(k, lang)}`;
    said.textContent = a && b ? `${name(a)} – ${name(b)}` : a ? `${t.later}: ${name(a)}` : `${t.earlier}: ${name(b)}`;
  }
  function hint() {
    const first = run.state.dealt === 1 && nodes.length === 1;
    const text = state !== 'play' ? '' : first && gap === null && !taught.move ? '' : !taught.hold && gap !== null ? t.hold : '';
    hintEl.textContent = text;
    hintEl.classList.toggle('on', Boolean(text));
    root.classList.toggle('first', first && gap === null && state === 'play');
  }

  function burst(x, y, cat, n, power) {
    if (calm()) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283; const v = (30 + Math.random() * 150) * power;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, r: 0.8 + Math.random() * 1.8, life: 1, span: 0.8 + Math.random() * 1.5, cat });
    }
  }

  async function commit() {
    if (state !== 'play' || gap === null || !hand) return;
    state = 'resolve';
    taught.hold = true;
    if (holding) holding.done = true;
    const card = hand.card;
    const chosen = gap;
    camTo = chosen - 0.5;
    charge = 1;
    const out = run.lock();
    (run.placed ||= []).push(card);
    hand.gone = performance.now();
    hint();
    const n = { ...makeNode({ card, miss: !out.right }, chosen), p: chosen - 0.5, side: 1, open: 0, grow: 0 };
    nodes.splice(chosen, 0, n);
    nodes.forEach((m, i) => { m.at = i; });
    n.side = freeSide(chosen);
    showWords(card, { fact: true });
    camTo = chosen; camR = 0.6;
    const spot = () => [xOf(n.p, performance.now() / 1000) + n.side * 50, yOf(n.p)];
    if (out.right) {
      pulses.push({ p: chosen, r: 0, speed: 5 + Math.min(6, run.state.row), power: 1 });
      scoreAt = performance.now() + 250;
      animate(1250, (k) => { n.grow = k; });
      await animate(950, (k) => { n.open = calm() ? 1 : clamp(outBack(k), 0, 1.06); });
      n.open = 1;
      burst(...spot(), card.cat, 26 + Math.min(40, run.state.row * 7), 1);
      navigator.vibrate?.(0);
      await pause(1500);
    } else {
      shiver = 1;
      const fly = flies.findLast((f) => !f.gone);
      if (fly && run.state.mode === 'endless') { fly.gone = performance.now(); }
      animate(1200, (k) => { n.grow = k; });
      await animate(420, (k) => { n.open = k * 0.3; });
      await pause(620);
      if (!alive) return;
      // It is carried along the stem to where it belongs, and the view goes with it.
      nodes.splice(nodes.indexOf(n), 1);
      nodes.splice(out.at, 0, n);
      nodes.forEach((m, i) => { m.at = i; });
      const fromP = n.p; const far = Math.abs(out.at - fromP);
      n.travel = true;
      const side = out.at !== chosen ? freeSide(out.at) : n.side;
      camTo = null; camV = 0;
      await animate(Math.min(2600, 700 + far * 260), (k) => {
        const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
        n.p = lerp(fromP, out.at, e);
        cam = n.p;
        if (k > 0.5) n.side += (side - n.side) * 0.12;
        if (Math.random() < 0.5) burst(...spot(), 'lost', 1, 0.3);
      });
      n.travel = false; n.side = side; n.p = out.at;
      camTo = out.at;
      sound.play('land');
      await animate(700, (k) => { n.open = lerp(0.3, 1, smooth(k)); });
      n.open = 1;
      await pause(1350);
    }
    if (!alive) return;
    run.next();
  }

  function begin() {
    run = newRun();
    nodes = run.state.timeline.map(makeNode);
    nodes.forEach((n, i) => { n.side = i % 2 ? -1 : 1; });
    flies = run.state.mode === 'endless' ? [{}, {}, {}] : [];
    hand = null; gap = null; charge = 0; holding = null; reach = 0; pulses = []; sparks = [];
    cam = before = nodes.length === 1 ? 0 : Math.floor(nodes.length / 2) - 0.5;
    camTo = cam; camV = 0;
    state = 'idle';
    fin.hidden = true; fin.inert = false; wholeEl.hidden = true;
    walking = null; closeUp = 0; drag = null;
    root.classList.remove('over', 'walking');
    run.on((e) => {
      if (!alive) return;
      if (e.type === 'deal') {
        state = 'play';
        charge = 0; holding = null;
        hand = { card: e.card, born: performance.now() };
        showWords(e.card);
        if (nodes.length === 1) { gap = null; camTo = 0; } else { gap = null; choose(gapOf(cam + 0.01), 0.6); }
        hint();
      }
      if (e.type === 'over') end();
    });
    run.start();
    const n = nodes[0];
    if (nodes.length === 1 && !calm()) {
      n.open = 0; n.grow = 0;
      animate(1300, (k) => { n.open = outBack(k); n.grow = k; }).then(() => { n.open = 1; });
    }
  }

  function end() {
    state = 'over';
    hand = null; gap = null;
    words.innerHTML = '';
    hint();
    const s = run.state;
    root.classList.add('over');
    camTo = (nodes.length - 1) / 2; camR = 1.5;
    endedAt = performance.now();
    // Light climbs the whole plant, from its roots to its newest flower.
    setTimeout(() => { if (alive && state === 'over') pulses.push({ p: 0, r: 0, speed: Math.max(5, nodes.length / 1.6), power: 1.6 }); }, 900);
    const daily = s.mode === 'daily';
    const sub = daily ? `${t.of} ${s.results.length}` : t.placed;
    const note = daily ? '' : s.deckDone ? t.deckDone : s.newBest && s.score ? t.newBest : s.best ? `${t.best} ${s.best}` : '';
    fin.innerHTML = `
      <canvas class="count" aria-hidden="true"></canvas>
      <p class="sub"><span class="sr">${s.score} </span>${esc(sub)}</p>
      ${note ? `<p class="note">${esc(note)}</p>` : ''}
      <div class="acts">${daily ? `<button data-act="share">${t.share}</button>` : ''}<button data-act="again">${t.playAgain}</button></div>`;
    fin.hidden = false;
    const el = fin.querySelector('.count');
    const h = 84; const w = numberWidth(s.score, h) + 30;
    el.width = w * D; el.height = (h + 30) * D;
    el.style.width = `${w}px`; el.style.height = `${h + 30}px`;
    zoomTo = wholeZoom();
    const d = el.getContext('2d');
    animate(1500, (k) => {
      d.setTransform(D, 0, 0, D, 0, 0);
      d.clearRect(0, 0, w, h + 30);
      drawNumber(d, s.score, 15, 15, h, { weight: 3.2, grow: smooth(k) });
    });
  }

  // ----- looking back -----

  const flowerOf = (x) => clamp(Math.round(x), 0, nodes.length - 1);
  function look(i, response = 0.45) {
    const to = flowerOf(i);
    if (walking === null) {
      root.classList.add('walking');
      wholeEl.hidden = false;
      fin.inert = true;
    }
    if (to !== walking) {
      walking = to;
      const k = nodes[to].card;
      showWords(k, { fact: true });
      said.textContent = `${k[lang].title}, ${yearText(k, lang)}. ${k[lang].fact}`;
      sound.play('pluck', to / Math.max(1, nodes.length - 1));
    }
    camTo = to; camR = response;
  }
  function showWhole() {
    walking = null; drag = null;
    root.classList.remove('walking');
    wholeEl.hidden = true;
    fin.inert = false;
    words.innerHTML = '';
    endedAt = performance.now() - 1300;
    camTo = (nodes.length - 1) / 2; camR = 1.1;
    zoomTo = wholeZoom();
  }
  function wholeZoom() {
    finTop = H - fin.offsetHeight;
    return Math.min(0.62, (finTop - 92) / ((nodes.length + 1.6) * S));
  }
  // The flower nearest a finger on the whole plant.
  const nearest = (e) => {
    const r = canvas.getBoundingClientRect(); const x = e.clientX - r.left; const y = e.clientY - r.top;
    let best = null; let d = Infinity;
    nodes.forEach((n, i) => { const q = Math.hypot((n.x ?? 1e4) - x, (n.y ?? 1e4) - y); if (q < d) { d = q; best = i; } });
    return best;
  };

  // ----- input -----

  let drag = null;
  // The end takes a moment to arrive; a tap meant to skip the last card must not land on it.
  const settled = () => performance.now() - endedAt > 1300;
  const onBud = (e) => { const [x, y] = budAt(); const r = canvas.getBoundingClientRect(); return Math.hypot(e.clientX - r.left - x, e.clientY - r.top - y) < 62; };
  function onDown(e) {
    if (!e.isPrimary || e.button > 0 || e.target.closest('.fin, .whole')) return;
    if (state === 'resolve') { skip?.(); return; }
    if (state !== 'play' && state !== 'over') return;
    if (whole() && !settled()) return;
    const bud = state === 'play' && onBud(e);
    drag = { id: e.pointerId, y: e.clientY, cam, moved: false, bud, flying: Math.abs(camV) > 1.2, tr: tracker() };
    drag.tr.add(0, e.clientY);
    if (bud) {
      if (gap === null) { nudge(); return; }
      holding = { at: performance.now() - charge * HOLD };
      sound.play('charge', HOLD);
    } else if (!whole()) { camTo = null; camV = 0; }
    try { root.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id || (state !== 'play' && state !== 'over')) return;
    const dy = e.clientY - drag.y;
    // Pulling at the whole plant goes in to the flower under the finger.
    if (whole()) { if (Math.abs(dy) > 14) { const i = nearest(e); drag = null; look(i, 0.9); } return; }
    drag.tr.add(0, e.clientY);
    if (!drag.moved) {
      if (Math.abs(dy) < (drag.bud ? 22 : 6)) return;
      drag.moved = true;
      drag.y = e.clientY; drag.cam = cam;
      if (holding) { holding = null; sound.play('release'); }
      camTo = null; camV = 0;
      return;
    }
    // The finger pulls the plant; pulled back, it moves further for the same finger.
    cam += (e.clientY - (drag.last ?? drag.y)) / (S * zoom * 1.0);
    drag.last = e.clientY;
    const lo = state === 'over' ? 0 : -0.5; const hi = nodes.length - (state === 'over' ? 1 : 0.5);
    if (cam < lo - 0.35) cam = lo - 0.35; if (cam > hi + 0.35) cam = hi + 0.35;
    if (state === 'over') { const i = flowerOf(cam); if (i !== walking) { look(i); camTo = null; } return; }
    const g = gapOf(cam);
    if (g !== gap) { gap = g; run.preview(g); sound.play('pluck', g / Math.max(1, nodes.length)); say(); taught.move = true; hint(); }
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (holding && !holding.done) { if (charge < 1) { sound.play('release'); if (charge < 0.6) nudge(); } holding = null; }
    if (state === 'over') {
      if (e.type !== 'pointerup') { if (walking !== null) look(flowerOf(cam)); return; }
      if (walking === null) return look(nearest(e), 0.9);
      if (!d.moved) {
        if (d.flying) return look(flowerOf(cam));
        const p = cam + (FY - (e.clientY - canvas.getBoundingClientRect().top)) / S / 1.15;
        return look(walking + clamp(Math.round(p - cam), -2, 3), 0.5);
      }
      const v = d.tr.velocity().y; const ahead = project(v, 0.9978) / S;
      camV = v / S;
      return look(flowerOf(cam + ahead), clamp(0.42 + Math.abs(ahead) * 0.07, 0.42, 1.25));
    }
    if (state !== 'play') return;
    if (d.bud && !d.moved) return;
    taught.move = true;
    if (!d.moved) {
      // A tap on a flower's side of the view: one step that way. A tap that stops a flight only stops it.
      if (d.flying || e.type !== 'pointerup') { choose(gapOf(cam)); return hint(); }
      const r = canvas.getBoundingClientRect();
      const p = cam + (FY - (e.clientY - r.top)) / S / 1.3;
      if (nodes.length === 1) choose(e.clientY - r.top < FY ? 1 : 0, 0.5);
      else choose(Math.abs(p - cam) < 0.3 ? gap : clamp(Math.sign(p - cam) * Math.max(1, Math.round(Math.abs(p - cam) - 0.1)) + (gap ?? 0), 0, nodes.length), 0.5);
      return hint();
    }
    const v = e.type === 'pointerup' ? d.tr.velocity().y : 0;
    const ahead = project(v, 0.9978) / (S * 1.0);
    const g = gapOf(cam + ahead);
    camV = v / S;
    choose(g, clamp(0.42 + Math.abs(ahead) * 0.07, 0.42, 1.25));
    hint();
  }
  function nudge() { taught.hold = false; hint(); hintEl.animate?.([{ opacity: 0.3 }, { opacity: 1 }], { duration: 300 }); }
  let wheel = 0; let wheelAt = 0;
  function onWheel(e) {
    e.preventDefault();
    const now = performance.now();
    if (now - wheelAt > 240) wheel = 0;
    wheel += e.deltaY;
    if (Math.abs(wheel) < 30 || now - wheelAt < 90) return;
    if (state === 'over') { look(walking === null ? cam : walking - Math.sign(wheel)); wheel = 0; wheelAt = now; return; }
    if (state !== 'play') return;
    taught.move = true;
    choose(gap === null ? (wheel < 0 ? 1 : 0) : gap - Math.sign(wheel));
    wheel = 0; wheelAt = now; hint();
  }
  function onKey(e) {
    if (state === 'over') {
      const dir = { ArrowUp: 1, ArrowDown: -1 }[e.key];
      if (dir) { e.preventDefault(); look(walking === null ? cam : walking + dir); } else if (e.key === 'Escape' && walking !== null) showWhole();
      return;
    }
    if (state !== 'play') { if (state === 'resolve' && (e.key === 'Enter' || e.key === ' ')) skip?.(); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      taught.move = true;
      choose(gap === null ? (e.key === 'ArrowUp' ? 1 : 0) : gap + (e.key === 'ArrowUp' ? 1 : -1));
      hint();
    } else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); if (gap !== null) commit(); }
  }
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  root.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey);
  onTap(fin, (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'again') return begin();
    const text = shareText(run.state, lang);
    const done = () => { btn.textContent = t.copied; setTimeout(() => { if (btn.isConnected) btn.textContent = t.share; }, 1400); };
    const copy = () => navigator.clipboard?.writeText(text).then(done, () => {});
    if (navigator.share) navigator.share({ text }).catch((err) => { if (err.name !== 'AbortError') copy(); });
    else copy();
  }, settled);
  onTap(wholeEl, showWhole);
  const sizes = new ResizeObserver(() => { measure(); if (whole()) zoomTo = wholeZoom(); });
  sizes.observe(root);

  setTheme('#0b1420');
  measure();
  begin();
  raf = requestAnimationFrame(frame);
  // For looking at the prototype from a script.
  window.__view = { get cam() { return cam; }, get zoom() { return zoom; }, get state() { return state; }, get gap() { return gap; }, get walking() { return walking; }, commit, choose };

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    sizes.disconnect();
    window.removeEventListener('keydown', onKey);
  };
}

export default {
  name: 'The bloom',
  // Glass and air: soft bells in a large space.
  voice: { wave: 'sine', body: 'sine', cutoff: 5200, decay: 1.1, partial: 3, space: 0.5, air: true },
  theme: '#0b1420',
  quietPreview: true,
  mount,
};
