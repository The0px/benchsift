import { recordLight, songStar } from "@/lib/record-light";
import { callAttacks, callEvent, callPose, pulse } from "@/lib/kingfisher-call";
import type { FollowRecord, RecordFrame } from "@/lib/record-pickup";
import { isDark, runFrames, type Frames } from "@/lib/season-stage";

export { callPose };
export const portraitSizes = { perched: 512, flight: 384, watching: 256 } as const;
export type Portrait = keyof typeof portraitSizes;
const FRAME_MS = 1000 / 60;
const gestureDuration = { look: 580, select: 670, compare: 810, remove: 580, copied: 670 };
type Gesture = keyof typeof gestureDuration;
export interface MascotHandle {
  follow?: FollowRecord;
  respond: (gesture: Gesture, target?: Element | null) => void;
}

export function selectionGesture(previous: number, next: number): Gesture {
  if (next < previous) return "remove";
  if (next === previous) return "look";
  return next === 2 ? "compare" : "select";
}

/** Source rectangle in the WebP, position on the bird and optional size of the lens. */
type Tile = [left: number, top: number, width: number, height: number, x: number, y: number, lensSize?: number];
interface PortraitMap {
  body: Tile;
  wing: Tile;
  head: Tile;
  bill: Tile;
  crest: Tile;
  eye: Tile;
  neck: [number, number];
  shoulder: [number, number];
  angle: number;
}

async function loadPortrait(pose: Portrait, signal: AbortSignal) {
  const image = new Image();
  image.src = `/mascot/kingfisher-${pose}-parts.webp`;
  const [response] = await Promise.all([fetch("/mascot/kingfisher-poses.json", { signal }), image.decode()]);
  if (!response.ok) throw new Error("Missing portrait map");
  const maps: Record<Portrait, PortraitMap> = await response.json();
  return { image, map: maps[pose], pose };
}

const quiet = { attention: 0, nod: 0, wing: 0, crest: 0, blink: 0 };

/** The eyes go to the new choice first. A pair gets a little wing salute. */
export function gesturePose(gesture: Gesture, t: number) {
  const look = pulse(t, 0, 0.095, 0.58);
  const bow = pulse(t, 0.072, 0.223, 0.397);
  const lift = pulse(t, 0.242, 0.405, 0.667);
  switch (gesture) {
    case "compare":
      return {
        attention: look, nod: -0.07 * bow + 0.112 * lift, crest: 0.89 * lift,
        wing: 0.035 * bow - 0.127 * lift + 0.038 * pulse(t, 0.512, 0.638, 0.806),
        blink: pulse(t, 0.346, 0.412, 0.518),
      };
    case "copied":
      return { attention: look, nod: 0.086 * bow, wing: -0.072 * bow, crest: 0.62 * lift, blink: pulse(t, 0.157, 0.226, 0.344) };
    case "remove":
      return { ...quiet, attention: look, nod: -0.09 * bow, wing: 0.045 * bow, blink: pulse(t, 0.085, 0.154, 0.234) };
    case "select":
      return { ...quiet, attention: look, nod: -0.088 * bow + 0.045 * lift, wing: -0.061 * lift, crest: 0.54 * lift };
    case "look":
      return { ...quiet, attention: look, nod: -0.059 * bow, crest: 0.47 * bow };
  }
}

/** A quick eye movement followed by the slower turn of the neck. Snap to rest to stop the clock. */
function approach(current: number, target: number, elapsed: number, speed: number) {
  return Math.abs(target - current) < 0.004 ? target : target + (current - target) * Math.exp(-elapsed * speed);
}

type Gaze = { x: number; y: number; turn: number; tilt: number };

/** Project travel at the bill tip and the iris. Accumulate subpixel motion
 * against the last painted frame so that a slow drag still moves the bird. */
export function gazeMoved(a: Gaze, b: Gaze, pixels: number) {
  const tip = 0.46 * Math.abs(0.036 * (b.turn - a.turn) - 0.174 * (b.tilt - a.tilt));
  const neck = 0.012 * Math.abs(b.turn - a.turn);
  const iris = 0.024 * Math.hypot(b.x - a.x, b.y - a.y);
  return (Math.max(tip, iris) + neck) * pixels >= 0.5;
}

