import { recordLight } from "@/lib/record-light";
import { isDark } from "@/lib/season-stage";
import {
  burstAt, catchAt, ease, fiveAt, midnight, orbitAt, starPassAt, starPasses, returnAt,
  spindleAt, starEnd, starStart, tossAt, featherAngle, featherAt, flickAt, flightAt, goldAt, portraitAt, pulse,
} from "@/lib/record-motion";
import { coverCoordinates, lightInBill, onCover, type RecordFrame } from "@/lib/record-pickup";
import { onRing, type Projection } from "@/lib/record-sleeve";

type Point = [number, number];
export type NightPrint = Projection & {
  spindle: Point;
  calendar?: [left: number, top: number, cell: number];
};

const omega = 2 * Math.PI / (returnAt - orbitAt);
function join(a: number, b: number, u: number, v: number, t: number) {
  return a + (b - a) * t ** 2 * (3 - 2 * t) + t * (1 - t) * (u * (1 - t) - v * t);
}

const toClock = starPasses[1], toSky = starPasses[2];
const leaveClock = toSky.catchAt - 0.625;

// Feed from below, along the open jaws. The last few pixels are nearly
// parallel to the mouth so the light doesn't rise through the lower jaw.
function feed(time: number, start: number, end: number, x: number, y: number): Point {
  const [a, b] = lightInBill(end);
  const approach = 0.12, d = end - approach - start;
  const dx = a - 23 - x, dy = b + 12 - y;
  const spiral = end === catchAt;
  const vx = spiral ? 2 * dx / d : 221, vy = spiral ? 2 * dy / d : -141;
  if (time < end - approach) {
    const u = (time - start) / d;
    if (spiral) {
      const spin = 4 * Math.PI * u;
      return [
        x + dx * u * u + 95 * (1 - u) * Math.sin(spin),
        y + dy * u * u - 42 * (1 - u) * (1 - Math.cos(spin)),
      ];
    }
    return [join(x, a - 23, 0, vx * d, u), join(y, b + 12, 0, vy * d, u)];
  }
  const u = 1 - (end - time) / approach;
  return [join(a - 23, a, vx * approach, 0, u), join(b + 12, b, vy * approach, 0, u)];
}

/** Clear the tip along the open jaw, then turn onto the gold line. */
function launch(time: number, from: Point, start: number, end: number,
  x: number, y: number, arch: number, vx = 0, vy = 0): Point {
  const delay = 0.081, d = end - start;
  const u = (time - start) / d, v = Math.max(0, (time - start - delay) / (d - delay));
  return [
    join(from[0], x, -322 * d, vx * d, u),
    join(from[1] + 2.8 * ease(time, start, start + delay), y, 0, vy * (d - delay), v) - arch * (v * (1 - v)) ** 2,
  ];
}

/** Match the tangent of the gold line on both sides of the orbit. */
export function starPath(print: NightPrint) {
  const [sx, sy] = print.spindle;
  const send = lightInBill(tossAt);
  const [rx, ry] = onRing(print, 1, 0);
  const [[cx, cy], a, b] = print.orbit;
  // Follow the engraved ring on the near side. On the far side the bead
  // lifts over the planet, as the film camera does. The extra height must
  // vanish along with its slope at both ends of the arc.
  const rise = Math.max(0, print.orbit[3][1] + 0.24 - 1);
  const vx = omega * (b[0] - (rx - cx) * b[2] / 1000) / (1 + a[2] / 1000);
  const vy = omega * (b[1] - (ry - cy) * b[2] / 1000) / (1 + a[2] / 1000);
  const length = spindleAt - returnAt;
  return (time: number): Point => {
    if (time <= starStart || time === spindleAt) return print.spindle;
    if (time > spindleAt) {
      if (time < toClock.catchAt) return feed(time, spindleAt, toClock.catchAt, sx, sy);
      if (time <= toClock.tossAt) return lightInBill(time);
      if (time < fiveAt) return launch(time, send, toClock.tossAt, fiveAt, cx, cy, 264);
      if (time <= leaveClock || time >= burstAt) return print.orbit[0];
      if (time < toSky.catchAt) return feed(time, leaveClock, toSky.catchAt, cx, cy);
      if (time <= toSky.tossAt) return lightInBill(time);
      return launch(time, send, toSky.tossAt, burstAt, cx, cy, 832);
    }
    if (time < catchAt) return feed(time, starStart, catchAt, sx, sy);
    if (time < tossAt) return lightInBill(time);
    if (time < orbitAt) return launch(time, send, tossAt, orbitAt, rx, ry, 472, vx, vy);
    if (time < returnAt) {
      const theta = omega * (time - orbitAt);
      const v = Math.sin(theta);
      return onRing(print, Math.cos(theta), v < 0 ? v * (1 + rise * v ** 6) : v);
    }
    const t = (time - returnAt) / length;
    return [join(rx, sx, vx * length, 0, t), join(ry, sy, vy * length, 0, t)];
  };
}

