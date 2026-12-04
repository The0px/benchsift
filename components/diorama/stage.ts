import { readInks } from "./inks";
import { clamp } from "./math";
import { BLEED, Play, type Pointing, type Scene } from "./play";
import { Renderer, type Light } from "./renderer";

/*
 * Shows one scene (play.ts) in its box on the page, and spends as little as it
 * can doing so. What a frame costs is the browser putting it on screen, in
 * its compositor and its GPU process: a page that draws one triangle pays it
 * as this engine does, through WebGL or WebGPU alike, and the drawing itself
 * is a small part of it. So the saving is in showing fewer frames, not in
 * drawing them faster:
 * - the canvas and its WebGL context exist only while the scene can be seen,
 *   and are given back a few seconds after it leaves the screen or the tab;
 * - one clock turns for every scene of the page, stops when none is seen, and
 *   wakes the page only for the frames it draws, not for every frame of the
 *   screen;
 * - a scene is drawn sixty times a second while something moves in it, and
 *   thirty while it only floats and breathes, whatever the screen's own rate;
 *   a machine with few cores or little memory keeps to thirty;
 * - when nobody has touched the page for a while the cat nods off: the scene
 *   becomes a plain picture, WebGL is let go, and the next gesture wakes it;
 * - under reduced motion the finished scene is that picture from the start.
 *
 * The drawing has a price of its own on the graphics card, which the fine
 * picture raises (as many pixels as the screen shows, soft shadows). A machine
 * with few cores or little memory is given the plain one; on any other, a
 * scene whose first frames keep the card too long goes back to it, and so does
 * every scene as large from then on.
 */

/** A picture has as many pixels as the screen shows of it, up to this many a CSS pixel: past that the eye sees no more, and the memory is still paid for. */
const DENSITY = 2;
/** The same for a machine given the plain picture: every frame is that much less to fill. */
const PLAIN_DENSITY = 1.5;
/** Milliseconds of a frame the graphics card may spend on a scene's fine picture: a quarter of the time between two frames at the livelier pace. */
const DEAR = 4;
/** Milliseconds a scene keeps its context after it was last seen: scrolling back and forth does not rebuild it. */
const KEEP = 3000;
/** Milliseconds without a gesture on the page after which nobody is taken to be watching. */
const AWAY = 45_000;
/** Frames a second: while something moves in the scene, and while it only floats and breathes. */
const LIVELY = 60;
const CALM = 30;

/** A machine with few cores or little memory is never asked for more than the calmer pace and the plain picture. */
function modest(): boolean {
  const device = navigator as Navigator & { deviceMemory?: number };
  return (device.hardwareConcurrency ?? 8) <= 4 || (device.deviceMemory ?? 8) <= 4;
}

/** The fewest pixels a fine picture had when it kept this machine's graphics card too long: none has, to begin with. */
let ceiling = Infinity;
/** Whether a scene that moves gets the fine picture (renderer.ts), which would have `pixels` of them: one smaller than any that proved too dear. */
function fine(pixels: number): boolean {
  return !modest() && pixels < ceiling;
}

function lightFor(dark: boolean): Light {
  return dark
    ? { sun: [0.74, 0.71, 0.66], sky: [0.44, 0.47, 0.56], ground: [0.2, 0.2, 0.26], shadow: 0.5, shadowTint: [0, 0, 0] }
    : { sun: [0.72, 0.69, 0.63], sky: [0.5, 0.52, 0.57], ground: [0.27, 0.26, 0.3], shadow: 0.15, shadowTint: [0.04, 0.05, 0.14] };
}

/*
 * One clock for every scene on the page, which turns only while one of them
 * can be seen. It asks the screen for a frame only when a scene has one to
 * draw, and sleeps on a timer until then: a loop that turned on every frame of
 * the screen would keep the page, its compositor and the GPU process awake
 * between two drawings, with nothing drawn.
 *
 * A drawing is only ever made in the frame of the screen it was wanted for:
 * one made a frame early or late shows as a stutter. What the clock chooses
 * is how to be woken for that frame, and for as few others as it can.
 */
/** Draws a scene's frame if its time has come; returns when it wants the next one, on the clock it is given. */
type Turn = (now: number, period: number) => number;
const turning = new Set<Turn>();
let request = 0;
let timer = 0;
/** When the screen's last frame came, if this one was asked for straight after it: the two then say how fast the screen is. */
let before = 0;
/** When the timer asked for the frame being waited for. */
let asked = 0;
/**
 * Whether the browser answered the last frame a timer asked for at once, with
 * the frame of the screen it was asked in: Chromium does, once its compositor
 * has gone back to sleep, where others wait for the screen's next frame.
 */
