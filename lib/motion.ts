/*
 * When things on the page move. How each one moves is written once, in CSS
 * (globals.css, "Motion"): nothing is animated here that the stylesheet can
 * animate. This module only decides when:
 * - what would arrive unseen is held still until it comes into view, then let
 *   go, a few at a time;
 * - a list is dealt once: rows that enter or move later are not dealt again;
 * - rows that change rank travel to their new place instead of jumping;
 * - content that was just replaced dims for an instant;
 * - a model picked for comparison goes to where the selection is kept;
 * - a change of the level of detail is carried out by a paw (lib/motion-detail.ts);
 * - going from a list to the page of one of its items, and back, the item's
 *   logo and name travel to where the page shows them.
 *
 * What arrives is not listed here: it is whatever the stylesheet is bringing
 * in, read from the page's own animations, so a rule added there is held and
 * let go like the others. Everything but the last works through the Web
 * Animations API alone. No style, class or attribute of the page is written:
 * a part of the page React has not hydrated yet is never touched, and nothing
 * is left behind once a thing has arrived. Under reduced motion the
 * stylesheet animates nothing, and neither does this.
 */

import { splitLocale } from "@/lib/locale";

/** Things whose parts arrive together: a title's letters, a counter's wheels, a chart's lines and points. */
const UNITS = ".title-letters, .odometer, .tradeoff-chart";
/** The 3D scenes move by themselves (components/diorama). */
const APART = ".diorama";
/** Lists the stylesheet deals row by row. */
const DEALT = "tbody, ol, ul, dl";
/** Seen once its top is this far into the screen, as a share of the screen's height. */
const SEEN_FROM = 0.94;
/** A bar pinned to the bottom of the screen (a phone's tabs): the screen ends where it begins. */
const BAR = "[data-mobile-tabs]";
/** Milliseconds between two things let go together, and how many wait their turn at most. */
const GAP = 60;
const QUEUE = 6;

/** A row of a ranking: of a table, of the ranked list, or a card of the grid. */
const ROWS = "tbody > tr, ol > li, .model-grid-item";
/** Lists whose children are those rows. */
const LISTS = "tbody, ol, :has(> .model-grid-item)";
/** How long a note of where the rows stand stays good, in milliseconds, and how many rows are followed at most. */
const FRESH = 700;
const MOST = 160;
/** The shadow under a row while it is lifted over the others. */
const LIFTED = "0 14px 28px -14px rgb(0 0 0 / 0.38)";

export const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The stylesheet's animations of an element and of everything in it, those that end. */
function arrivals(element: Element): CSSAnimation[] {
  return element.getAnimations({ subtree: true }).filter((animation): animation is CSSAnimation => {
    if (!(animation instanceof CSSAnimation) || !(animation.effect instanceof KeyframeEffect)) return false;
    return animation.effect.getTiming().iterations !== Infinity && !animation.effect.target?.closest(APART);
  });
}

/**
 * What the stylesheet is bringing in under `scope`: each thing with the
 * animations of everything in it. What stands inside something that arrives,
 * arrives with it.
 */
function arriving(scope: Element): Map<Element, CSSAnimation[]> {
  const found = arrivals(scope).map((animation) => {
    const target = (animation.effect as KeyframeEffect).target as Element;
    return [target.closest(UNITS) ?? target, animation] as const;
  });
  const holders = new Set(found.map(([holder]) => holder));
  const things = new Map<Element, CSSAnimation[]>();
  for (const [holder, animation] of found) {
    let outer = holder;
    for (let up = holder.parentElement; up && scope.contains(up); up = up.parentElement) if (holders.has(up)) outer = up;
    const list = things.get(outer);
    if (list) list.push(animation);
    else things.set(outer, [animation]);
  }
  return things;
}

/** How many changes of the level of detail are under way (lib/motion-detail.ts). */
let changing = 0;
/** While the level of detail changes, that change is the movement: nothing the page adds arrives by itself. */
export function changeBegins(): void { changing += 1; }
export function changeEnds(): void { changing = Math.max(0, changing - 1); }

/** What is arriving under `scope` is there at once; what is held until seen stays held. */
export function settle(scope: Element): void {
  for (const animation of arrivals(scope)) if (animation.playState !== "paused") animation.cancel();
}

