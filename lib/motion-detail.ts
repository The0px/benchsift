/*
 * A change of the level of detail (Normal, Advanced) is carried out by the
 * cat's paw. It comes out of the control that was pressed, pushing its marker
 * across, then does what a cat does to what is on a table: one swipe of its
 * claws, which leave their marks, breaks the page, whose pieces fly off and
 * fall, and it builds the other reading
 * back, setting its pieces down one after the other. Then it goes back into
 * the control.
 *
 * The pieces are the blocks in sight, read from the page before it changes
 * and again after: nothing is guessed. A piece is held where the story needs
 * it by a Web Animation that is cancelled once over, so the stylesheet's own
 * layout takes over without a jump and nothing is left on the page. The paw
 * and the marks of its claws are all that is added, for the time of the
 * change. Under reduced motion the page simply changes.
 */

import { changeBegins, changeEnds, curve, settle, still } from "./motion";

const MAIN = "#main-content";
/** Things that stay in one piece: the page never breaks inside them. */
const WHOLE = "table, ul, ol, dl, p, nav, svg, canvas, h1, h2, h3, a, button, label, .diorama";
/** What is pinned to the screen does not take part. */
const PINNED = ".fixed, .sticky, .sr-only";
/** A piece taller than this share of the screen breaks into its parts. */
const TALL = 0.5;
/** How many pieces a page breaks into at most. */
const MOST = 16;
/** How many pieces the paw sets down itself; past that, the others follow the last one. */
const VISITS = 10;
/** How long it takes from one piece to the next, in milliseconds: the more there are, the quicker it goes round. */
const pace = (count: number) => Math.max(70, Math.min(160, Math.round(900 / Math.max(1, count)) - 30));
/** The bar every page has at its top: nothing is reached for behind it. */
const BAR = '[data-stays="header"]';
/** A whole change is over by then, in milliseconds, whatever happened to its animations. */
const PATIENCE = 3600;
/** How long the paw takes to come down across the page, in milliseconds. */
const STROKE = 150;
/** How long the control's marker takes to slide, in milliseconds: must stay equal to `.segmented-indicator` in globals.css. */
const SLIDE = 340;

/* The cat's paw seen from above, in its fur (globals.css, `--cat-fur`): four toes, the pad, and an arm that
   fades towards where it comes from. Each shape is drawn twice, its edge first, so they read as one mitten. */
const SHAPES = `<circle cx="11.5" cy="13.5" r="5.2"/><circle cx="19.6" cy="8.6" r="5.4"/><circle cx="28.4" cy="8.6" r="5.4"/><circle cx="36.5" cy="13.5" r="5.2"/><ellipse cx="24" cy="23" rx="14" ry="12"/><rect x="14" y="24" width="20" height="38" rx="8"/>`;
const PAW = `<svg viewBox="0 0 48 60" fill="none">
  <defs>
    <linearGradient id="paw-arm" x1="0" y1="38" x2="0" y2="60" gradientUnits="userSpaceOnUse"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="paw-fade" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="60"><rect width="48" height="60" fill="url(#paw-arm)"/></mask>
  </defs>
  <g mask="url(#paw-fade)">
    <g style="fill:var(--paw-edge);stroke:var(--paw-edge)" stroke-width="3.4" stroke-linejoin="round">${SHAPES}</g>
    <g style="fill:var(--cat-fur)">${SHAPES}</g>
    <path d="M15.6 12.6l1.6 4.2M24 8.6v5M32.4 12.6l-1.6 4.2" style="stroke:var(--paw-line)" stroke-width="1.5" stroke-linecap="round"/>
  </g>
</svg>`;

/** How far apart the claws are, in pixels, and how long each mark is against the stroke: the outer claws bite later and let go sooner. */
const CLAWS = [{ aside: -27, from: 0.12, to: 0.9, width: 3.5 }, { aside: -9, from: 0, to: 1, width: 5 }, { aside: 9, from: 0.03, to: 0.97, width: 5 }, { aside: 27, from: 0.16, to: 0.86, width: 3.5 }];

type Point = { x: number; y: number };
type Piece = { element: HTMLElement; box: DOMRect };

