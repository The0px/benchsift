import assert from "node:assert/strict";
import test from "node:test";
import { records } from "./record-motion.ts";
import { startTurntable } from "./turntable.ts";

class Control extends EventTarget {
  hidden = false;
  /** @type {Map<string, string>} */
  attributes = new Map();
  /** @param {string} name */
  hasAttribute(name) { return this.attributes.has(name); }
  /** @param {string} name */
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  /** @param {string} name @param {string} value */
  setAttribute(name, value) { this.attributes.set(name, value); }
  /** @param {string} name */
  removeAttribute(name) { this.attributes.delete(name); }
  /** @param {string} type */
  emit(type, fields = {}) { this.dispatchEvent(Object.assign(new Event(type), fields)); }
}

class Media extends Control {
  supportsAAC = false;
  dataset = { side: "b" };
  paused = true;
  plays = 0;
  /** @type {{code: number} | null} */
  error = null;
  get src() { return this.getAttribute("src") ?? ""; }
  set src(value) { this.setAttribute("src", value); }
  /** @param {string} type */
  canPlayType(type) {
    assert.equal(type, 'audio/mp4; codecs="mp4a.40.2"');
    return this.supportsAAC ? "probably" : "";
  }
  readyState = 0;
  currentTime = 0;
  play() { this.paused = false; this.plays++; return Promise.resolve(); }
  pause() { this.paused = true; this.emit("pause"); }
  load() { this.currentTime = 0; this.readyState = 0; }
  metadata() { this.readyState = 1; this.emit("loadedmetadata"); }
}

/** @typedef {ReturnType<typeof startTurntable>} Player */
/** @typedef {{ intersect: (visible: boolean) => void }} Artwork */

/** @param {Player} deck */
function attach(deck) {
  const art = /** @type {Artwork} */ ({});
  const counter = /** @type {HTMLSpanElement} */ ({});
  const dial = /** @type {Control & HTMLDivElement} */ (new Control());
  const canvas = /** @type {HTMLCanvasElement & {parentElement: Artwork}} */ ({ parentElement: art });
  const detach = deck.attach(canvas, counter, dial, () => {});
  return { art, counter, dial, detach };
}

// Synchronous with reduced motion. A stray request for an image, a canvas,
// or a frame would fail here. Restore the host before yielding to other tests.
/**
 * @param {(session: ReturnType<typeof attach> & {
 *   deck: Player, doc: Control & { documentElement: { lang: string } },
 *   media: Media, states: import("./turntable.ts").Playback[]
 * }) => void} testPlayback
 */
