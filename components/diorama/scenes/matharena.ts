import { Cat, PAW } from "../cat";
import { DIGITS } from "../glyphs";
import { bearing } from "../math";
import { hold, pop, vanish } from "../moves";
import { QUESTION } from "../props";
import type { Ink } from "../inks";
import type { Shape } from "../shape";
import type { Scene } from "../play";

/*
 * MathArena, competition problems set after the models were trained: a sum
 * laid out on cards, its answer face down. The cat reads it, works it out and
 * knocks the last card over to the answer, which earns the medal.
 */

const SIGNS: Record<string, readonly string[]> = {
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
};
const CARD = { width: 1.15, height: 1.7, depth: 0.4, step: 1.45, cell: 0.15 };
const ROW = { x: -3.6, z: 0.9 };
const SUM = ["4", "+", "5", "="];
const ANSWER = { x: ROW.x + SUM.length * CARD.step, digit: "9" };
/** The side of the answer's card the cat knocks on, and the way it faces to do it. */
const KNOCKED: [number, number] = [ANSWER.x + CARD.width / 2, ROW.z];
const FACING = 270;
/** The cat sits behind the sum and to its right, and the scene is seen from the left: its face shows while it reads. */
const HOME: [number, number, number] = [5.2, 0, -1.2];
const SITS = 300;
/** How far it turns its head from there to read the sum, from its first card to its last. */
const READS = [ROW.x, ANSWER.x].map((x) => ((bearing([HOME[0], HOME[2]], [x, ROW.z]) + 360) % 360) - SITS);

/** What is written on the face of a card. */
function written(s: Shape, rows: readonly string[], ink: Ink): void {
  s.pixels(rows, (-rows[0].length * CARD.cell) / 2, (CARD.height - rows.length * CARD.cell) / 2, CARD.depth / 2 + 0.02, CARD.cell, 0.04, { "#": ink }, { glow: 0.7 });
}
const card = (s: Shape, ink: Ink) => s.box(0, 0, 0, CARD.width, CARD.height, CARD.depth, ink, { bevel: 0.08 });

const matharena: Scene = {
  view: { yaw: -24, pitch: 22, lift: 0.8 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.2);
    SUM.forEach((sign, index) => {
      kit.part(`sum${index}`, [ROW.x + index * CARD.step, 0, ROW.z], (s) => {
        card(s, DIGITS[sign] ? "h2" : "h3");
        written(s, DIGITS[sign] ?? SIGNS[sign], "paper");
      });
    });
    const answer = kit.part("card", [ANSWER.x, 0, ROW.z], (s) => card(s, "h1"));
    kit.part("nine", [0, 0, 0], (s) => written(s, DIGITS[ANSWER.digit], "yellow"), { on: answer, flat: true });
    kit.part("ask", [0, 0, 0], (s) => written(s, QUESTION, "paper"), { on: answer, flat: true }).s = 0;
    kit.part("medal", [ANSWER.x, CARD.height + 0.75, ROW.z], (s) => {
      s.within(-0.17, 0.25, 0, [0, 0, 18], () => s.box(0, 0, 0, 0.17, 0.6, 0.04, "red", { bevel: 0 }));
      s.within(0.17, 0.25, 0, [0, 0, -18], () => s.box(0, 0, 0, 0.17, 0.6, 0.04, "crimson", { bevel: 0 }));
      s.cyl(0, -0.05, 0, 0.38, 0.1, "gold", { sides: 18, turn: [90, 0, 0], glow: 0.6 });
      s.cyl(0, 0.02, 0.07, 0.2, 0.04, "yellow", { sides: 18, turn: [90, 0, 0], glow: 1 });
    }, { flat: true });

    // An abacus, left where the working was done.
    kit.part("abacus", [-4.3, 0, -1.7], (s) => {
      for (const side of [-1, 1]) s.box(side * 1.05, 0, 0, 0.18, 1.7, 0.5, "wood2", { bevel: 0.05 });
      [0.4, 0.85, 1.3].forEach((y, rod) => {
        s.box(0, y, 0, 2, 0.06, 0.06, "metal2", { bevel: 0 });
        for (let bead = 0; bead < 4; bead++) s.ball(rod % 2 ? 0.75 - bead * 0.3 : -0.75 + bead * 0.3, y - 0.12, 0, 0.15, (["red", "yellow", "sky"] as const)[rod]);
      });
    }).ry = -14;

    const cat = new Cat(kit, HOME, SITS, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, cat, emit, jolt }) {
    const [answer, nine, ask, medal] = [$("card"), $("nine"), $("ask"), $("medal")];
    /** The card turns right round, and shows its other writing once its back is to the viewer. */
    const turn = (at: number, by: number, shown: typeof nine, hidden: typeof nine) => {
      story.to(answer, { ry: by, duration: 0.5, ease: "sine.inOut" }, at);
      story.set(hidden, { s: 0 }, at + 0.25).set(shown, { s: 1 }, at + 0.25).set(answer, { ry: 0 }, at + 0.52);
    };
    // A new problem: the medal goes, the answer is hidden again.
    let t = 0.9;
    vanish(story, t, medal);
    turn(t + 0.1, -360, ask, nine);
    t += 1.2;

    // The cat reads the sum from one end to the other, and works it out.
    cat.gaze(story, t, READS[0], 6, 0.3);
    cat.gaze(story, t + 0.4, READS[1], 6, 1, "sine.inOut");
    t = cat.tilt(story, t + 1.5, -14, 0.6);
    t = cat.nod(story, t, 2) + 0.1;

    // It has it: one knock on the card, which turns to the answer.
    t = cat.walk(story, t, cat.stance(KNOCKED, FACING, PAW.out, { pose: "sit", lands: "toes" }), { face: FACING });
    const end = cat.bat(story, t, 1);
    const hit = t + 0.12;
    jolt(hit, 0.3);
    turn(hit, 360, nine, ask);
    emit(hit + 0.35, "star", [ANSWER.x + 0.7, CARD.height + 0.9, ROW.z + 0.5], 1);
    pop(story, hit + 0.55, medal);
    emit(hit + 0.6, "confetti", [ANSWER.x, CARD.height + 1.4, ROW.z + 0.5], 12, 0.8);
    cat.wow(story, hit + 0.3, 0.7);
    t = cat.look(story, end + 0.3, 10, 12, 0.5);
    t = cat.bounce(story, t, 0.9);
    t = cat.walk(story, t + 0.2, [HOME[0], HOME[2]], { face: SITS });
    cat.nod(story, t + 0.1, 2);
    hold(story, t + 1.8);
  },
};

export default matharena;
