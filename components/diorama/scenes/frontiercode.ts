import { Cat, pawReach } from "../cat";
import { hold, pop, vanish } from "../moves";
import { CHECK, mark } from "../props";
import type { Scene } from "../play";

/*
 * FrontierCode, Cognition's benchmark of real repository work: an editor
 * window, and a large key the cat presses. Each press writes more of the
 * file; the last one swaps a line for its fix, and the change passes.
 */

const WINDOW = { x: 1.9, z: -1.5, width: 6.6, height: 4.4, foot: 0.7 };
/** Each line: its indent, then the lengths of its coloured words. */
const CODE = [
  { indent: 0, words: [[1, "violet"], [1.5, "white"]] },
  { indent: 0.5, words: [[0.8, "sky"], [1.9, "white"], [0.7, "yellow"]] },
  { indent: 0.5, words: [[1.4, "white"], [1, "rose"]] },
  { indent: 1, words: [[2.3, "white"]] },
  { indent: 0.5, words: [[0.9, "violet"], [1.2, "sky"]] },
] as const;
const ROW = 0.52;
const FIX = 3;
const HOME: [number, number, number] = [-4.9, 0, 1.6];
const FACING = 82;
const CAT_SIZE = 0.8;
/** How far forward the cat's leg swings over the key, lifted and pressing. */
const PRESS = { out: 90, down: 66 };
/** The key: its size, how far it goes down, and how high it rests for the paw to take it all the way down. */
const KEY = { width: 1.66, height: 0.62, travel: 0.22 };
const KEY_Y = pawReach(PRESS.down, { pose: "sit", lands: "heel", size: CAT_SIZE })[1] + KEY.travel - KEY.height;

const frontiercode: Scene = {
  view: { yaw: 24, pitch: 22 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.4, 7.2);
    const { width, height, foot } = WINDOW;
    const top = foot + height;
    const editor = kit.part("editor", [WINDOW.x, 0, WINDOW.z], (s) => {
      for (const x of [-2.4, 2.4]) s.box(x, 0, 0, 0.5, foot, 0.9, "metal3", { bevel: 0.08 });
      s.box(0, foot, 0, width, height, 0.34, "metal1", { bevel: 0.1 });
      s.box(0, foot + 0.16, 0.14, width - 0.32, height - 0.32, 0.1, "night", { bevel: 0.03 });
      s.box(0, top - 0.66, 0.2, width - 0.32, 0.5, 0.05, "metal3", { bevel: 0 });
      for (const [dot, ink] of (["red", "yellow", "green"] as const).entries()) s.box(-width / 2 + 0.5 + dot * 0.34, top - 0.5, 0.23, 0.18, 0.18, 0.03, ink, { bevel: 0, glow: 0.8 });
      s.box(-width / 2 + 2.6, top - 0.6, 0.23, 1.5, 0.34, 0.03, "night", { bevel: 0 });
      CODE.forEach((_, row) => s.box(-width / 2 + 0.5, top - 1.36 - row * ROW, 0.2, 0.16, 0.16, 0.04, "metal3", { bevel: 0 }));
    });
    const left = -width / 2 + 0.95;
    CODE.forEach(({ indent, words }, row) => {
      kit.part(`line${row}`, [left + indent, top - 1.38 - row * ROW, 0.2], (s) => {
        let x = 0;
        for (const [length, ink] of words) {
          s.box(x + length / 2, 0, 0, length, 0.2, 0.04, ink, { bevel: 0, glow: 0.9 });
          x += length + 0.16;
        }
      }, { on: editor, flat: true });
    });
    // The line that is wrong, and the one that fixes it.
    kit.part("old", [left + 1, top - 1.38 - FIX * ROW, 0.21], (s) => {
      s.box(1.15, -0.06, -0.01, 2.6, 0.32, 0.03, "crimson", { bevel: 0 });
      s.box(1.15, 0, 0.01, 2.3, 0.2, 0.04, "red", { bevel: 0, glow: 0.9 });
    }, { on: editor, flat: true }).s = 0;
    kit.part("tick", [WINDOW.x + 2.4, top + 0.5, WINDOW.z], (s) => mark(s, CHECK, 0, 0, 0, 0.17, "green"), { flat: true });

    const keybed = kit.part("keybed", [0, 0, 0], (s) => s.box(0, 0, 0, KEY.width + 0.34, KEY_Y, KEY.width + 0.34, "night", { bevel: 0.1 }));
    const key = kit.part("key", [0, KEY_Y, 0], (s) => {
      s.box(0, 0, 0, KEY.width, KEY.height, KEY.width, "white", { bevel: 0.14 });
      s.pixels(["....#", "....#", ".#..#", "#####", ".#..."], -0.45, KEY.height, -0.45, 0.18, 0.05, { "#": "h3" }, { lay: true });
    });

    const cat = new Cat(kit, HOME, FACING, "sit");
    cat.root.s = CAT_SIZE;
    // The key lies under the paw: it comes down on the half nearest the cat.
    const [x, , z] = cat.touches(PRESS.down, { lands: "heel" });
    const beyond = KEY.width / 4;
    keybed.x = key.x = x + Math.sin((FACING * Math.PI) / 180) * beyond;
    keybed.z = key.z = z + Math.cos((FACING * Math.PI) / 180) * beyond;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [lines, old, tick, key] = [many("line", CODE.length), $("old"), $("tick"), $("key")];
    const fix = lines[FIX];
    /** The cat's paw is down at `at`: it meets the key a moment before, takes it down, and the key springs back when it lifts. */
    const press = (at: number) => {
      story.to(key, { y: KEY_Y - KEY.travel, duration: 0.02, ease: "none" }, at - 0.02);
      story.to(key, { y: KEY_Y, duration: 0.3, ease: "elastic.out(1.2, 0.4)" }, at + 0.02);
    };
    let t = 0.8;
    vanish(story, t, tick);
    story.to(lines, { sx: 0, duration: 0.22, ease: "power2.in", stagger: 0.04 }, t);
    t += 0.8;

    // Three presses write the file, with one line wrong.
    cat.paw(story, t, 3, "R", PRESS);
    [0, 1, 2].forEach((tap) => {
      const at = t + 0.25 + tap * 0.22;
      press(at);
      for (const row of tap === 0 ? [0, 1] : tap === 1 ? [2] : [4]) story.to(lines[row], { sx: 1, duration: 0.3, ease: "steps(7)" }, at + 0.05);
      if (tap === 2) story.set(old, { s: 1 }, at + 0.05).fromTo(old, { sx: 0 }, { sx: 1, duration: 0.3, ease: "steps(7)" }, at + 0.05);
    });
    t += 1.3;
    cat.tilt(story, t, 16, 0.8);
    cat.look(story, t, 20, 20, 1);
    t += 1.3;

    // The last one puts the fix in its place.
    cat.paw(story, t, 1, "R", PRESS);
    press(t + 0.25);
    story.to(old, { sx: 0, duration: 0.2, ease: "power2.in" }, t + 0.3);
    story.set(old, { s: 0 }, t + 0.52);
    story.to(fix, { sx: 1, duration: 0.34, ease: "steps(8)" }, t + 0.55);
    t += 1;
    pop(story, t, tick);
    emit(t, "star", [WINDOW.x - 2.9, WINDOW.foot + WINDOW.height + 0.6, WINDOW.z], 1);
    t = cat.bounce(story, t + 0.1, 0.9);
    cat.nod(story, t, 2);
    hold(story, t + 1.8);
  },
};

export default frontiercode;
