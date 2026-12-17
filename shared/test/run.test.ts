import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkCard, createRun, DECKS, LIVES, playable, resumeRun, tooClose, trueGap, fits, type BankCard, type Run } from "../src/index.ts";

const bank = readFileSync(new URL("../../content/cards.jsonl", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line) as BankCard);
const cards = bank.map(playable);

/** Plays a run to its end. `wrong` says whether to miss the nth card, where a wrong gap exists. */
function playOut(run: Run, wrong: (n: number) => boolean = () => false, check: () => void = () => {}): string[] {
  const dealt: string[] = [];
  for (let n = 0; ; n++) {
    const card = run.deal();
    if (!card) return dealt;
    dealt.push(card.id);
    const { timeline } = run.state;
    const gaps = timeline.map((_, i) => i).concat(timeline.length);
    const miss = wrong(n) ? gaps.find((g) => !fits(timeline, g, card)) : undefined;
    run.place(miss ?? trueGap(timeline, card));
    check();
  }
}

test("every card in the bank passes the checks, and none is there twice", () => {
  const problems = bank.flatMap((card) => checkCard(card).map((problem) => `${card.id}: ${problem}`));
  assert.deepEqual(problems, []);
  for (const key of ["id", "factKey"] as const) assert.equal(new Set(bank.map((card) => card[key])).size, bank.length, `a ${key} is repeated`);
});

test("a clue that names a decade or a century is caught in both languages", () => {
  const withClue = (lang: "en" | "da", clue: string): BankCard => ({ ...bank[0]!, [lang]: { ...bank[0]![lang], clue } });
  for (const clue of ["It was built in the last century.", "Decades of work went into it."]) assert.equal(checkCard(withClue("en", clue)).length, 1, clue);
  for (const clue of ["Det skete for et årti siden.", "Den blev bygget i det forrige århundrede.", "Den var årtier undervejs."]) assert.equal(checkCard(withClue("da", clue)).length, 1, clue);
  assert.deepEqual(checkCard(withClue("da", "En sygdom havde dræbt i årtusinder.")), []);
});

test("the same seed gives the same cards, whatever the player does", () => {
  for (const deck of DECKS) {
    const right = playOut(createRun({ cards, deck, seed: 7 }));
    const missed = playOut(createRun({ cards, deck, seed: 7 }), (n) => n % 2 === 1);
    assert.deepEqual(missed, right.slice(0, missed.length));
  }
  assert.notDeepEqual(playOut(createRun({ cards, deck: "all", seed: 7 })), playOut(createRun({ cards, deck: "all", seed: 8 })));
});

test("the timeline stays in order and no two cards on it can be argued over", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const run = createRun({ cards, deck: DECKS[seed % DECKS.length]!, seed });
    playOut(run, (n) => (n + seed) % 5 === 0, () => {
      const line = run.state.timeline;
      line.forEach((p, i) => {
        const before = line[i - 1];
        assert.ok(!before || before.card.year <= p.card.year);
        for (const q of line.slice(0, i)) assert.ok(!tooClose(p.card, q.card));
      });
    });
    assert.equal(run.state.over, true);
  }
});

test("the third miss ends the run, and the score is every card placed right", () => {
  const run = createRun({ cards, deck: "all", seed: 3 });
  playOut(run, (n) => [4, 6, 9].includes(n));
  const { lives, score, deckDone, timeline } = run.state;
  assert.deepEqual({ lives, score, deckDone }, { lives: 0, score: 7, deckDone: false });
  assert.equal(timeline.filter((p) => p.miss).length, LIVES);
  assert.equal(run.deal(), null);
});

test("placing every card finishes the deck", () => {
  // No two everyday objects are too close to share a timeline, so the whole deck is dealt: one card to start and the rest to place.
  const deck = cards.filter((card) => card.category === "obj");
  assert.ok(deck.every((a) => deck.every((b) => a === b || !tooClose(a, b))));
  const run = createRun({ cards, deck: "obj", seed: 1 });
  playOut(run);
  assert.deepEqual([run.state.over, run.state.deckDone, run.state.lives, run.state.score], [true, true, LIVES, deck.length - 1]);
});

test("a run starts with well-known cards", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const run = createRun({ cards, deck: "all", seed });
    assert.equal(run.state.timeline[0]!.card.margin, 0);
    const first = playOut(run).slice(0, 3).map((id) => cards.find((card) => card.id === id)!.tier);
    assert.deepEqual(first, [1, 1, 1]);
  }
});

test("cards dealt lately wait until the fresh ones are used", () => {
  const recent = new Set(cards.filter((card) => card.tier === 1).slice(0, 8).map((card) => card.id));
  for (let seed = 1; seed <= 100; seed++) {
    const dealt = playOut(createRun({ cards, deck: "all", seed, recent })).slice(0, 3);
    assert.ok(dealt.every((id) => !recent.has(id)));
  }
});

test("a run put away comes back as it was and goes on the same way", () => {
  const whole = playOut(createRun({ cards, deck: "all", seed: 11 }));
  for (const inHand of [true, false]) {
    const run = createRun({ cards, deck: "all", seed: 11 });
    for (let n = 0; n < 6; n++) run.place(trueGap(run.state.timeline, run.deal()!));
    if (inHand) run.deal();
    const back = resumeRun(JSON.parse(JSON.stringify(run.save())), cards);
    assert.ok(back);
    assert.deepEqual(back.state, run.state);
    assert.deepEqual(playOut(back), whole.slice(6));
  }
});

test("a run that cannot be taken up is let go", () => {
  const run = createRun({ cards, deck: "all", seed: 11 });
  run.place(trueGap(run.state.timeline, run.deal()!));
  const saved = run.save();
  const gone = saved.timeline[0]![0];
  assert.equal(resumeRun(saved, cards.filter((card) => card.id !== gone)), null);
  assert.equal(resumeRun({ ...saved, lives: 0 }, cards), null);
  assert.equal(resumeRun(null, cards), null);
  assert.equal(resumeRun({} as never, cards), null);
});
