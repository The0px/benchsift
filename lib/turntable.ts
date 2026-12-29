import { files } from "@/docs/mascot-export.json";
import { runFrames, type Frames } from "@/lib/season-stage";
import { callEvent, changeCue, exposureDelay, records, starCue, type Side } from "@/lib/record-motion";
import { connectGroove, rotations } from "@/lib/record-groove";
import type { FollowRecord } from "@/lib/record-pickup";

export type Playback = "idle" | "playing" | "error";
// Every plate keeps its own cache key. When the arrangement of the parts
// changes, an older sheet would draw the wrong tile under the bird's bill.
type RecordArt = `turntable-${Side | "lift"}.webp` | "turntable.json";
export const turntableArt = (file: RecordArt) => "/mascot/" + file + "?v=" + files[file].sha256.slice(0, 12);

export const duration = (time: number) => {
  const total = Math.max(0, Math.round(time));
  return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
};

// Audio starts in the user gesture. Load the drawing code and atlas together
// only once a visible record or the bird’s call needs an animation.
async function loadPainter(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const [{ makePainter }, response] = await Promise.all([
    import("@/lib/record-painter"),
    fetch(turntableArt("turntable.json"), { signal }),
  ]);
  return makePainter(canvas, response, signal);
}

type RecordView = {
  canvas: HTMLCanvasElement;
  counter: HTMLSpanElement;
  groove: HTMLDivElement;
  follow: FollowRecord;
  visible: boolean;
  release: () => void;
};

/** One transport per document. The sidebar and mobile sheet
 * can come and go independently of the audio and of the pickup position. */
