import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PAGE_MOTION } from "./page-theme.ts";

/*
 * The site's motion is written once, in the stylesheet (globals.css,
 * "Motion"), and finds what it moves by its markup. These checks keep that
 * true: a page cannot be left without its title's arrival, a component cannot
 * bring an entrance of its own, and a rule cannot name a movement that does
 * not exist, which a browser would ignore without a word.
 */

const ROOT = join(import.meta.dirname, "..");
const css = readFileSync(join(ROOT, "src/styles/globals.css"), "utf8");

/** Every source file of the interface, with its text. */
function sources(folder) {
  return readdirSync(join(ROOT, folder)).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(join(ROOT, path)).isDirectory()) return sources(path);
    return /\.tsx$/.test(name) ? [[path, readFileSync(join(ROOT, path), "utf8")]] : [];
  });
}
const interface_ = [...sources("components"), ...sources("src/routes")];

test("every page's title drops in letter by letter, or is the subject that travels from a list", () => {
  const titles = interface_.flatMap(([path, text]) => [...text.matchAll(/<h1\b[^>]*>[\s\S]*?<\/h1>/g)].map((match) => [path, match[0]]));
  assert.ok(titles.length >= 10, "the pages' titles are found");
  for (const [path, title] of titles) {
    assert.ok(/<TitleLetters\b/.test(title) || /data-subject="title"/.test(title), `${path}: ${title.slice(0, 80)}`);
  }
});

test("no component brings an entrance of its own", () => {
  // Utilities of an animation package the site no longer has: they would do nothing, and what opens is moved by the stylesheet.
  const own = /(?<![\w-])(?:animate-in|animate-out|fade-in-\d+|fade-out-\d+|zoom-in-\d+|zoom-out-\d+|slide-in-from-[\w-]+|slide-out-to-[\w-]+)(?![\w-])/;
  for (const [path, text] of interface_) assert.ok(!own.test(text), `${path} uses ${text.match(own)?.[0]}`);
  assert.ok(!/tw-animate/.test(css) && !/tw-animate/.test(readFileSync(join(ROOT, "package.json"), "utf8")));
  // A tile's turn comes from its place among its siblings.
  for (const [path, text] of interface_) assert.ok(!/--fall-index/.test(text), `${path} passes a tile its index`);
});

test("what the site opens by itself is kept on the page while it leaves", () => {
  // The stylesheet moves these out by their `data-state`; only Radix, or <Leaves> for the site's own, holds a thing on the page until that has played.
  const opened = /(?<![\w-])(?:unfolds|compare-selection-dock)(?![\w-])|data-cookie-banner/;
  const kept = /<Leaves\b|\.Content\b/;
  const users = interface_.filter(([path, text]) => path !== "components/motion.tsx" && opened.test(text));
  assert.ok(users.length >= 4, "what opens is found");
  for (const [path, text] of users) assert.ok(kept.test(text), `${path} opens a thing nothing keeps while it leaves`);
});

/** The names a list of animations plays: what is neither a time, a curve nor a keyword. */
function played(value) {
  const words = value.replace(/\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "").split(/[\s,]+/).filter(Boolean);
  const other = /^(?:-?[\d.]+m?s|[\d.]+|linear|ease|ease-in|ease-out|ease-in-out|step-start|step-end|steps|cubic-bezier|calc|var|none|forwards|backwards|both|normal|reverse|alternate|alternate-reverse|infinite|running|paused)$/;
  return words.filter((word) => /^[a-z][\w-]*$/.test(word) && !other.test(word));
}

test("every movement the stylesheet names exists", () => {
  const known = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]));
  const lists = [...css.matchAll(/(?:^|[\s;{])(?:animation|animation-name|--(?:block|row|tile|badge)-in)\s*:\s*([^;}]+)[;}]/g)].map((match) => match[1]);
  assert.ok(lists.length > 30, "the stylesheet's animations are found");
  const names = new Set(lists.flatMap(played));
  for (const name of names) assert.ok(known.has(name), `no @keyframes ${name}`);
  // And none is written for nothing.
  for (const name of known) assert.ok(names.has(name), `@keyframes ${name} is played nowhere`);
});

test("no arrival rule has the browser restyle a whole block for one element added or one class changed", () => {
  const motion = css.slice(css.indexOf("/* ── Motion"), css.indexOf("/* ── Without motion")).replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(motion.length > 5000, "the stylesheet's motion is found");
  // A rule on a part of a class name is looked at again under every element whose classes change.
  assert.ok(!/\[class[*^$~|]=/.test(motion), "a rule reads a part of a class name");
  // A rule that begins with what a thing comes after is tried on every element against every sibling before it.
  assert.ok(!/~ \*\s*(?:[,{]|:not\()/.test(motion), "a rule begins with what a thing comes after");
  // `&:has(…) thing` hangs what stands in a block on what the block holds: every element added restyles the block.
  for (const { index } of motion.matchAll(/&:(?:has|not)\(/g)) {
    let at = motion.indexOf("(", index);
    // To the end of the compound: its brackets, then whatever is written against them.
    for (let depth = 0; at < motion.length; at++) {
      if (motion[at] === "(") depth++;
      else if (motion[at] === ")") depth--;
      else if (depth === 0 && /[\s,{]/.test(motion[at])) break;
    }
    const next = motion.slice(at).trimStart()[0];
    assert.ok(next === "{" || next === ",", `hung on what its block holds: ${motion.slice(index, index + 90)}`);
  }
});

test("a themed page has its own way of arriving, and no page moves under reduced motion", () => {
  for (const manner of new Set(Object.values(PAGE_MOTION))) {
    if (manner !== "fall") assert.ok(css.includes(`[data-page-motion="${manner}"] {`), manner);
  }
  const still = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce) {\n  *, *::before, *::after {"));
  assert.ok(still.length < css.length, "the stylesheet stills everything under reduced motion");
  // A delay alone would hold a thing back unseen.
  for (const rule of ["animation-duration: .01ms !important", "animation-delay: 0s !important", "transition-duration: .01ms !important"]) assert.ok(still.includes(rule), rule);
});