const delayOf = (animation: Animation) => Number(animation.effect?.getTiming().delay ?? 0);

/** An arrival that is over leaves nothing on its element: no layer, no stacking order of its own. */
function tidy(animation: Animation): void {
  animation.finished.then(() => animation.cancel(), () => undefined);
}

/**
 * Holds what is off screen in `root` until it is seen, now and as the page
 * changes. Returns what stops it.
 */
function awaitSight(root: HTMLElement): () => void {
  const known = new WeakSet<Element>();
  /** What is held until it is seen. */
  const waiting = new Set<Element>();
  /** Lists that have had their rows: the stylesheet goes by a row's place, so one that moves up would be dealt again. */
  const dealt = new WeakSet<Element>();
  const deal = (scope: Element) => {
    if (scope.matches(DEALT) && scope.childElementCount) dealt.add(scope);
    for (const list of scope.querySelectorAll(DEALT)) if (list.childElementCount) dealt.add(list);
  };
  const bar = document.querySelector<HTMLElement>(BAR);
  /** How far down the screen a thing's top is seen from, in pixels: behind the bar, it would arrive unseen. */
  const line = () => (window.innerHeight - (bar?.getClientRects().length ? bar.offsetHeight : 0)) * SEEN_FROM;
  const seen = new IntersectionObserver((entries) => {
    const arriving = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
    arriving.forEach((entry, order) => {
      seen.unobserve(entry.target);
      waiting.delete(entry.target);
      const list = arrivals(entry.target);
      // What a thing does after it has started keeps its timing; when it starts is its turn among those seen with it.
      const first = Math.min(...list.map(delayOf));
      for (const animation of list) {
        animation.effect?.updateTiming({ delay: delayOf(animation) - first + Math.min(order, QUEUE) * GAP });
        animation.currentTime = 0;
        animation.play();
        tidy(animation);
      }
    });
  }, { rootMargin: `0px 0px -${Math.round(window.innerHeight - line())}px 0px` });

  /** Holds what arrives out of sight under `scope`; returns the animations of what arrives in sight. */
  const look = (scope: Element): CSSAnimation[] => {
    const here: CSSAnimation[] = [];
    for (const [thing, list] of arriving(scope)) {
      if (known.has(thing)) continue;
      known.add(thing);
      const box = thing.getBoundingClientRect();
      const away = box.width + box.height > 0 && (box.top > line() || box.bottom < 0);
      if (!away) {
        here.push(...list);
        continue;
      }
      for (const animation of list) {
        animation.pause();
        animation.currentTime = 0;
      }
      waiting.add(thing);
      seen.observe(thing);
    }
    return here;
  };
  /**
   * Lets go what arrives in sight. The stylesheet times things for the page's
   * arrival: what the page adds `late` starts now, in the same order.
   */
  const letGo = (list: CSSAnimation[], late: boolean) => {
    const first = late && list.length ? Math.min(...list.map(delayOf)) : 0;
    for (const animation of list) {
      if (first > 0) animation.effect?.updateTiming({ delay: delayOf(animation) - first });
      tidy(animation);
    }
  };

  letGo(look(root), false);
  deal(root);
  // What the page adds or takes away later: more rows, another ranking, a panel that opens.
  let added: Element[] = [];
  let changed: Element[] = [];
  let pending = false;
  const grown = new MutationObserver((changes) => {
    for (const change of changes) {
      for (const node of change.addedNodes) if (node instanceof Element) added.push(node);
      if (change.target instanceof Element && change.target.matches(DEALT)) changed.push(change.target);
    }
    if (pending) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      const [nodes, lists] = [added, new Set(changed)];
      [added, changed] = [[], []];
      // What the page took away is no longer waited for.
      for (const thing of waiting) {
        if (thing.isConnected) continue;
        seen.unobserve(thing);
        waiting.delete(thing);
      }
      for (const list of lists) {
        if (!list.isConnected || !dealt.has(list)) continue;
        // Before the next picture: the rows this change would deal again are simply there.
        for (const row of list.children) for (const animation of row.getAnimations()) if (animation instanceof CSSAnimation) animation.cancel();
      }
      const late: CSSAnimation[] = [];
      for (const node of nodes) {
        if (!node.isConnected) continue;
        const list = node.parentElement;
        // While the page changes its level of detail, the change is the movement: what it adds is simply there.
        if (changing) settle(node);
        else if (!list || !dealt.has(list)) late.push(...look(node));
        deal(node);
      }
      letGo(late, true);
      for (const list of lists) if (list.isConnected) deal(list);
    });
  });
  grown.observe(root, { childList: true, subtree: true });
  return () => {
    seen.disconnect();
    grown.disconnect();
    waiting.clear();
  };
}

