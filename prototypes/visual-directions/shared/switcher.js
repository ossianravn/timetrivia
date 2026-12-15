// PROTOTYPE. Mounts one direction on the page and draws the bar that flips between them.
// A direction is a module with `export default { name, voice, theme, mount(ctx) }`; mount returns a
// cleanup function. ctx is { app, lang, t, opts, sound, newRun(), setTheme(colour) }.

import { createRun } from './engine.js';
import { CARDS } from './cards.js';
import { TEXT } from './text.js';
import { createSound } from './sound.js';

const VARIANTS = {
  A: { file: 'a-rail', name: 'The rail' },
  B: { file: 'b-wall', name: 'The wall', wide: true }, // has a layout for a wide window
  C: { file: 'c-reel', name: 'The reel' },
  D: { file: 'd-bloom', name: 'The bloom', immersive: true },
  E: { file: 'e-shell', name: 'The shell', immersive: true },
};
const KEYS = Object.keys(VARIANTS);
// A, B and C were turned down on 2026-12-15. They still open by address, and the bar no longer offers them.
const OFFERED = KEYS.filter((k) => VARIANTS[k].immersive);
const DECKS = ['all', 'inv', 'sci', 'his', 'art', 'obj'];
const FILLS = [0, 12, 38];

const app = document.getElementById('app');
const bar = document.getElementById('switcher');
const css = document.getElementById('variant-css');
const themeMeta = document.querySelector('meta[name="theme-color"]');
let cleanup = null;
let sound = null;
let run = null;

// The switches live in the address, and in memory for a frame whose address cannot be changed.
// #bloom and #shell open a direction where a query cannot be passed on.
let query = location.search || ({ '#bloom': '?variant=D', '#shell': '?variant=E' }[location.hash] ?? '');
window.addEventListener('hashchange', () => { const v = { '#bloom': 'D', '#shell': 'E' }[location.hash]; if (v && v !== params().variant) go({ variant: v }); });

function params() {
  const p = new URLSearchParams(query);
  const v = (p.get('variant') || '').toUpperCase();
  const fill = Number(p.get('fill'));
  const seed = Number(p.get('seed'));
  return {
    variant: KEYS.includes(v) ? v : 'D',
    mode: p.get('mode') === 'daily' ? 'daily' : 'endless',
    lang: p.get('lang') === 'da' ? 'da' : 'en',
    deck: DECKS.includes(p.get('deck')) ? p.get('deck') : 'all',
    fill: FILLS.includes(fill) ? fill : 0,
    seed: Number.isFinite(seed) && seed > 0 ? seed : 0,
    sound: p.get('sound') !== '0',
    motion: p.get('motion') === 'off' ? 'off' : 'on',
    frame: p.get('frame') === 'window' ? 'window' : 'phone',
  };
}

function go(change, remount = true) {
  const next = { ...params(), ...change };
  const p = new URLSearchParams();
  p.set('variant', next.variant);
  if (next.mode !== 'endless') p.set('mode', next.mode);
  if (next.lang !== 'en') p.set('lang', next.lang);
  if (next.deck !== 'all') p.set('deck', next.deck);
  if (next.fill) p.set('fill', String(next.fill));
  if (next.seed) p.set('seed', String(next.seed));
  if (!next.sound) p.set('sound', '0');
  if (next.motion === 'off') p.set('motion', 'off');
  if (next.frame === 'window') p.set('frame', 'window');
  query = `?${p}`;
  try { history.replaceState(null, '', query); } catch { /* the address is not ours to change */ }
  if (remount) mount(); else drawBar();
}

const seg = (act, value, options) => `<span class="seg">${options.map(([k, label]) => `<button data-act="${act}" data-value="${k}" aria-pressed="${String(value) === String(k)}">${label}</button>`).join('')}</span>`;

