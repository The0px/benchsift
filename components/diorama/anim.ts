/*
 * What moves a scene: tweens on plain numbers, strung on a timeline at times
 * given in seconds. Nothing here runs by itself: whoever owns a timeline moves
 * it forward by the time that has passed (`advance`). A scene off screen
 * therefore costs nothing, and a test can play a whole story in a loop.
 *
 * A tween takes its target from wherever it is when its turn comes, to the
 * values it is given: numbers, or `"+=40"` and `"-=40"` for so much further.
 */

export type Ease = (progress: number) => number;

const HALF_PI = Math.PI / 2;
const TWO_PI = Math.PI * 2;

/** An ease that starts slow, from one that ends slow, and the two joined. */
const flip = (out: Ease): Ease => (p) => 1 - out(1 - p);
const join = (into: Ease): Ease => (p) => (p < 0.5 ? into(p * 2) / 2 : 1 - into((1 - p) * 2) / 2);

function bounce(p: number): number {
  const [n, d] = [7.5625, 2.75];
  if (p < 1 / d) return n * p * p;
  if (p < 2 / d) return n * (p - 1.5 / d) ** 2 + 0.75;
  if (p < 2.5 / d) return n * (p - 2.25 / d) ** 2 + 0.9375;
  return n * (p - 2.625 / d) ** 2 + 0.984375;
}

/** The three ways of an ease, from the one that starts slow. */
function family(into: Ease, way: string): Ease {
  return way === "in" ? into : way === "inOut" ? join(into) : flip(into);
}

const EASES = new Map<string, Ease>();

/**
 * An ease by name: `none`, `power1`–`power4`, `sine`, `expo`, `back(overshoot)`,
 * `elastic(amplitude, period)` and `bounce`, each `.in`, `.out` or `.inOut`,
 * and `steps(count)`.
 */
export function easing(name = "power1.out"): Ease {
  const known = EASES.get(name);
  if (known) return known;
  const match = /^([a-z]+)(\d)?(?:\.(in|out|inOut))?(?:\(([^)]*)\))?$/.exec(name);
  if (!match) throw new Error(`Unknown ease "${name}"`);
  const [, kind, power, way = "out", given = ""] = match;
  const numbers = given.split(",").map((part) => Number(part)).filter((value) => Number.isFinite(value));
  let ease: Ease;
  if (kind === "none" || kind === "linear") ease = (p) => p;
  else if (kind === "power") ease = family((p) => p ** (Number(power) + 1), way);
  else if (kind === "sine") ease = family((p) => 1 - Math.cos(p * HALF_PI), way);
  else if (kind === "expo") ease = family((p) => (p ? 2 ** (10 * (p - 1)) : 0), way);
  else if (kind === "back") {
    const over = numbers[0] ?? 1.70158;
    ease = family((p) => p * p * ((over + 1) * p - over), way);
  } else if (kind === "elastic") {
    // An amplitude under 1 shortens the period instead, as the curve would otherwise start off its mark.
    const amplitude = Math.max(numbers[0] ?? 1, 1);
    const period = (numbers[1] ?? 0.3) / Math.min(numbers[0] ?? 1, 1);
    const shift = (period / TWO_PI) * Math.asin(1 / amplitude);
    const out: Ease = (p) => (p === 1 ? 1 : amplitude * 2 ** (-10 * p) * Math.sin(((p - shift) * TWO_PI) / period) + 1);
    ease = way === "out" ? out : way === "in" ? flip(out) : (p) => (p < 0.5 ? (1 - out(1 - p * 2)) / 2 : 0.5 + out((p - 0.5) * 2) / 2);
  } else if (kind === "bounce") ease = way === "out" ? bounce : family(flip(bounce), way);
  else if (kind === "steps") {
    // As many jumps as asked, evenly spread: the last one lands before the end, where the value then waits.
    const count = numbers[0] ?? 1;
    ease = (p) => Math.floor((count + 1) * Math.min(p, 1 - 1e-8)) / count;
  } else throw new Error(`Unknown ease "${name}"`);
  EASES.set(name, ease);
  return ease;
}

