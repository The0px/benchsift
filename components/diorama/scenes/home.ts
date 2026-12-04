import { shuffled } from "../anim";
import { Cat } from "../cat";
import { DIGITS } from "../glyphs";
import type { Ink } from "../inks";
import type { Shape } from "../shape";
import type { Scene } from "../play";

/*
 * The home page: a podium, and a toy crane that crowns whoever stands on its
 * first step. The cat is found crowned; the crane takes the crown back, the
 * cat climbs down, the steps are drawn again one after the other, and it
 * climbs back up to be crowned once more, under confetti.
 */

const STEPS = [
  { name: "step2", x: -2.4, height: 1.8, body: "h2", cap: "h1", digit: "2", mark: "white" },
  { name: "step1", x: 0.8, height: 2.5, body: "h1", cap: "white", digit: "1", mark: "h4" },
  { name: "step3", x: 4, height: 1.25, body: "h3", cap: "h2", digit: "3", mark: "white" },
] as const satisfies ReadonlyArray<{ name: string; x: number; height: number; body: Ink; cap: Ink; digit: string; mark: Ink }>;
const [SECOND, FIRST] = STEPS;
const STEP = { width: 3.1, depth: 3, cap: 0.26, z: -0.9 };
const top = (step: { height: number }) => step.height + STEP.cap;
const CAT_SIZE = 0.8;
/** The crane: where its mast stands along the podium, how high its arm is, and where the trolley waits. */
const MAST = 7.3;
const ARM = 9.9;
const PARK = 5.2;
/** The crown at its own size: half its width, how far its gems stand out of its band, and how tall it is to its points. */
const CROWN_SHAPE = { half: 0.5, gem: 0.04, tall: 0.66 };
/** How far the claw hangs under the trolley when put away. */
const UP = 0.9;
/** The claw: how far its plate comes down, where its fingers hinge, and how far they swing out to let go. */
const CLAW = { plate: 0.16, hinge: 0.36, open: 30 };
/** How far under the claw the foot of the crown it holds is: the points of the crown touch the plate. */
const HELD = CLAW.plate + CROWN_SHAPE.tall * CAT_SIZE;
const SEAT: [number, number, number] = [FIRST.x, top(FIRST), STEP.z - 0.25];
/** Where the crown sits on the cat's head, from the middle of the head. */
const CROWN: [number, number, number] = [0, 1.96, 0.25];
/**
 * How far the claw comes down to hold the crown on the cat's head. Known once
 * the cat is built: the crane is then set over the crown and reaches exactly
 * where it sits, so the crown changes hands without moving.
 */
let down = 0;
const WAIT: [number, number] = [-5, 2.3];
/** Where the cat comes down from the podium and goes back up: far enough from the second step and from the mat for its paws to clear both. */
const FOOT: [number, number] = [SECOND.x - 3.2, 1.7];
/** The scoreboard: where it stands, and the three lengths its bars can take. */
const BOARD = { x: -6, z: -2.3, turn: 16 };
const BARS = [1.9, 1.35, 0.8];

function crown(shape: Shape): void {
  const { half, gem, tall } = CROWN_SHAPE;
  shape.box(0, 0, 0, half * 2, 0.32, half * 2, "yellow", { bevel: 0.06 });
  for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) shape.box(x, 0.3, z, 0.28, tall - 0.3, 0.28, "gold", { bevel: 0.05 });
  shape.box(0, 0.08, half, 0.22, 0.18, gem * 2, "red", { bevel: 0.03 });
  shape.box(half, 0.08, 0, gem * 2, 0.18, 0.22, "sky", { bevel: 0.03 });
  shape.box(-half, 0.08, 0, gem * 2, 0.18, 0.22, "sky", { bevel: 0.03 });
}