const wait = (milliseconds: number) => new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));
const over = (animation: Animation) => animation.finished.then(() => undefined, () => undefined);
const shown = (box: DOMRect) => box.width > 0 && box.height > 0;
const floor = () => document.querySelector(BAR)?.getBoundingClientRect().bottom ?? 0;
const inSight = (box: DOMRect) => box.bottom > floor() && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth;
const middle = (box: DOMRect): Point => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

/** The parts a thing breaks into. */
function parts(element: Element): HTMLElement[] {
  if (element.matches(WHOLE)) return [];
  return [...element.children].filter((child): child is HTMLElement => child instanceof HTMLElement && !child.matches(PINNED));
}

/**
 * The pieces of the page that are in sight, in reading order: its blocks, and
 * the parts of a block too big to be one piece. A column that only holds the
 * blocks is not one.
 */
function pieces(main: Element): Piece[] {
  const found: Piece[] = [];
  const walk = (element: HTMLElement, depth: number) => {
    const box = element.getBoundingClientRect();
    if (!shown(box) || !inSight(box)) return;
    const inside = depth < 4 ? parts(element).filter((part) => shown(part.getBoundingClientRect())) : [];
    const column = inside.length > 0 && depth === 1 && parts(main).length === 1;
    if (column || (inside.length > 1 && box.height > window.innerHeight * TALL)) {
      for (const part of inside) walk(part, depth + 1);
      return;
    }
    found.push({ element, box });
  };
  for (const part of parts(main)) walk(part, 1);
  return found
    .sort((a, b) => (Math.abs(a.box.top - b.box.top) > 12 ? a.box.top - b.box.top : a.box.left - b.box.left))
    .slice(0, MOST);
}

/** Where the paw sets a piece down: by its near corner, on the side it reaches in from. */
function hold(box: DOMRect): Point {
  return {
    x: Math.min(box.right - 30, window.innerWidth - 26),
    y: Math.min(Math.max(box.top + Math.min(box.height / 2, 26), floor() + 18), window.innerHeight - 36),
  };
}

/** The control of the level of detail (components/view-mode-toggle.tsx): its options, Normal then Advanced. */
const CONTROL = "[data-detail-control]";

/**
 * Where the paw comes out and where it pushes the control's marker to: from
 * the option that was chosen until now to the one that is. The control that
 * was pressed if there is one, the header's otherwise.
 */
function pressed(more: boolean): { from: Point; to: Point } | null {
  const visible = (control: Element) => control.querySelector("button")?.getClientRects().length;
  const control = document.activeElement?.closest(CONTROL) ?? [...document.querySelectorAll(CONTROL)].find(visible);
  const options = control ? [...control.querySelectorAll("button")].map((option) => option.getBoundingClientRect()) : [];
  if (options.length !== 2 || !options.every(shown)) return null;
  const middle = (box: DOMRect) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
  const [normal, advanced] = options.map(middle);
  return more ? { from: normal, to: advanced } : { from: advanced, to: normal };
}

