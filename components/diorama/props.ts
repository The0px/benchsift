import type { Ink } from "./inks";
import type { Kit } from "./kit";
import type { Vec3 } from "./math";
import type { Node } from "./node";
import type { Shape } from "./shape";

/* Things more than one scene uses: marks, a screen on its stand, a desk, a signpost. */

export const CHECK = ["......#", ".....##", "#...##.", "##.##..", ".###...", "..#...."];
export const CROSS = ["#...#", "##.##", ".###.", ".###.", "##.##", "#...#"];
export const HEART = [".#.#.", "#####", "#####", ".###.", "..#.."];
export const STAR = ["..#..", "..#..", "#####", ".###.", ".#.#.", "#...#"];
export const QUESTION = [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."];
export const BANG = ["##", "##", "##", "##", "..", "##"];
export const ARROW = ["#......", "##.....", "###....", "####...", "#####..", "######.", "####...", "#.##...", "..##...", "...##.."];

/** A pixel mark standing upright and centred on `x`: a tick, a cross, a heart. */
export function mark(shape: Shape, rows: readonly string[], x: number, y: number, z: number, cell: number, ink: Ink, glow = 0.6): void {
  shape.pixels(rows, x - (rows[0].length * cell) / 2, y, z, cell, cell * 1.2, { "#": ink }, { glow });
}

/**
 * A screen on a foot, facing the viewer, its base centred on the origin. The
 * glass is at `z = 0.16`, between `x = ±(width / 2 - 0.2)`; its bottom edge is
 * `foot + 0.2` up.
 */
export function monitor(shape: Shape, width: number, height: number, foot = 1.1, look: { frame?: Ink; glass?: Ink } = {}): void {
  shape.box(0, 0, 0, width * 0.42, 0.14, 0.9, "metal3", { bevel: 0.05 });
  shape.box(0, 0.14, -0.05, 0.3, foot, 0.22, "metal2", { bevel: 0.05 });
  shape.box(0, foot, 0, width, height, 0.3, look.frame ?? "metal1", { bevel: 0.09 });
  shape.box(0, foot + 0.18, 0.13, width - 0.36, height - 0.36, 0.08, look.glass ?? "night", { bevel: 0.03 });
}

/** A table: a top on four legs, its top surface at `height`. */
export function desk(shape: Shape, width: number, depth: number, height: number, top: Ink = "wood1", legs: Ink = "wood2"): void {
  shape.box(0, height - 0.26, 0, width, 0.26, depth, top, { bevel: 0.07 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) shape.box(x * (width / 2 - 0.3), 0, z * (depth / 2 - 0.3), 0.26, height - 0.26, 0.26, legs, { bevel: 0.05 });
}

/** A cut gem standing on its point, `radius` wide. */
export function gem(shape: Shape, radius: number, ink: Ink, shine: Ink = "white"): void {
  shape.cyl(0, 0, 0, 0.02, radius * 0.95, ink, { top: radius, sides: 6, flat: true });
  shape.cyl(0, radius * 0.95, 0, radius, radius * 0.42, ink, { top: radius * 0.58, sides: 6, flat: true });
  shape.box(-radius * 0.2, radius * 1.37, radius * 0.1, radius * 0.24, 0.02, radius * 0.24, shine, { bevel: 0, glow: 1 });
}

/** A closed book lying flat: a cover with its pages showing on three sides. */
export function book(shape: Shape, width: number, depth: number, thick: number, cover: Ink): void {
  shape.box(0, 0, 0, width, thick, depth, cover, { bevel: 0.05 });
  shape.box(0.06, 0.07, 0.04, width - 0.06, thick - 0.14, depth - 0.02, "paper", { bevel: 0.02 });
}

export interface Robot { root: Node; head: Node; armL: Node; armR: Node; light: Node }

/** A robot's arm: how far to the side and how high it hangs from, how long it is to the underside of its hand, half the hand's depth, and how much of the hand's edges is cut off. */
const ARM = { aside: 0.84, shoulder: 1.38, length: 1.06, hand: 0.2, cut: 0.08 };
/** Half the width of a robot's hand: its arm hangs that far from what the side of the hand lies against. */
export const PALM = 0.18;

/**
 * How far the underside of a robot's hand is from its feet (to its side, up
 * and ahead of it) once its arm has swung `swing` degrees forward. `edge`
 * picks the point of the underside, from -1, the edge nearest the robot, to
 * 1; `size` is the robot's. The edges of the hand are cut: past the flat of
 * the underside the point climbs the cut, so that it is one the hand has.
 */
export function grasp(swing: number, edge = 0, size = 1): Vec3 {
  const [sin, cos] = [Math.sin((swing * Math.PI) / 180), Math.cos((swing * Math.PI) / 180)];
  const out = edge * ARM.hand;
  const down = -ARM.length + Math.max(0, Math.abs(out) - (ARM.hand - ARM.cut));
  return [ARM.aside * size, (ARM.shoulder + down * cos + out * sin) * size, (-down * sin + out * cos) * size];
}

/**
 * A small robot standing at `at`, facing the viewer: a body on a foot, a head
 * with a visor and an antenna, two arms that swing from the shoulder. Its
 * parts are named `<name>`, `<name>.head`, `<name>.armL`, `<name>.armR`, and
 * `<name>.light` for the lamp on its antenna.
 */
export function robot(kit: Kit, name: string, at: Vec3, look: { body?: Ink; trim?: Ink } = {}): Robot {
  const [body, trim] = [look.body ?? "white", look.trim ?? "h2"];
  const root = kit.part(name, at, (s) => {
    s.box(0, 0, 0, 1.1, 0.34, 0.95, "metal3", { bevel: 0.08 });
    s.box(0, 0.34, 0, 1.36, 1.2, 1.04, body, { bevel: 0.14 });
    s.box(0, 0.74, 0.53, 0.56, 0.36, 0.04, trim, { bevel: 0.02, glow: 0.8 });
    s.box(0, 1.54, 0, 0.5, 0.14, 0.5, "metal2", { bevel: 0.04 });
  });
  const head = kit.part(`${name}.head`, [0, 1.66, 0], (s) => {
    s.box(0, 0, 0, 1.56, 1.12, 1.18, body, { bevel: 0.16 });
    s.box(0, 0.3, 0.58, 1.16, 0.52, 0.06, "night", { bevel: 0.03 });
    for (const side of [-1, 1]) {
      s.box(side * 0.28, 0.44, 0.62, 0.2, 0.24, 0.03, "sky", { bevel: 0, glow: 1 });
      s.cyl(side * 0.82, 0.38, 0, 0.2, 0.12, "metal2", { sides: 10, turn: [0, 0, 90] });
    }
    s.cyl(0, 1.12, 0, 0.05, 0.42, "metal2", { sides: 6 });
  }, { on: root });
  const light = kit.part(`${name}.light`, [0, 1.54, 0], (s) => s.ball(0, 0, 0, 0.15, "yellow", { glow: 1 }), { on: head, flat: true });
  const arm = (side: number) => kit.part(`${name}.arm${side < 0 ? "L" : "R"}`, [side * ARM.aside, ARM.shoulder, 0], (s) => {
    s.box(0, -0.86, 0, 0.3, 0.9, 0.34, "metal1", { bevel: 0.08 });
    s.box(0, -ARM.length, 0, PALM * 2, 0.26, ARM.hand * 2, trim, { bevel: ARM.cut });
  }, { on: root });
  return { root, head, armL: arm(-1), armR: arm(1), light };
}
