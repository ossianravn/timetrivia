// What is kept on this device: the settings, the best score and an unfinished run for each deck, and
// which cards were dealt lately. Without storage (a private window) everything lasts for the visit.

import { DECKS, resumeRun, type Deck, type Lang, type Run, type SavedRun } from "@timetrivia/shared";
import { CARDS } from "virtual:cards";

export interface Settings {
  lang: Lang;
  /** Off until it is first turned on (SET-1). */
  sound: boolean;
  vibration: boolean;
  movement: boolean;
  /** The deck chosen last (END-1). */
  deck: Deck;
}

const memory = new Map<string, unknown>();
function read<T>(key: string): T | undefined {
  if (memory.has(key)) return memory.get(key) as T;
  try { return JSON.parse(localStorage.getItem(`timetrivia.${key}`) ?? "null") ?? undefined; } catch { return undefined; }
}
function write(key: string, value: unknown) {
  memory.set(key, value);
  try { localStorage.setItem(`timetrivia.${key}`, JSON.stringify(value)); } catch { /* kept in memory */ }
}

export function readSettings(): Settings {
  const kept: Partial<Settings> = read("settings") ?? {};
  return {
    lang: kept.lang === "en" || kept.lang === "da" ? kept.lang : navigator.language.toLowerCase().startsWith("da") ? "da" : "en",
    sound: kept.sound ?? false,
    vibration: kept.vibration ?? true,
    movement: kept.movement ?? true,
    deck: kept.deck && DECKS.includes(kept.deck) ? kept.deck : "all",
  };
}
export const writeSettings = (settings: Settings) => write("settings", settings);

export const bestOf = (deck: Deck): number => Number(read(`best.${deck}`)) || 0;
export const setBest = (deck: Deck, score: number) => write(`best.${deck}`, score);

export const keepRun = (deck: Deck, run: SavedRun | null) => write(`run.${deck}`, run);
/** The run left unfinished in a deck, when at least one card has been placed in it. */
export function keptRun(deck: Deck): Run | null {
  const run = resumeRun(read<SavedRun>(`run.${deck}`), CARDS, recentCards());
  return run && run.state.placed > 0 ? run : null;
}

/** The cards dealt lately, newest last: up to half of the bank, so there is always a fresh one to deal. */
export const recentCards = (): ReadonlySet<string> => new Set(read<string[]>("recent") ?? []);
export function dealtNow(id: string) {
  const list = [...recentCards()].filter((other) => other !== id);
  write("recent", [...list, id].slice(-Math.floor(CARDS.length / 2)));
}