function painter(ctx: CanvasRenderingContext2D, { image, map, pose }: Awaited<ReturnType<typeof loadPortrait>>) {
  let light: ReturnType<typeof recordLight> | undefined;
  function draw([left, top, w, h, x, y, lens]: Tile, frame = 0, cols = 1) {
    ctx.drawImage(image, left + (frame % cols) * w, top + Math.floor(frame / cols) * h, w, h, x, y, lens ?? w, lens ?? h);
  }

  // Blend the neighbouring photographs on a 7 × 7 grid. The reflection
  // stays on the glass as the iris moves underneath it.
  function eye(x: number, y: number) {
    const u = Math.min(6, Math.max(0, 3 + 3 * x)), v = Math.min(6, Math.max(0, 3 + 3 * y));
    const l = Math.floor(u), t = Math.floor(v), index = t * 7 + l;
    const dx = u - l, dy = v - t;
    let total = 0;
    function blend(frame: number, weight: number) {
      if (weight <= 0) return;
      total += weight;
      ctx.globalAlpha = weight / total;
      draw(map.eye, frame, 7);
    }
    blend(index, (1 - dx) * (1 - dy));
    blend(index + 1, dx * (1 - dy));
    blend(index + 7, (1 - dx) * dy);
    blend(index + 8, dx * dy);
    ctx.globalAlpha = 1;
  }

  return (size: number, x: number, y: number, turn: number, tilt: number, time: number, blink: number, gesture = quiet, carry = 0,
    frame?: RecordFrame | null, whistle = 0,
  ) => {
    const { jaw, rise, nod, crest, wing, blink: closing } = callPose(time);
    const [neckX, neckY] = map.neck;
    const [armX, armY] = map.shoulder;
    // A call can overlap the catch. Keep the upper bill on the star's path
    // while the lower bill, feathers and lids perform the call independently.
    const grip = frame?.grip;
    const blend = grip?.bend ?? 0;
    const free = 1 - carry;
    const attention = 1 - 0.83 * rise * free;
    const rest = nod * free + gesture.nod + (0.036 * turn - 0.174 * tilt) * attention;
    const angle = rest + ((grip?.angle ?? rest) - rest) * blend;
    const axis = map.angle + angle;
    const gazeX = x * attention, gazeY = y * attention - 0.52 * rise * free;
    ctx.clearRect(0, 0, size, size);
    draw(map.body);
    frame?.step?.(ctx);
    ctx.save();
    ctx.translate(armX, armY);
    ctx.rotate((wing * free + gesture.wing) * (1 - blend) + (grip?.wing ?? 0) * blend);
    ctx.translate(-armX, -armY);
    draw(map.wing);
    ctx.restore();
    frame?.feather?.(ctx);
    ctx.save();
    const homeX = neckX + size * 0.012 * turn * attention;
    const homeY = neckY - size * (0.012 * rise + 0.008 * jaw) * free;
    ctx.translate(homeX + ((grip?.x ?? homeX) - homeX) * blend, homeY + ((grip?.y ?? homeY) - homeY) * blend);
    ctx.rotate(angle);
    ctx.translate(-neckX, -neckY);
    draw(map.head);
    // A click can start a trill while the jaws are loaded. Keep the
    // sleeve supported and answer with the eye, wing and crest.
    const opening = 8 * Math.max(jaw, whistle);
    draw(map.bill, Math.round(opening + ((grip?.jaw ?? opening) - opening) * blend), 3);
    draw(map.crest, Math.round(5 * Math.max(crest, gesture.crest, blend * (grip?.crest ?? 0))), 2);
    eye(gazeX * Math.cos(axis) + gazeY * Math.sin(axis), gazeY * Math.cos(axis) - gazeX * Math.sin(axis));
    const eyelid = Math.round(5 * Math.max(closing, blink, gesture.blink, grip?.blink ?? 0));
    if (eyelid) draw(map.eye, 48 + eyelid, 7);
    // Sample the tip in the moving head's coordinates. The stars then fly
    // in the fixed portrait, so a change of gaze can't turn the whole arc.
    const reply = pose === "perched" ? frame?.reply : undefined;
    const voice = reply ?? time;
    const tip = voice >= callAttacks[0] && voice < 1.55 &&
      (reply !== undefined || (pose !== "watching" && document.documentElement.dataset.season === "newyear"))
      ? ctx.getTransform().transformPoint(pose === "perched" ? { x: 21.5, y: 195.5 } : { x: 16, y: 151 }) : null;
    ctx.restore();
    frame?.foreground?.(ctx);
    if (tip) {
      light ??= recordLight(ctx);
      const ratio = size / ctx.canvas.width;
      const rim = !isDark();
      for (let i = 0; i < callAttacks.length; i++) {
        const star = songStar(i, voice, tip.x * ratio, tip.y * ratio);
        if (!star) continue;
        ctx.save();
        ctx.translate(star.x, star.y);
        ctx.scale(star.scale, star.scale);
        light(star.angle, rim);
        ctx.restore();
      }
    }
  };
}

