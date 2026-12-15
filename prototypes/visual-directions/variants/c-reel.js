// PROTOTYPE. Direction C, the reel. The timeline is a reel of full-width bands that runs behind the
// card in hand: the band above the card is the card before the gap, the band below it the card
// after. Dragging the reel is choosing, and it always comes to rest with the card in a gap. The
// strip down the right edge is the whole timeline, a tick a card; dragging on it jumps.

import { yearParts, esc, shareText } from '../shared/text.js';
import { spring, tracker, project, rubber, reduced } from '../shared/spring.js';
import { onTap, justTapped } from '../shared/tap.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const icon = (d, size = 28, w = 3) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const TICK = icon('M5 12.5l4.5 4.5L19 7.5');
const CROSS = icon('M6.5 6.5l11 11M17.5 6.5l-11 11');
const UP = icon('M6 14.5l6-6 6 6', 18, 2.6);
const DOWN = icon('M6 9.5l6 6 6-6', 18, 2.6);
const MISS = `<span class="x">${icon('M7.5 7.5l9 9M16.5 7.5l-9 9', 16, 2.8)}</span>`;

export default {
  name: 'The reel',
  // A ratchet and a marimba: a dry click for every step, short wooden notes with one high partial.
  voice: { wave: 'triangle', body: 'triangle', cutoff: 3800, decay: 0.18, partial: 4 },
  theme: '#16130f',
  quietPreview: true, // the reel plays its own click for every step

  mount(ctx) {
    const { app, lang, t, sound } = ctx;
    app.innerHTML = `
      <div class="reel-c">
        <div class="win top"><div class="track"></div></div>
        <div class="hand"><div class="hud"></div></div>
        <div class="win bot"><div class="track"></div></div>
        <div class="strip"><div class="ticks"></div><i class="mark"></i></div>
        <div class="end" hidden></div>
      </div>`;
    const root = app.firstElementChild;
    const topWin = root.querySelector('.win.top');
    const botWin = root.querySelector('.win.bot');
    const topTrack = topWin.firstElementChild;
    const botTrack = botWin.firstElementChild;
    const hand = root.querySelector('.hand');
    const hud = root.querySelector('.hud');
    const strip = root.querySelector('.strip');
    const ticksEl = root.querySelector('.ticks');
    const mark = root.querySelector('.mark');
    const endEl = root.querySelector('.end');

    let run = null;
    let alive = true;
    let busy = false; // a resolve is being shown
    let skip = null; // ends the current pause early
    let bands = []; // the timeline as the reel shows it; a locked card joins it when its resolve is over
    let n = 0;
    let first = false; // the first placement of a run, with its two places named
    let height = 0; // the screen's height the layout was worked out for
    let H = 200; // a band's height: one step of the reel
    let x = 0; // how far the reel has run, in px; x / H is the gap the card sits in
    let gap = 0; // the gap nearest to x
    let goal = 0; // the gap the reel is heading for
    let anim = null; // the spring moving the reel
    let raf = 0;
    let drag = null;
    let stripDrag = false;
    let sheet = null; // the card in hand
    let pitch = 16; // the strip: px a card
    let y0 = 0; // the strip: where the first tick sits
    let lastClick = 0;
    let hinted = false;
    let hintTimer = 0;

    // ----- drawing -----

    const yearHtml = (card) => {
      const p = yearParts(card, lang);
      return `${p.circa ? `<small>${p.circa}</small>` : ''}<span class="num">${p.num}</span>${p.era ? `<small>${p.era}</small>` : ''}`;
    };
    // The same year with every digit on a drum, so it can roll in.
    const rollHtml = (card) => {
      const p = yearParts(card, lang);
      const cells = [...p.num].map((ch, i) => {
        const d = Number(ch);
        return `<span class="cell" style="--i:${i}"><span class="col"><b>${(d + 8) % 10}</b><b>${(d + 9) % 10}</b><b>${d}</b></span></span>`;
      }).join('');
      return `${p.circa ? `<small>${p.circa}</small>` : ''}<span class="num">${cells}</span>${p.era ? `<small>${p.era}</small>` : ''}`;
    };
    const titleHtml = (card) => `${esc(card[lang].title)} <i>${esc(card[lang].marks)}</i>`;
    const bandHtml = (entry, pill) => `<div class="band" data-cat="${entry.card.cat}">
        <div class="cat">${esc(t.cats[entry.card.cat])}</div>
        <div class="yr"><span class="yv">${yearHtml(entry.card)}</span>${entry.miss ? MISS : ''}</div>
        <div class="ttl">${titleHtml(entry.card)}</div>${pill}</div>`;
    const capHtml = (text) => `<div class="band cap"><div class="capt">${esc(text)}</div></div>`;

    /** Both windows show the same reel: the start, a band a card, the end. */
    function drawReel() {
      // On the first placement the end the card sits against says where that is, and the one card says the other way.
      const reel = (top) => capHtml(first && top ? t.earlier : t.start)
        + bands.map((b) => bandHtml(b, first ? `<span class="pill">${top ? UP : DOWN}${top ? t.earlier : t.later}</span>` : '')).join('')
        + capHtml(first && !top ? t.later : t.end);
      topTrack.innerHTML = reel(true);
      botTrack.innerHTML = reel(false);
    }

    function drawStrip() {
      const h = strip.clientHeight;
      pitch = Math.min(16, (h - 40) / (n + 1));
      y0 = (h - (n - 1) * pitch) / 2;
      ticksEl.innerHTML = bands.map((b, i) => `<i data-cat="${b.card.cat}" style="top:${(y0 + i * pitch).toFixed(1)}px"></i>`).join('');
    }

    function drawHud({ bump = false, lost = false } = {}) {
      const s = run.state;
      if (s.mode === 'daily') {
        const cells = Array.from({ length: s.total }, (_, i) => `<i class="${s.results[i] || ''}${(bump || lost) && i === s.results.length - 1 ? ' just' : ''}"></i>`).join('');
        hud.innerHTML = `<div class="squares" role="img" aria-label="${s.results.length} ${t.of} ${s.total}">${cells}</div>`;
      } else {
        const lives = [0, 1, 2].map((i) => `<i class="${i < s.lives ? '' : 'gone'}${lost && i === s.lives ? ' just' : ''}"></i>`).join('');
        hud.innerHTML = `<div class="lives" role="img" aria-label="${s.lives} ${t.lives}">${lives}</div><b class="score${bump ? ' bump' : ''}">${s.score}</b>${s.row >= 3 ? `<small class="streak">${s.row} ${t.inRow}</small>` : ''}`;
      }
    }

    /** The card in hand: the place for its year, what it is, a clue, and Lock under the thumb. */
    function newSheet(card) {
      const c = card[lang];
      const el = document.createElement('div');
      el.className = 'sheet in';
      el.dataset.cat = card.cat;
      el.innerHTML = `
        <i class="flood"></i>
        <div class="body">
          <div class="cat">${esc(t.cats[card.cat])}</div>
          <div class="yr"><span class="yv"><i class="plate"></i></span></div>
          <div class="ttl">${titleHtml(card)}</div>
          <div class="txt"><p class="clue">${esc(c.clue)}</p><p class="fact">${esc(c.fact)}</p></div>
          <button class="lock">${esc(t.lock)}</button>
        </div>`;
      setTimeout(() => el.classList.remove('in'), 700);
      return el;
    }

    // ----- the reel's position -----

    function place() {
      topTrack.style.transform = `translate3d(0, ${-x}px, 0)`;
      botTrack.style.transform = `translate3d(0, ${-(x + H)}px, 0)`;
      mark.style.transform = `translate3d(0, ${(y0 + (x / H - 0.5) * pitch).toFixed(2)}px, 0)`;
    }

    function click(dir) {
      const now = performance.now();
      if (now - lastClick < 24) return;
      lastClick = now;
      sound.play('step', dir);
    }

    /** Move the reel. Passing a gap clicks, and the card in hand is previewed there. */
    function setX(v) {
      x = v;
      place();
      const g = clamp(Math.round(x / H), 0, n);
      if (g === gap) return;
      click(g > gap ? 1 : -1);
      gap = g;
      if (run.state.hand) run.preview(g);
    }

    const fade = (...els) => els.forEach((el) => el.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 170 }));

    /** Let the reel come to rest in a gap, carrying the speed it was let go with. */
    function settle(target, velocity = 0, response = 0) {
      anim?.stop();
      anim = null;
      goal = clamp(target, 0, n);
      const to = goal * H;
      if (reduced()) {
        if (goal !== gap) fade(topWin, botWin);
        setX(to);
        return;
      }
      const far = Math.abs(to - x) / H;
      anim = spring({ from: x, to, velocity, response: response || (far > 2.5 ? 0.5 : 0.36), damping: 0.84, onUpdate: setX, onDone: () => { anim = null; } });
    }

    /** One step earlier (-1) or later (1). At an end the reel gives and comes back. */
    function step(dir) {
      const target = goal + dir;
      if (target < 0 || target > n) {
        if (reduced()) return;
        anim?.stop();
        anim = spring({ from: x, to: goal * H, velocity: dir * 1100, response: 0.3, damping: 0.5, onUpdate: setX, onDone: () => { anim = null; } });
        return;
      }
      settle(target, dir * 500);
    }

    /** The reel runs to a gap on its own, the bands passing like the drums of an odometer. */
    function runTo(target) {
      goal = target;
      if (reduced()) {
        fade(topWin, botWin);
        setX(target * H);
        return pause(200);
      }
      return new Promise((resolve) => {
        const from = x;
        const to = target * H;
        const dur = clamp(360 + (Math.abs(to - from) / H) * 130, 520, 1500);
        const t0 = performance.now();
        const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2);
        const frame = (now) => {
          if (!alive) return resolve();
          const k = Math.min(1, (now - t0) / dur);
          setX(from + (to - from) * ease(k));
          if (k < 1) raf = requestAnimationFrame(frame); else resolve();
        };
        raf = requestAnimationFrame(frame);
      });
    }

    function measure() {
      const A = root.clientHeight;
      if (!A || A === height) return; // only a change of height moves anything
      height = A;
      const M = clamp(Math.round(A * 0.455), 300, 400); // the card's share of the screen
      H = Math.max(96, Math.floor((A - M) / 2));
      root.style.setProperty('--bh', `${H}px`);
      root.style.setProperty('--ys', `${clamp(H * 0.4, 54, 88).toFixed(1)}px`);
      root.style.setProperty('--ts', `${clamp(H * 0.105, 18.5, 23.5).toFixed(1)}px`);
      root.classList.toggle('short', A < 700);
      anim?.stop();
      anim = null;
      x = goal * H;
      gap = goal;
      drawStrip();
      place();
    }

    const pause = (ms) => new Promise((resolve) => {
      const id = setTimeout(done, ms);
      function done() { clearTimeout(id); if (skip === done) skip = null; resolve(); }
      skip = done;
    });

    // ----- playing -----

    /** The year rolls into its place, the fact takes the clue's place, and Lock becomes the answer. */
    function reveal(el, card, right) {
      el.classList.add('shown', right ? 'set' : 'marked');
      el.querySelector('.yv').insertAdjacentHTML('beforeend', rollHtml(card));
      if (!right) {
        el.querySelector('.yr').insertAdjacentHTML('beforeend', MISS);
        el.classList.add('no');
      }
      const btn = el.querySelector('.lock');
      btn.className = `lock verdict ${right ? 'right' : 'wrong'}`;
      btn.innerHTML = right ? TICK : CROSS;
    }

    async function lock() {
      const s = run.state;
      if (busy || drag || stripDrag || !s.hand || s.over || !sheet) return;
      hinted = true;
      // The card goes where the reel is heading.
      anim?.stop();
      anim = null;
      cancelAnimationFrame(raf);
      setX(goal * H);
      if (s.preview !== goal) run.preview(goal);
      busy = true;
      root.classList.add('busy');
      const card = s.hand;
      const el = sheet;
      const out = run.lock();
      if (!out) { busy = false; root.classList.remove('busy'); return; }
      reveal(el, card, out.right);
      drawHud({ bump: out.right, lost: !out.right });
      if (out.right) {
        // Right: the card takes its colour where it sits.
        await pause(1250);
      } else {
        // Wrong: it is marked on paper, the reel runs to where it belongs, and it takes its colour there.
        await pause(780);
        if (!alive) return;
        await runTo(out.at);
        if (!alive) return;
        el.classList.remove('no');
        el.classList.add('set', 'landed');
        sound.play('land');
        await pause(1050);
      }
      if (!alive) return;
      await advance(out.at, el);
      if (!alive) return;
      busy = false;
      root.classList.remove('busy');
    }

    /** The resolved card becomes the band above, and the next card is dealt into the gap after it. */
    async function advance(at, old) {
      first = false;
      bands = run.state.timeline.slice();
      n = bands.length;
      drawReel();
      drawStrip();
      // The window below keeps the band it showed; the window above lets the new band up from behind the card.
      goal = at + 1;
      gap = goal;
      x = goal * H;
      place();
      old.classList.add('leave');
      run.next(); // deals the next card under the old one, or ends the run
      if (reduced()) {
        await old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170 }).finished.catch(() => {});
      } else {
        const opts = { duration: 560, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };
        old.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], { ...opts, fill: 'forwards' });
        old.querySelector('.body').animate([{ transform: 'none' }, { transform: `translateY(${-H}px)` }], { ...opts, fill: 'forwards' });
        await topTrack.animate([{ transform: `translate3d(0, ${-at * H}px, 0)` }, { transform: `translate3d(0, ${-x}px, 0)` }], opts).finished.catch(() => {});
      }
      old.remove();
    }

    function onDeal(card) {
      const el = newSheet(card);
      const leaving = hand.querySelector('.sheet');
      if (leaving) hand.insertBefore(el, leaving); else hand.append(el);
      hand.append(hud);
      sheet = el;
      run.preview(goal);
      drawHud();
      // On the very first card the reel gives a little, to show that it moves.
      if (first && !hinted) hintTimer = setTimeout(hint, 1300);
    }

    function hint() {
      if (!alive || hinted || busy || drag || anim || reduced() || !run.state.hand) return;
      hinted = true;
      const rest = goal * H;
      const away = goal > 0 ? -1 : 1;
      anim = spring({
        from: x, to: rest + away * H * 0.17, response: 0.32, damping: 0.9, onUpdate: setX,
        onDone: () => { anim = spring({ from: x, to: rest, response: 0.5, damping: 0.62, onUpdate: setX, onDone: () => { anim = null; } }); },
      });
    }

    function showEnd() {
      const s = run.state;
      sheet = null;
      root.classList.add('over');
      const daily = s.mode === 'daily';
      const rows = s.timeline.map((e) => `<li class="row" data-cat="${e.card.cat}" data-key="${e.card.id}">
          <span class="yr"><span class="yv">${yearHtml(e.card)}</span></span><span class="ttl">${titleHtml(e.card)}</span>${e.miss ? MISS : ''}</li>`).join('');
      const cells = daily ? `<div class="squares">${s.results.map((r) => `<i class="${r}"></i>`).join('')}</div>` : '';
      const sub = daily ? '' : s.deckDone ? esc(t.deckDone) : s.newBest ? `<em>${esc(t.newBest)}</em>` : `${esc(t.best)} ${s.best}`;
      endEl.innerHTML = `
        <ol class="roll">${rows}</ol>
        <section class="res">
          <div class="big"><b>0</b><span>${daily ? `${esc(t.of)} ${s.results.length}` : esc(t.placed)}</span></div>
          ${cells}
          ${sub ? `<p class="sub">${sub}</p>` : ''}
          <div class="acts">${daily ? `<button class="second" data-act="share">${esc(t.share)}</button>` : ''}<button data-act="again">${esc(t.playAgain)}</button></div>
        </section>`;
      endEl.hidden = false;
      // The list opens on the card that was placed last.
      const roll = endEl.querySelector('.roll');
      const last = s.last && roll.querySelector(`[data-key="${s.last.card.id}"]`);
      if (last) roll.scrollTop = last.offsetTop - (roll.clientHeight - last.offsetHeight) / 2;
      // The score counts up to its number.
      const big = endEl.querySelector('.big b');
      const to = s.score;
      if (reduced() || to === 0) { big.textContent = to; return; }
      const t0 = performance.now();
      const dur = Math.min(900, 250 + to * 45);
      const tick = (now) => {
        if (!alive || !big.isConnected) return;
        const k = Math.min(1, (now - t0) / dur);
        big.textContent = Math.round(to * (1 - (1 - k) ** 3));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    function begin() {
      clearTimeout(hintTimer);
      anim?.stop();
      anim = null;
      endEl.hidden = true;
      endEl.innerHTML = '';
      root.classList.remove('over', 'busy');
      hand.querySelectorAll('.sheet').forEach((el) => el.remove());
      sheet = null;
      busy = false;
      run = ctx.newRun();
      bands = run.state.timeline.slice();
      n = bands.length;
      first = n === 1;
      // A long timeline starts in its middle; a new one with the card after the one that is there.
      goal = n === 1 ? 1 : Math.round(n / 2);
      gap = goal;
      x = goal * H;
      drawReel();
      drawStrip();
      drawHud();
      place();
      run.on((e) => {
        if (!alive) return;
        if (e.type === 'deal') onDeal(e.card);
        if (e.type === 'over') showEnd();
      });
      run.start();
    }

    // ----- input -----

    function onDown(e) {
      if (!e.isPrimary || e.button > 0) return;
      if (busy) { skip?.(); return; }
      if (run.state.over || !run.state.hand) return;
      if (e.target.closest('button, .strip')) return;
      hinted = true;
      const win = e.target.closest('.win');
      const moving = Boolean(anim);
      const far = Math.abs(goal * H - x) > 1.5 * H; // a flick still in flight, as opposed to a step settling
      anim?.stop();
      anim = null;
      drag = { id: e.pointerId, y0: e.clientY, x0: x, from: goal, zone: win === topWin ? -1 : win === botWin ? 1 : 0, win, moved: false, moving, far, tr: tracker() };
      drag.tr.add(e.clientX, e.clientY);
      win?.classList.add('press');
      try { root.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y0;
      if (!drag.moved) {
        if (Math.abs(dy) < 6) return;
        drag.moved = true;
        drag.y0 += Math.sign(dy) * 6; // the reel starts under the finger, with no jump
        drag.win?.classList.remove('press');
        root.classList.add('dragging');
      }
      drag.tr.add(e.clientX, e.clientY);
      let nx = drag.x0 - (e.clientY - drag.y0);
      const max = n * H;
      if (nx < 0) nx = -rubber(-nx, H); else if (nx > max) nx = max + rubber(nx - max, H);
      setX(nx);
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      d.win?.classList.remove('press');
      root.classList.remove('dragging');
      if (busy) return;
      if (!d.moved) {
        // A tap: on a flick in flight it stops the reel, on the band above it steps earlier, on the band below later.
        if (d.moving && d.far) settle(Math.round(x / H));
        else if (d.zone && e.type === 'pointerup') step(d.zone);
        else if (d.moving) settle(goal);
        return;
      }
      const v = e.type === 'pointerup' ? -d.tr.velocity().y : 0;
      let target = Math.round((x + project(v)) / H);
      const moved = x / H - d.from;
      // A short, deliberate drag is one step: the reel does not fall back into the gap it left.
      if (target === d.from && Math.abs(moved) > 0.2 && v * moved >= 0) target = d.from + Math.sign(moved);
      settle(target, v);
    }

    function stripGap(clientY) {
      const r = strip.getBoundingClientRect();
      return clamp(Math.round((clientY - r.top - y0) / pitch + 0.5), 0, n);
    }
    function onStripDown(e) {
      if (!e.isPrimary || e.button > 0 || busy || run.state.over || !run.state.hand) return;
      hinted = true;
      stripDrag = true;
      try { strip.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
      const g = stripGap(e.clientY);
      if (g !== goal) settle(g, 0, 0.3);
    }
    function onStripMove(e) {
      if (!stripDrag) return;
      const g = stripGap(e.clientY);
      if (g !== goal) settle(g, 0, 0.26);
    }
    function onStripUp() { stripDrag = false; }

    let wheelSum = 0;
    let wheelAt = 0;
    function onWheel(e) {
      if (run.state.over) return;
      e.preventDefault();
      if (busy || !run.state.hand) return;
      const now = performance.now();
      if (now - wheelAt > 260) wheelSum = 0;
      wheelSum += e.deltaY;
      if (Math.abs(wheelSum) < 30 || now - wheelAt < 110) return;
      hinted = true;
      step(Math.sign(wheelSum));
      wheelSum = 0;
      wheelAt = now;
    }

    // Lock answers the finger lifting on it. The browser drops the click of a tap that follows a
    // flick of the reel, and a placement must never be lost that way.
    let lockDown = null;
    function onLockDown(e) {
      lockDown = !busy && e.target.closest('.lock:not(.verdict)') ? e.pointerId : null;
    }
    function onLockUp(e) {
      if (lockDown === e.pointerId && e.target.closest('.lock:not(.verdict)')) lock();
      lockDown = null;
    }
    // Lock pressed from a keyboard or a screen reader. The click that follows a tap on Play again
    // can land on the new run's Lock, so that one is turned away.
    function onClick(e) {
      if (!justTapped() && e.target.closest('.lock')) lock();
    }
    function onEndTap(e) {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      if (btn.dataset.act === 'again') return begin();
      if (btn.dataset.act === 'share') {
        const text = shareText(run.state, lang);
        const done = () => { btn.textContent = t.copied; setTimeout(() => { if (btn.isConnected) btn.textContent = t.share; }, 1400); };
        if (navigator.share) navigator.share({ text }).catch(() => {});
        else if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done);
        else done();
      }
    }
    function onKey(e) {
      const s = run?.state;
      if (!s || busy || !s.hand) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        hinted = true;
        step(e.key === 'ArrowUp' ? -1 : 1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        lock();
      }
    }

    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onUp);
    strip.addEventListener('pointerdown', onStripDown);
    strip.addEventListener('pointermove', onStripMove);
    strip.addEventListener('pointerup', onStripUp);
    strip.addEventListener('pointercancel', onStripUp);
    root.addEventListener('wheel', onWheel, { passive: false });
    root.addEventListener('pointerdown', onLockDown);
    root.addEventListener('pointerup', onLockUp);
    onTap(endEl, onEndTap);
    root.addEventListener('click', onClick);
    window.addEventListener('keydown', onKey);
    const sizes = new ResizeObserver(measure);
    sizes.observe(root);

    measure();
    begin();

    return () => {
      alive = false;
      clearTimeout(hintTimer);
      cancelAnimationFrame(raf);
      anim?.stop();
      skip?.();
      sizes.disconnect();
      window.removeEventListener('keydown', onKey);
    };
  },
};