// The camera sees the high blue primary end at (451.5, 245.9). Measure
// from the centre of its shoulder screw to the centre of the hot bead.
// All positions below use the 800 × 600 jacket, including the hand-off
// between the two canvases just above the crest.
export function featherPoint(time: number): Point {
  const turn = featherAngle(time);
  const c = Math.cos(turn), s = Math.sin(turn);
  return onCover(307 + 144.5 * c + 33.2 * s, 274 + 144.5 * s - 33.2 * c);
}

export function lastLight(print: NightPrint) {
  const [x0, y0] = featherPoint(featherAt);
  const [x1, y1] = featherPoint(flickAt);
  const [x2, y2] = onRing(print, 1, 0);
  return (time: number): Point => {
    if (time < featherAt) {
      // A slow tumble under gravity until it touches the feather.
      const k = ease(time, flightAt, featherAt);
      const age = Math.max(0, (time - flightAt) / (featherAt - flightAt));
      return [x0 - 42 * (1 - k) + 32 * Math.sin(2 * Math.PI * k),
        y0 - 100 * (1 - age * age) - 13 * Math.sin(3 * Math.PI * k)];
    }
    if (time <= flickAt) return featherPoint(time);
    if (time < goldAt) {
      const dt = goldAt - flickAt, u = (time - flickAt) / dt;
      // The spark clears the blue crest, then settles on the ring.
      const peak = 0.285, v = (u - peak) / (1 - peak);
      const height = u < peak ? 79 + (y1 - 79) * (1 - u / peak) ** 2 : join(79, y2, 0, 0, v * (1.25 - 0.25 * v));
      return [join(x1, x2, -113 * dt, 0, u), height];
    }
    // Run over the front half of the same ring used by the first throw.
    const a = Math.PI * ease(time, goldAt, portraitAt);
    return onRing(print, Math.cos(a), Math.sin(a));
  };
}

function relay(ctx: CanvasRenderingContext2D, print: NightPrint, bead: CanvasGradient) {
  const point = lastLight(print);
  const flash = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
  flash.addColorStop(0, "#ffeac8d0");
  flash.addColorStop(0.24, "#ffc1678a");
  flash.addColorStop(0.52, "#ff9d3240");
  flash.addColorStop(1, "#ff800000");
  // At x = 490 the light is clear of the edges of both canvases.
  // Place every tail sample on exactly one surface, even on a seek.
  return (frame: RecordFrame) => {
    const t = frame.time;
    const gain = ease(t, flightAt, flightAt + 0.26) - ease(t, portraitAt - 0.24, portraitAt);
    if (gain <= 0) return;
    const [x, y] = point(t);
    const daylight = !isDark() && x >= 360;
    const trail = 1 - ease(t, featherAt - 0.17, featherAt) + ease(t, flickAt, flickAt + 0.081);
    const flare = pulse(t, featherAt - 0.06, featherAt, featherAt + 0.14)
      + pulse(t, flickAt - 0.044, flickAt + 0.035, flickAt + 0.15)
      + pulse(t, goldAt - 0.07, goldAt, goldAt + 0.26);
    const ink = (surface: CanvasRenderingContext2D) => {
      const near = surface !== ctx;
      surface.save();
      if (near) coverCoordinates(surface);
      if (trail) {
        surface.strokeStyle = daylight ? "#c1640d" : "#ffe1a0";
        surface.lineCap = "round";
        let px = x, py = y;
        for (let i = 1; i <= 7; i++) {
          const [a, b] = point(t - i / 80);
          if ((a > 490) === near) {
            surface.globalAlpha = gain * trail * (1 - i / 8) ** 2 * 0.68;
            surface.lineWidth = 2.64 - i * 0.323;
            surface.beginPath();
            surface.moveTo(px, py);
            surface.lineTo(a, b);
            surface.stroke();
          }
          px = a;
          py = b;
        }
      }
      if ((x > 490) === near) {
        surface.translate(x, y);
        const size = 0.735 + 0.092 * flare;
        if (flare) {
          surface.fillStyle = flash;
          surface.globalAlpha = gain * flare;
          surface.fillRect(-30, -30, 60, 60);
        }
        surface.scale(size, size);
        surface.fillStyle = bead;
        surface.globalAlpha = gain;
        surface.fillRect(-18, -18, 36, 36);
        if (daylight) {
          surface.strokeStyle = "#c66914";
          surface.lineWidth = 1.88;
          surface.beginPath();
          surface.arc(0, 0, 4.64, 0, 2 * Math.PI);
          surface.stroke();
        }
      }
      surface.restore();
    };
    if (x <= 490) ink(ctx);
    if (x > 490 || (t <= goldAt && point(t - 7 / 80)[0] > 490)) frame.feather = ink;
  };
}