/** A curve of the stylesheet, by the name of its custom property. */
export function curve(name: string, otherwise: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || otherwise;
}

/**
 * Rows that change rank travel to it. Sorting a table, switching the ranking
 * or filtering a list moves the same rows to new places in their list; each
 * one goes there from where it was, and one that climbs is lifted over those
 * it passes. The rows are found by their markup, so a new table needs nothing.
 *
 * Where each row stands in its list is noted when the visitor presses a key or
 * a button, just before the page reacts; if the rows of a list are then put in
 * another order, they are played from that note. A change that comes from
 * elsewhere (data arriving, a navigation) has no note and is simply shown.
 * Rows that appear fade in.
 */
function followRows(root: HTMLElement): () => void {
  type Place = readonly [x: number, y: number];
  let noted: { places: Map<Element, Place>; at: number } | null = null;
  let frame = 0;
  // Only the rows on screen or a screen away: the others would move unseen. A row's place is counted from its list, which may itself have moved.
  const near = () => {
    const rows: Array<[Element, Place]> = [];
    const lists = new Map<Element, DOMRect>();
    for (const row of root.querySelectorAll(ROWS)) {
      const box = row.getBoundingClientRect();
      if (box.bottom < -window.innerHeight || box.top > window.innerHeight * 2) continue;
      const list = row.parentElement ?? root;
      const origin = lists.get(list) ?? list.getBoundingClientRect();
      lists.set(list, origin);
      rows.push([row, [box.left - origin.left, box.top - origin.top]]);
      if (rows.length === MOST) break;
    }
    return rows;
  };
  const note = (event: Event) => {
    if (still() || !(event.target instanceof Element) || !root.contains(event.target)) return;
    const rows = near();
    noted = rows.length > 1 ? { places: new Map(rows), at: performance.now() } : null;
  };
  const play = () => {
    frame = 0;
    const from = noted;
    noted = null;
    if (!from || performance.now() - from.at > FRESH) return;
    const rows = near();
    if (rows.filter(([row]) => from.places.has(row)).length < 2) return;
    const easing = curve("--ease-out", "ease-out");
    const ground = curve("--card", "Canvas");
    let moved = 0;
    for (const [row, [left, top]] of rows) {
      const before = from.places.get(row);
      if (!before) {
        row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
        continue;
      }
      const [x, y] = [before[0] - left, before[1] - top];
      const far = Math.hypot(x, y);
      if (far < 1) continue;
      // The further a row goes the longer it takes, and each sets off a moment after the one above it.
      const timing = { duration: Math.min(320 + far * 0.45, 640), delay: Math.min(moved++ * 12, 96), fill: "backwards" as const };
      row.animate([{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], { ...timing, easing });
      // A row that climbs passes over the others, on a ground of its own and with a shadow under it while it is up.
      if (y > 0) {
        const up = { position: "relative", zIndex: 1, backgroundColor: ground };
        row.animate([
          { ...up, boxShadow: "0 0 0 0 rgb(0 0 0 / 0)" },
          { ...up, boxShadow: LIFTED, offset: 0.25 },
          { ...up, boxShadow: LIFTED, offset: 0.6 },
          { ...up, boxShadow: "0 0 0 0 rgb(0 0 0 / 0)" },
        ], timing);
      }
    }
  };
  const reordered = new MutationObserver((changes) => {
    if (!noted || frame) return;
    if (changes.some((change) => change.target instanceof Element && change.target.matches(LISTS))) frame = requestAnimationFrame(play);
  });
  reordered.observe(root, { childList: true, subtree: true });
  document.addEventListener("pointerdown", note, { capture: true, passive: true });
  document.addEventListener("keydown", note, { capture: true, passive: true });
  return () => {
    cancelAnimationFrame(frame);
    reordered.disconnect();
    document.removeEventListener("pointerdown", note, { capture: true });
    document.removeEventListener("keydown", note, { capture: true });
  };
}

/** The button that picks a model for comparison, and where the selection is kept: the dock, or the compare tab of a phone. */
const PICK = ".selection-button";
const KEPT = "[data-compare-dock], [data-mobile-tabs] a[href*='/compare']";
/** How long a pick is on its way, in milliseconds. */
const FLIGHT = 520;

/**
 * A model picked for comparison goes where the selection is kept: a copy of
 * its logo leaves its row, thrown in an arc, and what receives it gives a
 * little. The pick is found by its markup, so a new list needs nothing. The
 * copy is the one thing this module adds to the page, for the time of its
 * flight. A model taken out of the selection simply leaves it.
 */
function carryPicks(root: HTMLElement): () => void {
  const pick = (event: Event) => {
    const button = event.target instanceof Element ? event.target.closest(PICK) : null;
    if (!button || !root.contains(button) || button.getAttribute("aria-pressed") !== "false") return;
    const logo = button.closest(ITEM)?.querySelector<HTMLElement>('[data-shared="logo"]');
    if (!logo) return;
    const from = logo.getBoundingClientRect();
    // The dock comes with the first pick: where the selection is kept is looked for once the page has reacted.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const kept = [...document.querySelectorAll<HTMLElement>(KEPT)].find((place) => place.getClientRects().length);
      // A selection that is full refuses the pick.
      if (!kept || button.getAttribute("aria-pressed") !== "true") return;
      const to = kept.getBoundingClientRect();
      const [x, y] = [to.left + to.width / 2 - from.left - from.width / 2, to.top + to.height / 2 - from.top - from.height / 2];
      const copy = logo.cloneNode(true) as HTMLElement;
      copy.removeAttribute("data-shared");
      Object.assign(copy.style, { position: "fixed", left: `${from.left}px`, top: `${from.top}px`, margin: "0", zIndex: "60", pointerEvents: "none" });
      document.body.append(copy);
      // Thrown: it goes across at an even pace, and rises a little before it falls.
      copy.animate([{ translate: "0px 0px" }, { translate: `${x}px 0px` }], { duration: FLIGHT, easing: "cubic-bezier(.3, .5, .6, 1)", fill: "forwards" });
      copy.animate([{ transform: "translateY(0px)" }, { transform: `translateY(${y}px)` }], { duration: FLIGHT, easing: "cubic-bezier(.5, -.55, .85, .6)", fill: "forwards" });
      const flight = copy.animate([{ scale: 1, opacity: 1 }, { scale: 1.2, opacity: 1, offset: 0.3 }, { scale: 0.7, opacity: 1, offset: 0.85 }, { scale: 0.4, opacity: 0 }], { duration: FLIGHT, easing: "linear", fill: "forwards" });
      const landed = () => {
        copy.remove();
        if (kept.isConnected) kept.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], { duration: 280, easing: curve("--ease-out", "ease-out") });
      };
      flight.finished.then(landed, () => copy.remove());
    }));
  };
  document.addEventListener("click", pick, { capture: true });
  return () => document.removeEventListener("click", pick, { capture: true });
}

