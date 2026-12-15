// PROTOTYPE. The interface texts in English and Danish, and how a year is written.

export const TEXT = {
  en: {
    lock: 'Lock',
    hold: 'Hold',
    whole: 'Whole plant',
    earlier: 'Earlier',
    later: 'Later',
    here: 'Here',
    playAgain: 'Play again',
    placed: 'placed right',
    best: 'Best',
    newBest: 'New best',
    inRow: 'in a row',
    share: 'Share',
    copied: 'Copied',
    daily: 'Daily',
    endless: 'Endless',
    of: 'of',
    deckDone: 'You placed the whole deck',
    start: 'The beginning',
    end: 'Today',
    lives: 'lives left',
    close: 'End the run',
    bc: 'BC',
    circa: 'c.',
    cats: { inv: 'Inventions', sci: 'Science and space', his: 'World history', art: 'Art and culture', obj: 'Everyday objects', all: 'All mixed' },
  },
  da: {
    lock: 'Lås',
    hold: 'Hold',
    whole: 'Hele planten',
    earlier: 'Tidligere',
    later: 'Senere',
    here: 'Her',
    playAgain: 'Spil igen',
    placed: 'lagt rigtigt',
    best: 'Bedste',
    newBest: 'Ny rekord',
    inRow: 'i træk',
    share: 'Del',
    copied: 'Kopieret',
    daily: 'Dagens',
    endless: 'Uendelig',
    of: 'af',
    deckDone: 'Du lagde hele bunken',
    start: 'Begyndelsen',
    end: 'I dag',
    lives: 'liv tilbage',
    close: 'Slut runden',
    bc: 'f.Kr.',
    circa: 'ca.',
    cats: { inv: 'Opfindelser', sci: 'Videnskab og rummet', his: 'Verdenshistorie', art: 'Kunst og kultur', obj: 'Hverdagsting', all: 'Blandet' },
  },
};

/** The parts of a year as shown: { circa: 'c.' | '', num: '2560', era: 'BC' | '' }. */
export function yearParts(card, lang) {
  const t = TEXT[lang];
  return { circa: card.margin ? t.circa : '', num: String(Math.abs(card.year)), era: card.year < 0 ? t.bc : '' };
}

/** A year as one line of text: "c. 2560 BC", "1876". */
export function yearText(card, lang) {
  const p = yearParts(card, lang);
  return [p.circa, p.num, p.era].filter(Boolean).join(' ');
}

const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => escapes[c]);

/** The text a Daily result is shared as: the count and ten squares, no card and no year. */
export function shareText(state, lang, number = 14) {
  const squares = state.results.map((r) => (r === 'right' ? '🟩' : r === 'near' ? '🟨' : '🟥')).join('');
  return `TimeTrivia #${number}  ${state.score}/${state.results.length}\n${squares}`;
}