let prompt = false;
/** Milliseconds between two frames of this screen: 16.7 at 60 Hz, 8.3 at 120 Hz. Taken for slow until measured, which costs a few frames asked for and left alone. */
let period = 1000 / 60;
/** The last few measures of it: the middle one is kept, so a frame that ran late or early says nothing. */
const gaps: number[] = [];
/** A frame no further away than this many frames of the screen is waited for by asking for each of them: the compositor is still awake that soon after a drawing, and answers a timer either way. */
const NEAR = 2.25;
/** From this many frames of the screen away, a compositor left alone is asleep again when the frame comes. */
const FAR = 3.5;
/** How long before the frame wanted the timer asks, in frames of the screen: early in the one before, whose answer, if it comes at once, is left alone and the next one asked for. Right wherever the browser stands, for one wake more. */
const LEAD = 0.8;
/** Milliseconds into the frame wanted at which the timer asks, when the answer is known to come at once: it is then that frame, and the only wake. */
const INTO = 1;

function loop(now: number): void {
  request = 0;
  if (asked > 0) prompt = now < asked;
  asked = 0;
  if (before > 0) {
    if (gaps.push(clamp(now - before, 4, 50)) > 5) gaps.shift();
    period = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
  }
  let due = Infinity;
  for (const turn of turning) due = Math.min(due, turn(now, period));
  // Unless a scene that joined meanwhile has already asked.
  if (turning.size > 0 && !request && !timer) attend(due, now);
}

/** Be there for the frame of the screen that comes at `due`, or the first one after it. */
function attend(due: number, now: number): void {
  const away = (due - now) / period;
  if (away <= NEAR) {
    before = now;
    request = requestAnimationFrame(loop);
    return;
  }
  before = 0;
  const at = prompt && away >= FAR ? due + INTO : due - period * LEAD;
  timer = window.setTimeout(() => {
    timer = 0;
    asked = performance.now();
    request = requestAnimationFrame(loop);
  }, at - performance.now());
}

function halt(): void {
  cancelAnimationFrame(request);
  clearTimeout(timer);
  request = timer = 0;
}

/** A scene that joins has a frame to draw now, whatever the others were waiting for. */
function join(turn: Turn): void {
  turning.add(turn);
  halt();
  before = asked = 0;
  request = requestAnimationFrame(loop);
}

function leave(turn: Turn): void {
  turning.delete(turn);
  if (turning.size === 0) halt();
}

/** How many frames of the screen from one drawing to the next, to draw `rate` times a second. */
function strideFor(rate: number, every: number): number {
  return Math.max(1, Math.round(1000 / rate / every));
}

export interface MountOptions {
  /** Draw the finished scene once and leave it still. */
  still?: boolean;
}