/** What a tween is told besides the numbers it goes to. */
export interface TweenOptions {
  /** Seconds; half a second unless given. */
  duration?: number;
  ease?: string;
  /** Play it again this many more times, each time back the way it came if `yoyo`. */
  repeat?: number;
  yoyo?: boolean;
  repeatDelay?: number;
  /** With several targets: seconds between one starting and the next, from the first or from the last. */
  stagger?: number | { each: number; from?: "start" | "end" };
  onUpdate?: () => void;
}
export type TweenVars = TweenOptions & Record<string, unknown>;

const OPTIONS = new Set(["duration", "ease", "repeat", "yoyo", "repeatDelay", "stagger", "onUpdate"]);

type Target = object;
type Fields = Record<string, number>;

/**
 * Times are kept to a tenth of a microsecond: sums of seconds written as
 * decimals never fall exactly where they were meant to, and what is due on a
 * frame must not slip to the next for a billionth.
 */
const tidy = (seconds: number) => Math.round(seconds * 1e7) / 1e7;

/** One thing a timeline does at a time: it is told the time and says when it has nothing left to do. */
interface Step { start: number; end: number; order: number; over: boolean; target: Target | null; moves: boolean; render(time: number): void }

class Tween implements Step {
  over = false;
  private from: number[] | null = null;
  private readonly keys: string[];
  private readonly to: number[];
  /** For a value given as `"+=40"` or `"-=40"`: how far from where the tween starts. */
  private readonly by: Array<number | null>;
  private readonly ease: Ease;
  private readonly length: number;
  private readonly repeat: number;
  private readonly gap: number;
  private readonly yoyo: boolean;
  private readonly onUpdate?: () => void;
  readonly end: number;
  /** It changes something, as a tween written only to wait does not. */
  readonly moves: boolean;

  constructor(readonly target: Fields, readonly start: number, readonly order: number, vars: TweenVars, private readonly given: Fields | null) {
    this.keys = Object.keys(vars).filter((key) => !OPTIONS.has(key));
    this.by = this.keys.map((key) => {
      const value = vars[key];
      return typeof value === "string" ? Number(value.slice(2)) * (value.startsWith("-=") ? -1 : 1) : null;
    });
    this.to = this.keys.map((key) => (typeof vars[key] === "number" ? (vars[key] as number) : 0));
    this.ease = easing(vars.ease);
    this.length = vars.duration ?? 0.5;
    this.repeat = vars.repeat ?? 0;
    this.gap = vars.repeatDelay ?? 0;
    this.yoyo = vars.yoyo ?? false;
    this.onUpdate = vars.onUpdate;
    this.end = tidy(start + this.length * (this.repeat + 1) + this.gap * this.repeat);
    this.moves = this.keys.length > 0;
  }

  /** Put the target where the tween is told to start from, ahead of its turn. */
  prime(): void {
    if (this.given) for (const key of this.keys) this.target[key] = this.given[key];
  }

  render(time: number): void {
    const { target, keys, to } = this;
    // It starts from wherever its target is when its turn comes, unless told from where.
    const from = this.from ??= keys.map((key, index) => {
      const start = this.given ? this.given[key] : target[key];
      const by = this.by[index];
      if (by !== null) to[index] = start + by;
      return start;
    });
    let progress: number;
    if (time >= this.end || this.length <= 0) {
      this.over = true;
      progress = this.yoyo && this.repeat % 2 === 1 ? 0 : 1;
    } else {
      const lap = this.length + this.gap;
      const turn = Math.floor((time - this.start) / lap);
      const within = Math.min(1, (time - this.start - turn * lap) / this.length);
      progress = this.yoyo && turn % 2 === 1 ? 1 - within : within;
    }
    const eased = progress <= 0 ? 0 : progress >= 1 ? 1 : this.ease(progress);
    for (let index = 0; index < keys.length; index++) target[keys[index]] = from[index] + (to[index] - from[index]) * eased;
    this.onUpdate?.();
  }
}