function createPaw(from: Point, home: Point) {
  const reach = curve("--ease-reach", "ease-in-out");
  const element = document.createElement("div");
  element.className = "paw";
  element.setAttribute("aria-hidden", "true");
  element.innerHTML = PAW;
  document.body.append(element);
  const arm = element.firstElementChild as SVGElement;
  let at = from;
  const place = (point: Point) => {
    at = point;
    element.style.translate = `${point.x}px ${point.y}px`;
  };
  place(from);
  const moveTo = (point: Point, duration?: number, easing = reach) => {
    const time = duration ?? Math.min(200, Math.max(100, Math.hypot(point.x - at.x, point.y - at.y) * 0.4));
    const animation = element.animate([{ translate: `${at.x}px ${at.y}px` }, { translate: `${point.x}px ${point.y}px` }], { duration: time, easing });
    place(point);
    return over(animation);
  };
  let grip = 1;
  const squeeze = (scale: number, duration = 50) => {
    const animation = arm.animate([{ scale: String(grip) }, { scale: String(scale) }], { duration, easing: "ease-out", fill: "forwards" });
    grip = scale;
    return over(animation);
  };
  return {
    moveTo,
    /** Comes out of the control on the option chosen until now, and pushes its marker to the other one. */
    push: () => {
      void element.animate([{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], { duration: 150, easing: curve("--ease-out", "ease-out") });
      return moveTo(home, SLIDE, curve("--ease-click", "ease-out"));
    },
    /** Draws back over `from`, then comes down across the page to `to`: the blow lands when it resolves. */
    strike: async (from: Point, to: Point, down_starts: (duration: number) => void) => {
      const back = element.animate([{ scale: 1, rotate: "0deg" }, { scale: 1.45, rotate: "16deg" }], { duration: 190, easing: curve("--ease-out", "ease-out"), fill: "forwards" });
      await moveTo(from, 190);
      const down = element.animate([{ scale: 1.45, rotate: "16deg" }, { scale: 1.1, rotate: "-20deg" }], { duration: STROKE, easing: "cubic-bezier(.6, 0, .9, .4)", fill: "forwards" });
      down_starts(STROKE);
      await moveTo(to, STROKE, "cubic-bezier(.6, 0, .9, .4)");
      back.cancel();
      // It follows through, and comes back to itself.
      void over(element.animate([{ scale: 1.1, rotate: "-20deg" }, { scale: 1, rotate: "0deg" }], { duration: 260, easing: curve("--ease-out", "ease-out") }));
      down.cancel();
      void moveTo({ x: to.x + (to.x - from.x) * 0.14, y: to.y + (to.y - from.y) * 0.14 }, 220, curve("--ease-out", "ease-out"));
    },
    /** Sets a piece down: a press, and the piece is there. */
    press: () => squeeze(0.84).then(() => squeeze(1)),
    /** Goes back into the control. */
    leave: () => Promise.all([moveTo(home, 260), over(element.animate([{ opacity: 1, scale: 1 }, { opacity: 1, scale: 1, offset: 0.55 }, { opacity: 0, scale: 0.4 }], { duration: 260, easing: "ease-in", fill: "forwards" }))]),
    remove: () => element.remove(),
  };
}

/**
 * The marks the claws leave along a stroke from `from` to `to`: drawn as the
 * paw comes down, they stay a moment and fade. Returns what draws them and
 * what takes them off the page.
 */
function createMarks(from: Point, to: Point) {
  const [x, y] = [to.x - from.x, to.y - from.y];
  const long = Math.hypot(x, y) || 1;
  // Across the stroke, and the bow of a paw that swings from the shoulder.
  const [ax, ay] = [-y / long, x / long];
  const lines = CLAWS.map(({ aside, from: start, to: stop, width }) => {
    const [sx, sy] = [from.x + x * start + ax * aside, from.y + y * start + ay * aside];
    const [ex, ey] = [from.x + x * stop + ax * aside, from.y + y * stop + ay * aside];
    const [cx, cy] = [(sx + ex) / 2 + ax * 26, (sy + ey) / 2 + ay * 26];
    return `<path d="M${sx.toFixed(1)} ${sy.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" stroke-width="${width}"/>`;
  });
  const element = document.createElement("div");
  element.className = "paw-marks";
  element.setAttribute("aria-hidden", "true");
  element.innerHTML = `<svg fill="none" stroke="currentColor" stroke-linecap="round">${lines.join("")}</svg>`;
  document.body.append(element);
  return {
    /** Draws them in the time the paw takes to come down, then lets them fade. */
    draw: (duration: number) => {
      for (const [index, line] of [...element.querySelectorAll("path")].entries()) {
        line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration, delay: index * 12, easing: "cubic-bezier(.5, 0, .8, .5)", fill: "forwards" });
      }
      return over(element.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: duration + 520, easing: "ease-in", fill: "forwards" }));
    },
    remove: () => element.remove(),
  };
}

/** The change under way: a second one ends it where it is. */
let ending: (() => void) | null = null;

/**
 * Changes how much the page shows. `update` must have changed the page by the
 * time it returns; `more` says whether it adds to it (towards Advanced).
 */
