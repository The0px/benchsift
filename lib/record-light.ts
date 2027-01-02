import { callAttacks, pulse } from "@/lib/kingfisher-call";

/** The four-point reflection from the spindle. Make its gradient once per canvas. */
export function recordLight(ctx: CanvasRenderingContext2D) {
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 28);
  glow.addColorStop(0, "#fffad2");
  glow.addColorStop(0.23, "#ffcb67af");
  glow.addColorStop(0.46, "#ffa43448");
  glow.addColorStop(1, "#ff920100");
  const rays = new Path2D("M0 -16 Q1 -2 12 0 Q1 1 0 16 Q-1 1 -12 0 Q-1 -2 0 -16");
  return (angle: number, rim = false) => {
    ctx.fillStyle = glow;
    ctx.fillRect(-28, -28, 56, 56);
    ctx.rotate(angle);
    if (rim) {
      ctx.strokeStyle = "#b75b02";
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      ctx.stroke(rays);
    }
    ctx.fillStyle = "#fffbe1";
    ctx.fill(rays);
  };
}

// Above the bill, in the unoccupied corner of the 512 × 512 perched portrait.
const arc = [[131, 35, 0.51], [73, 46, 0.44], [35, 79, 0.37]];

export function songStar(i: number, time: number, tipX: number, tipY: number) {
  const age = time - callAttacks[i];
  if (age <= 0 || time >= 1.55) return null;
  const [endX, endY, duration] = arc[i];
  const u = Math.max(0, 1 - age / duration);
  const v = 1 - u * u;
  const x = tipX * (1 - v) ** 2 + 2 * 24 * v * (1 - v) + endX * v * v;
  const y = tipY * (1 - v) + endY * v - 38 * v * (1 - v);
  const glint = pulse(age, 0, 0.07, 0.2) + pulse(time, 1.04 + 0.04 * i, 1.18 + 0.04 * i, 1.44);
  const fade = Math.min(1, age / 0.038, (1.55 - time) / 0.2);
  const scale = Math.min(x / 28, y / 28, (0.78 + 0.29 * glint + 0.1 * i) * fade);
  return { x, y, scale, angle: -0.5 * (1 - v) + 0.22 * glint };
}
