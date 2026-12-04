import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { ARROW, CHECK, mark } from "../props";
import type { Scene } from "../play";

/*
 * CursorBench, tasks that span several files: three files side by side and a
 * pointer that goes from one to the next, leaving an edit in each. The cat
 * cannot help chasing the pointer.
 */

const FILES = [{ x: -0.6, turn: 10 }, { x: 2.3, turn: 0 }, { x: 5.2, turn: -10 }] as const;
const Z = -1.3;
const EDIT_ROW = [2, 3, 1];
const POINTER: [number, number, number] = [FILES[0].x - 0.5, 1.5, 0.3];
const HOME: [number, number, number] = [-4.5, 0, 1.5];

const cursorbench: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.9 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.2);
    FILES.forEach(({ x, turn }, index) => {
      const file = kit.part(`file${index}`, [x, 0, Z], (s) => {
        s.box(0, 0, 0, 1.9, 0.24, 0.8, "metal3", { bevel: 0.06 });
        s.box(0, 0.24, 0, 2.5, 3.5, 0.26, "night", { bevel: 0.08 });
        // Its tab, and the lines already there.
        s.box(-0.5, 3.74, 0, 1.3, 0.34, 0.26, "h3", { bevel: 0.06 });
        s.box(-0.72, 3.84, 0.14, 0.5, 0.12, 0.03, "white", { bevel: 0, glow: 0.7 });
        const lines = [1.5, 1.1, 1.7, 0.9, 1.4];
        lines.forEach((width, row) => s.box(-0.95 + width / 2 + (row % 2 ? 0.25 : 0), 3.2 - row * 0.52, 0.14, width, 0.16, 0.03, "metal3", { bevel: 0 }));
      });
      file.ry = turn;
      const edit = kit.part(`edit${index}`, [-1, 3.18 - EDIT_ROW[index] * 0.52, 0.16], (s) => {
        s.box(1, -0.07, -0.01, 2.1, 0.36, 0.02, "h5", { bevel: 0 });
        s.box(0.9, 0, 0.01, 1.7, 0.2, 0.04, "h2", { bevel: 0, glow: 1 });
      }, { on: file, flat: true });
      edit.sx = 1;
    });
    kit.part("tick", [FILES[1].x, 4.6, Z], (s) => mark(s, CHECK, 0, 0, 0, 0.18, "green"), { flat: true });
    // The pointer: an arrow with a dark rim.
    kit.part("pointer", POINTER, (s) => {
      s.pixels(ARROW, -0.12, -1.66, -0.06, 0.18, 0.1, { "#": "ink" });
      s.pixels(ARROW, -0.06, -1.5, 0, 0.15, 0.14, { "#": "white" }, { glow: 0.5 });
    }, { flat: true });

    const cat = new Cat(kit, HOME, 62, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [pointer, edits, tick] = [$("pointer"), many("edit", 3), $("tick")];
    let t = 0.8;
    vanish(story, t, tick);
    story.to(edits, { sx: 0, duration: 0.24, ease: "power2.in", stagger: 0.05 }, t);
    t += 0.7;
    cat.to(story, t, "crouch", 0.3);
    story.to(cat.root, { ry: 76, duration: 0.3 }, t);

    FILES.forEach(({ x }, index) => {
      // The pointer goes to the file and clicks; the edit is written.
      const at: [number, number, number] = [x - 0.2, 3.7 - EDIT_ROW[index] * 0.52, 0.4];
      story.to(pointer, { x: at[0], y: at[1], z: at[2], duration: 0.5, ease: "power3.inOut" }, t);
      t += 0.55;
      story.to(pointer, { s: 0.8, duration: 0.07, yoyo: true, repeat: 1 }, t);
      story.to(edits[index], { sx: 1, duration: 0.4, ease: "steps(8)" }, t + 0.1);
      // The cat jumps where the pointer is, a moment too late.
      const spot: [number, number, number] = [x - 0.9, 0, 0.9];
      const done = cat.hop(story, t - 0.25, spot, { stay: true, height: 1.9, duration: 0.5 });
      emit(cat.landing, "star", [x + 0.9, 4.4, Z + 0.4], 1);
      t = Math.max(t + 0.6, done - 0.1);
    });

    // All three done: the pointer rises out of reach.
    story.to(pointer, { x: FILES[1].x + 1.6, y: 5.2, duration: 0.6, ease: "back.out(1.4)" }, t);
    pop(story, t + 0.2, tick);
    cat.to(story, t, "sit", 0.3);
    cat.face(story, t, 20, 0.3);
    cat.look(story, t + 0.3, -10, 34, 1.2);
    cat.tilt(story, t + 0.5, -16, 0.8);
    t += 1.9;
    story.to(pointer, { x: POINTER[0], y: POINTER[1], z: POINTER[2], duration: 0.9, ease: "power2.inOut" }, t);
    t = cat.walk(story, t, [HOME[0], HOME[2]], { face: 62 });
    hold(story, t + 1.4);
  },
};

export default cursorbench;
