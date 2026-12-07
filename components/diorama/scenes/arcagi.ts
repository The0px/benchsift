import { Cat } from "../cat";
import { bearing } from "../math";
import { hold, pop, vanish } from "../moves";
import { CHECK, mark, QUESTION } from "../props";
import type { Ink } from "../inks";
import type { Shape } from "../shape";
import type { Scene } from "../play";

/*
 * ARC-AGI, the ARC Prize Foundation's puzzles: one example of a rule nobody
 * states, and a grid to fill by it. The cat looks from the example to the
 * empty grid, and the answer goes in cell by cell: the same picture, turned
 * over.
 */

/** The example, row by row, and what its letters are painted with. */
const PICTURE = ["s..", "sr.", "sry"];
const PAINT: Record<string, Ink> = { s: "sky", r: "red", y: "yellow" };
const CELL = 0.86;
const GAP = 0.1;
const GRID = PICTURE.length * CELL + (PICTURE.length + 1) * GAP;
const BOARD = { foot: 0.9, edge: 0.15 };
/** Where the example stands, and the grid to fill: one behind the other, so that the cat turns its head from one to the other. */
const BOARDS = [{ x: -1.3, z: -1.9 }, { x: 3.5, z: 0.2 }] as const;
/** Where a cell is on its board: its middle across, and its foot. */
const cell = (row: number, column: number): [number, number] => [
  (column - (PICTURE.length - 1) / 2) * (CELL + GAP),
  BOARD.foot + BOARD.edge + GAP + (PICTURE.length - 1 - row) * (CELL + GAP),
];
/** The answer: every painted cell of the example, mirrored, in the order they are filled. */
const ANSWER = PICTURE.flatMap((line, row) => [...line].reverse().flatMap((letter, column) => (PAINT[letter] ? [{ row, column, ink: PAINT[letter] }] : [])));
const HOME: [number, number, number] = [-5.2, 0, 1.6];
/** Where the cat sits to work it out, beside the example so that its face still shows, and how far it turns its head to each board. */
const SEAT = [-4.7, -0.9] as const;
const FACING = 90;
const [EXAMPLE, GRID_TO_FILL] = BOARDS.map(({ x, z }) => bearing(SEAT, [x, z]) - FACING);

/** A board on its two legs, with an empty grid. */
function board(s: Shape): void {
  for (const side of [-1, 1]) {
    s.box(side * 1.1, 0, -0.05, 0.24, BOARD.foot + 0.3, 0.24, "wood2", { bevel: 0.05 });
    s.box(side * 1.1, 0, 0.25, 0.24, 0.18, 1, "wood2", { bevel: 0.05 });
  }
  s.box(0, BOARD.foot, 0.1, GRID + BOARD.edge * 2, GRID + BOARD.edge * 2, 0.26, "h2", { bevel: 0.08 });
  s.box(0, BOARD.foot + BOARD.edge, 0.22, GRID, GRID, 0.06, "night", { bevel: 0.02 });
  PICTURE.forEach((line, row) => [...line].forEach((_, column) => {
    const [x, y] = cell(row, column);
    s.box(x, y, 0.26, CELL, CELL, 0.03, "metal3", { bevel: 0 });
  }));
}

const arcagi: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.7 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.2);
    kit.part("example", [BOARDS[0].x, 0, BOARDS[0].z], (s) => {
      board(s);
      PICTURE.forEach((line, row) => [...line].forEach((letter, column) => {
        const [x, y] = cell(row, column);
        if (PAINT[letter]) s.box(x, y, 0.29, CELL, CELL, 0.05, PAINT[letter], { bevel: 0.03, glow: 0.6 });
      }));
    });
    const answer = kit.part("answer", [BOARDS[1].x, 0, BOARDS[1].z], board);
    ANSWER.forEach(({ row, column, ink }, index) => {
      const [x, y] = cell(row, column);
      kit.part(`cell${index}`, [x, y + CELL / 2, 0.29], (s) => s.box(0, -CELL / 2, 0, CELL, CELL, 0.05, ink, { bevel: 0.03, glow: 0.6 }), { on: answer, flat: true });
    });
    const over = BOARD.foot + GRID + BOARD.edge * 2 + 0.3;
    kit.part("ask", [0, over, 0.1], (s) => mark(s, QUESTION, 0, 0, 0, 0.14, "paper"), { on: answer, flat: true }).s = 0;
    kit.part("tick", [0, over, 0.1], (s) => mark(s, CHECK, 0, 0, 0, 0.17, "green"), { on: answer, flat: true });
    // From the one to the other.
    kit.part("arrow", [(BOARDS[0].x + BOARDS[1].x) / 2, BOARD.foot + BOARD.edge + GRID / 2 - 0.35, (BOARDS[0].z + BOARDS[1].z) / 2], (s) => {
      s.pixels(["..#..", "...#.", "#####", "...#.", "..#.."], -0.35, 0, 0, 0.14, 0.08, { "#": "h1" }, { glow: 0.8 });
    }, { flat: true });

    const cat = new Cat(kit, HOME, 60, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [cells, ask, tick] = [many("cell", ANSWER.length), $("ask"), $("tick")];
    // A new puzzle: the grid is empty again.
    let t = 0.9;
    vanish(story, t, tick);
    story.to(cells, { s: 0, duration: 0.16, ease: "power2.in", stagger: { each: 0.04, from: "end" } }, t);
    pop(story, t + 0.4, ask);
    t += 1.1;

    // The cat studies the example, then the grid it has to fill.
    t = cat.walk(story, t, SEAT, { face: FACING });
    t = cat.look(story, t, EXAMPLE, 12, 0.9);
    cat.gaze(story, t, GRID_TO_FILL, 12, 0.3);
    t = cat.tilt(story, t + 0.3, 14, 0.7);

    // It has the rule: the cells go in one after the other.
    vanish(story, t, ask);
    cells.forEach((part, index) => pop(story, t + 0.2 + index * 0.26, part, 1, 0.24));
    t += 0.2 + ANSWER.length * 0.26 + 0.1;
    pop(story, t, tick);
    emit(t, "star", [BOARDS[1].x + 1.4, BOARD.foot + GRID + 1.2, BOARDS[1].z + 0.6], 1);
    cat.wow(story, t, 0.6);
    t = cat.look(story, t, GRID_TO_FILL, 12, 0.6);
    t = cat.bounce(story, t, 0.9);
    t = cat.walk(story, t + 0.2, [HOME[0], HOME[2]], { face: 60 });
    cat.nod(story, t + 0.1, 2);
    hold(story, t + 1.8);
  },
};

export default arcagi;
