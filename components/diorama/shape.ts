import { inkIndex, type Ink } from "./inks";
import { compose, mat4, multiply, type Mat4, type Vec3 } from "./math";

/*
 * The solids a scene is built from, written as triangles: boxes with a soft
 * edge, cylinders and cones, balls, rounded plates, arcs, and pixel drawings
 * given a thickness. Everything is measured in the scene's own unit, with `y`
 * up; a solid is placed by the centre of its base (`x`, `z`) and the height of
 * that base (`y`), the way things are set down on a table. Pure data, no WebGL.
 */

/** Floats a vertex takes: position, normal, ink, glow. */
export const STRIDE = 8;

type Point = [number, number, number];

export interface Look {
  /** How much of the colour ignores the light, from 0 to 1: screens, lamps. */
  glow?: number;
  /** Pitch, yaw and roll around the solid's centre, in degrees. */
  turn?: Vec3;
}
export interface BoxLook extends Look {
  /** Width of the cut along every edge; 0 for a sharp box. */
  bevel?: number;
  /** Faces painted in another ink than the rest: a tile with two sides, a die. */
  faces?: Partial<Record<"front" | "back" | "top" | "bottom", Ink>>;
}
export interface RoundLook extends Look {
  /** Radius at the top, for a cone or a tapered post; the same as the base by default. */
  top?: number;
  sides?: number;
  /** One shade per side instead of a smooth round. */
  flat?: boolean;
}

const SIGNS = [-1, 1] as const;
const DIAGONAL = Math.SQRT1_2;
const CORNER = 1 / Math.sqrt(3);

export class Shape {
  readonly data: number[] = [];
  /** The cut every box gets along its edges unless it says otherwise. */
  bevel = 0.07;
  private frame: Mat4 = mat4();

  /** Draw inside a frame that is moved, then turned (degrees). */
  within(x: number, y: number, z: number, by: Vec3 | null, draw: () => void): this {
    const before = this.frame;
    this.frame = multiply(mat4(), before, compose(mat4(), x, y, z, by?.[0] ?? 0, by?.[1] ?? 0, by?.[2] ?? 0, 1, 1, 1));
    draw();
    this.frame = before;
    return this;
  }

