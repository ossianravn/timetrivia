// PROTOTYPE. Direction E, the shell. Time is a spiral that has grown chamber by chamber: the oldest
// lie wound up in the middle, the newest open out past the edge of the screen. Each card is a pearl
// in its chamber. Turning the shell with a thumb moves through time, and since a spiral like this
// looks the same at every size, the two chambers beside the chosen gap are always the same size.
// The shell is drawn by one shader; the years and titles on a canvas over it.

import { yearParts, yearText, esc, shareText } from '../shared/text.js';
import { tracker, project, reduced } from '../shared/spring.js';
import { onTap } from '../shared/tap.js';
import { drawNumber, numberWidth } from '../shared/filament.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };
const TAU = Math.PI * 2;
const STEP = TAU / 7.4; // the angle of one chamber
const GROW = Math.log(2.75) / TAU; // how much the spiral widens for each turn
const CURVE = 0.34; // how deep the walls between chambers bend
const LIP = 0.3; // how far the open edge bulges
const BODY = 1.45; // the open chamber beyond the newest card, in chambers
const LEAN = 0.26; // turns the view a little, so the cards on both sides of the gap are seen
const HOLD = 620;
const TINT = { inv: [0.96, 0.66, 0.26], sci: [0.28, 0.56, 0.93], his: [0.93, 0.36, 0.3], art: [0.68, 0.36, 0.86], obj: [0.2, 0.7, 0.58], lost: [0.5, 0.52, 0.58] };
const INK = '44,40,62';

const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform vec2 uC; uniform float uRf; uniform float uCam; uniform float uN;
uniform float uIns; uniform float uInsW; uniform float uTime; uniform float uPx; uniform float uGlow;
uniform vec3 uGlowCol; uniform float uFade; uniform sampler2D uCards; uniform float uAway; uniform vec4 uWave;
const float TAU = 6.2831853;
const float STEP = ${STEP.toFixed(6)};
const float B = ${GROW.toFixed(6)};
const float CURVE = ${CURVE.toFixed(3)};
const float LIP = ${LIP.toFixed(3)};
const float BODY = ${BODY.toFixed(3)};

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 3.0) * 0.15; }
// The colours light takes in thin layers of shell.
vec3 nacre(float t) {
  float a = 0.5 + 0.5 * cos(TAU * t), b = 0.5 + 0.5 * cos(TAU * (t * 0.73 + 0.37));
  vec3 c = mix(vec3(0.99, 0.93, 0.85), vec3(0.95, 0.79, 0.82), a);
  return mix(c, vec3(0.70, 0.88, 0.87), b * 0.85);
}

vec3 water(vec2 p) {
  vec2 q = p / uRes.x;
  float up = 1.0 - p.y / uRes.y;
  vec3 c = mix(vec3(0.79, 0.82, 0.90), vec3(0.975, 0.935, 0.915), smoothstep(0.0, 1.0, up));
  c = mix(c, vec3(0.78, 0.89, 0.915), 0.6 * smoothstep(0.32, 0.72, fbm(q * 1.5 + vec2(uTime * 0.012, uTime * -0.009))));
  c = mix(c, vec3(0.965, 0.85, 0.875), 0.55 * smoothstep(0.38, 0.78, fbm(q * 1.2 + vec2(5.0 - uTime * 0.01, uTime * 0.008))));
  // Broad light falling through it from the upper left.
  float beam = fbm(vec2(dot(q, vec2(0.86, -0.5)) * 4.2 + uTime * 0.02, 3.0));
  return c + (smoothstep(0.45, 0.8, beam) * 0.06 - 0.015) * up;
}

