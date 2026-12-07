/*
 * The little linear algebra the scenes need: 4 × 4 matrices in column-major
 * order, as WebGL reads them. Angles are in degrees everywhere outside this
 * file. Pure functions, no allocation in the ones called every frame.
 */

export type Mat4 = Float32Array;
export type Vec3 = readonly [x: number, y: number, z: number];

const RAD = Math.PI / 180;

export function mat4(): Mat4 {
  const out = new Float32Array(16);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}

/** Move, turn (yaw, then pitch, then roll: `Ry · Rx · Rz`), then scale. */
export function compose(out: Mat4, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number): Mat4 {
  // Most parts are not turned at all: no trigonometry for them.
  let cx = 1, sxn = 0, cy = 1, syn = 0, cz = 1, szn = 0;
  if (rx !== 0) { cx = Math.cos(rx * RAD); sxn = Math.sin(rx * RAD); }
  if (ry !== 0) { cy = Math.cos(ry * RAD); syn = Math.sin(ry * RAD); }
  if (rz !== 0) { cz = Math.cos(rz * RAD); szn = Math.sin(rz * RAD); }
  out[0] = (cy * cz + syn * sxn * szn) * sx;
  out[1] = cx * szn * sx;
  out[2] = (-syn * cz + cy * sxn * szn) * sx;
  out[3] = 0;
  out[4] = (-cy * szn + syn * sxn * cz) * sy;
  out[5] = cx * cz * sy;
  out[6] = (syn * szn + cy * sxn * cz) * sy;
  out[7] = 0;
  out[8] = syn * cx * sz;
  out[9] = -sxn * sz;
  out[10] = cy * cx * sz;
  out[11] = 0;
  out[12] = x;
  out[13] = y;
  out[14] = z;
  out[15] = 1;
  return out;
}

/** `out = a · b`; `out` may be `a` or `b`. */
export function multiply(out: Mat4, a: Mat4, b: Mat4): Mat4 {
  const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7];
  const a8 = a[8], a9 = a[9], a10 = a[10], a11 = a[11], a12 = a[12], a13 = a[13], a14 = a[14], a15 = a[15];
  for (let column = 0; column < 16; column += 4) {
    const b0 = b[column], b1 = b[column + 1], b2 = b[column + 2], b3 = b[column + 3];
    out[column] = a0 * b0 + a4 * b1 + a8 * b2 + a12 * b3;
    out[column + 1] = a1 * b0 + a5 * b1 + a9 * b2 + a13 * b3;
    out[column + 2] = a2 * b0 + a6 * b1 + a10 * b2 + a14 * b3;
    out[column + 3] = a3 * b0 + a7 * b1 + a11 * b2 + a15 * b3;
  }
  return out;
}

/** A box of space flattened onto the screen, with no perspective. */
export function ortho(out: Mat4, halfWidth: number, halfHeight: number, depth: number): Mat4 {
  out.fill(0);
  out[0] = 1 / halfWidth;
  out[5] = 1 / halfHeight;
  out[10] = -1 / depth;
  out[15] = 1;
  return out;
}

/** The world as seen from `eye` looking at `target`, `up` being the sky. */
export function lookAt(out: Mat4, eye: Vec3, target: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  let [fx, fy, fz] = [eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]];
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  let [rx, ry, rz] = [up[1] * fz - up[2] * fy, up[2] * fx - up[0] * fz, up[0] * fy - up[1] * fx];
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  const [ux, uy, uz] = [fy * rz - fz * ry, fz * rx - fx * rz, fx * ry - fy * rx];
  out[0] = rx; out[1] = ux; out[2] = fx; out[3] = 0;
  out[4] = ry; out[5] = uy; out[6] = fy; out[7] = 0;
  out[8] = rz; out[9] = uz; out[10] = fz; out[11] = 0;
  out[12] = -(rx * eye[0] + ry * eye[1] + rz * eye[2]);
  out[13] = -(ux * eye[0] + uy * eye[1] + uz * eye[2]);
  out[14] = -(fx * eye[0] + fy * eye[1] + fz * eye[2]);
  out[15] = 1;
  return out;
}

/** Where a point lands once a matrix has moved it. */
export function transform(matrix: Mat4, [x, y, z]: Vec3): [number, number, number] {
  return [
    matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
    matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
    matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14],
  ];
}

/** A direction turned by a matrix, its move left out. */
export function turn(matrix: Mat4, [x, y, z]: Vec3): [number, number, number] {
  return [
    matrix[0] * x + matrix[4] * y + matrix[8] * z,
    matrix[1] * x + matrix[5] * y + matrix[9] * z,
    matrix[2] * x + matrix[6] * y + matrix[10] * z,
  ];
}

/** The way from one place on the ground to another, in degrees right of facing the viewer: what an actor standing at the first faces to look at the second. */
export const bearing = ([x, z]: readonly [number, number], [toX, toZ]: readonly [number, number]) => (Math.atan2(toX - x, toZ - z) * 180) / Math.PI;

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

/** A value that chases a target like a weight on a spring: it overshoots a little, then settles. */
export class Spring {
  value: number;
  target: number;
  private speed = 0;

  constructor(start: number, private readonly stiffness = 120, private readonly damping = 16) {
    this.value = start;
    this.target = start;
  }

  step(seconds: number): number {
    if (this.resting) return this.value;
    // Small fixed steps keep a stiff spring stable when a frame runs long.
    let left = Math.min(seconds, 0.1);
    while (left > 0) {
      const dt = Math.min(left, 1 / 120);
      this.speed += ((this.target - this.value) * this.stiffness - this.speed * this.damping) * dt;
      this.value += this.speed * dt;
      left -= dt;
    }
    // Close enough and slow enough, it is there: a spring at rest costs nothing.
    if (Math.abs(this.target - this.value) < 1e-3 && Math.abs(this.speed) < 1e-2) {
      this.value = this.target;
      this.speed = 0;
    }
    return this.value;
  }

  get resting(): boolean {
    return this.value === this.target && this.speed === 0;
  }
}
