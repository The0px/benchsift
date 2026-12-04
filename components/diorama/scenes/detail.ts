import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { CHECK, mark, monitor } from "../props";
import type { Scene } from "../play";

/*
 * A model's or a creator's page: the model as a chip shown on a stand, in its
 * creator's colour. A line of light reads it from top to bottom, its core
 * lights up, and the three readings of the screen beside it fill in: score,
 * speed, price.
 */

const CHIP = { x: -0.6, z: -0.5, lean: 62, size: 3.6 };
/** How far from the middle of the chip the line of light goes, up and down: it never leaves the board. */
const SWEEP = CHIP.size / 2 - 0.1;
const SCREEN = { x: 3.9, z: -0.9 };
const GAUGES = [1.7, 1.15, 1.45];
const HOME: [number, number, number] = [-4.4, 0, 1.5];

const detail: Scene = {
  view: { yaw: 24, pitch: 22 },
  rest: 2.4,

  build(kit) {
    kit.tile(13.4, 7.2);

    kit.part("stand", [CHIP.x, 0, CHIP.z], (s) => {
      s.box(0, 0, 0, 4.4, 0.5, 3.2, "h2", { bevel: 0.1 });
      s.box(0, 0.5, -0.9, 0.5, 1.7, 0.5, "metal2", { bevel: 0.08 });
    });
    // The chip leans back on its stand, facing the viewer.
    const chip = kit.part("chip", [CHIP.x, 2.5, CHIP.z + 0.1], (s) => {
      s.box(0, -0.16, 0, CHIP.size, 0.32, CHIP.size, "h4", { bevel: 0.08 });
      s.box(0, 0.16, 0, 2.3, 0.4, 2.3, "night", { bevel: 0.08 });
      for (let pin = 0; pin < 6; pin++) {
        const at = -1 + pin * 0.4;
        for (const side of [-1, 1]) {
          s.box(at, 0.16, side * 1.42, 0.2, 0.14, 0.56, "gold", { bevel: 0.03 });
          s.box(side * 1.42, 0.16, at, 0.56, 0.14, 0.2, "gold", { bevel: 0.03 });
        }
      }
      // Traces run to the edges of the board.
      for (const [x, z, w, d] of [[-1.5, -1.5, 0.5, 0.08], [1.5, 1.5, 0.5, 0.08], [-1.5, 1.45, 0.08, 0.5], [1.5, -1.45, 0.08, 0.5]]) s.box(x, 0.16, z, w, 0.04, d, "h1", { bevel: 0, glow: 0.4 });
      s.box(-0.78, 0.56, -0.78, 0.2, 0.03, 0.2, "white", { bevel: 0, glow: 1 });
    });
    chip.rx = CHIP.lean;
    kit.part("core", [0, 0.57, 0], (s) => {
      s.box(0, 0, 0, 1.1, 0.08, 1.1, "h1", { bevel: 0.03, glow: 0.9 });
      s.box(0, 0.08, 0, 0.5, 0.05, 0.5, "white", { bevel: 0.02, glow: 1 });
    }, { on: chip, flat: true });
    // The line of light that reads it, just over what stands on the board.
    kit.part("scan", [0, 0.82, 0], (s) => {
      s.box(0, 0, 0, CHIP.size + 0.5, 0.1, 0.14, "sky", { bevel: 0, glow: 1 });
      s.box(0, -0.1, 0, CHIP.size, 0.1, 0.5, "white", { bevel: 0, glow: 0.5 });
    }, { on: chip, flat: true }).s = 0;

    kit.part("screen", [SCREEN.x, 0, SCREEN.z], (s) => {
      monitor(s, 3.4, 2.6, 1.2);
      for (const [row, ink] of (["yellow", "rose", "sky"] as const).entries()) s.box(-1.2, 3.1 - row * 0.68, 0.2, 0.3, 0.3, 0.06, ink, { bevel: 0.02, glow: 0.9 });
    }).ry = -18;
    GAUGES.forEach((length, row) => {
      const gauge = kit.part(`gauge${row}`, [-0.86, 3.13 - row * 0.68, 0.2], (s) => s.box(0.5, 0, 0, 1, 0.24, 0.06, "h1", { bevel: 0.02, glow: 0.9 }), { on: kit.$("screen"), flat: true });
      gauge.sx = length;
    });
    kit.part("tick", [SCREEN.x, 4.5, SCREEN.z], (s) => mark(s, CHECK, 0, 0, 0, 0.16, "green"), { flat: true });

    const cat = new Cat(kit, HOME, 55, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [core, scan, gauges, tick] = [$("core"), $("scan"), many("gauge", 3), $("tick")];
    let t = 0.8;
    vanish(story, t, tick);
    story.to(gauges, { sx: 0.05, duration: 0.3, ease: "power2.in", stagger: 0.05 }, t);
    story.to(core, { s: 0.35, duration: 0.3, ease: "power2.in" }, t);
    t += 0.7;

    // The line goes down the chip and back up.
    cat.look(story, t, 30, 14, 1.8);
    story.set(scan, { s: 1, z: -SWEEP }, t);
    story.fromTo(scan, { sx: 0 }, { sx: 1, duration: 0.2, ease: "power2.out" }, t);
    story.to(scan, { z: SWEEP, duration: 0.7, ease: "sine.inOut" }, t + 0.1);
    story.to(scan, { z: -SWEEP, duration: 0.7, ease: "sine.inOut" }, t + 0.8);
    story.to(scan, { sx: 0, duration: 0.18, ease: "power2.in" }, t + 1.5);
    story.set(scan, { s: 0 }, t + 1.7);
    t += 1.5;

    // The core lights, and the readings come.
    story.to(core, { s: 1.25, duration: 0.24, ease: "back.out(3)" }, t);
    story.to(core, { s: 1, duration: 0.3, ease: "power2.out" }, t + 0.24);
    emit(t, "star", [CHIP.x + 1.6, 4.6, CHIP.z + 1], 1);
    cat.wow(story, t, 0.6);
    gauges.forEach((gauge, row) => story.to(gauge, { sx: GAUGES[row], duration: 0.55, ease: "power3.out" }, t + 0.3 + row * 0.22));
    t += 1.35;
    pop(story, t, tick);
    t = cat.bounce(story, t + 0.1, 0.8);
    cat.nod(story, t, 2);
    hold(story, t + 1.6);
  },
};

export default detail;
