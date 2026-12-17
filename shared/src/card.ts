/** A card (PRD 7.1) and the checks a script can make on one (PIPE-2). */

export const CATEGORIES = ["inv", "sci", "his", "art", "obj"] as const;
export type Category = (typeof CATEGORIES)[number];

/** What a run draws from: one category, or all of them mixed. */
export type Deck = Category | "all";
export const DECKS: readonly Deck[] = ["all", ...CATEGORIES];

export const LANGS = ["en", "da"] as const;
export type Lang = (typeof LANGS)[number];

export interface CardText {
  title: string;
  /** What the year marks: "patented", "opened" (CARD-2). */
  marks: string;
  clue: string;
  fact: string;
}

/** A card as it is played. */
export interface Card {
  id: string;
  category: Category;
  /** A whole number; negative for BC. */
  year: number;
  /** How many years a "circa" date may be off; 0 for an exact year. */
  margin: number;
  /** 1 well known, 2, 3 for those who know the field. */
  tier: 1 | 2 | 3;
  en: CardText;
  da: CardText;
}

/** A card as it is kept in the bank, content/cards.jsonl. */
export interface BankCard extends Card {
  factKey: string;
  source: string;
  status: "review" | "kept" | "dropped";
  imageUrl: string | null;
  imagePrompt: string | null;
}

/** Only what a run needs, so a source or a note never reaches the app. */
export const playable = ({ id, category, year, margin, tier, en, da }: BankCard): Card => ({ id, category, year, margin, tier, en, da });

/** A word longer than this does not fit beside the stem on a phone; a soft hyphen says where it may break. */
const LONGEST_WORD = 18;
const seen = (text: string) => text.replaceAll("\u00ad", "");

/** PRD 6.8. The longest a text may be, in characters; the fact is counted in words. */
export const LIMITS = { title: 40, marks: 24, clue: 110, factWords: 20 } as const;

/** What is wrong with a card, in plain words; empty when nothing is. */
export function checkCard(card: BankCard): string[] {
  const problems: string[] = [];
  const say = (text: string) => problems.push(text);
  if (!/^[a-z0-9-]+$/.test(card.id)) say("id has something other than a-z, 0-9 and -");
  if (!CATEGORIES.includes(card.category)) say(`unknown category ${card.category}`);
  if (!Number.isInteger(card.year) || card.year === 0) say("year is not a whole number, or is 0");
  if (!Number.isInteger(card.margin) || card.margin < 0) say("margin is not a whole number from 0");
  if (![1, 2, 3].includes(card.tier)) say("tier is not 1, 2 or 3");
  if (!/^https:\/\//.test(card.source)) say("source is not a link");
  if (!card.factKey) say("factKey is missing");
  for (const lang of LANGS) {
    const text = card[lang];
    if (!text) { say(`${lang} is missing`); continue; }
    for (const key of ["title", "marks", "clue", "fact"] as const) if (!text[key]?.trim()) say(`${lang}.${key} is empty`);
    for (const key of ["title", "marks", "clue"] as const) if (seen(text[key]).length > LIMITS[key]) say(`${lang}.${key} is ${seen(text[key]).length} characters, over ${LIMITS[key]}`);
    if (text.title.split(/[\s\u00ad-]/).some((part) => part.length > LONGEST_WORD)) say(`${lang}.title has a word over ${LONGEST_WORD} letters without a soft hyphen`);
    const words = text.fact.split(/\s+/).length;
    if (words > LIMITS.factWords) say(`${lang}.fact is ${words} words, over ${LIMITS.factWords}`);
    // CARD-4: the clue may not date the card.
    if (/\d/.test(text.clue)) say(`${lang}.clue has a digit`);
    // \p{L}, not \b: a word boundary does not see a word that starts with å.
    if (/(?<!\p{L})(centur(y|ies)|decades?|årti\p{L}*|århundred\p{L}*)(?!\p{L})/iu.test(text.clue)) say(`${lang}.clue names a century or a decade`);
  }
  return problems;
}