// How much shell there is at a point: every turn up to the lip of the open chamber.
float cover(vec2 d, float lipAt) {
  float L = log(max(length(d), 0.001) / uRf) / B;
  float th = atan(d.x, d.y);
  float T = th + TAU * ceil((L - th) / TAU);
  float v = 1.0 - (T - L) / TAU;
  float reach = T / STEP + uCam - LIP * 4.0 * v * (1.0 - v);
  return step(reach, lipAt) * (1.0 - smoothstep(2.5, 4.3, T) * (1.0 - uAway));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 d = p - uC;
  float r = length(d);
  // The angle from straight down, growing to the right: later is to the right, earlier to the left.
  float th = atan(d.x, d.y);
  float L = log(max(r, 0.001) / uRf) / B;
  float T = th + TAU * ceil((L - th) / TAU);
  float ro = uRf * exp(B * T);
  float ri = ro * exp(-TAU * B);
  float v = 1.0 - (T - L) / TAU;
  float h = 4.0 * v * (1.0 - v);
  float s0 = T / STEP + uCam;
  float sv = s0 + CURVE * h;
  float sEnd = uN + (uInsW - 1.0) * step(0.0, uIns);
  // Beyond the newest card the shell is open: the chamber it still lives in.
  float body = step(sEnd, sv);
  float lipAt = sEnd + BODY;

  // The chamber being opened has its own width.
  float s = sv; float wide = 1.0; float isNew = 0.0;
  if (uIns >= 0.0) {
    if (sv >= uIns + uInsW) s = sv - uInsW + 1.0;
    else if (sv >= uIns) { s = uIns + (sv - uIns) / max(uInsW, 0.001); wide = uInsW; isNew = 1.0; }
  }
  float i = body > 0.5 ? uN : floor(s);
  float u = body > 0.5 ? (sv - sEnd) / (BODY + 0.6) : s - i;
  vec4 card = (i >= 0.0 && i < uN) ? texture2D(uCards, vec2((i + 0.5) / 64.0, 0.5)) : vec4(0.0);
  float has = card.a > 0.0 ? 1.0 : 0.0;

  float dRim = min(ro - r, (r - ri) * 1.15);
  float arc = STEP * r * wide;
  float dLip = (lipAt - s0 + LIP * h) * STEP * r;
  float dSide = body > 0.5 ? (sv - sEnd) * STEP * r : min(u, 1.0 - u) * arc;
  float wall = ro * 0.019 + 0.6 * uPx;
  // Rounded corners where the walls meet.
  float k = ro * 0.11;
  vec2 cr = max(vec2(k) - vec2(dRim, dSide), 0.0);
  float dm = min(min(dRim, dSide), k - length(cr));
  // The open edge: rounded outward, with a thin polished rim and no wall.
  float kl = ro * 0.16;
  vec2 cl = max(vec2(kl) - vec2(ro - r, dLip), 0.0);
  float dl = body > 0.5 ? min(dLip, kl - length(cl)) : 1.0e3;

  // The middle of the chamber on the screen, for shading it as a hollow.
  float sc = i + 0.5;
  if (uIns >= 0.0) { if (i > uIns) sc += uInsW - 1.0; else if (i == uIns) sc = uIns + uInsW * 0.5; }
  if (body > 0.5) sc = sEnd + BODY * 0.5 + CURVE * 0.5;
  float Tc = (sc - CURVE * 0.98 - uCam) * STEP;
  float rc = uRf * exp(B * (Tc - TAU * 0.44));
  vec2 c = uC + rc * vec2(sin(Tc), cos(Tc));
  float span = uRf * exp(B * Tc) * (1.0 - exp(-TAU * B));
  vec2 q = (p - c) / (span * 0.5);

  // Light comes from the upper left: a hollow is in shade under its upper wall and bright at its foot.
  float lamp = dot(q, normalize(vec2(0.5, 0.86))) / mix(1.0, 1.5, body);
  float hollow = smoothstep(0.0, span * 0.2, dm);
  float grain = fbm(vec2(v * 4.0 + i * 3.1, u * 1.6) + i);
  // The older and smaller, the more the light plays in it.
  float old = 1.0 - smoothstep(0.1, 0.75, r / uRf * mix(1.0, 0.8, uAway));
  float film = v * 0.8 + u * 0.4 * wide + lamp * 0.3 + grain * 0.45 + uTime * 0.016 + i * 0.13;
  vec3 irid = nacre(film);
  vec3 inside = mix(vec3(0.985, 0.955, 0.93), irid, mix(0.55, 0.9, old));
  // A card's colour lies deepest in the shade and thins out to pearl where the light falls.
  float deep = 1.0 - smoothstep(-0.95, 0.75, lamp);
  inside = mix(inside, mix(card.rgb, vec3(1.0), mix(0.62, 0.22, deep)) * mix(vec3(1.0), irid, 0.5), has * mix(0.72, 0.95, deep));
  float shade = smoothstep(-1.25, 0.1, lamp) * mix(0.45, 1.0, hollow);
  vec3 dark = mix(vec3(0.46, 0.36, 0.47), card.rgb * 0.45 + vec3(0.14, 0.09, 0.2), has * 0.7);
  inside *= mix(mix(dark, vec3(0.62, 0.44, 0.46), old * 0.6), vec3(1.0), shade);
  inside += 0.07 * smoothstep(0.2, 1.1, lamp) * hollow;
  // Daylight comes in at the mouth.
  inside = mix(inside, vec3(1.0, 0.975, 0.955), body * 0.7 * (1.0 - smoothstep(0.0, span * 0.6, dl)));
  // Fine growth lines.
  inside *= 1.0 - mix(0.016, 0.009, body) * sin((body > 0.5 ? (sv - sEnd) * 34.0 : u * 42.0) + grain * 11.0);

  // Walls: polished, catching the light along their tops.
  float wm = 1.0 - smoothstep(wall - uPx, wall + uPx, dm);
  float ridge = 1.0 - clamp(dm / wall, 0.0, 1.0);
  vec3 wallCol = mix(vec3(1.0, 0.985, 0.97), nacre(T * 0.16 + v * 0.5 + uTime * 0.02), 0.3);
  wallCol *= 0.86 + 0.2 * ridge + 0.05 * dot(normalize(d), normalize(vec2(-0.5, -0.85)));
  wm = max(wm, 1.0 - smoothstep(wall * 0.4 - uPx, wall * 0.4 + uPx, dl));
  vec3 col = mix(inside, wallCol, wm);

  // The pearl.
  vec2 pc = c - vec2(0.0, span * 0.19);
  float pr = span * 0.155 * smoothstep(0.0, 1.0, card.a) * mix(1.0, smoothstep(0.3, 1.0, wide), isNew);
  if (has > 0.5 && pr > 0.5) {
    vec2 e = (p - pc) / pr; float l2 = dot(e, e);
    // Its shadow in the hollow.
    vec2 es = (p - pc - vec2(0.2, 0.42) * pr) / (pr * 1.2);
    col *= mix(vec3(1.0), vec3(0.52, 0.48, 0.66), 0.75 * exp(-dot(es, es) * 1.5) * (1.0 - wm));
    col += card.rgb * 0.12 * exp(-l2 * 0.2) * (1.0 - wm);
    float m = 1.0 - smoothstep(1.0 - 2.0 * uPx / pr, 1.0, sqrt(l2));
    if (m > 0.0) {
      vec3 n = vec3(e, sqrt(max(0.0, 1.0 - l2)));
      vec3 lv = normalize(vec3(-0.5, -0.75, 0.75));
      float dif = 0.5 + 0.5 * dot(n, lv);
      float fres = pow(1.0 - n.z, 2.2);
      vec3 pcol = mix(card.rgb, vec3(1.0), 0.26);
      pcol *= 0.5 + 0.64 * dif;
      pcol = mix(pcol, nacre(n.x * 0.7 - n.y * 0.8 + uTime * 0.03 + i * 0.2) * 1.04, 0.16 + 0.5 * fres);
      vec3 hv = normalize(lv + vec3(0.0, 0.0, 1.0));
      pcol += 0.95 * pow(max(0.0, dot(n, hv)), 70.0) + 0.2 * pow(max(0.0, dot(n, hv)), 9.0);
      pcol += 0.2 * smoothstep(0.35, 1.0, n.y) * card.rgb;
      col = mix(col, pcol, m);
    }
  }
  // Light running round the spiral when a card is right.
  float run = exp(-pow((abs(s0 - uWave.x) - uWave.y) * 1.1, 2.0)) * uWave.z;
  col += (0.35 * irid + 0.2) * run * (0.4 + 0.6 * wm) * (1.0 - 0.7 * body);
  // The gap that is being chosen glows from inside, and lights the walls beside it.
  col = mix(col, mix(uGlowCol, vec3(1.0), 0.3 + 0.5 * uGlow), isNew * (1.0 - has) * (0.75 + 0.25 * uGlow) * (1.0 - wm * 0.6));
  float beside = exp(-max(0.0, abs(sv - uIns - uInsW * 0.5) - uInsW * 0.5) * 6.0) * step(0.0, uIns) * step(abs(T), 3.0) * (1.0 - isNew);
  col = mix(col, mix(uGlowCol, vec3(1.0), 0.35), beside * (0.34 + 0.5 * uGlow) * (1.0 - has * 0.0));

  // Turns far outside the present one dissolve into the water.
  float vis = smoothstep(-uPx, uPx, dl) * step(s0 - LIP * h, lipAt);
  // Where no turn lies outside this one, its edge is the edge of the shell.
  float around = step((T + TAU) / STEP + uCam, lipAt) * (1.0 - smoothstep(2.5, 4.3, T + TAU) * (1.0 - uAway));
  vis *= mix(smoothstep(0.0, 2.0 * uPx, ro - r), 1.0, around);
  vis *= 1.0 - smoothstep(2.5, 4.3, T) * (1.0 - uAway);
  vec3 outc = col;
  if (vis < 0.999) {
    vec3 bg = water(p);
    float sh = 0.0;
    float turn = hash(p) * TAU;
    vec2 off = vec2(0.035, 0.085) * uRf * exp(B * min(0.0, (lipAt - uCam) * STEP));
    for (int n = 0; n < 22; n++) {
      float f = (float(n) + 0.5) / 22.0;
      float a = float(n) * 2.39996 + turn;
      sh += cover(d - off - vec2(cos(a), sin(a)) * sqrt(f) * length(off) * 1.5, lipAt);
    }
    bg *= mix(vec3(1.0), vec3(0.60, 0.60, 0.76), sh / 22.0 * 0.8);
    outc = mix(bg, col, vis);
  }
  outc += (hash(p + 0.5) - 0.5) * 0.012;
  gl_FragColor = vec4(outc, 1.0);
}`;

function mount({ app, lang, t, sound, newRun, setTheme }) {
  app.innerHTML = `
    <div class="shell-e">
      <canvas class="gl"></canvas>
      <canvas class="ink"></canvas>
      <div class="said" aria-live="polite"></div>
      <div class="words"></div>
      <div class="hud"></div>
      <button class="pearl" aria-label="${t.lock}"><i></i></button>
      <div class="hint"></div>
      <div class="fin" hidden></div>
    </div>`;
  const root = app.firstElementChild;
  const glc = root.querySelector('.gl');
  const inkc = root.querySelector('.ink');
  const c = inkc.getContext('2d');
  const words = root.querySelector('.words');
  const said = root.querySelector('.said');
  const hud = root.querySelector('.hud');
  const pearl = root.querySelector('.pearl');
  const hintEl = root.querySelector('.hint');
  const fin = root.querySelector('.fin');
  const gl = glc.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const u = Object.fromEntries(['uRes', 'uC', 'uRf', 'uCam', 'uN', 'uIns', 'uInsW', 'uTime', 'uPx', 'uGlow', 'uGlowCol', 'uFade', 'uAway', 'uWave', 'uCards'].map((n) => [n, U(n)]));
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);

  let W = 390; let H = 844; let D = 2; let G = 1.5; let fine = 1.5; let slow = 0;
  let cx = 195; let cy = 150; let Rf = 285;
  let alive = true; let raf = 0; let run = null;
  let nodes = []; // { card, miss, born, grow }
  let eye = 0; // what the picture is drawn from
  let cam = 0; let camV = 0; let camTo = null; let camR = 0.45;
  let away = 0; let awayTo = 0; // 0 close by, 1 the whole shell in view
  let gap = null; let state = 'idle'; let charge = 0; let holding = null; let open = 0;
  let wave = { p: 0, r: 0, k: 0 };
  let hand = null; let skip = null; let still = reduced(); let frames = 0;
  const taught = { move: false, hold: false };
  const calm = () => still;

  function measure() {
    const b = root.getBoundingClientRect();
    W = b.width; H = b.height;
    D = Math.min(2.5, window.devicePixelRatio || 1);
    G = Math.min(fine, window.devicePixelRatio || 1);
    glc.width = Math.round(W * G); glc.height = Math.round(H * G);
    inkc.width = Math.round(W * D); inkc.height = Math.round(H * D);
    gl.viewport(0, 0, glc.width, glc.height);
  }
  // The shell close by fills the top of the screen; at the end the whole of it is shown.
  function place() {
    const small = H < 700;
    const near = { x: W * 0.5, y: H * (small ? 0.15 : 0.18), r: Math.min(W * 0.735, H * 0.36) };
    const k = smooth(away);
    eye = cam - LEAN * (1 - k);
    const tip = (nodes.length + BODY - eye) * STEP;
    let x0 = 0; let x1 = 0; let y0 = 0; let y1 = 0;
    for (let i = 0; i <= 48; i++) {
      const a = tip - (i / 48) * TAU; const q = Math.exp(GROW * a);
      x0 = Math.min(x0, q * Math.sin(a)); x1 = Math.max(x1, q * Math.sin(a)); y0 = Math.min(y0, q * Math.cos(a)); y1 = Math.max(y1, q * Math.cos(a));
    }
    const fit = Math.min((W - 44) / (x1 - x0), (H * (small ? 0.5 : 0.54)) / (y1 - y0));
    const far = { x: W * 0.5 - ((x0 + x1) / 2) * fit, y: H * (small ? 0.31 : 0.335) - ((y0 + y1) / 2) * fit, r: fit };
    cx = lerp(near.x, far.x, k); cy = lerp(near.y, far.y, k); Rf = Math.exp(lerp(Math.log(near.r), Math.log(far.r), k));
  }
  const width = () => (nodes.some((n) => n.opening) ? nodes.find((n) => n.opening).w : open);
  const insAt = () => { const i = nodes.findIndex((n) => n.opening); return i >= 0 ? i : gap !== null && state === 'play' ? gap : -1; };
  // Where a chamber's middle is on the screen, and how wide the spiral is there.
  function chamber(i, ins, w) {
    let s = i + 0.5;
    if (ins >= 0 && nodes[ins]?.opening) { if (i > ins) s += w - 1; else if (i === ins) s = ins + w * 0.5; } else if (ins >= 0 && i >= ins) s += w;
    const T = (s - CURVE * 0.98 - eye) * STEP;
    const r = Rf * Math.exp(GROW * (T - TAU * 0.44));
    return { x: cx + r * Math.sin(T), y: cy + r * Math.cos(T), T, span: Rf * Math.exp(GROW * T) * (1 - Math.exp(-TAU * GROW)) };
  }

  function drawShell(time) {
    const ins = insAt(); const w = width();
    const opening = ins >= 0 && nodes[ins]?.opening;
    const data = new Uint8Array(64 * 4);
    // While a gap is only chosen, the opening chamber is an empty one laid between the cards.
    const list = opening || ins < 0 ? nodes : [...nodes.slice(0, ins), null, ...nodes.slice(ins)];
    list.slice(0, 64).forEach((n, i) => {
      const col = n ? (n.miss ? TINT.lost : TINT[n.card.cat]) : [1, 1, 1];
      data.set([col[0] * 255, col[1] * 255, col[2] * 255, n ? Math.max(1, n.born * 255) : 0], i * 4);
    });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.uniform2f(u.uRes, glc.width, glc.height);
    gl.uniform2f(u.uC, cx * G, cy * G);
    gl.uniform1f(u.uRf, Rf * G);
    gl.uniform1f(u.uCam, eye);
    gl.uniform1f(u.uN, list.length);
    gl.uniform1f(u.uIns, ins);
    gl.uniform1f(u.uInsW, ins >= 0 ? Math.max(0.0001, w) : 1);
    gl.uniform1f(u.uTime, calm() ? 10 : time);
    gl.uniform1f(u.uPx, 1);
    gl.uniform1f(u.uGlow, charge);
    const g = hand ? TINT[hand.card.cat] : [1, 1, 1];
    gl.uniform3f(u.uGlowCol, g[0], g[1], g[2]);
    gl.uniform1f(u.uFade, 1);
    gl.uniform1f(u.uAway, smooth(away));
    gl.uniform4f(u.uWave, wave.p, wave.r, wave.k, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function wrapped(text, w) {
    const lines = [''];
    for (const q of text.split(' ')) {
      const cur = lines[lines.length - 1];
      if (cur && c.measureText(`${cur} ${q}`).width > w) lines.push(q); else lines[lines.length - 1] = cur ? `${cur} ${q}` : q;
    }
    return lines;
  }
  function drawInk() {
    c.setTransform(D, 0, 0, D, 0, 0);
    c.clearRect(0, 0, W, H);
    const ins = insAt(); const w = width();
    nodes.forEach((n, i) => {
      const at = chamber(i, ins, w);
      const fade = (1 - smooth((at.T - 1.9) / 1.2) * (1 - away)) * n.grow;
      const k = at.span / 190;
      const rel = at.span / (Rf * 0.636);
      const h = 34 * k;
      if (fade <= 0.01 || h < 5.5 || h > 120) return;
      const p = yearParts(n.card, lang);
      c.font = `600 ${h * 0.44}px "Hanken Grotesk", system-ui, sans-serif`;
      const era = p.era ? c.measureText(p.era).width + h * 0.18 : 0;
      const circa = p.circa ? c.measureText(p.circa).width + h * 0.18 : 0;
      const nw = numberWidth(p.num, h);
      const x = at.x - (nw + era + circa) / 2; const y = at.y + at.span * 0.03;
      const inside = Math.min(x, W - x - nw - era - circa);
      const a = fade * (n.miss ? 0.72 : 0.96) * smooth((inside + 12) / 14);
      if (a <= 0.01) return;
      c.fillStyle = `rgba(${INK},${a * smooth(n.grow * 2 - 1)})`;
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      if (circa) c.fillText(p.circa, x, y + h);
      if (era) c.fillText(p.era, x + circa + nw + h * 0.18, y + h);
      drawNumber(c, p.num, x + circa, y, h, { grow: n.grow, weight: Math.max(0.8, 2.3 * k), color: INK, alpha: a, glow: 0 });
      let ta = smooth((rel - 0.74) / 0.12) * smooth(n.grow * 2 - 1) * (1 - smooth((at.T - 1.2) / 0.8) * (1 - away)) * (1 - away);
      if (ta > 0.01) {
        const size = clamp(15.5 * k ** 0.4, 13, 17);
        c.font = `600 ${size}px "Hanken Grotesk", system-ui, sans-serif`;
        c.textAlign = 'center';
        const lines = wrapped(n.card[lang].title, at.span * 0.62).slice(0, 3);
        const half = Math.max(...lines.map((l) => c.measureText(l).width)) / 2;
        ta *= smooth((Math.min(at.x - half, W - at.x - half) + 8) / 10);
        c.fillStyle = `rgba(${INK},${0.88 * ta})`;
        lines.forEach((l, j) => c.fillText(l, at.x, y + h + size * 1.25 + j * (size * 1.14)));
      }
    });
  }

  let last = 0;
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.04, last ? (now - last) / 1000 : 0.016);
    last = now;
    slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 30 && fine > 0.9) { fine -= 0.3; slow = 0; measure(); }
    if ((frames++ & 31) === 0) still = reduced();
    if (camTo !== null) {
      if (calm()) { cam = camTo; camV = 0; } else {
        const k = (TAU / camR) ** 2; const damp = (4 * Math.PI * 0.94) / camR;
        for (let i = 0; i < 4; i++) { const h = dt / 4; camV += (-k * (cam - camTo) - damp * camV) * h; cam += camV * h; }
      }
    }
    away += (awayTo - away) * Math.min(1, dt * 1.7);
    const opened = gap !== null && state === 'play' ? 0.2 * smooth(1 - Math.abs(cam - gap) * 1.6) + charge * 0.16 : 0;
    open += (opened - open) * Math.min(1, dt * 14);
    if (holding && !holding.done) { charge = Math.min(1, (now - holding.at) / HOLD); if (charge >= 1) commit(); } else if (!holding) charge = Math.max(0, charge - dt * 3.4);
    wave.r += dt * 6; wave.k *= 1 - dt * 1.1;
    root.style.setProperty('--charge', charge.toFixed(3));
    place();
    drawShell(now / 1000);
    drawInk();
  }

  const pause = (ms) => new Promise((resolve) => {
    const id = setTimeout(done, calm() ? Math.min(ms, 900) : ms);
    function done() { clearTimeout(id); skip = null; resolve(); }
    skip = done;
  });
  const animate = (ms, fn) => new Promise((resolve) => {
    const t0 = performance.now();
    const go = (now) => { if (!alive) return; const k = clamp((now - t0) / (calm() ? 1 : ms), 0, 1); fn(k); if (k < 1) requestAnimationFrame(go); else resolve(); };
    requestAnimationFrame(go);
  });
  const css = (k) => `rgb(${TINT[k].map((v) => Math.round(v * 255)).join(',')})`;

  function showWords(card, fact) {
    const k = card[lang];
    words.innerHTML = `<div class="${fact ? 'told' : 'asked'}"><p class="kind" style="--c:${css(card.cat)}">${esc(t.cats[card.cat])}</p>
      <h2>${esc(k.title)} <em>${esc(k.marks)}</em></h2><p class="clue">${esc(fact ? k.fact : k.clue)}</p></div>`;
  }
  function showHud() {
    const s = run.state;
    hud.innerHTML = state === 'over' ? '' : s.mode === 'daily'
      ? `<div class="seeds">${Array.from({ length: s.total }, (_, i) => `<i class="${s.results[i] || ''}" style="--c:${run.placed?.[i] ? css(run.placed[i].cat) : 'transparent'}"></i>`).join('')}</div>`
      : `<div class="lives" aria-label="${s.lives} ${t.lives}">${[0, 1, 2].map((i) => `<i class="${i < s.lives ? '' : 'gone'}"></i>`).join('')}</div>${s.score ? `<b class="score">${s.score}</b>` : ''}`;
  }
  const gapOf = (x) => clamp(Math.round(x), 0, nodes.length);
  function choose(g, response = 0.45) {
    if (state !== 'play') return;
    const to = clamp(g, 0, nodes.length);
    if (to !== gap) { gap = to; run.preview(to); sound.play('pluck', to / Math.max(1, nodes.length)); say(); }
    camTo = gap; camR = response;
  }
  function say() {
    const a = nodes[gap - 1]?.card; const b = nodes[gap]?.card; const name = (k) => `${k[lang].title}, ${yearText(k, lang)}`;
    said.textContent = a && b ? `${name(a)} – ${name(b)}` : a ? `${t.later}: ${name(a)}` : `${t.earlier}: ${name(b)}`;
  }
  function hint() {
    const text = state === 'play' && !taught.hold && gap !== null ? t.hold : '';
    hintEl.textContent = text; hintEl.classList.toggle('on', Boolean(text));
  }

  async function commit() {
    if (state !== 'play' || gap === null || !hand) return;
    state = 'resolve'; taught.hold = true;
    if (holding) holding.done = true;
    const card = hand.card; const chosen = gap; const from = open;
    const out = run.lock();
    (run.placed ||= []).push(card);
    const n = { card, miss: !out.right, born: 0, grow: 0, opening: true, w: from };
    nodes.splice(chosen, 0, n);
    root.classList.add('gone'); hint();
    showWords(card, true);
    camTo = chosen + 0.5; camR = 0.65;
    animate(1250, (k) => { n.grow = k; });
    animate(700, (k) => { n.born = 1 - (1 - k) ** 3; });
    await animate(620, (k) => { n.w = lerp(from, 1, 1 - (1 - k) ** 3); charge = 1 - k; });
    n.opening = false; n.w = 1; holding = null; charge = 0;
    if (out.right) {
      wave = { p: chosen + 0.5, r: 0, k: 1 };
      showHud();
      await pause(1700);
    } else {
      showHud();
      await pause(700);
      if (!alive) return;
      // The shell turns back or forward to where the card belongs; its chamber closes here and opens there.
      n.opening = true;
      await animate(360, (k) => { n.w = 1 - smooth(k); n.born = 1 - k; n.grow = 1 - k; });
      nodes.splice(nodes.indexOf(n), 1); n.opening = false;
      cam = cam > chosen ? Math.max(chosen, cam - 0.5) : cam; camV = 0; camTo = out.at; camR = clamp(0.6 + Math.abs(out.at - chosen) * 0.11, 0.6, 1.6);
      await pause(Math.min(1700, 420 + Math.abs(out.at - chosen) * 150));
      nodes.splice(out.at, 0, n); n.opening = true; n.w = 0; camTo = out.at + 0.5; camR = 0.6;
      sound.play('land');
      animate(1000, (k) => { n.grow = k; });
      await animate(620, (k) => { n.w = 1 - (1 - k) ** 3; n.born = k; });
      n.opening = false; n.w = 1; n.born = 1;
      await pause(1500);
    }
    if (alive) run.next();
  }

  function begin() {
    run = newRun();
    nodes = run.state.timeline.map((e) => ({ card: e.card, miss: e.miss, born: 1, grow: 1, w: 1 }));
    hand = null; gap = null; charge = 0; holding = null; away = awayTo = 0;
    cam = nodes.length === 1 ? 0.5 : Math.floor(nodes.length / 2); camTo = cam; camV = 0; state = 'idle';
    fin.hidden = true; root.classList.remove('over');
    run.on((e) => {
      if (!alive) return;
      if (e.type === 'deal') {
        state = 'play'; hand = { card: e.card }; charge = 0; holding = null;
        root.classList.remove('gone');
        pearl.style.setProperty('--c', css(e.card.cat));
        pearl.getAnimations().forEach((a) => a.cancel());
        if (!calm()) pearl.firstElementChild.animate([{ transform: 'translateY(50px) scale(0.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(0.2, 1.2, 0.3, 1)' });
        showWords(e.card, false);
        if (nodes.length === 1) { gap = null; camTo = 0.5; } else { gap = null; choose(gapOf(cam + 0.01), 0.6); }
        hint(); showHud();
      }
      if (e.type === 'over') end();
    });
    run.start();
  }
  function end() {
    state = 'over'; hand = null; gap = null; words.innerHTML = ''; hint(); showHud();
    root.classList.add('over');
    camTo = nodes.length; camR = 1.6; awayTo = 1;
    setTimeout(() => { if (alive && state === 'over') wave = { p: -2, r: 0, k: 1.5 }; }, 1300);
    const s = run.state; const daily = s.mode === 'daily';
    const note = daily ? '' : s.deckDone ? t.deckDone : s.newBest && s.score ? t.newBest : s.best ? `${t.best} ${s.best}` : '';
    fin.innerHTML = `<canvas class="count" aria-hidden="true"></canvas><p class="sub"><span class="sr">${s.score} </span>${esc(daily ? `${t.of} ${s.results.length}` : t.placed)}</p>
      ${note ? `<p class="note">${esc(note)}</p>` : ''}<div class="acts">${daily ? `<button data-act="share">${t.share}</button>` : ''}<button data-act="again">${t.playAgain}</button></div>`;
    fin.hidden = false;
    const el = fin.querySelector('.count'); const h = 84; const w = numberWidth(s.score, h) + 30; const d = el.getContext('2d');
    el.width = w * D; el.height = (h + 30) * D; el.style.width = `${w}px`; el.style.height = `${h + 30}px`;
    animate(1500, (k) => { d.setTransform(D, 0, 0, D, 0, 0); d.clearRect(0, 0, w, h + 30); drawNumber(d, s.score, 15, 15, h, { weight: 3.4, grow: smooth(k), color: INK, glow: 0 }); });
  }

  // ----- input: the shell is turned like a dial -----
  let drag = null;
  const onPearl = (e) => { const b = pearl.getBoundingClientRect(); return Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) < 62; };
  function onDown(e) {
    if (!e.isPrimary || e.button > 0 || e.target.closest('.fin')) return;
    if (state === 'resolve') { skip?.(); return; }
    if (state !== 'play') return;
    const on = onPearl(e);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, on, flying: Math.abs(camV) > 1.4, tr: tracker(), sum: 0 };
    drag.tr.add(0, 0);
    if (on) { if (gap === null) return nudge(); holding = { at: performance.now() - charge * HOLD }; sound.play('charge', HOLD); } else { camTo = null; camV = 0; }
    try { root.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id || state !== 'play') return;
    const far = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    if (!drag.moved) {
      if (far < (drag.on ? 24 : 7)) return;
      drag.moved = true; drag.lx = e.clientX; drag.ly = e.clientY;
      if (holding) { holding = null; sound.play('release'); }
      camTo = null; camV = 0;
      return;
    }
    const b = root.getBoundingClientRect();
    const x = e.clientX - b.left - cx; const y = e.clientY - b.top - cy; const out = Math.max(1, Math.hypot(x, y));
    const along = (y * (e.clientX - drag.lx) - x * (e.clientY - drag.ly)) / out;
    drag.lx = e.clientX; drag.ly = e.clientY;
    const turn = along / clamp(out, Rf * 0.5, Rf * 0.8) / STEP;
    cam = clamp(cam - turn, -0.3, nodes.length + 0.3);
    drag.sum -= turn; drag.tr.add(drag.sum * 1000, 0);
    const g = gapOf(cam);
    if (g !== gap) { gap = g; run.preview(g); sound.play('pluck', g / Math.max(1, nodes.length)); say(); taught.move = true; hint(); }
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (holding && !holding.done) { if (charge < 1) { sound.play('release'); if (charge < 0.6) nudge(); } holding = null; }
    if (state !== 'play' || (d.on && !d.moved)) return;
    if (!d.moved) {
      if (d.flying || e.type !== 'pointerup') { choose(gapOf(cam)); return hint(); }
      const side = e.clientX - root.getBoundingClientRect().left < cx ? -1 : 1;
      if (nodes.length === 1) choose(side < 0 ? 0 : 1, 0.55); else choose((gap ?? 0) + side, 0.5);
      return hint();
    }
    const v = e.type === 'pointerup' ? d.tr.velocity().x / 1000 : 0;
    const glide = project(v * 1000, 0.9977) / 1000;
    const ahead = glide * (1 + Math.min(2, Math.abs(glide) / 5)); // a hard flick runs on, so any year is two flicks away
    camV = v;
    choose(gapOf(cam + ahead), clamp(0.45 + Math.abs(ahead) * 0.07, 0.45, 1.5));
    hint();
  }
  function nudge() { taught.hold = false; hint(); }
  let wheel = 0; let wheelAt = 0;
  function onWheel(e) {
    e.preventDefault();
    const now = performance.now(); if (now - wheelAt > 240) wheel = 0; wheel += e.deltaY;
    if (state !== 'play' || Math.abs(wheel) < 30 || now - wheelAt < 90) return;
    choose(gap === null ? (wheel < 0 ? 0 : 1) : gap + Math.sign(wheel)); wheel = 0; wheelAt = now; hint();
  }
  function onKey(e) {
    if (state !== 'play') { if (state === 'resolve' && (e.key === 'Enter' || e.key === ' ')) skip?.(); return; }
    const dir = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (dir) { e.preventDefault(); choose(gap === null ? (dir < 0 ? 0 : 1) : gap + dir); hint(); } else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); if (gap !== null) commit(); }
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
    const copy = () => navigator.clipboard?.writeText(text).then(done, () => {});
    const done = () => { btn.textContent = t.copied; setTimeout(() => { if (btn.isConnected) btn.textContent = t.share; }, 1400); };
    if (navigator.share) navigator.share({ text }).catch((err) => { if (err.name !== 'AbortError') copy(); }); else copy();
  });
  const sizes = new ResizeObserver(measure);
  sizes.observe(root);
  setTheme('#d9dde6');
  measure(); begin();
  raf = requestAnimationFrame(frame);
  window.__view = { get cam() { return cam; }, get zoom() { return 1 - away; }, get state() { return state; }, get gap() { return gap; }, commit, choose };
  return () => { alive = false; cancelAnimationFrame(raf); sizes.disconnect(); window.removeEventListener('keydown', onKey); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
}

export default {
  name: 'The shell',
  // Water and porcelain.
  voice: { wave: 'sine', body: 'triangle', cutoff: 4200, decay: 0.8, partial: 4, space: 0.42, air: true },
  theme: '#d9dde6',
  quietPreview: true,
  mount,
};
