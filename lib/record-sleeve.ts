import { callAttacks, ease } from "@/lib/record-motion";

type Axis = [x: number, y: number, depthPerThousand: number];
type Point = [number, number];
export type Projection = {
  orbit: [centre: Point, horizontal: Axis, vertical: Axis, planet: Point];
};

// The camera adds a small perspective offset. Keep the glint centred
// on the 3-pixel gold line, even at the far end of the printed ellipse.
export function onRing({ orbit }: Projection, u: number, v: number): Point {
  const [[cx, cy], a, b] = orbit;
  const depth = 1 + (a[2] * u + b[2] * v) / 1000;
  return [cx + (a[0] * u + b[0] * v) / depth, cy + (a[1] * u + b[1] * v) / depth];
}

// Both jackets sit in the same camera. Express a point in the daylight
// engraving in the measured axes of the night print.
function lacquer(print: Projection, radius: number, turn: number) {
  const x = 472 - 613 + radius * Math.cos(turn), y = 927 - 764 + radius * Math.sin(turn);
  const c = Math.cos(0.481), s = Math.sin(0.481);
  return onRing(print, (x * c - y * s) / 467, (x * s + y * c) / 164);
}

const grooves = [[312, 0.83, "#ffd49b"], [243.6, 0.67, "#f49956"], [380.4, 1.05, "#8bd6ff"]] as const;

// Light travels along three lines already cut in the ink. The middle
// note falls a minor third. The last, longest note reaches the outer band.
export function jacketFoil(ctx: CanvasRenderingContext2D, print: Projection) {
  const halo = ctx.createRadialGradient(0, 0, 0.3, 0, 0, 13);
  halo.addColorStop(0, "#fffde6");
  halo.addColorStop(0.20, "#ffeedf");
  halo.addColorStop(0.28, "#ffc66fad");
  halo.addColorStop(1, "#ff8e0000");
  const strips = grooves.map(([radius], i) => {
    const start = i === 2 ? 0.8 : 0.60;
    return Array.from({ length: 49 }, (_, n) => lacquer(print, radius, -start - n * (3.48 - start) / 48));
  });
  return (time: number) => {
    ctx.save();
    ctx.lineCap = "round";
    grooves.forEach(([, span, color], i) => {
      const t = (time - callAttacks[i]) / span;
      if (t <= 0 || t >= 1.12) return;
      const front = 48 * ease(t, -0.04, 0.93), tail = Math.max(0, front - 18);
      const first = Math.floor(tail), u = tail - first;
      const end = Math.min(47, Math.floor(front)), part = front - end;
      const path = strips[i];
      const x = path[end][0] * (1 - part) + path[end + 1][0] * part;
      const y = path[end][1] * (1 - part) + path[end + 1][1] * part;
      const level = ease(t, 0, 0.068) - ease(t, 0.75, 1.12);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.85;
      ctx.globalAlpha = 0.75 * level;
      ctx.beginPath();
      ctx.moveTo(path[first][0] * (1 - u) + path[first + 1][0] * u, path[first][1] * (1 - u) + path[first + 1][1] * u);
      for (let k = first + 1; k <= end; k++) ctx.lineTo(...path[k]);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = level;
      ctx.fillStyle = halo;
      ctx.fillRect(-13, -13, 26, 26);
      ctx.restore();
    });
    ctx.restore();
  };
}

// The same 1,202 stars as the New Year firework. Stamp each ink once and
// move four little prints on the record player's existing clock.
const inks = ["#4cafff", "#ff9348", "#ffd17c", "#fff4d8"];
const enter = [0, callAttacks[1] - callAttacks[0], callAttacks[1] - callAttacks[0], callAttacks[2] - callAttacks[0]];

function expose(points: string, ink: number) {
  const film = document.createElement("canvas");
  film.width = 192;
  film.height = 160;
  const stamp = film.getContext("2d");
  if (!stamp) return film;
  const bytes = atob(points);
  stamp.fillStyle = inks[ink];
  for (const [radius, opacity] of [[3.5, 0.1], [1.32, 1]]) {
    stamp.beginPath();
    for (let i = 0; i < bytes.length; i += 2) {
      const x = 96 + (bytes.charCodeAt(i) - 128) * 0.765;
      const y = 80 + (bytes.charCodeAt(i + 1) - 128) * 0.765;
      stamp.moveTo(x + radius, y);
      stamp.arc(x, y, radius, 0, Math.PI * 2);
    }
    stamp.globalAlpha = opacity;
    stamp.fill();
  }
  return film;
}

export function jacketFirework(ctx: CanvasRenderingContext2D, sparks: string[]) {
  let plates: HTMLCanvasElement[] | undefined;
  const night = ctx.createRadialGradient(0, 0, 0, 0, 0, 110);
  night.addColorStop(0, "#091333");
  night.addColorStop(0.63, "#0b1835f9");
  night.addColorStop(1, "#0a183800");
  return (time: number) => {
    plates ??= sparks.map(expose);
    const lift = Math.min(1, (2 - time) / 0.52);
    const fade = lift * lift * (3 - 2 * lift);
    ctx.save();
    ctx.translate(232, 193);
    ctx.transform(1, 0.036, -0.035, 1, 0, 0);
    ctx.save();
    ctx.scale(1.09, 0.8);
    ctx.fillStyle = night;
    ctx.globalAlpha = Math.min(1, time * 5, fade);
    ctx.fillRect(-110, -110, 220, 220);
    ctx.restore();
    for (let i = 0; i < plates.length; i++) {
      const age = time - enter[i];
      if (age <= 0) continue;
      const rise = 1 - (1 - Math.min(1, age / 0.48)) ** 4;
      const size = 0.1 + 0.9 * rise;
      const y = 18 * (1 - rise) + (i + 2) * 2.3 * (1 - fade);
      ctx.globalAlpha = Math.min(1, age * 10) * fade;
      ctx.drawImage(plates[i], -96 * size, y - 80 * size, 192 * size, 160 * size);
    }
    ctx.restore();
  };
}