/** The still reserves the space at SSR. No canvas work or atlas download until a gesture. */
export function startKingfisher(
  pose: Portrait,
  button: HTMLButtonElement,
  canvas: HTMLCanvasElement,
  setSinging: (playing: boolean) => void,
  record?: HTMLAudioElement | null,
): MascotHandle & { stop: () => void; setLevel: (value: number) => void } {
  const size = portraitSizes[pose];
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let audio: HTMLAudioElement | undefined;
  let level = 100;
  let inView = false;
  let tracking: AbortController | undefined;
  let frames: Frames | undefined;
  let retryAfter = 0;
  let draw: ReturnType<typeof painter> | undefined;
  let eyeX = 0, eyeY = 0;
  let pointer: { x: number; y: number } | undefined;
  let x = 0, y = 0, turn = 0, tilt = 0;
  let targetX = 0, targetY = 0, dirty = true;
  let wink = -Infinity;
  let reaction: { gesture: Gesture; x: number; y: number; start: number } | undefined;
  let last: Gaze | undefined;
  let elapsed = 0;
  let exposure: RecordFrame | null = null;

  const step = (delta: number, paired = false) => {
    if (!draw || !tracking || (exposure?.clocked && !paired)) return null;
    // At 120 Hz two adjacent ticks can land in the shared clock's tolerance.
    // Keep the elapsed time but paint once for that pair.
    elapsed += delta;
    if (!paired && elapsed < 0.012) return FRAME_MS;
    const dt = elapsed;
    elapsed = 0;
    if (dirty) {
      dirty = false;
      const { left, top, width } = button.getBoundingClientRect();
      const pixels = Math.min(size, Math.ceil(width * Math.min(2, window.devicePixelRatio || 1)));
      if (pixels !== canvas.width) {
        last = undefined;
        canvas.width = canvas.height = pixels;
        canvas.getContext("2d")?.scale(pixels / size, pixels / size);
      }
      const dx = pointer ? pointer.x - left - eyeX * width : 0;
      const dy = pointer ? pointer.y - top - eyeY * width : 0;
      const distance = Math.hypot(dx, dy, Math.max(48, 0.42 * width));
      targetX = dx / distance;
      targetY = dy / distance;
    }
    const now = performance.now();
    const age = (now - wink) / 1000;
    const time = audio && !audio.paused && audio.readyState >= 3 ? audio.currentTime : -1;
    const singing = time >= 0 && time < 1.57;
    // A paused deck holds its pose. The same draw also answers a scrub,
    // a live call or a pointer movement, without a second playback loop.
    const dancing = exposure?.action;
    if (reaction && now - reaction.start > gestureDuration[reaction.gesture]) reaction = undefined;
    let motion = quiet;
    let guideX = -0.74, guideY = 0.67, carry = 0, whistle = 0;
    if (dancing) {
      whistle = dancing.whistle;
      carry = dancing.carry;
      guideX = dancing.x;
      guideY = dancing.y;
      motion = dancing;
      if (singing) {
        const gain = Math.max(carry, 1 - Math.min(1, time * 10, (1.57 - time) * 5));
        // A live call must not change the stored pose of a paused record.
        motion = {
          nod: dancing.nod * gain, wing: dancing.wing * gain, crest: dancing.crest * gain,
          attention: dancing.attention * gain, blink: dancing.blink,
        };
      }
    }
    let aimX = targetX + (guideX - targetX) * motion.attention;
    let aimY = targetY + (guideY - targetY) * motion.attention;
    if (reaction && !singing) {
      // A glance or salute can join the rhythm. Leave the existing pose
      // untouched whenever the bill is supporting the arm or the star.
      const response = gesturePose(reaction.gesture, (now - reaction.start) / 1000);
      const free = 1 - Math.max(carry, exposure?.grip?.bend ?? 0);
      aimX += (reaction.x - aimX) * response.attention * free;
      aimY += (reaction.y - aimY) * response.attention * free;
      motion = {
        attention: motion.attention,
        nod: motion.nod + response.nod * free,
        wing: motion.wing + response.wing * free,
        blink: Math.max(motion.blink, response.blink * free),
        crest: Math.max(motion.crest, response.crest * free),
      };
    }
    x = approach(x, aimX, dt, 30);
    y = approach(y, aimY, dt, 30);
    turn = carry === 1 ? aimX : approach(turn, aimX, dt, 12);
    tilt = carry === 1 ? aimY : approach(tilt, aimY, dt, 12);
    const following = x !== aimX || y !== aimY || turn !== aimX || tilt !== aimY;
    const emphasis = singing || Boolean(reaction) || age < 0.135;
    const moving = emphasis || Boolean(exposure?.running);
    const visible = Boolean(pointer) || moving || following || Boolean(dancing);
    const gaze = { x, y, turn, tilt };
    if (visible && (paired || moving || !last || gazeMoved(last, gaze, canvas.width))) {
      draw(size, x, y, turn, tilt, time, pulse(age, 0, 0.049, 0.135), motion, carry, exposure, whistle);
      last = moving ? undefined : gaze;
    }
    if (!visible) last = undefined;
    button.toggleAttribute("data-animated", visible);
    if (!following && !moving) return null;
    return FRAME_MS;
  };

  // A playing or dragged deck paints the two canvases in one runFrames
  // callback. The portrait's usual loop handles the pointer and solo calls.
  let readyForRecord: (() => void) | undefined;
  const follow: FollowRecord = (frame, delta, ready) => {
    readyForRecord = frame && (!draw || !tracking) ? ready : undefined;
    const previous = exposure;
    exposure = frame;
    if (!frame) {
      if (previous) {
        last = undefined;
        if (!tracking) button.removeAttribute("data-animated");
        else if (draw) wake();
      }
    } else if (tracking) {
      if (draw) step(delta, true);
      if (!draw || !frame.clocked) wake();
    }
    return Boolean(draw && tracking);
  };

  function showPortrait() {
    if (!tracking) return;
    if (draw && readyForRecord) {
      // Decoding and visibility callbacks can finish in either order.
      // Let the turntable draw one paired pose even if the song is paused.
      const refresh = readyForRecord;
      readyForRecord = undefined;
      refresh();
    } else wake();
  }

  function wake() {
    // While the deck owns exposure, its next tick will pick up the new
    // gaze. A second wake per pointer event would only schedule empty ticks.
    if (!tracking || (draw && exposure?.clocked)) return;
    if (frames) return frames.wake();
    if (draw) {
      frames = runFrames(step, { idleAfter: Infinity });
      return;
    }
    if (performance.now() < retryAfter) return;
    retryAfter = Infinity;
    void loadPortrait(pose, signal).then((portrait) => {
      if (signal.aborted) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const [, , , , left, top, diameter = 0] = portrait.map.eye;
      eyeX = (left + diameter / 2) / size;
      eyeY = (top + diameter / 2) / size;
      draw = painter(ctx, portrait);
      showPortrait();
    }).catch(() => {
      // The still and the song continue to work if the parts sheet is offline.
      retryAfter = performance.now() + 15000;
    });
  }

  const respond: MascotHandle["respond"] = (gesture, target) => {
    if (!tracking) return;
    const box = button.getBoundingClientRect();
    const dest = target && target !== document.body ? target.getBoundingClientRect() : null;
    const focus = dest ? { x: dest.left + dest.width / 2, y: dest.top + dest.height / 2 } : pointer;
    const dx = focus ? focus.x - box.left - box.width / 2 : -1;
    const dy = focus ? focus.y - box.top - box.height / 2 : 1;
    const distance = Math.max(1, Math.hypot(dx, dy));
    reaction = { gesture, x: dx / distance, y: dy / distance, start: performance.now() };
    dirty = true;
    wake();
  };

  function stopSong() {
    if (!audio || audio.paused) return;
    audio.pause();
    audio.currentTime = 0;
    setSinging(false);
    frames?.wake();
  }

  function setLevel(value: number) {
    level = value;
    if (!audio) return;
    audio.volume = level / 100;
    audio.muted = level === 0;
  }

  function sing() {
    if (audio && !audio.paused) return stopSong();
    reaction = undefined;
    if (!audio) {
      audio = new Audio("/mascot/play/kingfisher-call.mp3");
      setLevel(level);
      audio.addEventListener("playing", () => {
        wake();
        if (record && audio && !audio.paused && tracking) {
          record.dispatchEvent(new CustomEvent(callEvent, { detail: audio }));
        }
      }, { signal });
      audio.addEventListener("pause", () => {
        if (audio?.paused) {
          setSinging(false);
          frames?.wake();
        }
      }, { signal });
    }
    setSinging(true);
    void audio.play().catch(() => {
      if (!signal.aborted && audio?.paused) setSinging(false);
    });
    wake();
  }

  function rest() {
    if (!pointer) return;
    pointer = undefined;
    dirty = true;
    if (draw) wake();
  }

  function sync() {
    if (signal.aborted) return;
    const visible = inView && !document.hidden;
    if (!visible) stopSong();
    if (!visible || still.matches) {
      tracking?.abort();
      tracking = undefined;
      frames?.stop();
      frames = undefined;
      pointer = undefined;
      last = reaction = undefined;
      x = y = turn = tilt = elapsed = 0;
      dirty = true;
      // The deck holds its last exposure off screen, including the grip.
      // Keep that still until a new paired exposure or an explicit reset.
      if (!exposure || still.matches) button.removeAttribute("data-animated");
      return;
    }
    if (tracking) return;
    tracking = new AbortController();
    const options = { passive: true, signal: tracking.signal };
    const update = () => { dirty = true; wake(); };
    window.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      pointer = { x: event.clientX, y: event.clientY };
      update();
    }, options);
    window.addEventListener("pointerout", (event) => { if (!event.relatedTarget) rest(); }, options);
    window.addEventListener("blur", rest, options);
    window.addEventListener("scroll", () => { if (pointer) update(); }, options);
    window.addEventListener("resize", () => { if (draw) update(); }, options);
    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "touch" && performance.now() - wink > 1600) {
        wink = performance.now();
        wake();
      }
    }, options);
    if (exposure) showPortrait();
    if (record) {
      for (const type of ["playing", "seeked", "pause", "ended", "emptied"]) record.addEventListener(type, wake, options);
    }
    if ((audio && !audio.paused) || (record && !record.paused)) wake();
  }

  const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); });
  // Use the entire jacket while handling a record. The control for the
  // bird can be out of view with the handle still visible at the edge.
  observer.observe(button.closest("[data-record-art]") ?? button);
  button.addEventListener("click", sing, { signal });
  document.addEventListener("visibilitychange", sync, { signal });
  still.addEventListener("change", sync, { signal });
  function stop() {
    observer.disconnect();
    lifetime.abort();
    tracking?.abort();
    frames?.stop();
    audio?.pause();
    button.removeAttribute("data-animated");
  }
  return { respond, stop, follow, setLevel };
}
