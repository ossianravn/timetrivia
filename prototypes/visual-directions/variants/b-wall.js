// PROTOTYPE. Direction B, the wall: a gallery wall in the colour of the hand card's category. The
// timeline is a row of paper plates hung from a rail, panned sideways; the hand card is a larger
// plate at the bottom that is picked up and carried to a hook, or sent there by tapping the hook.
// Lock is a button where the plate was. Everything it draws lives under .wall (b-wall.css).

import { yearParts, esc, shareText } from '../shared/text.js';
import { spring, tracker, project, reduced, wait, flip } from '../shared/spring.js';

// The wall is a deeper cut of each category colour, so paper-coloured text reads on it.
const WALL = { inv: '#8a5f17', sci: '#2f5679', his: '#8f4526', art: '#663d6a', obj: '#44695a' };
const NEUTRAL = '#24201c';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const centre = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };

function mount({ app, lang, t, opts, sound, newRun, setTheme }) {
  const wide = opts.frame === 'window' && document.body.classList.contains('frame-window');
  const daily = opts.mode === 'daily';

  const root = document.createElement('div');
  root.className = `wall${wide ? ' wide' : ''}`;
  root.dataset.dock = 'label';
  root.innerHTML = `
    <div class="wall-top">
      <div class="${daily ? 'wall-squares' : 'wall-lives'}" role="img"></div>
      <div class="wall-tally"><span class="wall-inrow"></span><span class="wall-score">0</span></div>
    </div>
    <div class="wall-strip"><div class="wall-ticks"></div><div class="wall-window"></div></div>
    <div class="wall-rowwrap">
      <div class="wall-rail"></div>
      <div class="wall-scroll"><div class="wall-track"></div></div>
    </div>
    <div class="wall-dock">
      <div class="wall-home"></div>
      <div class="wall-label"></div>
      <div class="wall-lockpanel"><div class="wlp-what"></div><button class="wall-lock" type="button">${esc(t.lock)}</button></div>
      <div class="wall-result"></div>
      <div class="wall-end"></div>
    </div>`;
  app.append(root);

  const $ = (sel) => root.querySelector(sel);
  const marks = $(daily ? '.wall-squares' : '.wall-lives');
  const inrow = $('.wall-inrow');
  const scoreEl = $('.wall-score');
  const strip = $('.wall-strip');
  const ticks = $('.wall-ticks');
  const windowEl = $('.wall-window');
  const rowwrap = $('.wall-rowwrap');
  const scroll = $('.wall-scroll');
  const track = $('.wall-track');
  const dock = $('.wall-dock');
  const label = $('.wall-label');
  const lockWhat = $('.wlp-what');
  const lockBtn = $('.wall-lock');
  const result = $('.wall-result');
  const end = $('.wall-end');

  let run = null;
  let off = null;
  let epoch = 0; // goes up with every new run, so a resolve that is still waiting knows to stop
  let G = null; // the row's measures in px: { key, pw, ph, gw, pad, wire, rail }
  let gaps = [];
  let plates = [];
  let open = null; // the gap that is parted to make room, or null
  let previewEl = null; // the hand card, hung in a gap
  let drag = null; // the hand card being carried
  let pan = null; // the row being dragged with a mouse
  let resolving = false;
  let scrolling = null;
  let skipHold = null;
  let shownScore = 0;

  // ---- measures ----------------------------------------------------------------------------

  // Plates narrow as the row grows.
  function applySize() {
    root.classList.toggle('short', !wide && root.clientHeight < 700);
    const n = run ? run.state.timeline.length : 1;
    const viewW = scroll.clientWidth;
    const rowH = rowwrap.clientHeight;
    let [key, pw, ph, gw, year, title] = wide
      ? (n <= 4 ? ['l', 172, 232, 44, 64, 23] : n <= 9 ? ['m', 148, 208, 34, 54, 20] : n <= 18 ? ['s', 124, 184, 26, 44, 17] : ['xs', 108, 170, 22, 38, 15.5])
      : (n <= 3 ? ['l', 124, 178, 30, 46, 18.5] : n <= 9 ? ['m', 100, 158, 22, 38, 15.5] : ['s', 78, 142, 16, 29, 13.5]);
    const pad = wide ? 44 : 20;
    const wire = wide ? 30 : 24;
    const top = wide ? 58 : 46;
    if (!wide && key === 'l') pw = Math.min(pw, Math.floor((viewW - 2 * pad - 3 * gw) / 2));
    // A tall phone has wall to spare: the plates grow longer and hang lower, nearer the hand.
    if (!wide) ph = Math.round(Math.min(ph * (key === 's' ? 1.1 : 1.2), Math.max(ph, rowH * 0.44)));
    ph = Math.max(110, Math.min(ph, rowH - wire - top - 10));
    const rail = Math.round(clamp((rowH - wire - ph) * (wide ? 0.4 : 0.5), top, wide ? 96 : 150));
    const changed = !G || G.key !== key;
    G = { key, pw, ph, gw, pad, wire, rail };
    root.dataset.size = key;
    const st = root.style;
    st.setProperty('--pw', `${pw}px`);
    st.setProperty('--ph', `${ph}px`);
    st.setProperty('--gw', `${gw}px`);
    st.setProperty('--pad', `${pad}px`);
    st.setProperty('--wire', `${wire}px`);
    st.setProperty('--rail-y', `${rail}px`);
    st.setProperty('--year', `${year}px`);
    st.setProperty('--title', `${title}px`);
    return changed;
  }

  const pitch = () => G.pw + G.gw;
  // Where plate i starts, measured from the left edge of the track.
  const plateLeft = (i) => G.pad + G.gw + i * pitch() + (open !== null && i >= open ? pitch() : 0);
  const maxScroll = () => Math.max(0, scroll.scrollWidth - scroll.clientWidth);

  // The gap a plate held at x (a window coordinate) would hang in: one for every plate centre left of it.
  function gapAt(x) {
    const left = track.getBoundingClientRect().left;
    let g = 0;
    for (let i = 0; i < plates.length; i++) {
      if (left + plateLeft(i) + G.pw / 2 < x) g = i + 1; else break;
    }
    return g;
  }

  // ---- drawing -----------------------------------------------------------------------------

  function yearHTML(card, shown) {
    const p = shown ? yearParts(card, lang) : { circa: '', num: '', era: '' };
    return `<span class="wy${shown ? ' shown' : ''}"><span class="wy-circa">${esc(p.circa)}</span><span class="wy-digits">${p.num}</span><span class="wy-era">${esc(p.era)}</span></span>`;
  }
  function fillYear(el, card) {
    const p = yearParts(card, lang);
    const wy = el.querySelector('.wy');
    wy.querySelector('.wy-circa').textContent = p.circa;
    wy.querySelector('.wy-digits').textContent = p.num;
    wy.querySelector('.wy-era').textContent = p.era;
    wy.classList.add('shown', 'print');
  }
  function plateHTML(card, { shown = true, miss = false, cls = '' } = {}) {
    const tx = card[lang];
    return `<div class="wall-plate${cls ? ` ${cls}` : ''}${miss ? ' miss' : ''}" data-id="${card.id}" style="--cat:var(--${card.cat})">
      <i class="wall-wire"></i>
      <div class="wall-face">${yearHTML(card, shown)}<div class="wall-title">${esc(tx.title)}</div><div class="wall-marks">${esc(tx.marks)}</div></div>
      <b class="wall-badge">${miss ? CROSS : TICK}</b>
    </div>`;
  }
  function plateEl(card, cls) {
    const box = document.createElement('div');
    box.innerHTML = plateHTML(card, { shown: false, cls });
    return box.firstElementChild;
  }
  // A word too long for its plate is set smaller rather than broken; only past that is it split.
  function fitTitles(scope) {
    const list = [...scope.querySelectorAll('.wall-title')];
    for (const el of list) { el.style.fontSize = ''; el.classList.remove('split'); }
    const tight = list.map((el) => (el.scrollWidth > el.clientWidth + 0.5 ? el.clientWidth / el.scrollWidth : 1));
    list.forEach((el, i) => {
      if (tight[i] === 1) return;
      el.style.fontSize = `calc(var(--title) * ${Math.max(0.76, tight[i] * 0.985).toFixed(3)})`;
      if (tight[i] * 0.985 < 0.76) el.classList.add('split');
    });
  }

  // Draws the row from the run: a gap, a plate, a gap, and so on.
  function build() {
    const s = run.state;
    const tl = s.timeline;
    const at = scroll.scrollLeft;
    const first = tl.length === 1 && !s.results.length && Boolean(s.hand);
    open = s.hand ? s.preview : null;
    let html = '';
    for (let g = 0; g <= tl.length; g++) {
      const name = first ? (g === 0 ? t.earlier : t.later) : t.here;
      html += `<div class="wall-gap" data-gap="${g}" role="button" aria-label="${esc(name)}"><i class="wall-hook"></i><i class="wall-slot"></i>${first ? `<span class="wall-gaplabel">${esc(name)}</span>` : ''}</div>`;
      if (g < tl.length) html += plateHTML(tl[g].card, { miss: tl[g].miss });
    }
    track.classList.add('instant');
    track.innerHTML = html;
    gaps = [...track.querySelectorAll('.wall-gap')];
    plates = [...track.querySelectorAll(':scope > .wall-plate')];
    if (open !== null) {
      gaps[open].classList.add('open');
      if (previewEl) gaps[open].append(previewEl);
    }
    root.classList.toggle('first', first);
    fitTitles(track);
    scroll.scrollLeft = at;
    requestAnimationFrame(() => requestAnimationFrame(() => track.classList.remove('instant')));
    drawTicks();
  }

  function setWall(cat) {
    const colour = cat ? WALL[cat] : NEUTRAL;
    root.style.setProperty('--wallc', colour);
    setTheme(colour);
  }
  const setDock = (name) => { root.dataset.dock = name; };

  function drawTop(pop) {
    const s = run.state;
    if (daily) {
      marks.innerHTML = Array.from({ length: s.total }, (_, i) => `<i class="${s.results[i] || ''}"></i>`).join('');
      marks.setAttribute('aria-label', `${s.results.length} ${t.of} ${s.total}`);
    } else {
      marks.innerHTML = [0, 1, 2].map((i) => `<i class="${i < s.lives ? '' : 'lost'}"></i>`).join('');
      marks.setAttribute('aria-label', `${s.lives} ${t.lives}`);
    }
    scoreEl.textContent = String(s.score);
    inrow.textContent = s.row >= 3 ? `${s.row} ${t.inRow}` : '';
    if (pop && s.score !== shownScore && !reduced()) {
      scoreEl.animate([{ transform: 'scale(1.32)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)' });
    }
    shownScore = s.score;
  }

  function fillLabel(card) {
    const tx = card[lang];
    label.style.setProperty('--cat', `var(--${card.cat})`);
    label.innerHTML = `
      <div class="wl-head"><span class="wl-cat"><i></i>${esc(t.cats[card.cat])}</span><span class="wl-slot">${yearHTML(card, false)}</span></div>
      <div class="wl-title">${esc(tx.title)}</div>
      <div class="wl-marks">${esc(tx.marks)}</div>
      <p class="wl-clue">${esc(tx.clue)}</p>`;
  }
  function fillLock(card) {
    const tx = card[lang];
    lockWhat.innerHTML = `<div class="wlp-line"><b>${esc(tx.title)}</b><span>${esc(tx.marks)}</span></div><p class="wlp-clue">${esc(tx.clue)}</p>`;
  }
  function fillResult(res) {
    const tx = res.card[lang];
    const p = yearParts(res.card, lang);
    result.classList.toggle('no', !res.right);
    result.innerHTML = `
      <div class="wr-top"><i class="wr-glyph">${res.right ? TICK : CROSS}</i><div class="wr-year">${p.circa ? `<small>${esc(p.circa)}</small> ` : ''}${p.num}${p.era ? ` <small>${esc(p.era)}</small>` : ''}</div></div>
      <div class="wr-what"><b>${esc(tx.title)}</b><span>${esc(tx.marks)}</span></div>
      <p class="wr-fact">${esc(tx.fact)}</p>`;
  }
  function fillEnd() {
    const s = run.state;
    const squares = daily
      ? `<div class="we-squares" role="img" aria-label="${s.score} ${esc(t.of)} ${s.results.length}">${s.results.map((r) => `<i class="${r}">${r === 'right' ? TICK : r === 'miss' ? CROSS : ''}</i>`).join('')}</div>`
      : '';
    const side = daily
      ? `<b>${esc(t.placed)}</b><span>${esc(t.daily)}</span>`
      : `<b>${esc(t.placed)}</b>${s.newBest ? `<span class="new">${esc(t.newBest)}</span>` : `<span>${esc(t.best)} ${s.best}</span>`}`;
    end.innerHTML = `
      <div class="we-main"><div class="we-score">${s.score}${daily ? `<small>/${s.results.length}</small>` : ''}</div><div class="we-side">${side}</div></div>
      ${s.deckDone ? `<div class="we-note">${esc(t.deckDone)}</div>` : ''}
      ${squares}
      <div class="we-actions">${daily ? `<button class="wall-btn quiet" type="button" data-act="share">${esc(t.share)}</button>` : ''}<button class="wall-btn" type="button" data-act="again">${esc(t.playAgain)}</button></div>`;
  }

  // ---- the strip across the top ------------------------------------------------------------

  function drawTicks() {
    const sw = track.offsetWidth;
    const on = sw > scroll.clientWidth + 2;
    strip.classList.toggle('on', on);
    if (!on) { ticks.innerHTML = ''; return; }
    const W = strip.clientWidth;
    let html = '';
    for (let i = 0; i < plates.length; i++) {
      html += `<i${plates[i].classList.contains('miss') ? ' class="miss"' : ''} style="left:${(((plateLeft(i) + G.pw / 2) / sw) * W).toFixed(1)}px"></i>`;
    }
    if (open !== null) html += `<i class="mark" style="left:${(((G.pad + open * pitch() + G.gw + G.pw / 2) / sw) * W).toFixed(1)}px"></i>`;
    ticks.innerHTML = html;
    drawWindow();
  }
  function drawWindow() {
    if (!strip.classList.contains('on')) return;
    const sw = track.offsetWidth;
    const W = strip.clientWidth;
    windowEl.style.left = `${((scroll.scrollLeft / sw) * W).toFixed(1)}px`;
    windowEl.style.width = `${((scroll.clientWidth / sw) * W).toFixed(1)}px`;
  }
  let windowFrame = 0;
  const onScroll = () => { if (!windowFrame) windowFrame = requestAnimationFrame(() => { windowFrame = 0; drawWindow(); }); };
  scroll.addEventListener('scroll', onScroll, { passive: true });

  let stripId = null;
  let stripAt = -1;
  function stripTo(x, eased) {
    const r = strip.getBoundingClientRect();
    const k = clamp((x - r.left) / r.width, 0, 1);
    const target = clamp(k * track.offsetWidth - scroll.clientWidth / 2, 0, maxScroll());
    if (eased) scrollTo(target, { response: 0.3 }); else { stopScroll(); scroll.scrollLeft = target; }
    const now = Math.round(k * (plates.length - 1));
    if (stripAt >= 0 && now !== stripAt) sound.play('step', now < stripAt ? -1 : 1);
    stripAt = now;
  }
  strip.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    stripId = e.pointerId;
    strip.setPointerCapture(e.pointerId);
    stripAt = -1;
    stripTo(e.clientX, true);
  });
  strip.addEventListener('pointermove', (e) => { if (e.pointerId === stripId) stripTo(e.clientX, false); });
  const stripEnd = (e) => { if (e.pointerId === stripId) stripId = null; };
  strip.addEventListener('pointerup', stripEnd);
  strip.addEventListener('pointercancel', stripEnd);

  // ---- panning the row ---------------------------------------------------------------------

  function stopScroll() { scrolling?.stop(); scrolling = null; }
  function scrollTo(target, { velocity = 0, response = 0.5 } = {}) {
    stopScroll();
    const handle = spring({
      from: scroll.scrollLeft, to: clamp(target, 0, maxScroll()), velocity, response, damping: 1,
      onUpdate: (x) => { scroll.scrollLeft = x; },
      onDone: () => { scrolling = null; },
    });
    scrolling = reduced() ? null : handle;
  }
  // Brings the parted gap's place fully into view.
  function intoView(gapEl) {
    const r = gapEl.getBoundingClientRect();
    const v = scroll.getBoundingClientRect();
    const inset = Math.max(0, G.gw - 10);
    if (r.left + inset < v.left) scroll.scrollLeft -= v.left - (r.left + inset);
    else if (r.right - inset > v.right) scroll.scrollLeft += r.right - inset - v.right;
  }

  // Parts the plates at gap g (null closes the row again). The gap stays where it was on screen,
  // so the plates move away to both sides.
  function setOpen(g, { anchor = false, empty = false } = {}) {
    if (g === open) { if (g !== null) gaps[g].classList.toggle('empty', empty); return; }
    const play = flip(plates, { duration: 300 });
    const ref = g !== null ? gaps[g] : gaps[open];
    const hold = anchor || open === null || g === null;
    const before = centre(ref);
    track.classList.add('instant');
    if (open !== null) gaps[open].classList.remove('open', 'empty');
    open = g;
    if (g !== null) { gaps[g].classList.add('open'); gaps[g].classList.toggle('empty', empty); }
    if (hold) scroll.scrollLeft += centre(ref) - before;
    if (g !== null) intoView(gaps[g]);
    play();
    requestAnimationFrame(() => requestAnimationFrame(() => track.classList.remove('instant')));
    drawTicks();
  }

  // The hook a touch at this point means: the gap itself, or the nearest one within reach.
  function gapFromPoint(e) {
    const hit = e.target.closest?.('.wall-gap');
    if (hit && track.contains(hit)) return Number(hit.dataset.gap);
    let best = Infinity;
    let g = null;
    gaps.forEach((el, i) => {
      const d = Math.abs(e.clientX - centre(el));
      if (d < best) { best = d; g = i; }
    });
    return best <= Math.max(34, G.gw / 2 + 22) ? g : null;
  }
  const canPlace = () => Boolean(run?.state.hand) && !resolving && !drag;

  // A tap is a pointer that goes down and comes up in one place. It is read from the pointer itself
  // and not from `click`, which a browser may hold back for a tap that follows a quick drag.
  let lastTap = 0;
  function onTap(el, fn) {
    let down = null;
    el.addEventListener('pointerdown', (e) => { down = e.button > 0 ? null : { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', (e) => {
      const d = down;
      down = null;
      if (!d || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return;
      lastTap = performance.now();
      fn(e);
    });
    el.addEventListener('pointercancel', () => { down = null; });
    // A keyboard or a screen reader presses a button with `click` alone.
    el.addEventListener('click', (e) => { if (performance.now() - lastTap > 600) fn(e); });
  }

  let pressed = null;
  let touched = null;
  const unpress = () => { pressed?.classList.remove('press'); pressed = null; };
  scroll.addEventListener('pointerdown', (e) => {
    stopScroll();
    touched = null;
    if (e.button > 0) return;
    if (e.target.closest('.wall-plate.preview')) { if (canPlace()) startCarry(e, 'preview'); return; }
    touched = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (canPlace()) {
      const g = gapFromPoint(e);
      if (g !== null && g !== open) { pressed = gaps[g]; pressed.classList.add('press'); }
    }
    if (e.pointerType === 'mouse') pan = { id: e.pointerId, x0: e.clientX, s0: scroll.scrollLeft, moved: false, speed: tracker() };
  });
  scroll.addEventListener('pointermove', (e) => {
    if (!pan || e.pointerId !== pan.id) return;
    const dx = e.clientX - pan.x0;
    if (!pan.moved) {
      if (Math.abs(dx) < 5) return;
      pan.moved = true;
      unpress();
      scroll.setPointerCapture(e.pointerId);
      scroll.classList.add('panning');
    }
    pan.speed.add(e.clientX, 0);
    scroll.scrollLeft = pan.s0 - dx;
  });
  // The end of a touch on the row: a tap chooses the hook, a mouse drag lets the row coast on.
  function rowEnd(e, cancelled) {
    unpress();
    const down = touched;
    touched = null;
    const p = pan && e.pointerId === pan.id ? pan : null;
    if (p) pan = null;
    if (p?.moved) {
      scroll.classList.remove('panning');
      const v = p.speed.velocity().x;
      // A mouse throws the row a shorter way than a finger would.
      if (Math.abs(v) > 80) scrollTo(scroll.scrollLeft - project(v, 0.995), { velocity: -v, response: 0.6 });
      return;
    }
    if (cancelled || !down || down.id !== e.pointerId || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10 || !canPlace()) return;
    const g = gapFromPoint(e);
    if (g !== null) tapGap(g);
  }
  scroll.addEventListener('pointerup', (e) => rowEnd(e, false));
  scroll.addEventListener('pointercancel', (e) => rowEnd(e, true));
  scroll.addEventListener('pointerleave', unpress);
  scroll.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    stopScroll();
    scroll.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });

  // ---- choosing: tap a hook, or carry the plate ---------------------------------------------

  function placePreview(g) {
    const fresh = !previewEl;
    if (fresh) previewEl = plateEl(run.state.hand, 'preview');
    previewEl.classList.remove('hid');
    gaps[g].classList.remove('empty');
    gaps[g].append(previewEl);
    if (fresh) fitTitles(previewEl);
  }
  function flyIn(from, { scale = false, tilt = 0 } = {}) {
    const to = previewEl.getBoundingClientRect();
    if (reduced()) { previewEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 }); return; }
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const start = scale
      ? { transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width}, ${from.height / to.height})`, opacity: 0.35 }
      : { transform: `translate(${dx}px, ${dy}px) rotate(${tilt}deg)`, opacity: 1 };
    previewEl.animate([start, { transform: 'none', opacity: 1 }], { duration: scale ? 440 : 360, easing: 'cubic-bezier(0.22, 1.2, 0.36, 1)' });
  }
  function showLock() {
    fillLock(run.state.hand);
    label.classList.add('away');
    label.classList.remove('pressed');
    setDock('lock');
  }

  function tapGap(g) {
    const s = run.state;
    if (!canPlace() || s.preview === g) return;
    const fromLabel = !previewEl;
    const from = (previewEl || label).getBoundingClientRect();
    setOpen(g, { anchor: true });
    placePreview(g);
    run.preview(g);
    flyIn(from, { scale: fromLabel });
    showLock();
    drawTicks();
  }

  function startCarry(e, from) {
    const plate = from === 'preview' ? previewEl.getBoundingClientRect() : null;
    drag = {
      id: e.pointerId, from, x0: e.clientX, y0: e.clientY, px: e.clientX, py: e.clientY,
      // where in the plate the finger holds it
      ox: plate ? e.clientX - plate.left : G.pw / 2,
      oy: plate ? e.clientY - plate.top : G.ph * 0.72,
      moved: false, el: null, gap: from === 'preview' ? open : null, was: run.state.preview,
      speed: tracker(), tilt: 0, y: 0, frame: 0,
    };
    try { root.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    if (from === 'label') { label.classList.add('pressed'); sound.play('pick'); }
  }

  function lift(d) {
    d.moved = true;
    const el = plateEl(run.state.hand, 'carry');
    d.el = el;
    root.append(el);
    fitTitles(el);
    root.classList.add('carrying');
    label.classList.add('away');
    label.classList.remove('pressed');
    if (d.from === 'preview') {
      previewEl.classList.add('hid');
      gaps[open]?.classList.add('empty');
      sound.play('pick');
    }
    setDock('label');
    const r = root.getBoundingClientRect();
    d.y = d.py - r.top - d.oy;
    if (!reduced()) el.querySelector('.wall-face').animate([{ transform: 'scale(1.16)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'ease-out' });
    carryFrame();
  }

  // The gap under the carried plate, or none while it is still over the dock.
  function aim(d) {
    const r = root.getBoundingClientRect();
    const dockTop = dock.getBoundingClientRect().top - r.top;
    const fingerY = d.py - r.top - d.oy;
    const inRow = fingerY < dockTop - G.ph * 0.45;
    const g = inRow ? gapAt(d.px - d.ox + G.pw / 2) : null;
    if (g !== d.gap) {
      if (g !== null && d.gap !== null) sound.play('step', g < d.gap ? -1 : 1);
      d.gap = g;
      setOpen(g, { empty: true });
    }
    return { r, fingerY, inRow };
  }

  function carryFrame() {
    const d = drag;
    if (!d || !d.moved) return;
    // Near an edge of the row, the row moves on by itself.
    if (d.gap !== null) {
      const v = scroll.getBoundingClientRect();
      const zone = wide ? 110 : 54;
      let push = 0;
      if (d.px < v.left + zone) push = -(1 - Math.max(0, d.px - v.left) / zone);
      else if (d.px > v.right - zone) push = 1 - Math.max(0, v.right - d.px) / zone;
      if (push) scroll.scrollLeft += push * (wide ? 16 : 11);
    }
    const { r, fingerY, inRow } = aim(d);
    // Over the row the plate is drawn up to the height it would hang at.
    const hangY = rowwrap.offsetTop + G.rail + G.wire;
    const wantY = Math.max(4, inRow ? hangY + (fingerY - hangY) * 0.3 : fingerY);
    d.y += (wantY - d.y) * (reduced() ? 1 : 0.38);
    const sway = clamp(d.speed.velocity().x * 0.012, -11, 11);
    d.tilt += (sway - d.tilt) * 0.2;
    d.x = d.px - r.left - d.ox;
    d.el.style.transform = `translate3d(${d.x.toFixed(1)}px, ${d.y.toFixed(1)}px, 0) rotate(${reduced() ? 0 : d.tilt.toFixed(2)}deg)`;
    d.frame = requestAnimationFrame(carryFrame);
  }

  root.addEventListener('pointermove', (e) => {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    d.px = e.clientX;
    d.py = e.clientY;
    d.speed.add(e.clientX, e.clientY);
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) >= 7) lift(d);
  });
  function carryEnd(e, cancelled) {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    drag = null;
    cancelAnimationFrame(d.frame);
    root.classList.remove('carrying');
    if (!d.moved) {
      label.classList.remove('pressed');
      if (d.from === 'label' && !cancelled) hint();
      return;
    }
    const g = cancelled ? (d.from === 'preview' ? d.was : null) : d.gap;
    if (g === null) return takeBack(d);
    const r = root.getBoundingClientRect();
    const from = { left: r.left + d.x, top: r.top + d.y, width: G.pw, height: G.ph };
    setOpen(g);
    placePreview(g);
    run.preview(g);
    flyIn(from, { tilt: d.tilt });
    d.el.remove();
    showLock();
    drawTicks();
  }
  root.addEventListener('pointerup', (e) => carryEnd(e, false));
  root.addEventListener('pointercancel', (e) => carryEnd(e, true));

  // Back to the dock: nothing is chosen.
  function takeBack(d) {
    run.clearPreview();
    setOpen(null);
    previewEl?.remove();
    previewEl = null;
    label.classList.remove('away', 'pressed');
    setDock('label');
    const el = d?.el;
    if (!el) return;
    if (reduced()) { el.remove(); return; }
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-in' }).finished.then(() => el.remove(), () => el.remove());
  }

  // A tap on the hand card shows where it can go.
  let hintTimer = 0;
  function hint() {
    root.classList.add('hint');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => root.classList.remove('hint'), 520);
  }

  label.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || !canPlace() || root.dataset.dock !== 'label') return;
    startCarry(e, 'label');
  });

  // ---- lock, and what follows ---------------------------------------------------------------

  // The result stays long enough to read the line; a touch on it moves on at once.
  function hold(ms) {
    return new Promise((done) => {
      const finish = () => { clearTimeout(id); skipHold = null; done(); };
      const id = setTimeout(finish, ms);
      skipHold = finish;
    });
  }
  dock.addEventListener('pointerdown', () => { if (root.dataset.dock === 'result') skipHold?.(); });

  async function lockIt() {
    const s = run.state;
    if (resolving || drag || !s.hand || s.preview === null || !previewEl) return;
    const mine = epoch;
    const el = previewEl;
    const res = run.lock();
    if (!res) return;
    resolving = true;
    root.classList.add('resolving');
    root.classList.remove('first');
    el.classList.remove('preview');
    fillYear(el, res.card);
    fillResult(res);
    setDock('result');
    drawTop(true);
    const read = 1300 + res.card[lang].fact.length * 17;
    if (res.right) {
      el.classList.add('settle', 'right');
      previewEl = null;
    } else {
      el.querySelector('.wall-badge').innerHTML = CROSS;
      // It drops askew, swinging away from the nearer edge of the view so that it stays in sight.
      el.style.setProperty('--askew', `${centre(el) < centre(scroll) ? -6 : 6}deg`);
      el.classList.add('wrong');
      await wait(780);
      if (mine !== epoch) return;
      await journey(res, el);
      if (mine !== epoch) return;
    }
    await hold(read);
    if (mine !== epoch) return;
    run.next();
  }
  onTap(lockBtn, lockIt);

  // A missed plate slides along the rail to the hook it belongs on, and the row pans with it.
  async function journey(res, el) {
    const from = el.getBoundingClientRect();
    const old = new Map(plates.map((p) => [p.dataset.id, p.getBoundingClientRect().left]));
    const s0 = scroll.scrollLeft;
    previewEl = null;
    build();
    scroll.scrollLeft = s0;
    const plate = plates[res.at];
    plate.style.setProperty('--askew', el.style.getPropertyValue('--askew'));
    plate.classList.add('wrong');
    plate.querySelector('.wy').classList.remove('print');
    const now = plate.getBoundingClientRect();
    const view = scroll.getBoundingClientRect();
    const target = clamp(s0 + now.left + now.width / 2 - (view.left + view.width / 2), 0, maxScroll());
    const dx = from.left - now.left;
    if (reduced()) {
      scroll.scrollLeft = target;
      plate.classList.add('fadein');
      await wait(120);
    } else {
      for (const p of plates) {
        if (p === plate) continue;
        const d = old.get(p.dataset.id) - p.getBoundingClientRect().left;
        if (d) p.animate([{ transform: `translateX(${d}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' });
      }
      const duration = clamp(480 + Math.abs(dx) * 0.42, 620, 1500);
      const mine = epoch;
      plate.style.transform = `translateX(${dx}px)`;
      await new Promise((done) => {
        const t0 = performance.now();
        const step = (now2) => {
          if (mine !== epoch) return done();
          const k = clamp((now2 - t0) / duration, 0, 1);
          const e = ease(k);
          plate.style.transform = `translateX(${(dx * (1 - e)).toFixed(1)}px)`;
          scroll.scrollLeft = s0 + (target - s0) * e;
          if (k < 1) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
      });
      plate.style.transform = '';
    }
    plate.classList.remove('wrong');
    plate.classList.add('landed', 'miss');
    sound.play('land');
  }

  function onDeal(card) {
    resolving = false;
    previewEl = null;
    root.classList.remove('resolving', 'over');
    // If the plates change size, the plate in the middle of the view stays there.
    const mid = plates.length ? clamp(gapAt(centre(scroll)) - 1, 0, plates.length - 1) : 0;
    const offset = plates.length ? centre(plates[Math.min(mid, plates.length - 1)]) - centre(scroll) : 0;
    const had = plates.length;
    const resized = applySize();
    build();
    if (resized && had) scroll.scrollLeft = clamp(plateLeft(mid) + G.pw / 2 - scroll.clientWidth / 2 - offset, 0, maxScroll());
    setWall(card.cat);
    fillLabel(card);
    label.classList.remove('away', 'pressed');
    setDock('label');
    if (!reduced()) {
      label.animate([{ transform: 'translateY(54px) rotate(-1.6deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' });
    }
    drawTop(false);
  }

  function onOver() {
    resolving = false;
    previewEl = null;
    root.classList.remove('resolving', 'first');
    root.classList.add('over');
    build();
    setWall(null);
    fillEnd();
    setDock('end');
    drawTop(false);
  }

  function begin() {
    epoch += 1;
    skipHold = null;
    off?.();
    run = newRun();
    off = run.on((e) => {
      if (e.type === 'deal') onDeal(e.card);
      else if (e.type === 'over') onOver();
    });
    resolving = false;
    drag = null;
    open = null;
    previewEl = null;
    plates = [];
    shownScore = 0;
    root.classList.remove('over', 'resolving', 'carrying');
    root.querySelectorAll('.wall-plate.carry').forEach((el) => el.remove());
    applySize();
    build();
    scroll.scrollLeft = maxScroll() / 2;
    run.start();
    drawWindow();
  }

  async function share(btn) {
    const text = shareText(run.state, lang);
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const box = document.createElement('textarea');
      box.value = text;
      box.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.append(box);
      box.select();
      try { document.execCommand('copy'); } catch { /* nothing more to try */ }
      box.remove();
    }
    btn.textContent = t.copied;
    setTimeout(() => { if (btn.isConnected) btn.textContent = t.share; }, 1600);
  }
  onTap(end, (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.act === 'again') begin();
    else if (btn.dataset.act === 'share') share(btn);
  });

  // With a keyboard: the arrows move the plate along the row, Enter locks.
  function onKey(e) {
    if (e.target.closest?.('#switcher')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (!canPlace()) return;
      const dir = e.key === 'ArrowLeft' ? -1 : 1;
      const s = run.state;
      const g = s.preview === null ? clamp(gapAt(centre(scroll)), 0, s.timeline.length) : clamp(s.preview + dir, 0, s.timeline.length);
      e.preventDefault();
      tapGap(g);
    } else if (e.key === 'Enter' && !e.target.closest?.('button')) {
      if (root.dataset.dock === 'lock') { e.preventDefault(); lockIt(); }
    }
  }
  window.addEventListener('keydown', onKey);

  const noMenu = (e) => e.preventDefault();
  root.addEventListener('contextmenu', noMenu);
  root.addEventListener('touchstart', () => {}, { passive: true }); // lets :active answer a touch on iOS

  let sized = false;
  const watcher = new ResizeObserver(() => {
    if (!sized) { sized = true; return; }
    if (!run) return;
    applySize();
    fitTitles(root);
    drawTicks();
  });
  watcher.observe(root);

  begin();
  // The titles are measured again once their typeface has arrived.
  document.fonts?.load("16px 'Instrument Serif'").then(() => { if (root.isConnected) fitTitles(root); }, () => {});

  return () => {
    epoch += 1;
    off?.();
    stopScroll();
    watcher.disconnect();
    cancelAnimationFrame(windowFrame);
    if (drag) cancelAnimationFrame(drag.frame);
    clearTimeout(hintTimer);
    window.removeEventListener('keydown', onKey);
    root.remove();
  };
}

export default {
  name: 'The wall',
  // Glass and bell: a sine with one quiet upper partial, a bright filter and a longer ring.
  voice: { wave: 'sine', body: 'sine', cutoff: 7600, decay: 0.55, partial: 2.76 },
  theme: NEUTRAL,
  mount,
};
