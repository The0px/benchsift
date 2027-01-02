import assert from "node:assert/strict";
import { languages } from "./test-fixtures.ts";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { load } from "cheerio";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BenchSiftMascot } from "../components/benchsift-mascot.tsx";
import { HomeHero } from "../components/home-hero.tsx";
import { LanguageProvider, loadTranslations } from "./i18n.tsx";
import { callPose, gazeMoved, gesturePose, portraitSizes, selectionGesture } from "./kingfisher.ts";
import { createLocaleRewrite, localizedPath } from "./locale.ts";
import { callAttacks, recordPose } from "./record-motion.ts";
import { songStar } from "./record-light.ts";

test("the kingfisher salutes when the second model arrives and watches replacements", () => {
  assert.equal(selectionGesture(0, 1), "select");
  assert.equal(selectionGesture(1, 2), "compare");
  assert.equal(selectionGesture(2, 3), "select");
  assert.equal(selectionGesture(2, 2), "look");
  assert.equal(selectionGesture(3, 2), "remove");
  assert.equal(selectionGesture(4, 0), "remove");
  assert.ok(gesturePose("compare", 0.095).attention > 0.99);
  const salute = gesturePose("compare", 0.412);
  assert.ok(salute.blink > 0.95 && salute.wing < -0.12 && salute.crest > 0.85);
  for (const name of /** @type {const} */ (["look", "select", "compare", "remove", "copied"])) {
    for (const value of Object.values(gesturePose(name, 0.81))) assert.ok(value === 0);
  }
});

test("record playback drives matching head and wing poses at either tempo", () => {
  for (const beat of [0, 0.25, 1.5, 3.92, 12.75, 43.125]) {
    const fast = recordPose(beat * 60 / 120, 120);
    const slow = recordPose(beat * 60 / 96, 96);
    for (const key of /** @type {(keyof typeof fast)[]} */ (Object.keys(fast))) assert.ok(Math.abs(fast[key] - slow[key]) < 1e-10);
  }
  assert.ok(recordPose(1.96, 120).blink > 0.99);
  assert.ok(recordPose(2.04, 120).nod < 0);
  assert.deepEqual(recordPose(0, 120), recordPose(1, NaN));
});

test("tiny cursor changes accumulate until the bill or the iris travels half a pixel", () => {
  const rest = { x: 0, y: 0, turn: 0, tilt: 0 };
  assert.ok(!gazeMoved(rest, { ...rest, tilt: 0.03 }, 100));
  assert.ok(gazeMoved(rest, { ...rest, tilt: 0.07 }, 100));
  assert.ok(!gazeMoved(rest, { ...rest, x: 0.12 }, 100));
  assert.ok(gazeMoved(rest, { ...rest, x: 0.12 }, 200));
});

test("the three attacks of the recording each open the bill and the wing settles afterwards", () => {
  for (const onset of [0.105, 0.358, 0.765]) {
    assert.equal(callPose(onset - 0.055).jaw, 0);
    assert.ok(callPose(onset).jaw > 0.45);
  }
  for (let ms = 0; ms <= 2224; ms++) {
    const { jaw, blink, crest } = callPose(ms / 1000);
    assert.ok([jaw, blink, crest].every(value => value >= 0 && value <= 1));
  }
  assert.ok(callPose(0.879).wing < 0);
  assert.ok(callPose(1.235).blink > 0.95);
  assert.deepEqual(callPose(1.6), callPose(-1));
});

test("the three side B reply notes leave the moving bill and settle inside the perched portrait", () => {
  callAttacks.forEach((start, i) => {
    assert.equal(songStar(i, start, 21.5, 195.5), null);
    const first = songStar(i, start + 0.0001, 21.5, 195.5);
    assert.ok(first);
    assert.ok(Math.hypot(first.x - 21.5, first.y - 195.5) < 0.2);
    assert.deepEqual(songStar(i, 1.22, 14, 147), songStar(i, 1.22, 32, 99));
    for (let ms = 1; ms < 1550; ms++) {
      const star = songStar(i, ms / 1000, 21.5, 195.5);
      if (!star) continue;
      const { x, y, scale } = star;
      assert.ok(scale > 0 && scale * 28 <= Math.min(x, y) + 1e-8);
      assert.ok(x + scale * 28 < portraitSizes.perched && y + scale * 28 < portraitSizes.perched);
    }
    assert.equal(songStar(i, 1.55, 24, 152), null);
  });
});

test("each language serves an accessible control with just the still before the first gesture", async () => {
  for (const lang of languages) {
    const { about } = await loadTranslations(lang);
    for (const pose of /** @type {import("./kingfisher.ts").Portrait[]} */ (Object.keys(portraitSizes))) {
      const html = renderToStaticMarkup(createElement(LanguageProvider, {
        initialLang: lang, children: createElement(BenchSiftMascot, { pose }),
      }));
      assert.match(html, /<button type="button"/);
      assert.ok(html.includes(`aria-label="${about.hearMascot}"`));
      assert.ok(html.includes(`src="/mascot/kingfisher-${pose}.webp"`));
      assert.doesNotMatch(html, /-parts\.webp|\.mp3|<audio/);
    }
  }
});

test("Home gives the bird the only action next to the title, independently of the news", async () => {
  /** @type {import("./benchmark-hub.ts").BenchmarkNews} */
  const update = { href: "/benchmarks/lmarena", kind: "updated", date: "2026-12-29", leader: null };
  for (const lang of languages) {
    const { about } = await loadTranslations(lang);
    const router = createRouter({
      routeTree: createRootRoute(),
      history: createMemoryHistory({ initialEntries: [localizedPath("/", lang)] }),
      rewrite: createLocaleRewrite().rewrite,
    });
    await router.load();
    for (const benchmarkNews of [[], [update]]) {
      const html = renderToStaticMarkup(createElement(RouterContextProvider, {
        router,
        children: createElement(LanguageProvider, {
          initialLang: lang, children: createElement(HomeHero, { count: 1, latestModels: [], benchmarkNews }),
        }),
      }));
      const $ = load(html);
      assert.equal($("header a").length, benchmarkNews.length);
      assert.equal($("header button").length, 1);
      assert.equal($("header button").attr("aria-label"), about.hearMascot);
      assert.equal($("nav a").length, benchmarkNews.length);
      assert.doesNotMatch(html, /<audio|\.mp3|\.m4a|turntable-[^"]+\.webp/);
    }
  }
});

/** @param {string} name */
const asset = name => readFileSync(new URL(`../public/mascot/kingfisher-${name}`, import.meta.url));

/** @param {string} name */
function dimensions(name) {
  const image = asset(name + ".webp");
  assert.equal(image.toString("ascii", 8, 16), "WEBPVP8X");
  return [image.readUIntLE(24, 3) + 1, image.readUIntLE(27, 3) + 1];
}

test("all poses and moving parts fit their exported WebPs", () => {
  const maps = JSON.parse(asset("poses.json").toString("utf8"));
  const grids = { body: [1, 1], wing: [1, 1], head: [1, 1], eye: [7, 8], bill: [3, 3], crest: [2, 3] };
  for (const [pose, size] of Object.entries(portraitSizes)) {
    assert.deepEqual(dimensions(pose), [size, size]);
    const [width, height] = dimensions(pose + "-parts");
    for (const [name, [cols, rows]] of Object.entries(grids)) {
      const [x, y, w, h] = maps[pose][name];
      assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + cols * w <= width && y + rows * h <= height, pose + " " + name);
    }
  }
});