function behindPlanet(print: NightPrint) {
  const mask = new Path2D();
  const [w, h] = print.orbit[3];
  mask.rect(88, 88, 464, 400);
  for (let i = 0; i < 48; i++) {
    const theta = i * Math.PI / 24;
    const [x, y] = onRing(print, w * Math.cos(theta), h * Math.sin(theta));
    if (i === 0) mask.moveTo(x, y);
    else mask.lineTo(x, y);
  }
  mask.closePath();
  return mask;
}

// Stop on the piano hammer, including the small recoil of the case spring.
export function drumOffset(time: number) {
  const tick = Math.max(0, Math.min(5, Math.floor(time - fiveAt + 0.5)));
  const t = time - fiveAt - tick;
  const u = Math.max(0, Math.min(1, (t + 0.205) / 0.284));
  const r = Math.max(0, Math.min(1, (t + 0.023) / 0.171));
  const rebound = 0.048 * Math.sin(Math.PI * r) * (1 - r) ** 1.45;
  return tick + 1 - (1 - u) ** 3 * (1 + 3 * u) + rebound;
}

function clockPainter(ctx: CanvasRenderingContext2D, { orbit, calendar }: NightPrint) {
  if (!calendar) return;
  const [cx, cy] = orbit[0], [u, v, size] = calendar;
  const aperture = new Path2D();
  aperture.arc(0, 0, 36, 0, Math.PI * 2);
  return (time: number, image: HTMLImageElement) => {
    const fade = ease(time, fiveAt - 0.5, fiveAt - 0.09) - ease(time, midnight + 0.18, midnight + 0.66);
    if (!fade) return;
    const pos = drumOffset(time), index = Math.min(6, Math.floor(pos));
    const dy = (pos - index) * 80;
    // Keep an inset texel on all four sides. Bilinear filtering at the
    // brass rim would otherwise pick up the neighbour's square edge.
    const stamp = (id: number, top: number) => ctx.drawImage(image,
      u + size * (id % 4) + 1, v + size * (id >> 2) + 1, size - 2, size - 2, -43, top + 1, 86, 86);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(cx, cy);
    ctx.save();
    ctx.clip(aperture);
    stamp(index, -44 - dy);
    if (index < 6 && dy > 0) stamp(index + 1, 36 - dy);
    ctx.restore();
    stamp(7, -44);
    ctx.restore();
  };
}

export function starPainter(ctx: CanvasRenderingContext2D, print: NightPrint) {
  const starAt = starPath(print);
  const clock = clockPainter(ctx, print);
  const mask = behindPlanet(print);
  const light = recordLight(ctx);
  const bead = ctx.createRadialGradient(0, -0.5, 1, 0, 0, 18);
  bead.addColorStop(0, "#ffffff");
  bead.addColorStop(0.18, "#fffde6");
  bead.addColorStop(0.22, "#ffda88");
  bead.addColorStop(0.254, "#fb9a38");
  bead.addColorStop(0.27, "#ffb43b9e");
  bead.addColorStop(1, "#ff8f0000");
  const coda = relay(ctx, print, bead);
  return (time: number, image?: HTMLImageElement, frame?: RecordFrame | null) => {
    if (time >= flightAt) {
      if (frame) coda(frame);
      return;
    }
    if (image?.complete && image.naturalWidth) clock?.(time, image);
    if (time >= fiveAt && time <= leaveClock) return;
    const { catchAt, tossAt } = starPassAt(time);
    ctx.save();
    const [x, y] = starAt(time);
    if (time > (orbitAt + returnAt) / 2 && time < returnAt) ctx.clip(mask, "evenodd");
    const held = ease(time, catchAt - 0.245, catchAt - 0.11) - ease(time, tossAt + 0.088, tossAt + 0.216);
    const intensity = Math.min(1, (time - starStart) * 4, (starEnd - time) * 1.6,
      time < fiveAt ? (fiveAt - time) * 6 : (time - leaveClock) * 9);
    ctx.fillStyle = "#ffcc7b";
    for (let i = 9; i > 0 && held < 1; i--) {
      const [a, b] = starAt(time - i / 39);
      ctx.globalAlpha = intensity * (1 - i / 10) * (1 - held);
      ctx.beginPath();
      ctx.arc(a, b, 3.2 - i / 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(x, y);
    if (held) {
      ctx.globalAlpha = intensity * held;
      ctx.fillStyle = bead;
      ctx.fillRect(-18, -18, 36, 36);
    }
    if (held < 1) {
      ctx.globalAlpha = intensity * (1 - held);
      light(0.32 * Math.sin(2 * Math.PI * (time - starStart) / 1.25));
    }
    ctx.restore();
  };
}