function drawBar() {
  const s = params();
  const open = bar.classList.contains('open');
  const v = VARIANTS[s.variant];
  bar.innerHTML = `
    <button class="line" data-act="fold" aria-expanded="${open}" aria-label="Prototype controls">
      <b>${s.variant}</b> ${v.name} <i>· prototype ${open ? '▴' : '▾'}</i>
    </button>
    <div class="sheet">
      <div class="row"><span>Direction</span>${seg('variant', s.variant, OFFERED.map((k) => [k, VARIANTS[k].name]))}</div>
      <div class="row"><span>Mode</span>${seg('mode', s.mode, [['endless', 'Endless'], ['daily', 'Daily']])}</div>
      <div class="row"><span>Language</span>${seg('lang', s.lang, [['en', 'English'], ['da', 'Dansk']])}</div>
      <div class="row"><span>Start with</span>${seg('fill', s.fill, [[0, '1 card'], [12, '13'], [38, '39']])}</div>
      <div class="row"><span>Sound</span>${seg('sound', s.sound ? 1 : 0, [[0, 'Off'], [1, 'On']])}</div>
      <div class="row"><span>Movement</span>${seg('motion', s.motion, [['on', 'On'], ['off', 'Reduced']])}</div>
      ${v.wide ? `<div class="row"><span>Wide window</span>${seg('frame', s.frame, [['phone', 'Phone'], ['window', 'Desktop']])}</div>` : ''}
      <div class="row"><span></span><button class="plain" data-act="restart">Restart</button></div>
    </div>`;
  bar.classList.toggle('open', open);
}

bar.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  const act = btn?.dataset.act;
  if (!act) return;
  const value = btn.dataset.value;
  if (act === 'fold') { bar.classList.toggle('open'); drawBar(); return; }
  bar.classList.remove('open');
  if (act === 'restart') return go({});
  if (act === 'sound') { go({ sound: value === '1' }, false); if (sound) { sound.on = value === '1'; sound.play('lock'); } return; }
  if (act === 'fill') return go({ fill: Number(value) });
  go({ [act]: value });
});

let mounting = 0;
async function mount() {
  const s = params();
  const turn = ++mounting;
  cleanup?.();
  cleanup = null;
  run?.destroy();
  run = null;
  app.replaceChildren();
  app.className = '';
  app.removeAttribute('style');
  const v = VARIANTS[s.variant];
  document.documentElement.lang = s.lang;
  document.documentElement.dataset.motion = s.motion;
  document.body.classList.toggle('immersive', Boolean(v.immersive));
  document.body.classList.toggle('frame-window', Boolean(v.wide) && s.frame === 'window');
  // A stylesheet only fires `load` when its address changes, so a restart of the same direction does not wait for it.
  const href = `variants/${v.file}.css`;
  const ready = css.getAttribute('href') === href
    ? Promise.resolve()
    : new Promise((r) => { css.onload = r; css.onerror = r; css.href = href; });
  const [mod] = await Promise.all([import(`../variants/${v.file}.js`), ready, document.fonts?.ready]);
  if (turn !== mounting) return;
  const variant = mod.default;
  sound = createSound(variant.voice);
  sound.on = s.sound;
  const setTheme = (c) => { themeMeta.content = c; };
  setTheme(variant.theme || '#16130f');
  // A daily's seed is its date, so everyone gets the same ten cards; an endless run gets a new one each time.
  const today = new Date();
  const dateSeed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  const newRun = () => {
    run?.destroy();
    run = createRun({ cards: CARDS, mode: s.mode, deck: s.deck, fill: s.fill, seed: s.seed || (s.mode === 'daily' ? dateSeed : Date.now()) });
    // One place turns a run's moments into sound, so sound and movement start from the same event.
    run.on((e) => {
      if (e.type === 'right') sound.play('right', e.row);
      else if (e.type === 'over') sound.play('over', e);
      else if (e.type === 'preview') { if (e.gap !== null && !variant.quietPreview) sound.play('preview'); }
      else sound.play(e.type);
    });
    window.__run = run; // for poking at the prototype from the console
    return run;
  };
  cleanup = variant.mount({ app, lang: s.lang, t: TEXT[s.lang], opts: s, sound, newRun, setTheme });
  drawBar();
}

// A finger counts as a go-ahead for sound when it lifts, a mouse when it presses.
for (const type of ['pointerdown', 'pointerup']) window.addEventListener(type, () => sound?.unlock(), { capture: true });
mount();