const home: Scene = {
  view: { yaw: 24, pitch: 21, lift: 1 },
  rest: 1.2,

  build(kit) {
    kit.tile(17.4, 7.6);

    // The mat the podium stands on.
    kit.part("mat", [0.8, 0, STEP.z], (s) => s.box(0, 0, 0, 10.6, 0.14, 4.1, "h3", { bevel: 0.05 }));

    // A scoreboard: three rows, each a square and a bar.
    const board = kit.part("board", [BOARD.x, 0, BOARD.z], (s) => {
      for (const x of [-1.3, 1.3]) s.box(x, 0, 0, 0.2, 1.3, 0.2, "metal2", { bevel: 0.04 });
      s.box(0, 1.2, 0, 4.1, 2.9, 0.3, "metal1", { bevel: 0.08 });
      s.box(0, 1.36, 0.14, 3.78, 2.58, 0.1, "night", { bevel: 0.03 });
      for (const [row, ink] of (["yellow", "rose", "sky"] as const).entries()) s.box(-1.42, 3.2 - row * 0.74, 0.2, 0.44, 0.44, 0.08, ink, { bevel: 0.03, glow: 0.85 });
    });
    board.ry = BOARD.turn;
    BARS.forEach((length, row) => {
      const bar = kit.part(`bar${row}`, [-1, 3.26 - row * 0.74, 0.2], (s) => s.box(0.5, 0, 0, 1, 0.32, 0.08, row === 0 ? "white" : "h1", { bevel: 0.02, glow: 0.9 }), { on: board, flat: true });
      bar.sx = length;
    });

    // A cone left by the crane.
    kit.part("cone", [5.9, 0, 2.3], (s) => {
      s.box(0, 0, 0, 0.7, 0.1, 0.7, "orange", { bevel: 0.03 });
      s.cyl(0, 0.1, 0, 0.26, 0.74, "orange", { sides: 12, top: 0.06 });
      s.cyl(0, 0.36, 0, 0.19, 0.16, "white", { sides: 12, top: 0.15 });
    });

    for (const step of STEPS) {
      kit.part(step.name, [step.x, 0, STEP.z], (s) => {
        s.box(0, 0, 0, STEP.width, step.height, STEP.depth, step.body, { bevel: 0.1 });
        s.box(0, step.height, 0, STEP.width + 0.3, STEP.cap, STEP.depth + 0.3, step.cap, { bevel: 0.09 });
        s.pixels(DIGITS[step.digit], -0.4, (step.height - 1.12) / 2, STEP.depth / 2 + 0.05, 0.16, 0.12, { "#": step.mark });
      });
    }

    // A pennant on the third step.
    const pole = kit.part("pole", [4.9, top(STEPS[2]), STEP.z - 0.8], (s) => {
      s.cyl(0, 0, 0, 0.08, 2.5, "metal1", { sides: 8 });
      s.ball(0, 2.45, 0, 0.14, "yellow");
    });
    let cloth = pole;
    for (let index = 0; index < 4; index++) {
      cloth = kit.part(`cloth${index}`, [index === 0 ? 0.08 : 0.42, index === 0 ? 1.55 : 0, 0], (s) => {
        const height = 0.85 - index * 0.19;
        s.box(0.21, (0.85 - height) / 2, 0, 0.44, height, 0.06, index % 2 ? "crimson" : "red", { bevel: 0.02 });
      }, { on: cloth });
    }

    // The crane: a lattice mast, an arm over the podium, a cabin and a counterweight.
    const crane = kit.part("crane", [MAST, 0, STEP.z], (s) => {
      s.box(0, 0, 0, 1.7, 0.34, 1.7, "metal3", { bevel: 0.08 });
      for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) s.box(x, 0.34, z, 0.16, ARM - 0.34, 0.16, "metal1", { bevel: 0.03 });
      for (let y = 1.1; y < ARM - 0.6; y += 1.05) {
        s.box(0, y, 0.36, 0.88, 0.12, 0.12, "metal2", { bevel: 0.02 });
        s.box(0, y, -0.36, 0.88, 0.12, 0.12, "metal2", { bevel: 0.02 });
        s.box(0.36, y, 0, 0.12, 0.12, 0.88, "metal2", { bevel: 0.02 });
        s.box(-0.36, y, 0, 0.12, 0.12, 0.88, "metal2", { bevel: 0.02 });
      }
      // The arm: two rails with rungs between them, reaching left over the steps.
      const [from, to] = [-7.9, 1.9];
      for (const z of [-0.3, 0.3]) s.box((from + to) / 2, ARM, z, to - from, 0.16, 0.14, "metal1", { bevel: 0.03 });
      for (let x = from + 0.3; x < to; x += 0.8) s.box(x, ARM + 0.02, 0, 0.12, 0.1, 0.6, "metal2", { bevel: 0.02 });
      s.box(1.5, ARM - 0.9, 0, 0.9, 0.9, 0.9, "h4", { bevel: 0.08 });
      // The cabin and its window.
      s.box(0, ARM + 0.16, 0, 1.2, 1, 1.1, "yellow", { bevel: 0.1 });
      s.box(-0.1, ARM + 0.48, 0.56, 0.7, 0.42, 0.06, "night", { bevel: 0.02 });
      s.box(-0.25, ARM + 0.58, 0.6, 0.2, 0.16, 0.04, "sky", { bevel: 0, glow: 1 });
      s.box(0, ARM + 1.16, 0, 0.5, 0.1, 0.5, "gold", { bevel: 0.03 });
    });
    // On the crane, and so arriving with it: its blinking is its size, which an arrival of its own would fight over.
    const beacon = kit.part("beacon", [0, ARM + 1.26, 0], (s) => s.box(0, 0, 0, 0.26, 0.26, 0.26, "red", { bevel: 0.05, glow: 1 }), { on: crane, flat: true });

    // The trolley runs along the arm; the claw hangs from it on a cable.
    const trolley = kit.part("trolley", [FIRST.x, ARM, STEP.z], (s) => {
      s.box(0, -0.3, 0, 0.9, 0.3, 0.9, "gold", { bevel: 0.06 });
      for (const x of [-0.3, 0.3]) for (const z of [-0.36, 0.36]) s.cyl(x, -0.06, z, 0.16, 0.1, "night", { sides: 10, turn: [90, 0, 0] });
    });
    const cable = kit.part("cable", [0, -0.3, 0], (s) => s.box(0, -1, 0, 0.07, 1, 0.07, "metal3", { bevel: 0 }), { on: trolley });
    const claw = kit.part("claw", [0, -UP, 0], (s) => {
      s.box(0, 0, 0, 0.5, 0.3, 0.5, "metal2", { bevel: 0.06 });
      s.box(0, -CLAW.plate, 0, 0.8, 0.2, 0.8, "yellow", { bevel: 0.06 });
    }, { on: trolley });
    // Four fingers, drawn shut: out from the hinge to an elbow, then in to a tip that rests on the band of the crown,
    // between its points and no lower than its foot, so nothing of the claw reaches the head the crown sits on.
    for (const [index, yaw] of [0, 90, 180, 270].entries()) {
      const mount = kit.part(`fingerAt${index}`, [0, -0.14, 0], null, { on: claw });
      mount.ry = yaw;
      kit.part(`finger${index}`, [CLAW.hinge, 0, 0], (s) => {
        s.within(0, 0, 0, [0, 0, 54], () => s.box(0, -0.38, 0, 0.14, 0.38, 0.2, "metal1", { bevel: 0.03 }));
        s.within(0.3, -0.22, 0, [0, 0, -36], () => s.box(0, -0.28, 0, 0.14, 0.3, 0.2, "metal1", { bevel: 0.03 }));
      }, { on: mount });
    }
    kit.part("carried", [0, -HELD, 0], crown, { on: claw }).s = 0;

    const cat = new Cat(kit, SEAT, 0, "sit");
    cat.root.s = CAT_SIZE;
    kit.part("crown", CROWN, crown, { on: kit.$("cat.head") });
    // The crane stands in line with the crown, and its claw comes down to it.
    const [, height, depth] = cat.onHead(CROWN);
    crane.z = trolley.z = depth;
    down = ARM - height - HELD;

    kit.tick = (time) => {
      cable.sy = -claw.y - 0.3;
      beacon.s = Math.sin(time * 4) > 0.2 ? 1 : 0.55;
      for (let index = 0; index < 4; index++) kit.$(`cloth${index}`).ry = Math.sin(time * 4.2 - index * 1.1) * (9 + index * 5);
    };
    return cat;
  },

  play({ story, $, many, cat, emit, jolt }) {
    const [trolley, claw, carried, worn] = [$("trolley"), $("claw"), $("carried"), $("crown")];
    const fingers = many("finger", 4);
    const open = (at: number) => story.to(fingers, { rz: CLAW.open, duration: 0.16, ease: "back.out(2)" }, at);
    const shut = (at: number) => story.to(fingers, { rz: 0, duration: 0.12, ease: "power2.in" }, at);
    /** The claw swings a little on its cable after the trolley stops. */
    const sway = (at: number, way: number) => story.fromTo(claw, { rz: 9 * way }, { rz: 0, duration: 1.1, ease: "elastic.out(1.2, 0.28)" }, at);

    // The crane takes the crown back. The cat glances up at the claw, then keeps its head still under it:
    // the claw closes on the crown where it sits, and only once it is gone do the cat's eyes follow it up.
    let t = 1.1;
    open(t);
    story.to(claw, { y: -down, duration: 0.7, ease: "power2.inOut" }, t);
    cat.still(story, cat.look(story, t + 0.04, 0, 22, 0.26), 0.5);
    t += 0.74;
    shut(t);
    story.set(worn, { s: 0 }, t + 0.12).set(carried, { s: CAT_SIZE }, t + 0.12);
    cat.wow(story, t + 0.12, 0.8);
    story.to(claw, { y: -UP, duration: 0.6, ease: "back.out(1.1)" }, t + 0.2);
    cat.look(story, t + 0.42, 0, 26, 0.5);
    t += 0.85;
    story.to(trolley, { x: PARK, duration: 0.8, ease: "power2.inOut" }, t);
    story.to(claw, { rz: -9, duration: 0.3, ease: "power1.out" }, t);
    sway(t + 0.8, 1);
    cat.tilt(story, t + 0.2, 16, 0.8);

    // The cat climbs down and goes to watch the scoreboard.
    t += 1.3;
    t = cat.hop(story, t, [SECOND.x, top(SECOND), STEP.z], { stay: true });
    t = cat.hop(story, t, [FOOT[0], 0, FOOT[1]], { stay: true });
    t = cat.walk(story, t, WAIT, { face: -158 });

    // The ranking is drawn again: the bars change places, then the steps answer, third, second, first.
    const order = shuffled([0, 1, 2]);
    many("bar", 3).forEach((bar, row) => {
      story.to(bar, { sx: 0.15, duration: 0.22, ease: "power2.in" }, t + 0.2 + row * 0.08);
      story.to(bar, { sx: 2.2, duration: 0.3, ease: "power2.out" }, t + 0.5 + row * 0.1);
      story.to(bar, { sx: BARS[order[row]] * 0.6 + 0.5, duration: 0.3, ease: "power2.inOut" }, t + 0.9 + row * 0.1);
      story.to(bar, { sx: BARS[row], duration: 0.5, ease: "back.out(2.4)" }, t + 1.35 + row * 0.12);
    });
    cat.tilt(story, t + 0.5, -14, 0.7);
    t += 1.9;
    for (const [index, name] of ["step3", "step2", "step1"].entries()) {
      const step = $(name);
      const at = t + index * 0.26;
      story.to(step, { sy: 0.9, duration: 0.08, ease: "power1.out" }, at);
      story.to(step, { y: 0.9, sy: 1.06, duration: 0.2, ease: "power2.out" }, at + 0.08);
      story.to(step, { y: 0, duration: 0.18, ease: "power2.in" }, at + 0.28);
      story.to(step, { sy: 0.92, duration: 0.06 }, at + 0.46);
      story.to(step, { sy: 1, duration: 0.4, ease: "elastic.out(1.2, 0.4)" }, at + 0.52);
      jolt(at + 0.46, 0.35);
    }
    t = cat.face(story, t + 0.3, 70, 0.3);
    cat.wow(story, t, 0.7);
    t += 1.1;

    // Back up to the first step, by the second.
    t = cat.walk(story, t, FOOT, { stay: true });
    t = cat.hop(story, t, [SECOND.x, top(SECOND), STEP.z], { stay: true });
    t = cat.hop(story, t, SEAT, { face: 0 });

    // The crown comes back: the cat watches it arrive, then holds its head level for it to be set down.
    story.to(trolley, { x: FIRST.x, duration: 0.8, ease: "power2.inOut" }, t - 0.5);
    story.to(claw, { rz: 9, duration: 0.3, ease: "power1.out" }, t - 0.5);
    sway(t + 0.3, -1);
    cat.still(story, cat.look(story, t + 0.1, 0, 28, 0.5), 0.6);
    t += 0.5;
    story.to(claw, { y: -down, duration: 0.7, ease: "power2.inOut" }, t);
    t += 0.74;
    story.set(carried, { s: 0 }, t).set(worn, { s: 1 }, t);
    open(t);
    story.to(claw, { y: -UP, duration: 0.6, ease: "back.out(1.1)" }, t + 0.16);
    shut(t + 0.8);

    // Crowned.
    emit(t + 0.1, "confetti", [FIRST.x - 2.4, 5.2, 0.6], 16, 1);
    emit(t + 0.22, "confetti", [FIRST.x + 2.4, 5.2, 0.6], 16, 1);
    emit(t + 0.1, "star", [FIRST.x - 1.9, 7.3, 0.8], 1);
    emit(t + 0.3, "star", [FIRST.x + 2, 6.4, 0.8], 1);
    emit(t + 0.5, "star", [FIRST.x - 0.4, 8.2, 0.8], 1);
    jolt(t + 0.1, 0.5);
    t = cat.bounce(story, t + 0.25);
    cat.nod(story, t, 2);
    story.to({}, { duration: 2.6 }, t + 0.6);
  },
};

export default home;