/** Everything that moves by itself on the page in `root`; returns what stops it. */
export function startMotion(root: HTMLElement): () => void {
  if (still()) return () => undefined;
  const stops = [awaitSight(root), followRows(root), carryPicks(root)];
  return () => { for (const stop of stops) stop(); };
}

const refreshing = new WeakMap<Element, Animation>();

/**
 * Small feedback on content that was just replaced, never a delay: it dims a
 * little and comes back. A new change takes over from wherever the last one
 * was.
 */
export function refreshContent(element: HTMLElement | null): void {
  if (!element || still()) return;
  const last = refreshing.get(element);
  const from = last?.playState === "running" ? Number(getComputedStyle(element).opacity) : 0.86;
  last?.cancel();
  refreshing.set(element, element.animate([{ opacity: from }, { opacity: 1 }], { duration: 150, easing: "ease-out" }));
}

/*
 * A page gives way to the next in a view transition (src/router.tsx and
 * globals.css). What the two pages share travels from one to the other: the
 * logo and the title a detail page shows of its subject (`data-subject`) are
 * the logo and the name of the list item that led to it. The item is found
 * from the link that was followed, so a new list needs nothing: its logo is
 * the first one (`data-shared="logo"`, set by the logo component) in the link
 * or in the row or card around it, its name the link itself when it is only
 * text, with or without an icon. A page that shows no subject is its title:
 * the name of the link that led there becomes it, in the page or in the
 * header. For the time of one transition, these borrow the names the
 * subject's parts carry in the stylesheet.
 */

