import { Cat, PAW } from "../cat";
import { hold } from "../moves";
import type { Vec3 } from "../math";
import type { Scene } from "../play";

/*
 * AA-Robotics, a language model driving a six-axis arm over a table: the arm
 * picks three blocks up and stacks them. The cat, being a cat, jumps on the
 * table and knocks the tower over, and the arm starts again.
 */

const TABLE = { x: 1.7, z: -0.3, width: 9.4, depth: 4.4, top: 1.3 };
const BASE: Vec3 = [TABLE.x, TABLE.top, TABLE.z - 1.1];
const SHOULDER = 1.05;
const UPPER = 2.5;
const FORE = 2.3;
const GRIP = 0.95;
const BLOCK = 0.8;
/** Where the blocks lie when scattered, and where they are stacked. */
const LOOSE: Vec3[] = [[3.6, TABLE.top, 0.5], [4.9, TABLE.top, -0.2], [4.3, TABLE.top, -1.4]];
const STACK: Vec3 = [0.5, TABLE.top, 0.3];
const stacked = (level: number): Vec3 => [STACK[0], STACK[1] + level * BLOCK, STACK[2]];
/** The wrist is this far above the base of the block the gripper holds. */
const HOLD = BLOCK + GRIP - 0.2;
const REST: Vec3 = [TABLE.x + 0.6, 4.8, -0.8];
/** Where the wrist draws back to when the tower flies: out of the way of the blocks. */
const AWAY: Vec3 = [TABLE.x, 5.8, -1.6];
const HOME: [number, number, number] = [-4.9, 0, 1.6];

