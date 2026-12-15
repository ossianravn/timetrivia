// PROTOTYPE. Direction A, the rail. The timeline is a ruled vertical list, every boundary between
// two rows is a gap that can be tapped, and the card in hand is an ink-black card docked at the
// bottom. A tap shows the card in a gap as a slip; Lock in the dock commits it.

import { yearParts, esc, shareText } from '../shared/text.js';
import { reduced } from '../shared/spring.js';
import { onTap, justTapped } from '../shared/tap.js';

const yearHtml = (card, lang) => {
  const p = yearParts(card, lang);
  return `${p.circa ? `<small>${p.circa}</small> ` : ''}${p.num}${p.era ? ` <small class="era">${p.era}</small>` : ''}`;
};
const hasEra = (card) => card.year < 0 || Boolean(card.margin);
const mark = (d) => `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const TICK = mark('M5 12.5l4.5 4.5L19 7.5');
const CROSS = mark('M6.5 6.5l11 11M17.5 6.5l-11 11');

export default {
  name: 'The rail',
  // Paper and wood: soft, dry, low.
  voice: { wave: 'triangle', body: 'sine', cutoff: 3000, decay: 0.24 },
  theme: '#f3eee4',

  mount(ctx) {
    const { app, lang, t, opts, sound } = ctx;
    app.innerHTML = `
      <div class="rail-a">
        <header class="top"><div class="state"></div><div class="tally"></div></header>
        <div class="list" tabindex="-1"><ol class="tl"></ol></div>
        <section class="dock"><div class="card"></div></section>
      </div>`;
    const root = app.firstElementChild;
    const stateEl = root.querySelector('.state');
    const tallyEl = root.querySelector('.tally');
    const listEl = root.querySelector('.list');
    const tl = root.querySelector('.tl');
    const cardEl = root.querySelector('.card');

    let run = null;
    let busy = false; // a resolve is being shown
    let alive = true;
    let skip = null; // ends the current pause early
    let shown = null; // the hand card the dock shows
    let revealed = null; // the card whose year the dock shows, while its resolve plays
    let verdict = null; // 'right' or 'wrong' for that card: the Lock button becomes the answer

    // ----- drawing -----

    function drawTop(bump = false) {
      const s = run.state;
      if (s.mode === 'daily') {
        const cells = Array.from({ length: s.total }, (_, i) => `<i class="${s.results[i] || ''}"></i>`).join('');
        stateEl.innerHTML = `<div class="squares" aria-label="${s.results.length} ${t.of} ${s.total}">${cells}</div>`;
      } else {
        stateEl.innerHTML = `<div class="lives" aria-label="${s.lives} ${t.lives}">${[0, 1, 2].map((i) => `<i class="${i < s.lives ? '' : 'gone'}"></i>`).join('')}</div>`;
      }
      tallyEl.innerHTML = `${s.row >= 3 && !s.over ? `<small>${s.row} ${t.inRow}</small>` : ''}<b class="${bump ? 'bump' : ''}">${s.score}</b>`;
    }

    const rowHtml = (entry, i, just) => {
      const c = entry.card;
      const cls = ['row', entry.miss ? 'miss' : '', just === c.id ? `just ${entry.miss ? 'miss' : 'right'}` : ''].filter(Boolean).join(' ');
      return `<li class="${cls}" data-key="${c.id}" data-idx="${i}" data-cat="${c.cat}">
        <span class="y ${hasEra(c) ? 'era' : ''}">${yearHtml(c, lang)}</span><span class="dot"></span>
        <span class="what">${esc(c[lang].title)} <i>${esc(c[lang].marks)}</i></span></li>`;
    };
    const slipHtml = (card, enter) => `<li class="slip ${enter ? 'enter' : ''}" data-key="${card.id}" data-cat="${card.cat}">
        <span class="y"><span class="ybox"></span></span><span class="dot"></span>
        <span class="what">${esc(card[lang].title)} <i>${esc(card[lang].marks)}</i></span></li>`;

    /** The whole list: a gap, a row, a gap, a row … with the hand card's slip in the previewed gap. */
    function drawList({ just = null, enter = false } = {}) {
      const s = run.state;
      const n = s.timeline.length;
      // The first placement of a run has two named places and nothing to learn.
      const first = n === 1 && s.dealt === 1 && Boolean(s.hand);
      root.classList.toggle('dense', n >= 12);
      root.classList.toggle('over', s.over);
      const parts = [];
      for (let g = 0; g <= n; g++) {
        if (s.hand && s.preview === g) parts.push(slipHtml(s.hand, enter));
        else if (first) parts.push(`<li class="slot" data-gap="${g}"><span class="dot"></span><button data-gap="${g}">${g === 0 ? t.earlier : t.later}</button></li>`);
        else if (s.hand) parts.push(`<li class="gap" data-gap="${g}"><span></span></li>`);
        if (g < n) parts.push(rowHtml(s.timeline[g], g, just));
      }
      tl.innerHTML = parts.join('');
    }

    function drawDock({ deal = false } = {}) {
      const s = run.state;
      if (s.over) return drawEnd();
      const card = revealed || s.hand;
      if (!card) return;
      shown = card;
      const c = card[lang];
      const isOut = Boolean(revealed);
      cardEl.dataset.cat = card.cat;
      cardEl.innerHTML = `
        <div class="face ${deal ? 'in' : ''}">
          <div class="meta"><span class="cat"><i></i>${esc(t.cats[card.cat])}</span>
            <span class="year ${isOut ? 'set' : ''}">${isOut ? `<span>${yearHtml(card, lang)}</span>` : ''}</span></div>
          <h2>${esc(c.title)}</h2>
          <p class="marks">${esc(c.marks)}</p>
          <p class="clue ${isOut ? 'fact' : ''}">${esc(isOut ? c.fact : c.clue)}</p>
          ${isOut
            ? `<button class="lock verdict ${verdict}">${verdict === 'right' ? TICK : CROSS}</button>`
            : `<button class="lock" ${s.preview === null ? 'disabled' : ''}>${t.lock}</button>`}
        </div>`;
    }

    function drawEnd() {
      const s = run.state;
      delete cardEl.dataset.cat;
      const daily = s.mode === 'daily';
      const cells = daily ? `<div class="squares">${s.results.map((r) => `<i class="${r}"></i>`).join('')}</div>` : '';
      const sub = daily ? '' : s.deckDone ? t.deckDone : s.newBest ? `<em>${t.newBest}</em>` : `${t.best} ${s.best}`;
      cardEl.innerHTML = `
        <div class="end">
          <div class="big"><b>0</b><span>${daily ? `${t.of} ${s.results.length}` : t.placed}</span></div>
          ${cells}
          ${sub ? `<div class="sub">${sub}</div>` : ''}
          <div class="acts">${daily ? `<button class="second" data-act="share">${t.share}</button>` : ''}<button data-act="again">${t.playAgain}</button></div>
        </div>`;
      // The score counts up to its number.
      const big = cardEl.querySelector('.big b');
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

    // ----- movement: every keyed element moves from where it was to where it now is -----

    const snapshot = () => new Map([...tl.querySelectorAll('[data-key]')].map((el) => [el.dataset.key, el.getBoundingClientRect()]));
    function play(before, { duration = 240, travel = null, travelDuration = duration } = {}) {
      let longest = 0;
      tl.querySelectorAll('[data-key]').forEach((el) => {
        const a = before.get(el.dataset.key);
        if (!a) return;
        const dy = a.top - el.getBoundingClientRect().top;
        if (Math.abs(dy) < 1) return;
        const isTravel = el.dataset.key === travel;
        const d = isTravel ? travelDuration : duration;
        longest = Math.max(longest, d);
        if (isTravel) el.classList.add('travel');
        const frames = reduced() ? [{ opacity: 0.2 }, { opacity: 1 }] : [{ transform: `translateY(${dy}px)` }, { transform: 'none' }];
        el.animate(frames, { duration: reduced() ? 160 : d, easing: isTravel ? 'cubic-bezier(0.5, 0, 0.2, 1)' : 'cubic-bezier(0.2, 0.9, 0.25, 1)' })
          .finished.then(() => el.classList.remove('travel'), () => {});
      });
      return longest;
    }

    const pause = (ms) => new Promise((resolve) => {
      const id = setTimeout(done, reduced() ? Math.min(ms, 250) : ms);
      function done() { clearTimeout(id); skip = null; resolve(); }
      skip = done;
    });

    // ----- playing -----

    function choose(gap) {
      const s = run.state;
      if (busy || !s.hand || s.over) return;
      if (gap === s.preview) return;
      const hadSlip = s.preview !== null;
      const before = snapshot();
      run.preview(gap);
      drawList({ enter: !hadSlip });
      play(before, { duration: 220 });
      cardEl.querySelector('.lock')?.removeAttribute('disabled');
      // Keep the slip in view when it opens at the edge of the list's window.
      tl.querySelector('.slip')?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    }

    async function lock() {
      const s = run.state;
      if (busy || !s.hand || s.preview === null) return;
      busy = true;
      root.classList.add('busy');
      const card = s.hand;
      const before = snapshot();
      const out = run.lock();
      revealed = card;
      verdict = out.right ? 'right' : 'wrong';
      drawDock(); // the year sets itself into the place kept for it, and the fact takes the clue's place
      if (out.right) {
        drawList({ just: card.id });
        play(before, { duration: 200 });
        drawTop(true);
        await pause(1150);
      } else {
        // The slip is marked where it was put, with its year showing, before it leaves.
        const slip = tl.querySelector('.slip');
        if (slip) {
          slip.classList.add('wrong');
          slip.querySelector('.y').innerHTML = yearHtml(card, lang);
          slip.querySelector('.y').classList.toggle('era', hasEra(card));
        }
        drawTop();
        await pause(720);
        if (!alive) return;
        const from = snapshot();
        drawList({ just: card.id });
        const row = tl.querySelector('.row.just');
        // The view follows the card: the list is moved to where the card belongs, and everything travels there.
        const top = row.offsetTop - (listEl.clientHeight - row.offsetHeight) / 2;
        listEl.scrollTop = Math.max(0, Math.min(listEl.scrollHeight - listEl.clientHeight, top));
        const a = from.get(card.id);
        const distance = a ? Math.abs(a.top - row.getBoundingClientRect().top) : 0;
        const travelDuration = Math.min(1100, 420 + distance * 0.9);
        const took = play(from, { duration: Math.min(travelDuration, 520), travel: card.id, travelDuration });
        await pause(Math.max(took, 200));
        sound.play('land');
        await pause(900);
      }
      if (!alive) return;
      revealed = null;
      busy = false;
      root.classList.remove('busy');
      run.next();
    }

    function begin() {
      run = ctx.newRun();
      busy = false;
      revealed = null;
      root.classList.remove('busy', 'over');
      run.on((e) => {
        if (!alive) return;
        if (e.type === 'deal') { drawDock({ deal: true }); drawList(); drawTop(); }
        if (e.type === 'over') { drawTop(); drawList(); drawDock(); }
      });
      drawTop();
      drawList();
      cardEl.innerHTML = '';
      // On a long timeline, start in the middle of it.
      listEl.scrollTop = (listEl.scrollHeight - listEl.clientHeight) / 2;
      run.start();
    }

    // ----- input -----

    // A tap on the list chooses the nearest boundary. A scroll is never a tap, so it never chooses.
    // A finger that lands while the list still runs after a flick stops it, and chooses nothing.
    let scrolledAt = 0;
    const still = () => performance.now() - scrolledAt > 80;
    function onListTap(e) {
      const s = run.state;
      if (busy || !s.hand) return;
      const named = e.target.closest('[data-gap]');
      if (named) return choose(Number(named.dataset.gap));
      if (e.target.closest('.slip')) return;
      const rows = [...tl.querySelectorAll('.row')];
      if (!rows.length) return;
      const row = e.target.closest('.row');
      if (row) {
        const r = row.getBoundingClientRect();
        return choose(Number(row.dataset.idx) + (e.clientY > r.top + r.height / 2 ? 1 : 0));
      }
      // Above the first row or below the last.
      const firstRect = rows[0].getBoundingClientRect();
      choose(e.clientY < firstRect.top ? 0 : s.timeline.length);
    }
    // Lock pressed from a keyboard or a screen reader; a finger is answered by onCardUp.
    function onCardClick(e) {
      if (!justTapped() && e.target.closest('.lock:not(.verdict)')) lock();
    }
    function onEndTap(e) {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      if (btn.dataset.act === 'again') return begin();
      if (btn.dataset.act === 'share') {
        const text = shareText(run.state, lang);
        const done = () => { btn.textContent = t.copied; setTimeout(() => { if (btn.isConnected) btn.textContent = t.share; }, 1400); };
        if (navigator.share) navigator.share({ text }).catch(() => {});
        else navigator.clipboard?.writeText(text).then(done, done);
      }
    }
    // Lock answers the finger lifting on it. The browser drops the click of a tap that comes just
    // after a flick of the list, and a placement must never be lost that way.
    let armed = false;
    function onCardDown(e) {
      armed = Boolean(e.target.closest('.lock:not(.verdict):not(:disabled)'));
    }
    function onCardUp(e) {
      if (armed && e.target.closest('.lock:not(.verdict)')) lock();
      armed = false;
    }
    // A tap during a resolve skips to its end.
    function onDown() {
      if (busy && skip) skip();
    }
    function onKey(e) {
      const s = run?.state;
      if (!s || busy || !s.hand) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const d = e.key === 'ArrowUp' ? -1 : 1;
        choose(s.preview === null ? (d < 0 ? 0 : s.timeline.length) : Math.max(0, Math.min(s.timeline.length, s.preview + d)));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        lock();
      }
    }

    onTap(listEl, onListTap, still);
    listEl.addEventListener('scroll', () => { scrolledAt = performance.now(); }, { passive: true });
    onTap(cardEl, onEndTap);
    cardEl.addEventListener('click', onCardClick);
    cardEl.addEventListener('pointerdown', onCardDown);
    cardEl.addEventListener('pointerup', onCardUp);
    root.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    begin();

    return () => {
      alive = false;
      skip?.();
      window.removeEventListener('keydown', onKey);
    };
  },
};