export function startTurntable(audio: HTMLAudioElement, change: (state: Playback) => void) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const views = new Set<RecordView>();
  const visible = () => {
    for (const view of views) if (view.visible) return true;
    return false;
  };
  const release = () => { for (const view of views) view.release(); };
  let side: Side = audio.dataset.side === "b" ? "b" : "a";
  let frames: Frames | undefined;
  let paint: Awaited<ReturnType<typeof loadPainter>>;
  let plate: HTMLCanvasElement | undefined;
  let loading = false;
  let drawTime = 0;
  // A film may point to a particular exposure. Keep its time independent
  // of the audio element until the listener explicitly requests the song.
  let cueTime = 0;
  const position = () => cueTime || audio.currentTime;
  let preview: number | null = null;
  let offset = 0;
  let drag: { time: number; offset: number } | undefined;
  let request = 0;
  let call: HTMLAudioElement | undefined;
  let lift: HTMLImageElement | undefined;

  // Keep the last pair of pictures when the tab or player goes away.
  // Restoring an observer can take a frame. Showing the unladen poster
  // in that frame would momentarily drop the pickup out of the bill.
  const suspend = () => {
    frames?.stop();
    frames = undefined;
    call = undefined;
  };
  const reset = () => {
    suspend();
    drawTime = 0;
    for (const { canvas, follow } of views) {
      follow(null, 0);
      canvas.hidden = true;
    }
  };
  const park = () => {
    if (position() > 0 && drawTime > 0 && !still.matches) suspend();
    else reset();
  };
  const frame = (dt: number) => {
    if (!paint || !plate || still.matches || document.hidden || !visible()) return null;
    const running = preview == null && !audio.paused && !audio.ended && audio.readyState >= 3;
    if (preview != null) drawTime = preview;
    // A native seek updates currentTime before the decoder is ready.
    // Pausing and seeking in one event must use that new position.
    else if (running || audio.paused || audio.seeking) drawTime = position();
    if (call && (call.paused || call.ended || call.currentTime >= 2)) call = undefined;
    const show = running || drawTime > 0 || Boolean(call);
    const exposure = show ? paint(side, drawTime, running, call?.currentTime ?? -1, offset, lift) : null;
    // Print the mechanism once. Each visible bird takes that exact pose,
    // including the foreground part of the grip. Wait for its own atlas.
    let printed = false;
    for (const { visible, canvas, follow } of views) {
      if (!visible) continue;
      const ready = follow(exposure, dt, wake);
      canvas.hidden = !show || ((running || drawTime > 0) && (!exposure || !ready));
      if (canvas.hidden) continue;
      if (canvas.width !== plate.width || canvas.height !== plate.height) {
        canvas.width = plate.width;
        canvas.height = plate.height;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(plate, 0, 0);
      printed = true;
    }
    // Each pending image will wake the shared clock on decode. A slow
    // connection or an unreadable plate should not spin a hidden canvas.
    if (running && !printed) return null;
    return running || call ? exposureDelay(side, drawTime, exposure?.calls, Boolean(call)) : null;
  };
  const wake = () => {
    if (signal.aborted || still.matches || document.hidden || !visible()) return;
    // A call needs only the tiny map. Fetch the moving arm and
    // both labels with the first record, even if the jacket lit up earlier.
    if ((!audio.paused || preview != null || drawTime > 0) && !lift) {
      lift = new Image();
      lift.addEventListener("load", () => frames?.wake(), { signal, once: true });
      lift.addEventListener("error", () => { lift = undefined; }, { signal, once: true });
      lift.src = turntableArt("turntable-lift.webp");
    }
    if (frames) return frames.wake();
    if ((audio.paused && !call && preview == null && !drawTime) || loading) return;
    if (paint) {
      frames = runFrames(frame, { idleAfter: Infinity });
      return;
    }
    loading = true;
    plate ??= document.createElement("canvas");
    void loadPainter(plate, signal).then((draw) => {
      paint = draw;
      loading = false;
      if (draw) wake();
    }).catch(() => { loading = false; }); // The still and music remain available.
  };
  const pause = () => {
    ++request;
    if (!audio.paused) audio.pause();
    change("idle");
    frames?.wake();
  };
  const updateTime = () => {
    const length = records[side].seconds;
    const time = Math.min(length, preview ?? (audio.ended ? length : position()));
    const label = duration(length - time);
    const value = time.toFixed(2);
    // One beat on A is shorter than half a second. Read the new position
    // even when the visible clock still shows the same whole second.
    const place = value + " s / " + length + " s";
    const text = document.documentElement?.lang?.startsWith("fr") ? place.replaceAll(".", ",") : place;
    for (const { counter, groove } of views) {
      if (counter.textContent !== label) counter.textContent = label;
      if (groove.getAttribute("aria-valuenow") !== value) groove.setAttribute("aria-valuenow", value);
      if (groove.getAttribute("aria-valuetext") !== text) groove.setAttribute("aria-valuetext", text);
    }
  };
  // An indexed AAC track lands on the requested groove after a drag.
  // Choose one format before the first request. The fallback MP3 is CBR.
  const extension = audio.canPlayType('audio/mp4; codecs="mp4a.40.2"') ? ".m4a" : ".mp3";
  const source = () => "/mascot/play/" + records[side].file + extension;
  // A pause during the first request must preserve the seek. Store one
  // cue per side so a late metadata event can never revive an older one.
  const land = () => {
    if (cueTime) {
      audio.currentTime = cueTime;
      cueTime = 0;
    }
    updateTime();
  };
  const play = (from?: number) => {
    const token = ++request;
    const file = source();
    const replacing = audio.getAttribute("src") !== file || Boolean(audio.error);
    if (replacing) audio.src = file;
    if (from !== undefined) cueTime = from;
    if (cueTime) {
      drawTime = cueTime;
      if (!replacing && audio.readyState) land();
      else updateTime();
    } else if (!replacing && (audio.ended || audio.currentTime >= records[side].seconds)) {
      offset = 0;
      audio.currentTime = 0;
      drawTime = 0;
    }
    change("playing");
    void audio.play().catch(() => {
      if (!signal.aborted && token === request) change("error");
    });
    wake();
  };
  const toggle = () => { if (audio.paused) play(); else pause(); };
  const bindGroove = (groove: HTMLDivElement, signal: AbortSignal) => connectGroove(groove, audio, signal, {
    side: () => side,
    toggle,
    change(time) {
      // During a brake or a lead-in, turn the label with the hand. Resume
      // at this angle rather than jumping back to the motor's old phase.
      if (time != null) {
        drag ??= { time: audio.currentTime, offset };
        offset = drag.offset + (time - drag.time) / records[side].period
          + rotations(side, drag.time) - rotations(side, time);
      } else if (drag) {
        offset = drag.offset;
        drag = undefined;
      }
      preview = time;
      drawTime = time ?? audio.currentTime;
      updateTime();
      wake();
    },
    seek(time, resume) {
      drag = undefined;
      preview = null;
      if (!audio.readyState || audio.error) return;
      cueTime = 0;
      drawTime = time;
      audio.currentTime = time;
      updateTime();
      if (resume && time < records[side].seconds && !document.hidden) play();
      else wake();
    },
  });
  const sync = () => {
    if (document.hidden || still.matches) release();
    if (document.hidden && !audio.paused) pause();
    if (document.hidden || still.matches) park();
    else if (!audio.paused || position() > 0) { drawTime = position(); wake(); }
  };
  const attach = (canvas: HTMLCanvasElement, counter: HTMLSpanElement, groove: HTMLDivElement, follow: FollowRecord) => {
    const binding = new AbortController();
    const view = { canvas, counter, groove, follow, visible: false, release: bindGroove(groove, binding.signal) };
    views.add(view);
    groove.hidden = !audio.readyState || Boolean(audio.error);
    updateTime();
    const observer = new IntersectionObserver(([entry]) => {
      if (binding.signal.aborted) return;
      view.visible = entry.isIntersecting;
      if (view.visible) sync();
      else {
        view.release();
        if (!visible()) suspend();
      }
    });
    if (canvas.parentElement) observer.observe(canvas.parentElement);
    const detach = () => {
      signal.removeEventListener("abort", detach);
      binding.abort();
      observer.disconnect();
      views.delete(view);
      view.release();
      if (!visible()) suspend();
    };
    signal.addEventListener("abort", detach, { once: true });
    return detach;
  };
  audio.addEventListener(callEvent, (event) => {
    if (still.matches || document.hidden) return;
    call = (event as CustomEvent<HTMLAudioElement>).detail;
    wake();
  }, { signal });
  audio.addEventListener("loadedmetadata", () => {
    if (!audio.readyState || audio.getAttribute("src") !== source()) return;
    land();
    for (const { groove } of views) groove.hidden = false;
  }, { signal });
  audio.addEventListener("playing", () => {
    // Playback can resume from a media key as well as either player.
    if (!audio.paused && !audio.error) change("playing");
    wake();
  }, { signal });
  audio.addEventListener("seeking", wake, { signal });
  audio.addEventListener("seeked", wake, { signal });
  audio.addEventListener("timeupdate", updateTime, { signal });
  audio.addEventListener("ended", () => {
    if (audio.ended) { pause(); updateTime(); }
  }, { signal });
  audio.addEventListener("pause", () => {
    if (audio.paused && !audio.error) { change("idle"); frames?.wake(); }
  }, { signal });
  audio.addEventListener("error", () => {
    if (!audio.error) return;
    release();
    for (const { groove } of views) groove.hidden = true;
    reset();
    change("error");
  }, { signal });
  still.addEventListener("change", sync, { signal });
  document.addEventListener("visibilitychange", sync, { signal });

  return {
    attach,
    cue(seconds: number) {
      if (audio.readyState) return;
      const next = seconds > 0 && seconds < records[side].seconds ? seconds : 0;
      if (cueTime === next) return;
      cueTime = drawTime = next;
      updateTime();
      if (cueTime) wake();
      else reset();
    },
    toggle() { release(); toggle(); },
    playGesture() {
      if (still.matches) return;
      release();
      play(side === "a" ? changeCue : starCue);
    },
    choose(next: Side) {
      if (next === side) return;
      release();
      for (const { groove } of views) groove.hidden = true;
      const resume = !audio.paused;
      pause();
      reset();
      side = next;
      cueTime = 0;
      offset = 0;
      audio.dataset.side = side;
      drawTime = 0;
      if (resume) play();
      else if (audio.hasAttribute("src")) {
        audio.removeAttribute("src");
        audio.load();
      }
      updateTime();
    },
    stop() {
      release();
      reset();
      lifetime.abort();
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    },
  };
}
