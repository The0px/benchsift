import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { book, CHECK, mark } from "../props";
import type { Scene } from "../play";

/*
 * FrontierMath, Epoch AI's research-level problems: a blackboard on which the
 * chalk plots a curve point by point while the cat follows it, and a few
 * solids left on a pile of books.
 */

const BOARD = { x: 1.5, z: -1.5, width: 7, height: 4.2, foot: 0.9 };
const DOTS = 13;
/** The curve: where each of its points is on the board. */
const point = (index: number): [number, number] => {
  const along = index / (DOTS - 1);
  return [-2.9 + along * 5.8, BOARD.foot + 2 + Math.sin(along * Math.PI * 2.1 - 0.6) * 1.15 + along * 0.5];
};
/** The chalk: where it lies on the ledge, how far off the board its tip writes, and how it is held to write. */
const CHALK = { x: -1.45, y: BOARD.foot + 0.08, z: 0.46, writes: 0.37, rz: 52, ry: -40 };
/** Seconds from one point of the curve to the next. */
const STROKE = 0.11;
const HOME: [number, number, number] = [-4.9, 0, 1.5];
/** Where the cat sits to watch, beside the board so that its face still shows, and the way it faces. */
const WATCH = { at: [-3.9, -0.5], facing: 80 } as const;

const frontiermath: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.7 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.2);
    const { width, height, foot } = BOARD;
    const board = kit.part("board", [BOARD.x, 0, BOARD.z], (s) => {
      for (const x of [-2.6, 2.6]) {
        s.box(x, 0, 0, 0.26, foot + height + 0.2, 0.26, "wood2", { bevel: 0.05 });
        s.box(x, 0, 0.3, 0.26, 0.2, 1, "wood2", { bevel: 0.05 });
      }
      s.box(0, foot, 0.1, width, height, 0.26, "wood1", { bevel: 0.08 });
      s.box(0, foot + 0.2, 0.22, width - 0.4, height - 0.4, 0.08, "night", { bevel: 0.02 });
      s.box(0, foot - 0.1, 0.42, width - 1, 0.12, 0.4, "wood1", { bevel: 0.04 });
      s.box(0.9, foot + 0.02, 0.5, 0.36, 0.12, 0.12, "yellow", { bevel: 0.03 });
      // Axes, and a few things already written.
      s.box(-3, foot + 0.5, 0.28, 0.06, height - 0.9, 0.02, "metal2", { bevel: 0 });
      s.box(0, foot + 0.56, 0.28, 6.1, 0.06, 0.02, "metal2", { bevel: 0 });
      s.pixels(["#####", ".#...", "..#..", ".#...", "#####"], 1.6, foot + 2.9, 0.27, 0.11, 0.03, { "#": "paper" }, { glow: 0.5 });
      s.pixels(["#####", ".#.#.", ".#.#.", ".#.#."], 2.5, foot + 2.95, 0.27, 0.11, 0.03, { "#": "paper" }, { glow: 0.5 });
    });
    for (let index = 0; index < DOTS; index++) {
      const [x, y] = point(index);
      kit.part(`dot${index}`, [x, y, 0.3], (s) => s.box(0, -0.11, 0, 0.22, 0.22, 0.06, index === DOTS - 1 ? "yellow" : "h1", { bevel: 0.04, glow: 1 }), { on: board, flat: true });
    }
    // The chalk writes with one end, which is where it is held from.
    kit.part("chalk", [CHALK.x, CHALK.y, CHALK.z], (s) => s.box(0.25, -0.06, 0, 0.5, 0.12, 0.12, "white", { bevel: 0.03 }), { on: board });
    kit.part("tick", [BOARD.x + 2.7, foot + height + 0.5, BOARD.z], (s) => mark(s, CHECK, 0, 0, 0, 0.17, "green"), { flat: true });

    // Books, with a few solids on them.
    kit.part("solids", [5.2, 0, 1.3], (s) => {
      s.within(0, 0, 0, [0, -14, 0], () => book(s, 2.4, 1.8, 0.4, "h2"));
      s.within(0, 0.4, 0, [0, 8, 0], () => book(s, 2.1, 1.6, 0.34, "rose"));
      s.cyl(-0.45, 0.74, 0, 0.42, 0.95, "yellow", { sides: 18, top: 0.02 });
      s.ball(0.5, 0.74, 0.2, 0.36, "sky");
    }).ry = -10;
    kit.part("cube", [3.4, 0, 2.3], (s) => s.box(0, 0, 0, 0.8, 0.8, 0.8, "h1", { bevel: 0.07 })).ry = 28;

    const cat = new Cat(kit, HOME, 60, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [dots, tick, chalk] = [many("dot", DOTS), $("tick"), $("chalk")];
    let t = 0.8;
    vanish(story, t, tick);
    story.to(dots, { s: 0, duration: 0.16, ease: "power2.in", stagger: { each: 0.03, from: "end" } }, t);
    t += 0.9;

    // The cat goes and sits before the board; the chalk leaves its ledge for the first point.
    t = cat.walk(story, t, WATCH.at, { face: WATCH.facing });
    const [x0, y0] = point(0);
    story.to(chalk, { x: x0, y: y0, z: CHALK.writes, rz: CHALK.rz, ry: CHALK.ry, duration: 0.45, ease: "power2.inOut" }, t);
    cat.gaze(story, t + 0.1, 22, -8, 0.3);
    t += 0.5;

    // The curve is plotted, a point wherever the chalk touches, and the cat's head goes with it.
    cat.gaze(story, t, 12, 10, DOTS * STROKE, "sine.inOut");
    dots.forEach((dot, index) => {
      const [x, y] = point(index);
      if (index) story.to(chalk, { x, y, duration: STROKE, ease: "sine.inOut" }, t + (index - 1) * STROKE);
      pop(story, t + index * STROKE, dot, 1, 0.22);
    });
    t += (DOTS - 1) * STROKE + 0.2;
    story.to(chalk, { x: CHALK.x, y: CHALK.y, z: CHALK.z, rz: 0, ry: 0, duration: 0.55, ease: "power2.inOut" }, t);
    const [x, y] = point(DOTS - 1);
    story.to(dots[DOTS - 1], { s: 1.7, duration: 0.14, yoyo: true, repeat: 1, ease: "power2.out" }, t);
    emit(t, "star", [BOARD.x + x + 0.5, y + 0.6, BOARD.z + 0.6], 1);
    pop(story, t + 0.2, tick);
    cat.wow(story, t, 0.6);
    cat.look(story, t, 12, 10, 0.5);
    t += 0.9;
    t = cat.walk(story, t, [HOME[0], HOME[2]], { face: 60 });
    cat.nod(story, t + 0.1, 2);
    hold(story, t + 1.8);
  },
};

export default frontiermath;