class Call implements Step {
  over = false;
  readonly target = null;
  readonly moves = false;
  readonly end: number;
  constructor(readonly start: number, readonly order: number, private readonly run: () => void) { this.end = start; }
  render(): void {
    this.over = true;
    this.run();
  }
}

export class Timeline {
  /** Seconds played so far, and where the last thing written on it ends. */
  time = 0;
  duration = 0;
  done = false;
  /** A tween is under way: between two of them a timeline only waits. */
  moving = false;
  private readonly steps: Step[] = [];
  private sorted = true;
  private first = 0;

  constructor(private readonly onComplete?: () => void) {}

  private add(step: Step): void {
    this.steps.push(step);
    this.sorted = false;
    this.done = false;
    this.duration = Math.max(this.duration, step.end);
  }

  private tween(targets: Target | Target[], vars: TweenVars, at: number, given: Fields | null): this {
    const list = Array.isArray(targets) ? targets : [targets];
    const stagger = typeof vars.stagger === "number" ? { each: vars.stagger } : vars.stagger;
    list.forEach((target, index) => {
      const wait = stagger ? (stagger.from === "end" ? list.length - 1 - index : index) * stagger.each : 0;
      this.add(new Tween(target as Fields, tidy(at + wait), this.steps.length, vars, given));
    });
    return this;
  }

  /** Take the named fields of a target to new values. Without `at`, after everything written so far. */
  to(targets: Target | Target[], vars: TweenVars, at = this.duration): this {
    return this.tween(targets, vars, at, null);
  }

  /** The same, from values it is given: the target takes them when the tween's turn comes, and is left alone until then. */
  fromTo(targets: Target | Target[], from: Fields, vars: TweenVars, at = this.duration): this {
    return this.tween(targets, vars, at, from);
  }

  /** Give fields their values at once. */
  set(targets: Target | Target[], values: Fields, at = this.duration): this {
    return this.tween(targets, { ...values, duration: 0 }, at, null);
  }

  /** Run something when the timeline gets there. */
  call(run: () => void, _with?: undefined, at = this.duration): this {
    this.add(new Call(tidy(at), this.steps.length, run));
    return this;
  }

  /**
   * Put every target where its `fromTo` starts from, now: for an entrance,
   * where nothing may show before its turn.
   */
  prime(): this {
    for (const step of this.steps) if (step instanceof Tween) step.prime();
    return this;
  }

  /** Leave these targets alone from now on: whatever was written for them is dropped. */
  release(targets: readonly Target[]): void {
    for (const step of this.steps) if (step.target && !step.over && targets.includes(step.target)) step.over = true;
  }

  /** Move forward by some seconds; true once everything has been played. */
  advance(seconds: number): boolean {
    if (this.done) return true;
    if (!this.sorted) {
      // Each thing in the order it starts: one that starts later has the last word on a field they share.
      this.steps.sort((a, b) => a.start - b.start || a.order - b.order);
      this.sorted = true;
      this.first = 0;
    }
    this.time += seconds;
    const { steps } = this;
    const time = tidy(this.time);
    while (this.first < steps.length && steps[this.first].over) this.first++;
    let moving = false;
    for (let index = this.first; index < steps.length; index++) {
      const step = steps[index];
      if (step.start > time) break;
      if (step.over) continue;
      step.render(time);
      if (step.moves) moving = true;
    }
    this.moving = moving;
    if (time >= this.duration) {
      this.done = true;
      this.moving = false;
      this.onComplete?.();
    }
    return this.done;
  }

  /** Play whatever is left at once. */
  finish(): void {
    if (!this.done) this.advance(this.duration - this.time + 1e-6);
  }
}

/** Move several timelines forward, and forget the ones that are over. */
export function advanceAll(timelines: Timeline[], seconds: number): void {
  for (let index = timelines.length - 1; index >= 0; index--) {
    if (timelines[index].advance(seconds)) timelines.splice(index, 1);
  }
}

/** A list in a random order, the original left as it was. */
export function shuffled<T>(list: readonly T[]): T[] {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}
