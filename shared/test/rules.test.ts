import assert from "node:assert/strict";
import { test } from "node:test";
import { fits, tooClose, trueGap, type Card, type Placed } from "../src/index.ts";

const text = { title: "t", marks: "m", clue: "c", fact: "f" };
const card = (year: number, margin = 0): Card => ({ id: `y${year}-${margin}`, category: "inv", year, margin, tier: 1, en: text, da: text });
const line = (...years: number[]): Placed[] => years.map((year) => ({ card: card(year), miss: false }));

test("a card fits only between the years round it", () => {
  const timeline = line(1800, 1900);
  assert.deepEqual([0, 1, 2].map((gap) => fits(timeline, gap, card(1850))), [false, true, false]);
  assert.deepEqual([0, 1, 2].map((gap) => fits(timeline, gap, card(-500))), [true, false, false]);
  assert.deepEqual([0, 1, 2].map((gap) => fits(timeline, gap, card(2000))), [false, false, true]);
});

test("the same year is right on either side", () => {
  assert.deepEqual([0, 1, 2, 3].map((gap) => fits(line(1800, 1989, 2000), gap, card(1989))), [false, true, true, false]);
});

test("a missed card goes to the nearest of the gaps it belongs in", () => {
  const timeline = line(1800, 1989, 2000);
  assert.equal(trueGap(timeline, card(1989), 0), 1);
  assert.equal(trueGap(timeline, card(1989), 3), 2);
  assert.equal(trueGap(timeline, card(1700), 3), 0);
});

test("only a circa date can be too close to another", () => {
  assert.equal(tooClose(card(1900), card(1900)), false);
  assert.equal(tooClose(card(-3500, 200), card(-3200, 100)), true);
  assert.equal(tooClose(card(-3500, 200), card(-3100, 100)), false);
  assert.equal(tooClose(card(1440, 10), card(1450)), true);
});
