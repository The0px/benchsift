import { Cat, pawReach } from "../cat";
import { DIGITS } from "../glyphs";
import { hold, pop, vanish } from "../moves";
import type { Scene } from "../play";

/*
 * The Cyber Index: a safe, a keypad and a flag to capture. The cat sits down
 * at the keypad and keys the code in, the dial turns, the lamp goes green and
 * the door swings open on the flag.
 */

const SAFE = { x: 3.1, z: -1.6, size: 3.3, depth: 2.7, wall: 0.3 };
const OPEN = -104;
const FRONT = SAFE.depth / 2;
const PAD = { x: -1.5, z: 0.5, turn: 24 };
const CODE = ["9", "1", "4"];
const CAT_SIZE = 0.8;
/** How far forward the cat's leg swings over the keys, lifted and pressing: the keys are as high as its paw then comes down. */
const KEYING = { out: 92, down: 75 };
const KEYS = pawReach(KEYING.down, { pose: "sit", lands: "heel", size: CAT_SIZE })[1];
/** The key it presses, on the pad and in the scene, and the way it faces to press it. */
const KEY = [-0.8, 0.7] as const;
const FACING = 80;
const PRESSED: [number, number] = (() => {
  const [sin, cos] = [Math.sin((PAD.turn * Math.PI) / 180), Math.cos((PAD.turn * Math.PI) / 180)];
  return [PAD.x + KEY[0] * cos + KEY[1] * sin, PAD.z - KEY[0] * sin + KEY[1] * cos];
})();
const HOME: [number, number, number] = [-4.9, 0, 1.6];

