import assert from "node:assert/strict";
import test from "node:test";
import { celebratedYear, readSeason, seasonAt, seasonCookie, untilNewYear } from "./season.ts";
import { brush, createPile, deposit, settle, volume } from "./season-snow-pile.ts";


const eve = new Date("2026-12-24T12:00:00Z");

test("Christmas gives way to New Year on December 31st, until January 6th", () => {
  for (const [day, season] of /** @type {const} */ ([["2026-11-30", null], ["2026-12-01", "christmas"], ["2026-12-30", "christmas"], ["2026-12-31", "newyear"], ["2027-01-06", "newyear"], ["2027-01-07", null]])) {
    assert.equal(seasonAt(new Date(`${day}T12:00:00Z`)), season, day);
  }
  assert.equal(celebratedYear(new Date(2026, 11, 31)), 2027);
  assert.equal(celebratedYear(new Date(2027, 0, 1)), 2027);
  assert.deepEqual(untilNewYear(new Date(2026, 11, 30, 22, 58, 30)), { days: 1, hours: 1, minutes: 1, seconds: 30 });
  assert.equal(untilNewYear(new Date(2027, 0, 1)), null);
});

test("the visitor may pick the other theme or none, never out of season", () => {
  assert.equal(readSeason(eve, undefined).active, "christmas");
  assert.equal(readSeason(eve, "newyear").active, "newyear");
  assert.equal(readSeason(eve, "off").active, null);
  assert.equal(readSeason(eve, "anything").active, "christmas");
  assert.deepEqual(readSeason(new Date("2026-06-01T12:00:00Z"), "newyear"), { today: null, active: null });
});

test("picking the theme of the day forgets the choice, so the next one can come", () => {
  assert.match(seasonCookie("christmas", "christmas"), /max-age=0/);
  assert.match(seasonCookie("newyear", "christmas"), /^benchsift_season=newyear;max-age=\d{6,}/);
  assert.match(seasonCookie(null, "christmas"), /^benchsift_season=off;/);
});

test("snow piles up, never above its cap, and lies thin at the rounded corners", () => {
  const pile = createPile(320, 1);
  for (let i = 0; i < 4000; i += 1) deposit(pile, (i * 37) % 320, 12);
  settle(pile);
  assert.ok(Math.max(...pile.heights) <= pile.cap);
  assert.ok(pile.heights[0] < pile.heights[Math.floor(pile.heights.length / 2)]);
});

test("the pointer digs where it passes and pushes the snow ahead of it", () => {
  const pile = createPile(320, 8);
  const before = pile.heights[40];
  const after = pile.heights[46];
  const thrown = brush(pile, 160, 3, 1);
  assert.ok(pile.heights[40] < before);
  assert.ok(pile.heights[46] >= after);
  assert.ok(thrown > 0);
  assert.ok(volume(pile) < volume(createPile(320, 8)));
});