const robotics: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.8 },
  rest: 1.8,

  build(kit) {
    kit.tile(13.6, 7.4);
    kit.part("table", [TABLE.x, 0, TABLE.z], (s) => {
      s.box(0, TABLE.top - 0.28, 0, TABLE.width, 0.28, TABLE.depth, "white", { bevel: 0.08 });
      for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (TABLE.width / 2 - 0.4), 0, z * (TABLE.depth / 2 - 0.4), 0.3, TABLE.top - 0.28, 0.3, "metal2", { bevel: 0.06 });
      // The mark the tower is built on.
      s.box(STACK[0] - TABLE.x, TABLE.top, STACK[2] - TABLE.z, 1.2, 0.02, 1.2, "h1", { bevel: 0 });
    });

    // The arm: a turret, an upper arm, a forearm, and a gripper that always points down.
    kit.part("mount", BASE, (s) => {
      s.cyl(0, 0, 0, 0.9, 0.3, "h3", { sides: 24 });
      s.cyl(0, 0.3, 0, 0.6, 0.2, "metal2", { sides: 20 });
    });
    const turret = kit.part("turret", [BASE[0], BASE[1] + 0.5, BASE[2]], (s) => {
      s.cyl(0, 0, 0, 0.56, 0.4, "white", { sides: 20 });
      for (const side of [-1, 1]) s.box(side * 0.42, 0.3, 0, 0.2, 0.6, 0.7, "white", { bevel: 0.08 });
    });
    const upper = kit.part("upper", [0, SHOULDER - 0.5, 0], (s) => {
      s.cyl(0, -0.36, 0, 0.36, 0.72, "h2", { sides: 16, turn: [0, 0, 90] });
      s.box(0, 0, 0, 0.5, UPPER, 0.56, "white", { bevel: 0.14 });
      s.box(0, 0.6, 0.29, 0.3, UPPER - 1.2, 0.03, "h2", { bevel: 0 });
    }, { on: turret });
    const fore = kit.part("fore", [0, UPPER, 0], (s) => {
      s.cyl(0, -0.32, 0, 0.32, 0.64, "h2", { sides: 16, turn: [0, 0, 90] });
      s.box(0, 0, 0, 0.42, FORE, 0.46, "white", { bevel: 0.12 });
      s.box(0, 0.5, 0.24, 0.24, FORE - 1, 0.03, "metal2", { bevel: 0 });
    }, { on: upper });
    const wrist = kit.part("wrist", [0, FORE, 0], (s) => {
      s.cyl(0, -0.26, 0, 0.26, 0.52, "h2", { sides: 14, turn: [0, 0, 90] });
      s.box(0, 0.1, 0, 0.4, 0.4, 0.4, "metal2", { bevel: 0.08 });
      s.box(0, 0.5, 0, 1.2, 0.18, 0.4, "metal1", { bevel: 0.05 });
    }, { on: fore });
    const jaws = [-1, 1].map((side) => kit.part(`jaw${side}`, [side * 0.52, 0.66, 0], (s) => s.box(0, 0, 0, 0.14, GRIP - 0.5, 0.36, "metal3", { bevel: 0.04 }), { on: wrist }));

    LOOSE.forEach((_, index) => {
      const block = kit.part(`block${index}`, stacked(index), (s) => {
        s.box(0, 0, 0, BLOCK, BLOCK, BLOCK, (["yellow", "rose", "sky"] as const)[index], { bevel: 0.08 });
        s.box(0, 0.24, BLOCK / 2 + 0.01, 0.32, 0.32, 0.02, "white", { bevel: 0, glow: 0.5 });
      });
      block.ry = index * 14;
    });

    /** Where the wrist is asked to be, how far the jaws are open, and which block they hold. */
    const hand = { x: REST[0], y: REST[1], z: REST[2], open: 1, held: -1 };
    kit.part("hand", [0, 0, 0], null, { loose: true });
    Object.assign(kit.$("hand"), { state: hand });
    kit.tick = () => {
      // Two bones and a target: the turret faces it, the elbow bends to reach it.
      const [dx, dz] = [hand.x - BASE[0], hand.z - BASE[2]];
      const [out, up] = [Math.hypot(dx, dz), hand.y - (BASE[1] + SHOULDER)];
      const reach = Math.min(Math.hypot(out, up), UPPER + FORE - 0.05);
      const elbow = Math.acos((UPPER * UPPER + FORE * FORE - reach * reach) / (2 * UPPER * FORE));
      const raise = Math.atan2(up, out) + Math.acos((UPPER * UPPER + reach * reach - FORE * FORE) / (2 * UPPER * reach));
      turret.ry = (Math.atan2(dx, dz) * 180) / Math.PI;
      upper.rx = 90 - (raise * 180) / Math.PI;
      fore.rx = 180 - (elbow * 180) / Math.PI;
      wrist.rx = 180 - upper.rx - fore.rx;
      jaws.forEach((jaw, index) => { jaw.x = (index ? 1 : -1) * (0.47 + hand.open * 0.12); });
      if (hand.held >= 0) {
        const block = kit.$(`block${hand.held}`);
        [block.x, block.y, block.z, block.ry] = [hand.x, hand.y - HOLD, hand.z, turret.ry];
      }
    };

    const cat = new Cat(kit, HOME, 62, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit, jolt }) {
    const hand = ($("hand") as unknown as { state: { x: number; y: number; z: number; open: number; held: number } }).state;
    const blocks = many("block", LOOSE.length);
    /** The wrist goes over a spot, comes down on it, and back up. */
    const over = (at: number, [x, y, z]: Vec3, duration = 0.55) => { story.to(hand, { x, y: y + HOLD + 1.4, z, duration, ease: "power2.inOut" }, at); return at + duration; };
    const down = (at: number, [, y]: Vec3) => { story.to(hand, { y: y + HOLD, duration: 0.26, ease: "power2.inOut" }, at); return at + 0.28; };
    const up = (at: number, [, y]: Vec3) => { story.to(hand, { y: y + HOLD + 1.4, duration: 0.26, ease: "power2.inOut" }, at); return at + 0.26; };

    // The cat jumps on the table, sits down before the tower and knocks it over with one paw.
    let t = 0.8;
    const [seatX, seatZ] = cat.stance([STACK[0] - BLOCK / 2, STACK[2]], 90, PAW.out, { pose: "sit", lands: "toes" });
    t = cat.hop(story, t, [seatX, TABLE.top, seatZ], { face: 90, height: 1.5 });
    cat.bat(story, t + 0.2, 1);
    const swipe = t + 0.32;
    story.to(hand, { x: AWAY[0], y: AWAY[1], z: AWAY[2], duration: 0.18, ease: "power2.out" }, swipe - 0.02);
    blocks.forEach((block, index) => {
      const [x, y, z] = LOOSE[index];
      // The paw lands on the middle block: the others follow it.
      const at = swipe + Math.abs(index - 1) * 0.05;
      story.to(block, { x, z, duration: 0.7, ease: "none" }, at);
      story.to(block, { y: y + 2.6 + index * 0.7, duration: 0.3, ease: "power2.out" }, at);
      story.to(block, { y, duration: 0.4, ease: "bounce.out" }, at + 0.3);
      story.to(block, { rz: -360, ry: 30 + index * 25, duration: 0.7, ease: "none" }, at);
      story.set(block, { rz: 0 }, at + 0.72);
    });
    jolt(swipe + 0.6, 0.4);
    cat.tilt(story, swipe + 0.3, -16, 0.9);
    t = cat.hop(story, swipe + 1.4, HOME, { face: 62, height: 1.5 });
    cat.look(story, t, 24, 20, 5.4);

    // The arm puts it back, block by block.
    t = swipe + 1.2;
    blocks.forEach((_, index) => {
      t = over(t, LOOSE[index]);
      story.to(hand, { open: 1, duration: 0.12 }, t - 0.2);
      t = down(t, LOOSE[index]);
      story.to(hand, { open: 0, duration: 0.1 }, t - 0.08);
      story.set(hand, { held: index }, t);
      t = up(t + 0.04, LOOSE[index]);
      t = over(t, stacked(index), 0.7);
      t = down(t, stacked(index));
      story.set(hand, { held: -1 }, t);
      const [x, y, z] = stacked(index);
      story.set(blocks[index], { x, y, z, ry: index * 14 }, t);
      story.to(hand, { open: 1, duration: 0.1 }, t);
      jolt(t, 0.15);
      t = up(t + 0.08, stacked(index));
    });
    story.to(hand, { x: REST[0], y: REST[1], z: REST[2], duration: 0.6, ease: "power2.inOut" }, t);
    emit(t + 0.1, "star", [STACK[0] + 1, TABLE.top + 3.4, STACK[2]], 1);
    emit(t + 0.3, "star", [STACK[0] - 1.1, TABLE.top + 2.4, STACK[2] + 0.5], 1);
    cat.nod(story, t + 0.5, 2);
    hold(story, t + 2.4);
  },
};

export default robotics;