function withPlayer(testPlayback, supportsAAC = false) {
  const motion = Object.assign(new EventTarget(), { matches: true });
  const doc = Object.assign(new Control(), { documentElement: { lang: "en" } });
  const host = {
    document: doc,
    window: Object.assign(new EventTarget(), { matchMedia: () => motion }),
    IntersectionObserver: class {
      /** @param {(entries: { isIntersecting: boolean }[]) => void} notify */
      constructor(notify) { this.notify = notify; }
      /** @param {Artwork} node */
      observe(node) { node.intersect = isIntersecting => this.notify([{ isIntersecting }]); }
      disconnect() {}
    },
  };
  const names = Object.keys(host);
  const saved = names.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
  const media = new Media();
  /** @type {import("./turntable.ts").Playback[]} */
  const states = [];
  media.supportsAAC = supportsAAC;
  let deck;
  try {
    Object.assign(globalThis, host);
    deck = startTurntable(/** @type {Media & HTMLAudioElement} */ (media), state => states.push(state));
    testPlayback({ deck, doc, media, states, ...attach(deck) });
  } finally {
    deck?.stop();
    names.forEach((name, i) => {
      if (saved[i]) Object.defineProperty(globalThis, name, saved[i]);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
}

test("both sets of controls follow one clock, with no restart or stale bindings on navigation", () => {
  withPlayer(({ deck, media, counter, dial, art, detach }) => {
    art.intersect(true);
    deck.toggle();
    media.metadata();
    media.currentTime = 18.5;
    media.emit("timeupdate");
    const { dial: next, counter: badge, art: second, detach: close } = attach(deck);
    second.intersect(true);
    assert.equal(badge.textContent, "0:57");
    assert.equal(badge.textContent, counter.textContent);
    assert.equal(next.getAttribute("aria-valuenow"), dial.getAttribute("aria-valuenow"));
    assert.equal(next.hidden, false);
    next.emit("keydown", { key: "PageUp" });
    assert.equal(media.currentTime, 21);
    assert.equal(dial.getAttribute("aria-valuenow"), "21.00");
    assert.equal(media.plays, 1);
    art.intersect(false);
    detach();
    dial.emit("keydown", { key: " " });
    assert.equal(media.paused, false);
    deck.choose("a");
    media.currentTime = 0;
    media.metadata();
    assert.equal(media.plays, 2);
    assert.equal(badge.textContent, "1:01");
    assert.equal(counter.textContent, "0:54");
    assert.equal(dial.getAttribute("aria-valuenow"), "21.00");
    assert.equal(next.getAttribute("aria-valuenow"), "0.00");
    close();
  });
});

test("scrolling away and closing the last player keeps the record going until the listener pauses", () => {
  withPlayer(({ deck, media, art, detach }) => {
    art.intersect(true);
    deck.toggle();
    media.metadata();
    media.currentTime = 7.5;
    art.intersect(false);
    detach();
    assert.equal(media.paused, false);
    media.currentTime = 19;
    media.emit("timeupdate");
    const { dial, counter, detach: close } = attach(deck);
    assert.equal(counter.textContent, "0:56");
    assert.equal(dial.getAttribute("aria-valuenow"), "19.00");
    assert.equal(media.plays, 1);
    dial.emit("keydown", { key: " " });
    close();
    const { dial: another } = attach(deck);
    assert.equal(another.getAttribute("aria-valuenow"), "19.00");
    assert.equal(media.paused, true);
    assert.equal(media.plays, 1);
  });
});

test("native playback controls update the shared player and ignore stale events", () => {
  withPlayer(({ deck, media, states }) => {
    deck.toggle();
    media.metadata();
    media.pause();
    media.emit("playing");
    assert.equal(states.at(-1), "idle");
    media.play();
    media.emit("playing");
    media.emit("pause");
    assert.equal(states.at(-1), "playing");
    assert.equal(media.plays, 2);
  });
});

test("a failed track hides every dial and a retry restores them together", () => {
  withPlayer(({ deck, media, dial, states }) => {
    deck.toggle();
    media.metadata();
    const { dial: second } = attach(deck);
    media.error = { code: 2 };
    media.emit("error");
    media.pause();
    assert.equal(states.at(-1), "error");
    assert.ok(dial.hidden && second.hidden);
    deck.toggle();
    media.error = null;
    media.metadata();
    assert.equal(states.at(-1), "playing");
    assert.ok(!dial.hidden && !second.hidden);
    assert.equal(media.plays, 2);
  });
});

test("pausing before metadata preserves the film position and the next beat", () => {
  withPlayer(({ deck, media, dial, counter }) => {
    const cue = 3008 / 60;
    deck.cue(cue);
    assert.ok(!media.src && !media.plays);
    assert.equal(counter.textContent, "0:25");
    deck.toggle();
    deck.toggle();
    media.metadata();
    assert.ok(media.paused && !dial.hidden);
    assert.equal(media.plays, 1);
    assert.equal(media.currentTime, cue);
    dial.emit("keydown", { key: "ArrowRight" });
    assert.equal(media.currentTime, cue + 60 / records.b.bpm);
    assert.equal(dial.getAttribute("aria-valuenow"), "50.76");
  });
});

test("replacing or clearing a cue before the first byte never seeks the next side", () => {
  withPlayer(({ deck, media, counter }) => {
    deck.cue(7.5);
    deck.cue(0);
    assert.equal(counter.textContent, "1:15");
    deck.choose("a");
    deck.cue(4.95);
    assert.ok(media.paused && !media.src);
    deck.toggle();
    assert.equal(media.src, "/mascot/play/needle-and-wing.mp3");
    deck.choose("b");
    media.metadata();
    assert.ok(!media.paused && media.src.endsWith("/borrowed-light.mp3"));
    assert.equal(media.currentTime, 0);
    deck.toggle();
    deck.choose("a");
    assert.ok(media.paused && !media.src);
  });
});

test("an AAC player loads only the indexed track on Play and preserves a cold seek", () => {
  withPlayer(({ deck, media, dial }) => {
    deck.cue(37.5);
    assert.ok(!media.src && !media.plays);
    deck.toggle();
    assert.equal(media.src, "/mascot/play/borrowed-light.m4a");
    media.metadata();
    assert.equal(media.currentTime, 37.5);
    dial.emit("keydown", { key: "ArrowRight" });
    assert.equal(media.currentTime, 38.125);
    deck.choose("a");
    assert.equal(media.src, "/mascot/play/needle-and-wing.m4a");
    assert.equal(media.plays, 2);
  }, true);
});

test("the spoken position distinguishes beats inside one second and resets across sides", () => {
  withPlayer(({ deck, doc, media, dial }) => {
    doc.documentElement = { lang: "fr" };
    deck.choose("a");
    deck.toggle();
    media.metadata();
    assert.equal(dial.getAttribute("aria-valuetext"), "0,00 s / 61,2 s");
    dial.emit("keydown", { key: "ArrowRight" });
    assert.equal(dial.getAttribute("aria-valuetext"), "0,45 s / 61,2 s");
    dial.emit("keydown", { key: "Home" });
    doc.documentElement.lang = "en";
    deck.choose("b");
    media.metadata();
    assert.equal(dial.getAttribute("aria-valuetext"), "0.00 s / 75 s");
  });
});

test("reduced motion never starts a visual cue or asks for its images", () => {
  withPlayer(({ deck, media }) => {
    deck.playGesture();
    deck.choose("a");
    deck.playGesture();
    assert.ok(!media.src && !media.plays);
  });
});

test("hiding the page pauses the record and returning waits for a new gesture", () => {
  withPlayer(({ deck, doc, media, dial }) => {
    deck.toggle();
    media.metadata();
    media.currentTime = 6.25;
    doc.hidden = true;
    doc.emit("visibilitychange");
    doc.hidden = false;
    doc.emit("visibilitychange");
    assert.ok(media.paused);
    assert.equal(media.plays, 1);
    dial.emit("keydown", { key: " " });
    assert.equal(media.currentTime, 6.25);
    assert.equal(media.plays, 2);
    assert.ok(!media.paused);
  });
});
