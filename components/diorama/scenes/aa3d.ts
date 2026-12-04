import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { ARROW, HEART, mark } from "../props";
import type { Shape } from "../shape";
import type { Scene } from "../play";

/*
 * AA-3D, scenes built by models and judged blind, two at a time: two
 * turntables, a small scene assembling itself on each, and a pointer that
 * hesitates, then votes for one.
 */

const TABLES = [{ x: -0.4, z: -0.5 }, { x: 4, z: -0.5 }] as const;
const TOP = 0.75;
/** The rocket of the first table, from the ground up, and the uneven pile of the second. */
const ROCKET: Array<{ y: number; draw: (shape: Shape) => void }> = [
  { y: 0, draw: (s) => { for (const turn of [0, 90, 180, 270]) s.within(0, 0, 0, [0, turn, 0], () => s.box(0.62, 0, 0, 0.5, 0.9, 0.16, "h1", { bevel: 0.04 })); s.cyl(0, 0, 0, 0.3, 0.3, "yellow", { sides: 10, top: 0.5, glow: 1 }); } },
  { y: 0.3, draw: (s) => s.cyl(0, 0, 0, 0.62, 1.5, "white", { sides: 16 }) },
  { y: 0.9, draw: (s) => { s.cyl(0, 0, 0, 0.66, 0.3, "h2", { sides: 16 }); s.cyl(0, 0.34, 0.5, 0.26, 0.2, "sky", { sides: 12, turn: [90, 0, 0], glow: 0.7 }); } },
  { y: 1.8, draw: (s) => s.cyl(0, 0, 0, 0.62, 1.1, "red", { sides: 16, top: 0.06 }) },
];
const PILE: Array<{ at: [number, number, number]; turn: number; draw: (shape: Shape) => void }> = [
  { at: [0, 0, 0], turn: 0, draw: (s) => s.box(0, 0, 0, 1.3, 0.8, 1.3, "h2", { bevel: 0.08 }) },
  { at: [0.2, 0.8, 0.1], turn: 0, draw: (s) => s.box(0, 0, 0, 0.9, 0.7, 0.9, "rose", { bevel: 0.08 }) },
  { at: [-0.1, 1.5, 0], turn: 14, draw: (s) => s.box(0, 0, 0, 0.6, 0.6, 0.6, "yellow", { bevel: 0.08 }) },
];
const POINTER: [number, number, number] = [TABLES[0].x + 1.5, 2.6, 1.6];
const HOME: [number, number, number] = [-4.8, 0, 1.5];

const aa3d: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.9 },
  rest: 2,

  build(kit) {
    kit.tile(13.6, 7.2);
    const tables = TABLES.map(({ x, z }, index) => {
      kit.part(`plinth${index}`, [x, 0, z], (s) => {
        s.cyl(0, 0, 0, 1.7, 0.34, "h3", { sides: 28 });
        s.cyl(0, 0.34, 0, 1.2, TOP - 0.52, "metal2", { sides: 20 });
      });
      return kit.part(`table${index}`, [x, TOP - 0.18, z], (s) => {
        s.cyl(0, 0, 0, 1.62, 0.18, "h1", { sides: 28 });
        for (let notch = 0; notch < 12; notch++) s.within(0, 0, 0, [0, notch * 30, 0], () => s.box(1.4, 0.18, 0, 0.2, 0.02, 0.07, "h3", { bevel: 0 }));
      });
    });
    ROCKET.forEach(({ y, draw }, index) => kit.part(`a${index}`, [0, 0.18 + y, 0], draw, { on: tables[0] }));
    PILE.forEach(({ at, turn, draw }, index) => { kit.part(`b${index}`, [at[0], 0.18 + at[1], at[2]], draw, { on: tables[1] }).rz = turn; });
    kit.part("vote", [TABLES[0].x, 4.6, TABLES[0].z], (s) => mark(s, HEART, 0, 0, 0, 0.3, "rose"), { flat: true });
    kit.part("pointer", POINTER, (s) => {
      s.pixels(ARROW, -0.12, -1.66, -0.06, 0.18, 0.1, { "#": "ink" });
      s.pixels(ARROW, -0.06, -1.5, 0, 0.15, 0.14, { "#": "white" }, { glow: 0.5 });
    }, { flat: true });
    kit.tick = (time) => {
      tables[0].dry = time * 26;
      tables[1].dry = -time * 20;
    };

    const cat = new Cat(kit, HOME, 60, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [rocket, pile, vote, pointer, winner] = [many("a", ROCKET.length), many("b", PILE.length), $("vote"), $("pointer"), $("table0")];
    let t = 0.8;
    vanish(story, t, vote);
    vanish(story, t + 0.1, [...rocket].reverse(), 0.16);
    vanish(story, t + 0.1, [...pile].reverse(), 0.16);
    story.to(pointer, { x: 1.8, y: 4.4, duration: 0.5, ease: "power2.inOut" }, t);
    t += 0.9;

    // Both scenes build themselves, a piece at a time.
    cat.look(story, t, 26, 14, 2.2);
    rocket.forEach((piece, index) => {
      const at = t + index * 0.34;
      story.fromTo(piece, { s: 0, y: 0.18 + ROCKET[index].y + 2.4 }, { s: 1, y: 0.18 + ROCKET[index].y, duration: 0.36, ease: "back.out(1.6)" }, at);
    });
    pile.forEach((piece, index) => {
      const at = t + 0.15 + index * 0.42;
      story.fromTo(piece, { s: 0, y: 0.18 + PILE[index].at[1] + 2.4 }, { s: 1, y: 0.18 + PILE[index].at[1], duration: 0.4, ease: "bounce.out" }, at);
    });
    // The last block of the second lands askew.
    story.fromTo(pile[2], { rz: -30 }, { rz: PILE[2].turn, duration: 0.7, ease: "elastic.out(1.4, 0.3)" }, t + 1.3);
    t += 1.9;

    // The pointer looks at one, then the other, and votes.
    story.to(pointer, { x: TABLES[1].x + 1.4, y: 3, duration: 0.5, ease: "power3.inOut" }, t);
    story.to(pointer, { x: POINTER[0], y: POINTER[1], duration: 0.55, ease: "power3.inOut" }, t + 0.8);
    t += 1.45;
    story.to(pointer, { s: 0.78, duration: 0.07, yoyo: true, repeat: 1 }, t);
    pop(story, t + 0.1, vote, 1, 0.4);
    story.to(winner, { y: TOP + 0.5, duration: 0.2, ease: "power2.out", yoyo: true, repeat: 1 }, t + 0.1);
    emit(t + 0.15, "confetti", [TABLES[0].x, 3.8, TABLES[0].z + 1], 14, 0.8);
    emit(t + 0.2, "star", [TABLES[0].x - 1.5, 4.4, TABLES[0].z], 1);
    t = cat.bounce(story, t + 0.2, 0.9);
    cat.nod(story, t, 2);
    hold(story, t + 2);
  },
};

export default aa3d;