/** Show `scene` in `host`, which gives it its box; returns what undoes it. */
export function mount(host: HTMLElement, scene: Scene, { still = false }: MountOptions = {}): () => void {
  const play = new Play(scene, still);
  const isDark = () => document.documentElement.classList.contains("dark");
  let inks = readInks(host);
  let light = lightFor(isDark());
  let [width, height] = [host.clientWidth, host.clientHeight];
  play.resize(width, height);

  /** A canvas as wide as the box and taller (BLEED); the stylesheet stands it on the box's bottom edge, and it takes no click, so what it overlaps still works. */
  const sheet = (): HTMLCanvasElement => {
    const made = document.createElement("canvas");
    made.style.height = `${(1 + BLEED) * 100}%`;
    return made;
  };
  /** A plain picture of what a WebGL canvas has just drawn, in the same place: it costs nothing to keep on the page. */
  const pictureOf = (drawn: HTMLCanvasElement, picture = sheet()): HTMLCanvasElement => {
    picture.width = drawn.width;
    picture.height = drawn.height;
    picture.style.width = drawn.style.width;
    picture.style.height = drawn.style.height;
    picture.getContext("2d")?.drawImage(drawn, 0, 0);
    return picture;
  };

  /** Called when the page's colours may have changed, and when the box has. */
  let redraw = () => {};
  const restyle = new MutationObserver(() => {
    inks = readInks(host);
    light = lightFor(isDark());
    redraw();
  });
  restyle.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-page-theme", "style"] });
  restyle.observe(host, { attributes: true, attributeFilter: ["class", "style"] });
  const resized = new ResizeObserver((entries) => {
    const box = entries[entries.length - 1].contentRect;
    if (box.width === width && box.height === height) return;
    [width, height] = [box.width, box.height];
    play.resize(width, height);
    redraw();
  });
  resized.observe(host);

  if (still) {
    // WebGL draws the scene once on a canvas of its own, which is given back as soon as it is copied.
    const picture = sheet();
    host.append(picture);
    const paint = () => {
      if (width === 0 || height === 0) return;
      const drawn = document.createElement("canvas");
      let renderer: Renderer;
      try {
        // One frame is no burden to any machine: it is drawn finely.
        renderer = new Renderer(drawn, play.mesh);
      } catch {
        host.dataset.state = "off";
        return;
      }
      renderer.resize(width, height * (1 + BLEED), Math.min(window.devicePixelRatio || 1, DENSITY));
      play.pose();
      if (renderer.render(play.shot, light, inks)) {
        pictureOf(drawn, picture);
        host.dataset.state = "still";
      }
      renderer.dispose();
    };
    // A window being dragged to a new size asks many times over: the last one is drawn.
    let pending = 0;
    redraw = () => {
      clearTimeout(pending);
      pending = window.setTimeout(paint, 120);
    };
    paint();
    return () => {
      clearTimeout(pending);
      restyle.disconnect();
      resized.disconnect();
      picture.remove();
    };
  }

  let renderer: Renderer | null = null;
  let canvas: HTMLCanvasElement | null = null;
  /** What stands for the scene while it sleeps. */
  let picture: HTMLCanvasElement | null = null;
  let shown = false;
  let dead = false;

  const forget = () => {
    canvas?.removeEventListener("webglcontextlost", lost);
    canvas?.remove();
    renderer = canvas = null;
  };
  /** The browser took the context away: the next frame starts again on a new canvas. */
  const lost = (event: Event) => {
    event.preventDefault();
    forget();
  };
  /** A canvas and its context, made when there is a frame to draw; it joins the page once that frame is on it. */
  const open = (): Renderer | null => {
    if (renderer || dead) return renderer;
    const made = sheet();
    try {
      // Counted as the renderer will round them, so a scene that proved too dear is not taken for a smaller one.
      const density = Math.min(window.devicePixelRatio || 1, DENSITY);
      renderer = new Renderer(made, play.mesh, fine(Math.round(width * density) * Math.round(height * (1 + BLEED) * density)));
    } catch {
      // No WebGL. A scene that was never shown gives its room back; one that was keeps its box, empty.
      dead = true;
      if (!shown) host.dataset.state = "off";
      return null;
    }
    made.addEventListener("webglcontextlost", lost);
    canvas = made;
    return renderer;
  };
  const close = () => {
    const held = renderer;
    // Stop listening first: giving the context back is a loss too.
    forget();
    held?.dispose();
  };

  // The pointer: the scene turns a little towards it, and can be grabbed and spun.
  let pointer: [number, number] | null = null;
  let grab: { id: number; x: number; moved: number } | null = null;
  const pointing: Pointing = { x: 0, y: 0, across: 0, up: 0 };

  let then = 0;
  /** When the next frame is wanted, on the clock the frames are given. */
  let due = 0;
  let active = false;
  let resting = false;
  /** When the page was last touched, on the clock the frames are given. */
  let touched = performance.now();
  const lively = modest() ? CALM : LIVELY;

  const draw = (seconds: number) => {
    if (width === 0 || height === 0) return;
    const target = open();
    if (!target || !canvas) return;
    let at: Pointing | null = null;
    if (pointer) {
      const box = host.getBoundingClientRect();
      pointing.x = pointer[0] - box.left;
      pointing.y = pointer[1] - box.top;
      // From the middle of the scene: -1 to 1 across the window, and up.
      pointing.across = clamp((pointer[0] - (box.left + box.width / 2)) / (window.innerWidth / 2), -1, 1);
      pointing.up = clamp((box.top + box.height / 2 - pointer[1]) / (window.innerHeight / 2), -1, 1);
      at = pointing;
    }
    play.step(seconds, at);
    target.resize(width, height * (1 + BLEED), Math.min(window.devicePixelRatio || 1, target.fine ? DENSITY : PLAIN_DENSITY));
    if (!target.render(play.shot, light, inks)) return;
    if (!canvas.isConnected) {
      // Its first frame is on it: it takes its place, or that of the picture that stood for it.
      if (picture) {
        canvas.dataset.swap = "";
        picture.replaceWith(canvas);
        picture = null;
      } else host.append(canvas);
    }
    if (!shown) {
      shown = true;
      host.dataset.state = "on";
    }
    const pixels = canvas.width * canvas.height;
    if (target.fine && (target.cost ?? 0) > DEAR) ceiling = Math.min(ceiling, pixels);
    // Too dear for this machine's graphics card, as this scene or a smaller one has shown: the next frame is drawn on a plain canvas.
    const plainer = target.fine && pixels >= ceiling;
    if (!plainer && !play.asleep) return;
    // A picture of this frame stands for the scene, and WebGL is let go: for good if it is asleep, until that next frame otherwise.
    picture = pictureOf(canvas);
    picture.dataset.swap = "";
    canvas.replaceWith(picture);
    close();
    if (plainer) return;
    resting = true;
    leave(turn);
  };

  const turn: Turn = (now, every) => {
    // The frame of the screen nearest to the time wanted; one that comes sooner is left alone.
    if (now < due - every / 2) return due;
    play.absent = now - touched > AWAY;
    const seconds = then > 0 ? Math.min((now - then) / 1000, 0.1) : 0;
    then = now;
    draw(seconds);
    // Counted in frames of the screen from this one, so the scene keeps step with it.
    return due = now + strideFor(play.busy ? lively : CALM, every) * every;
  };
  const start = () => {
    then = 0;
    due = 0;
    join(turn);
  };
  /** Someone is there: a scene that was nodding off or asleep starts again. */
  const rouse = () => {
    play.wake();
    if (!resting || !active) return;
    resting = false;
    start();
  };
  const touch = () => {
    touched = performance.now();
    rouse();
  };

  // Nothing runs while the scene cannot be seen.
  let onScreen = false;
  let closing = 0;
  const sync = () => {
    const seen = onScreen && !document.hidden;
    if (seen === active) return;
    active = seen;
    clearTimeout(closing);
    if (!active) {
      leave(turn);
      closing = window.setTimeout(close, KEEP);
    } else if (resting) touch();
    else start();
  };
  const watch = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    sync();
  }, { rootMargin: "80px" });
  watch.observe(host);
  document.addEventListener("visibilitychange", sync);
  // A canvas that changes size is wiped: it is drawn again before the page is painted.
  redraw = () => {
    if (resting) rouse();
    else if (active && renderer) draw(0);
  };

  const onMove = (event: PointerEvent) => {
    touch();
    pointer ??= [0, 0];
    pointer[0] = event.clientX;
    pointer[1] = event.clientY;
    if (!grab || event.pointerId !== grab.id) return;
    grab.moved = Math.max(grab.moved, Math.abs(event.clientX - grab.x));
    play.turn((grab.x - event.clientX) * 0.55);
  };
  const onLeave = () => { pointer = null; };
  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    grab = { id: event.pointerId, x: event.clientX, moved: 0 };
    host.setPointerCapture(event.pointerId);
    host.dataset.grabbed = "";
    play.grab();
  };
  /** Let go; true when it was a click and not a turn. A finger that lifts points at nothing any more. */
  const letGo = (event: PointerEvent): boolean => {
    if (event.pointerType !== "mouse") pointer = null;
    if (!grab || event.pointerId !== grab.id) return false;
    const tapped = grab.moved < 5;
    grab = null;
    delete host.dataset.grabbed;
    play.drop();
    return tapped;
  };
  const onUp = (event: PointerEvent) => {
    if (!letGo(event)) return;
    const box = host.getBoundingClientRect();
    play.tap(event.clientX - box.left, event.clientY - box.top);
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  // Any gesture on the page says someone is there, wherever it lands.
  window.addEventListener("pointerdown", touch, { passive: true });
  window.addEventListener("keydown", touch, { passive: true });
  window.addEventListener("scroll", touch, { passive: true, capture: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  host.addEventListener("pointerdown", onDown);
  host.addEventListener("pointerup", onUp);
  // The browser takes a gesture over to scroll the page: that is no click.
  host.addEventListener("pointercancel", letGo);

  return () => {
    leave(turn);
    clearTimeout(closing);
    restyle.disconnect();
    resized.disconnect();
    watch.disconnect();
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", touch);
    window.removeEventListener("keydown", touch);
    window.removeEventListener("scroll", touch, { capture: true });
    document.documentElement.removeEventListener("pointerleave", onLeave);
    host.removeEventListener("pointerdown", onDown);
    host.removeEventListener("pointerup", onUp);
    host.removeEventListener("pointercancel", letGo);
    delete host.dataset.grabbed;
    picture?.remove();
    close();
  };
}