  private put(point: Point, normal: Point, ink: number, glow: number): void {
    const m = this.frame;
    const [x, y, z] = point;
    const [nx, ny, nz] = normal;
    this.data.push(
      m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14],
      m[0] * nx + m[4] * ny + m[8] * nz, m[1] * nx + m[5] * ny + m[9] * nz, m[2] * nx + m[6] * ny + m[10] * nz,
      ink, glow,
    );
  }

  /** A triangle that faces `normal`, whichever way round its corners are given. */
  private tri(a: Point, b: Point, c: Point, normal: Point, ink: number, glow: number, normals: readonly Point[] = [normal, normal, normal]): void {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing = (uy * vz - uz * vy) * normal[0] + (uz * vx - ux * vz) * normal[1] + (ux * vy - uy * vx) * normal[2];
    this.put(a, normals[0], ink, glow);
    if (facing >= 0) { this.put(b, normals[1], ink, glow); this.put(c, normals[2], ink, glow); }
    else { this.put(c, normals[2], ink, glow); this.put(b, normals[1], ink, glow); }
  }

  /** Four corners given in order around the face. */
  private quad(a: Point, b: Point, c: Point, d: Point, normal: Point, ink: number, glow: number, normals?: readonly Point[]): void {
    this.tri(a, b, c, normal, ink, glow, normals && [normals[0], normals[1], normals[2]]);
    this.tri(a, c, d, normal, ink, glow, normals && [normals[0], normals[2], normals[3]]);
  }

  /** Run `draw` with the solid's centre as origin when it is turned. */
  private turned(x: number, y: number, z: number, height: number, look: Look, draw: (x: number, y: number, z: number) => void): this {
    if (look.turn) return this.within(x, y + height / 2, z, look.turn, () => draw(0, -height / 2, 0));
    draw(x, y, z);
    return this;
  }

  box(x: number, y: number, z: number, width: number, height: number, depth: number, ink: Ink, look: BoxLook = {}): this {
    return this.turned(x, y, z, height, look, (x, y, z) => {
      const [i, glow] = [inkIndex(ink), look.glow ?? 0];
      const [hx, hy, hz] = [width / 2, height / 2, depth / 2];
      const b = Math.max(0, Math.min(look.bevel ?? this.bevel, Math.min(hx, hy, hz) * 0.9));
      const cy = y + hy;
      const [ix, iy, iz] = [hx - b, hy - b, hz - b];
      const face = (name: "front" | "back" | "top" | "bottom") => (look.faces?.[name] ? inkIndex(look.faces[name]) : i);
      for (const s of SIGNS) {
        this.quad([x + s * hx, cy - iy, z - iz], [x + s * hx, cy + iy, z - iz], [x + s * hx, cy + iy, z + iz], [x + s * hx, cy - iy, z + iz], [s, 0, 0], i, glow);
        this.quad([x - ix, cy + s * hy, z - iz], [x + ix, cy + s * hy, z - iz], [x + ix, cy + s * hy, z + iz], [x - ix, cy + s * hy, z + iz], [0, s, 0], face(s > 0 ? "top" : "bottom"), glow);
        this.quad([x - ix, cy - iy, z + s * hz], [x + ix, cy - iy, z + s * hz], [x + ix, cy + iy, z + s * hz], [x - ix, cy + iy, z + s * hz], [0, 0, s], face(s > 0 ? "front" : "back"), glow);
      }
      if (b <= 0) return;
      for (const p of SIGNS) for (const q of SIGNS) {
        this.quad([x + p * hx, cy + q * iy, z - iz], [x + p * hx, cy + q * iy, z + iz], [x + p * ix, cy + q * hy, z + iz], [x + p * ix, cy + q * hy, z - iz], [p * DIAGONAL, q * DIAGONAL, 0], i, glow);
        this.quad([x + p * hx, cy - iy, z + q * iz], [x + p * hx, cy + iy, z + q * iz], [x + p * ix, cy + iy, z + q * hz], [x + p * ix, cy - iy, z + q * hz], [p * DIAGONAL, 0, q * DIAGONAL], i, glow);
        this.quad([x - ix, cy + p * hy, z + q * iz], [x + ix, cy + p * hy, z + q * iz], [x + ix, cy + p * iy, z + q * hz], [x - ix, cy + p * iy, z + q * hz], [0, p * DIAGONAL, q * DIAGONAL], i, glow);
        for (const r of SIGNS) {
          this.tri([x + p * hx, cy + q * iy, z + r * iz], [x + p * ix, cy + q * hy, z + r * iz], [x + p * ix, cy + q * iy, z + r * hz], [p * CORNER, q * CORNER, r * CORNER], i, glow);
        }
      }
    });
  }

  /** A cylinder standing on its base; `top` narrows or widens it into a cone or a cup. */
  cyl(x: number, y: number, z: number, radius: number, height: number, ink: Ink, look: RoundLook = {}): this {
    return this.turned(x, y, z, height, look, (x, y, z) => {
      const [i, glow] = [inkIndex(ink), look.glow ?? 0];
      const sides = look.sides ?? 16;
      const top = look.top ?? radius;
      const flat = look.flat ?? sides < 10;
      // The side leans outwards by as much as the radius shrinks over the height.
      const lean = (radius - top) / height;
      const length = Math.hypot(1, lean);
      const around = (k: number, r: number, h: number): Point => [x + Math.cos((k / sides) * 2 * Math.PI) * r, y + h, z + Math.sin((k / sides) * 2 * Math.PI) * r];
      const out = (k: number): Point => [Math.cos((k / sides) * 2 * Math.PI) / length, lean / length, Math.sin((k / sides) * 2 * Math.PI) / length];
      for (let k = 0; k < sides; k++) {
        const face = out(k + 0.5);
        const normals = flat ? undefined : [out(k), out(k + 1), out(k + 1), out(k)];
        this.quad(around(k, radius, 0), around(k + 1, radius, 0), around(k + 1, top, height), around(k, top, height), face, i, glow, normals);
        if (top > 0) this.tri([x, y + height, z], around(k, top, height), around(k + 1, top, height), [0, 1, 0], i, glow);
        if (radius > 0) this.tri([x, y, z], around(k, radius, 0), around(k + 1, radius, 0), [0, -1, 0], i, glow);
      }
    });
  }

  /** A ball resting on `y`; `coarse` for one so small its facets cannot be told apart. */
  ball(x: number, y: number, z: number, radius: number, ink: Ink, look: Look & { squash?: number; coarse?: boolean } = {}): this {
    const [i, glow] = [inkIndex(ink), look.glow ?? 0];
    const [around, rings] = look.coarse ? [8, 5] : [16, 10];
    const tall = radius * (look.squash ?? 1);
    const normal = (a: number, r: number): Point => {
      const [polar, turnBy] = [(r / rings) * Math.PI, (a / around) * 2 * Math.PI];
      return [Math.sin(polar) * Math.cos(turnBy), Math.cos(polar), Math.sin(polar) * Math.sin(turnBy)];
    };
    const at = (n: Point): Point => [x + n[0] * radius, y + tall + n[1] * tall, z + n[2] * radius];
    for (let r = 0; r < rings; r++) for (let a = 0; a < around; a++) {
      const n = [normal(a, r), normal(a + 1, r), normal(a + 1, r + 1), normal(a, r + 1)];
      const face = normal(a + 0.5, r + 0.5);
      if (r > 0) this.tri(at(n[0]), at(n[1]), at(n[2]), face, i, glow, [n[0], n[1], n[2]]);
      if (r < rings - 1) this.tri(at(n[0]), at(n[2]), at(n[3]), face, i, glow, [n[0], n[2], n[3]]);
    }
    return this;
  }

  /** A slab with rounded corners, seen from above, and a soft top edge. */
  plate(x: number, y: number, z: number, width: number, height: number, depth: number, radius: number, ink: Ink, look: Look & { bevel?: number } = {}): this {
    return this.turned(x, y, z, height, look, (x, y, z) => {
      const [i, glow] = [inkIndex(ink), look.glow ?? 0];
      const steps = 6;
      const r = Math.min(radius, width / 2, depth / 2);
      const b = Math.min(look.bevel ?? 0.12, r * 0.6, height * 0.5);
      const rim: Array<{ at: [number, number]; out: [number, number] }> = [];
      const corners: Array<[number, number, number]> = [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]];
      for (const [sx, sz, from] of corners) {
        for (let k = 0; k <= steps; k++) {
          const angle = ((from + (k / steps) * 90) * Math.PI) / 180;
          const out: [number, number] = [Math.cos(angle), Math.sin(angle)];
          rim.push({ at: [x + sx * (width / 2 - r) + out[0] * r, z + sz * (depth / 2 - r) + out[1] * r], out });
        }
      }
      const [top, shoulder] = [y + height, y + height - b];
      rim.forEach((from, k) => {
        const to = rim[(k + 1) % rim.length];
        const [nf, nt]: [Point, Point] = [[from.out[0], 0, from.out[1]], [to.out[0], 0, to.out[1]]];
        const face: Point = [(nf[0] + nt[0]) / 2, 0, (nf[2] + nt[2]) / 2];
        this.quad([from.at[0], y, from.at[1]], [to.at[0], y, to.at[1]], [to.at[0], shoulder, to.at[1]], [from.at[0], shoulder, from.at[1]], face, i, glow, [nf, nt, nt, nf]);
        const [cf, ct]: [Point, Point] = [[nf[0] * DIAGONAL, DIAGONAL, nf[2] * DIAGONAL], [nt[0] * DIAGONAL, DIAGONAL, nt[2] * DIAGONAL]];
        const [fi, ti]: [Point, Point] = [[from.at[0] - from.out[0] * b, top, from.at[1] - from.out[1] * b], [to.at[0] - to.out[0] * b, top, to.at[1] - to.out[1] * b]];
        this.quad([from.at[0], shoulder, from.at[1]], [to.at[0], shoulder, to.at[1]], ti, fi, [face[0] * DIAGONAL, DIAGONAL, face[2] * DIAGONAL], i, glow, [cf, ct, ct, cf]);
        this.tri([x, top, z], fi, ti, [0, 1, 0], i, glow);
        this.tri([x, y, z], [from.at[0], y, from.at[1]], [to.at[0], y, to.at[1]], [0, -1, 0], i, glow);
      });
    });
  }

  /**
   * Part of a ring standing upright, facing the viewer: a square rod bent from
   * one angle to another (degrees, 0 pointing right, 90 up) around a centre.
   */
  arc(x: number, y: number, z: number, radius: number, thick: number, from: number, to: number, ink: Ink, look: BoxLook & { steps?: number } = {}): this {
    const steps = look.steps ?? Math.max(3, Math.ceil(Math.abs(to - from) / 22));
    const piece = (2 * radius * Math.sin((Math.abs(to - from) / steps) * Math.PI / 360)) + thick * 0.5;
    for (let k = 0; k < steps; k++) {
      const angle = from + ((k + 0.5) / steps) * (to - from);
      const [cx, cy] = [x + Math.cos((angle * Math.PI) / 180) * radius, y + Math.sin((angle * Math.PI) / 180) * radius];
      this.within(cx, cy, z, [0, 0, angle + 90], () => this.box(0, -thick / 2, 0, piece, thick, thick, ink, { bevel: look.bevel ?? 0.04, glow: look.glow }));
    }
    return this;
  }

  /**
   * A pixel drawing given a thickness. Rows read top to bottom; each character
   * names an ink, `.` is empty. It stands upright facing the viewer, its
   * bottom-left pixel at (`x`, `y`), unless `lay` puts it flat on the ground.
   */
  pixels(rows: readonly string[], x: number, y: number, z: number, cell: number, depth: number, inks: Record<string, Ink>, look: BoxLook & { lay?: boolean } = {}): this {
    rows.forEach((row, r) => {
      let c = 0;
      while (c < row.length) {
        const char = row[c];
        let run = 1;
        while (row[c + run] === char) run++;
        const ink = inks[char];
        if (ink) {
          const [left, level] = [x + c * cell, (rows.length - 1 - r) * cell];
          const mark = { bevel: look.bevel ?? 0, glow: look.glow };
          if (look.lay) this.box(left + (run * cell) / 2, y, z + r * cell + cell / 2, run * cell, depth, cell, ink, mark);
          else this.box(left + (run * cell) / 2, y + level, z, run * cell, cell, depth, ink, mark);
        }
        c += run;
      }
    });
    return this;
  }
}