const cyber: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.7 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.4);
    const { size, depth, wall } = SAFE;
    const safe = kit.part("safe", [SAFE.x, 0, SAFE.z], (s) => {
      for (const x of [-1.1, 1.1]) for (const z of [-0.9, 0.9]) s.box(x, 0, z, 0.6, 0.3, 0.6, "metal3", { bevel: 0.08 });
      s.box(0, 0.3, -depth / 2 + wall / 2, size, size, wall, "h4", { bevel: 0.08 });
      for (const side of [-1, 1]) s.box(side * (size / 2 - wall / 2), 0.3, 0, wall, size, depth, "h3", { bevel: 0.08 });
      s.box(0, 0.3, 0, size, wall, depth, "h3", { bevel: 0.08 });
      s.box(0, 0.3 + size - wall, 0, size, wall, depth, "h2", { bevel: 0.08 });
      s.box(0, 0.3 + wall, -depth / 2 + wall + 0.02, size - 2 * wall, size - 2 * wall, 0.04, "night", { bevel: 0 });
      // Inside: a shelf and the flag.
      s.box(0, 0.3 + wall, 0, size - 2 * wall, 0.1, depth - 2 * wall, "night", { bevel: 0 });
      s.cyl(-0.4, 0.3 + wall, -0.2, 0.07, 2.1, "metal1", { sides: 8 });
      s.box(0.2, 0.3 + wall + 1.25, -0.2, 1.1, 0.8, 0.07, "red", { bevel: 0.02, glow: 0.35 });
      s.box(0.2, 0.3 + wall + 1.53, -0.16, 0.5, 0.22, 0.03, "white", { bevel: 0, glow: 0.6 });
    });
    // The door, hinged on its left edge.
    const door = kit.part("door", [-size / 2, 0.3, FRONT], (s) => {
      s.box(size / 2, 0, 0.16, size, size, 0.32, "h1", { bevel: 0.1 });
      s.box(size / 2, 0.3, 0.33, size - 0.6, size - 0.6, 0.06, "h2", { bevel: 0.04 });
      for (const y of [0.7, size - 0.9]) s.cyl(0.14, y, 0.16, 0.16, 0.5, "metal2", { sides: 10 });
      s.box(size - 0.7, size / 2 - 0.5, 0.42, 0.2, 1, 0.2, "metal1", { bevel: 0.05 });
    }, { on: safe });
    door.ry = OPEN;
    kit.part("dial", [size / 2 - 0.2, size / 2 + 0.1, 0.36], (s) => {
      s.cyl(0, -0.08, 0, 0.72, 0.16, "metal1", { sides: 22, turn: [90, 0, 0] });
      s.cyl(0, -0.05, 0.1, 0.5, 0.1, "night", { sides: 22, turn: [90, 0, 0] });
      for (let notch = 0; notch < 8; notch++) s.within(0, 0, 0.16, [0, 0, notch * 45], () => s.box(0, 0.32, 0, 0.06, 0.14, 0.03, notch ? "metal2" : "yellow", { bevel: 0, glow: notch ? 0 : 1 }));
      s.box(0, -0.1, 0.2, 0.2, 0.2, 0.12, "metal2", { bevel: 0.04 });
    }, { on: door });

    // The keypad: keys on a shelf at the height of the cat's paw, and the display standing behind them.
    const pad = kit.part("pad", [PAD.x, 0, PAD.z], (s) => {
      s.box(0, 0, 0.3, 2.5, 0.2, 1.8, "metal3", { bevel: 0.06 });
      s.box(0, 0.2, 0.42, 1.5, KEYS - 0.56, 0.9, "h3", { bevel: 0.08 });
      s.box(0, KEYS - 0.36, 0.45, 2.4, 0.3, 1.15, "h2", { bevel: 0.08 });
      for (let row = 0; row < 2; row++) for (let key = 0; key < 5; key++) s.box(KEY[0] + key * 0.4, KEYS - 0.06, KEY[1] - row * 0.4, 0.3, 0.06, 0.3, "white", { bevel: 0.02 });
      s.within(0, KEYS - 0.1, -0.05, [-14, 0, 0], () => {
        s.box(0, 0, 0, 2.4, 1.5, 0.3, "h2", { bevel: 0.1 });
        s.box(0, 0.45, 0.13, 2.06, 0.8, 0.06, "night", { bevel: 0.02 });
      });
    });
    pad.ry = PAD.turn;
    CODE.forEach((digit, index) => {
      kit.part(`digit${index}`, [-0.62 + index * 0.62, KEYS - 0.1, -0.05], (s) => {
        s.within(0, 0, 0, [-14, 0, 0], () => s.pixels(DIGITS[digit], -0.2, 0.57, 0.2, 0.08, 0.04, { "#": "green" }, { glow: 1 }));
      }, { on: pad, flat: true });
    });
    for (const [name, ink] of [["locked", "red"], ["open", "green"]] as const) {
      kit.part(name, [SAFE.x + size / 2 - 0.5, 0.3 + size, SAFE.z + FRONT - 0.4], (s) => {
        s.box(0, 0, 0, 0.5, 0.14, 0.5, "metal3", { bevel: 0.04 });
        s.ball(0, 0.1, 0, 0.22, ink, { glow: 1 });
      }, { flat: true });
    }
    kit.$("locked").s = 0;

    const cat = new Cat(kit, HOME, 60, "sit");
    cat.root.s = CAT_SIZE;
    return cat;
  },

  play({ story, $, many, cat, emit, jolt }) {
    const [door, dial, digits, locked, open] = [$("door"), $("dial"), many("digit", 3), $("locked"), $("open")];
    // Shut again.
    let t = 0.9;
    story.to(door, { ry: 0, duration: 0.5, ease: "power2.in" }, t);
    jolt(t + 0.5, 0.5);
    story.set(open, { s: 0 }, t + 0.5).set(locked, { s: 1 }, t + 0.5);
    vanish(story, t + 0.5, digits);
    t += 1.2;

    // The cat keys the code in: a digit for each time its paw comes down on the key.
    t = cat.walk(story, t, cat.stance(PRESSED, FACING, KEYING.down, { pose: "sit", lands: "heel" }), { face: FACING });
    cat.paw(story, t, 3, "R", KEYING);
    digits.forEach((digit, index) => pop(story, t + 0.25 + index * 0.22, digit, 1, 0.18));
    t += 1.1;

    // The dial turns one way, then the other, and it opens.
    story.to(dial, { rz: -250, duration: 0.5, ease: "power2.inOut" }, t);
    story.to(dial, { rz: -110, duration: 0.4, ease: "power2.inOut" }, t + 0.55);
    story.to(dial, { rz: -180, duration: 0.3, ease: "power2.inOut" }, t + 1);
    cat.look(story, t, 20, 16, 1.4);
    t += 1.4;
    story.set(locked, { s: 0 }, t).set(open, { s: 1 }, t);
    story.to(open, { s: 1.5, duration: 0.12, yoyo: true, repeat: 1 }, t);
    story.to(door, { ry: OPEN, duration: 0.9, ease: "back.out(1.3)" }, t + 0.15);
    emit(t + 0.5, "star", [SAFE.x + 0.6, 4.9, SAFE.z + 1.6], 1);
    emit(t + 0.7, "star", [SAFE.x - 1.2, 3.6, SAFE.z + 1.8], 1);
    cat.wow(story, t + 0.3, 0.8);
    t = cat.bounce(story, t + 0.5, 0.9);
    story.set(dial, { rz: 0 }, t);
    t = cat.walk(story, t + 0.2, [HOME[0], HOME[2]], { face: 60 });
    hold(story, t + 1.6);
  },
};

export default cyber;
