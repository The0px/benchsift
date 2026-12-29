import { records, type Side } from "@/lib/record-motion";

// Integrate a smooth motor ramp. The label coasts to rest without
// a discontinuity and the B-side mechanism restarts on the same angle.
function travel(t: number, [start, end]: readonly [number, number]) {
  if (t <= start) return 0;
  if (t >= end) return t - (start + end) / 2;
  const u = (t - start) / (end - start);
  return (end - start) * u ** 3 * (1 - 0.5 * u);
}

export function rotations(side: Side, seconds: number) {
  const { period, motor, brake } = records[side];
  const restart = side === "b" ? travel(seconds, records.b.resume) : 0;
  return (travel(seconds, motor) - travel(seconds, brake) + restart) / period;
}

// Measure on a circle after undoing the projection of the record.
export function grooveAngle(x: number, y: number) {
  return x * x + y * y < 0.035 ? null : Math.atan2(y, x);
}

export function turnRecord(from: number, before: number | null, after: number | null, side: Side) {
  if (before == null || after == null) return from;
  const delta = Math.atan2(Math.sin(after - before), Math.cos(after - before));
  const { seconds, period } = records[side];
  return Math.max(0, Math.min(seconds, from + delta * period / (2 * Math.PI)));
}

export function grooveKey(side: Side, from: number, key: string) {
  const { bpm, seconds } = records[side];
  const beat = 60 / bpm;
  switch (key) {
    case "ArrowLeft": case "ArrowDown": return Math.max(0, from - beat);
    case "ArrowRight": case "ArrowUp": return Math.min(seconds, from + beat);
    case "PageDown": return Math.max(0, from - 4 * beat);
    case "PageUp": return Math.min(seconds, from + 4 * beat);
    case "Home": return 0;
    case "End": return seconds;
    default: return undefined;
  }
}

type Groove = {
  change: (seconds: number | null) => void;
  seek: (seconds: number, resume: boolean) => void;
  toggle: () => void;
  side: () => Side;
};

/** Lift the needle only when a tap becomes a drag. Until release, paint
 * the record locally so a turn never becomes a string of media requests. */
export function connectGroove(
  dial: HTMLElement, audio: HTMLAudioElement, signal: AbortSignal,
  { change, seek, toggle, side }: Groove,
) {
  let grip: {
    id: number; x: number; y: number; angle: number | null; rect: DOMRect;
    moving: boolean; resume: boolean; time: number;
  } | undefined;
  let dragged = false;
  const point = (e: PointerEvent, r: DOMRect) => grooveAngle(
    2 * (e.clientX - r.left) / r.width - 1, 2 * (e.clientY - r.top) / r.height - 1,
  );
  const cancel = () => {
    const active = grip;
    grip = undefined;
    if (active && dial.hasPointerCapture(active.id)) dial.releasePointerCapture(active.id);
    if (active?.moving) change(null);
  };
  dial.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || grip || !audio.readyState) return;
    const rect = dial.getBoundingClientRect();
    dragged = false;
    dial.setPointerCapture(e.pointerId);
    grip = { id: e.pointerId, x: e.clientX, y: e.clientY, rect, angle: point(e, rect),
      moving: false, resume: false, time: audio.currentTime };
  }, { signal });
  dial.addEventListener("pointermove", (e) => {
    if (!grip || grip.id !== e.pointerId) return;
    if (!grip.moving) {
      if (Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 4) return;
      grip.moving = dragged = true;
      grip.resume = !audio.paused && !audio.ended;
      audio.pause();
      grip.time = audio.currentTime;
    }
    const angle = point(e, grip.rect);
    grip.time = turnRecord(grip.time, grip.angle, angle, side());
    grip.angle = angle;
    change(grip.time);
  }, { signal });
  dial.addEventListener("pointerup", (e) => {
    if (!grip || grip.id !== e.pointerId) return;
    const { moving, time, resume } = grip;
    grip = undefined;
    if (moving) seek(time, resume);
  }, { signal });
  for (const event of ["pointercancel", "lostpointercapture"] as const) {
    dial.addEventListener(event, (e) => { if (grip?.id === e.pointerId) cancel(); }, { signal });
  }
  window.addEventListener("blur", cancel, { signal });
  dial.addEventListener("click", (e) => {
    if (!dragged || e.detail === 0) toggle();
    dragged = false;
  }, { signal });
  dial.addEventListener("keydown", (e) => {
    if (grip || e.altKey || e.ctrlKey || e.metaKey || !audio.readyState) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat) toggle();
      return;
    }
    const next = grooveKey(side(), audio.currentTime, e.key);
    if (next === undefined) return;
    e.preventDefault();
    seek(next, false);
  }, { signal });
  return cancel;
}
