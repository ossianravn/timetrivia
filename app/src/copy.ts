// The interface texts in English and Danish (PRD 8.6), and how a year is written.

import type { Card, Deck, Lang } from "@timetrivia/shared";

export interface Copy {
  decks: Record<Deck, string>;
  play: string;
  goOn: string;
  newRun: string;
  playAgain: string;
  home: string;
  best: string;
  newBest: string;
  placed: string;
  inRow: (n: number) => string;
  deckDone: string;
  hold: string;
  whole: string;
  chooseDeck: string;
  plant: string;
  earlier: string;
  later: string;
  between: (a: string, b: string) => string;
  place: string;
  leave: string;
  lives: (n: number) => string;
  right: string;
  wrong: string;
  settings: string;
  sound: string;
  vibration: string;
  movement: string;
  language: string;
  done: string;
  circa: string;
  bc: string;
}

export const COPY: Record<Lang, Copy> = {
  en: {
    decks: { all: "All mixed", inv: "Inventions", sci: "Science and space", his: "World history", art: "Art and culture", obj: "Everyday objects" },
    play: "Play",
    goOn: "Continue",
    newRun: "New run",
    playAgain: "Play again",
    home: "Home",
    best: "Best",
    newBest: "New best",
    placed: "placed right",
    inRow: (n) => `${n} in a row`,
    deckDone: "You placed the whole deck",
    hold: "Hold",
    whole: "Whole plant",
    chooseDeck: "Choose what to play",
    plant: "The timeline",
    earlier: "Earlier",
    later: "Later",
    between: (a, b) => `Between ${a}, and ${b}`,
    place: "Place it here",
    leave: "Leave the run",
    lives: (n) => `${n} ${n === 1 ? "life" : "lives"} left`,
    right: "Right",
    wrong: "Wrong",
    settings: "Settings",
    sound: "Sound",
    vibration: "Vibration",
    movement: "Movement",
    language: "Language",
    done: "Done",
    circa: "c.",
    bc: "BC",
  },
  da: {
    decks: { all: "Blandet", inv: "Opfindelser", sci: "Videnskab og rummet", his: "Verdenshistorie", art: "Kunst og kultur", obj: "Hverdagsting" },
    play: "Spil",
    goOn: "Fortsæt",
    newRun: "Ny runde",
    playAgain: "Spil igen",
    home: "Forside",
    best: "Bedste",
    newBest: "Ny rekord",
    placed: "lagt rigtigt",
    inRow: (n) => `${n} i træk`,
    deckDone: "Du lagde hele bunken",
    hold: "Hold nede",
    whole: "Hele planten",
    chooseDeck: "Vælg, hvad du vil spille",
    plant: "Tidslinjen",
    earlier: "Tidligere",
    later: "Senere",
    between: (a, b) => `Mellem ${a}, og ${b}`,
    place: "Læg det her",
    leave: "Forlad runden",
    lives: (n) => `${n} liv tilbage`,
    right: "Rigtigt",
    wrong: "Forkert",
    settings: "Indstillinger",
    sound: "Lyd",
    vibration: "Vibration",
    movement: "Bevægelse",
    language: "Sprog",
    done: "Færdig",
    circa: "ca.",
    bc: "f.Kr.",
  },
};

/** The parts of a year as shown: "c.", "2560", "BC". */
export const yearParts = (card: Card, lang: Lang) => ({
  circa: card.margin ? COPY[lang].circa : "",
  num: String(Math.abs(card.year)),
  era: card.year < 0 ? COPY[lang].bc : "",
});

/** A card in one line of text: "Telephone, 1876". */
export function cardLine(card: Card, lang: Lang) {
  const { circa, num, era } = yearParts(card, lang);
  return `${card[lang].title}, ${[circa, num, era].filter(Boolean).join(" ")}`;
}