export function changeDetail(update: () => void, more: boolean): void {
  ending?.();
  const main = document.querySelector(MAIN);
  if (still() || !main) {
    update();
    return;
  }

  const held: Animation[] = [];
  let paw: ReturnType<typeof createPaw> | null = null;
  let marks: ReturnType<typeof createMarks> | null = null;
  let applied = false;
  let stopped = false;
  const apply = () => {
    if (applied) return;
    applied = true;
    update();
    // What the other reading shows would arrive as on a new page, each block after its wait.
    settle(main);
  };
  const end = () => {
    if (stopped) return;
    stopped = true;
    ending = null;
    window.clearTimeout(patience);
    apply();
    for (const animation of held) animation.cancel();
    paw?.remove();
    marks?.remove();
    changeEnds();
  };
  const patience = window.setTimeout(end, PATIENCE);
  ending = end;
  changeBegins();

  /** An animation that keeps its element at its first picture until it is played. */
  const keep = (element: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) => {
    const animation = element.animate(frames, { ...options, fill: "both" });
    animation.pause();
    held.push(animation);
    return animation;
  };
  const play = (animation: Animation, delay = 0) => {
    if (delay) animation.effect?.updateTiming({ delay });
    animation.play();
    return over(animation);
  };
  /** Stops the story here if another change, or patience, ended it. */
  const still_on = async <T>(step: Promise<T>): Promise<T> => {
    const result = await step;
    if (stopped) throw end;
    return result;
  };

  const control = pressed(more);
  const fall = "cubic-bezier(.4, 0, .9, .5)";

  const story = async () => {
    if (control) paw = createPaw(control.from, control.to);
    await still_on(paw?.push() ?? Promise.resolve());

    // The stroke comes down across the middle of what is in sight, from the side the paw reaches in from.
    const frame = main.getBoundingClientRect();
    const top = Math.max(frame.top, floor());
    const blow: Point = { x: frame.left + frame.width * 0.5, y: top + (Math.min(frame.bottom, window.innerHeight) - top) * 0.42 };
    const reachOf = Math.max(0.5, Math.min(1, window.innerWidth / 800));
    const raised: Point = { x: Math.min(window.innerWidth - 40, blow.x + 190 * reachOf), y: Math.max(floor() + 26, blow.y - 150 * reachOf) };
    const struck: Point = { x: blow.x - 170 * reachOf, y: blow.y + 135 * reachOf };
    const broken = pieces(main).map(({ element, box }) => {
      // A piece flies away from the blow, turning, and falls.
      const centre = middle(box);
      const [x, y] = [centre.x - blow.x, centre.y - blow.y];
      const far = Math.hypot(x, y) || 1;
      const turn = (x >= 0 ? 1 : -1) * (5 + Math.min(9, 2400 / Math.max(120, box.width)));
      const flight = keep(element, [
        { translate: "0 0", rotate: "0deg", opacity: 1, easing: "cubic-bezier(.2, .7, .4, 1)" },
        { translate: `${(x / far) * 26}px ${(y / far) * 26 - 10}px`, rotate: `${turn * 0.4}deg`, opacity: 1, offset: 0.28, easing: fall },
        { translate: `${(x / far) * 70}px ${(y / far) * 40 + 190}px`, rotate: `${turn}deg`, opacity: 0 },
      ], { duration: 460 });
      // The blow reaches the nearest pieces first.
      return { flight, wait: Math.min(110, far * 0.16) };
    });
    if (paw) {
      marks = createMarks(raised, struck);
      await still_on(paw.strike(raised, struck, (duration) => void marks?.draw(duration)));
    }
    // The other reading is brought in while the last pieces are still falling out of sight.
    await still_on(Promise.race([Promise.all(broken.map(({ flight, wait: delay }) => play(flight, delay))), wait(380)]));

    apply();
    // What fell is gone with the old reading: a piece that stays on the page must not stay fallen.
    for (const { flight } of broken) flight.cancel();
    // Nothing of the other reading is there until it is set down.
    const built = pieces(main).map(({ element, box }) => ({
      box,
      land: keep(element, [
        { opacity: 0, translate: "0 -22px", scale: 1.04 },
        { opacity: 1, translate: "0 3px", scale: 0.995, offset: 0.62 },
        { opacity: 1, translate: "0 0", scale: 1 },
      ], { duration: 300, easing: curve("--ease-out", "ease-out") }),
    }));
    const landed: Promise<void>[] = [];
    const visited = paw ? built.slice(0, VISITS) : [];
    const step = pace(visited.length);
    for (const [index, { box, land }] of visited.entries()) {
      await still_on(paw!.moveTo(hold(box), index ? step : undefined));
      void paw!.press();
      landed.push(play(land));
    }
    built.slice(visited.length).forEach(({ land }, index) => landed.push(play(land, Math.min(index, 8) * 50)));
    // It lets go of the last piece before it goes back.
    await still_on(Promise.all([...landed, (async () => { await wait(visited.length ? 90 : 0); await paw?.leave(); })()]));
  };

  story().then(end, end);
}