const SHARED = { logo: "shared-logo", title: "shared-title" } as const;
/** What a link belongs to in a list. */
const ITEM = "li, tr, article, .model-grid-item";
/** How long borrowed names are kept, in milliseconds: longer than a transition. */
const BORROWED = 900;

let followed: { link: HTMLAnchorElement; at: number } | null = null;
let borrowed: HTMLElement[] = [];
let returning = 0;
/** Whether the link that was followed lent its name. */
let named = false;
/** Where a link back to the page that was left is looked for: the page first, then the header. */
const BACK = "#main-content a[href], [data-stays=\"header\"] nav a[href]";

function give(element: Element | null | undefined, name: string): void {
  if (!(element instanceof HTMLElement)) return;
  element.style.viewTransitionName = name;
  borrowed.push(element);
}

function takeBack(): void {
  window.clearTimeout(returning);
  for (const element of borrowed) element.style.viewTransitionName = "";
  borrowed = [];
}

/** The page of a public address, without its language. */
const pageOf = (link: HTMLAnchorElement) => splitLocale(new URL(link.href).pathname).path;

/** Lends the item of a link its subject's names; tells whether its name went. */
function lend(link: HTMLAnchorElement): boolean {
  const logo = link.querySelector('[data-shared="logo"]') ?? link.closest(ITEM)?.querySelector('[data-shared="logo"]');
  give(logo, SHARED.logo);
  // A link that is only a name, with or without an icon before it, is the name.
  const named = (!logo || !link.contains(logo)) && [...link.children].every((child) => child.localName === "svg") && Boolean(link.textContent?.trim());
  if (named) give(link, SHARED.title);
  return named;
}

/** The title of a page that shows no subject: it stands for the page, as a subject's name does. */
const pageTitle = () => (document.querySelector("[data-subject]") ? null : document.querySelector("#main-content h1"));

/** Notes the link a visitor follows, for the page that is about to be left. */
export function watchLinks(): () => void {
  const note = (event: Event) => {
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    followed = link instanceof HTMLAnchorElement ? { link, at: performance.now() } : null;
  };
  document.addEventListener("click", note, { capture: true });
  return () => document.removeEventListener("click", note, { capture: true });
}

/** Before leaving for the page at `to`: the item that led there lends its parts their names. */
export function leaveFor(to: string): void {
  takeBack();
  named = false;
  const link = followed && performance.now() - followed.at < 2000 ? followed.link : null;
  followed = null;
  if (still()) return;
  if (!link) {
    // Left without a link (the browser's own way back): the title may find the link that leads here again.
    give(pageTitle(), SHARED.title);
    return;
  }
  if (!link.isConnected || link.closest("[data-subject]") || pageOf(link) !== to) return;
  // The subject of the page being left stays behind.
  for (const own of document.querySelectorAll("[data-subject]")) give(own, "none");
  named = lend(link);
}

/** Once the page is shown, coming from the page at `from`: an item in sight that leads back there takes its subject's parts. */
export function arriveFrom(from: string): void {
  takeBack();
  const led = named;
  named = false;
  if (still()) return;
  returning = window.setTimeout(takeBack, BORROWED);
  // The name that was followed becomes the title of a page with no subject of its own.
  if (led) return give(pageTitle(), SHARED.title);
  if (document.querySelector("[data-subject]")) return;
  for (const link of document.querySelectorAll<HTMLAnchorElement>(BACK)) {
    if (pageOf(link) !== from) continue;
    const box = link.getBoundingClientRect();
    if (box.bottom <= 0 || box.top >= window.innerHeight || box.width === 0) continue;
    lend(link);
    break;
  }
}
