import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { CHECK, mark } from "../props";
import type { Scene } from "../play";

/*
 * The About page, where BenchSift says every figure has a source: three
 * documents on their stands, and a magnifying glass that goes over each one
 * and leaves it ticked.
 */

const SHEETS = [{ x: -0.9, ink: "yellow" }, { x: 1.9, ink: "rose" }, { x: 4.7, ink: "sky" }] as const;
const Z = -0.9;
/** How far back the sheets lean on their stand, in degrees. */
const LEAN = 11;
const FOOT = 0.5;
/** The glass is held flat over a sheet, a hand's breadth off the paper at the height it rests at. */
const LENS_Y = 2.3;
const LENS: [number, number, number] = [SHEETS[0].x - 0.2, LENS_Y, Z - (LENS_Y - FOOT) * Math.tan((LEAN * Math.PI) / 180) + 0.38];
const HOME: [number, number, number] = [-4.6, 0, 1.4];

const about: Scene = {
  view: { yaw: 24, pitch: 22 },
  rest: 2.4,

  build(kit) {
    kit.tile(13.4, 7.2);
    kit.part("shelf", [1.9, 0, Z], (s) => {
      s.box(0, 0, 0, 8.6, 0.5, 2.2, "h2", { bevel: 0.1 });
      s.box(0, 0.5, -0.5, 8.2, 0.24, 0.5, "h1", { bevel: 0.06 });
    });
    SHEETS.forEach(({ x, ink }, index) => {
      const sheet = kit.part(`sheet${index}`, [x, FOOT, Z], (s) => {
        s.box(0, 0, 0, 2.1, 2.8, 0.14, "white", { bevel: 0.04 });
        s.box(0, 2.26, 0.08, 1.7, 0.3, 0.04, ink, { bevel: 0, glow: 0.3 });
        const lines = [1.5, 1.7, 1.2, 1.6, 0.9];
        lines.forEach((width, line) => s.box(-0.85 + width / 2, 1.9 - line * 0.34, 0.08, width, 0.1, 0.03, "metal2", { bevel: 0 }));
        s.box(-0.6, 0.18, 0.08, 0.5, 0.26, 0.03, ink, { bevel: 0 });
      });
      sheet.rx = -LEAN;
      kit.part(`tick${index}`, [0.55, 0.14, 0.2], (s) => mark(s, CHECK, 0, 0, 0, 0.13, "green", 0.5), { on: sheet, flat: true });
    });
    // The magnifying glass: a ring and a handle, which stays clear of the stand under it.
    kit.part("lens", LENS, (s) => {
      s.arc(0, 0, 0, 0.82, 0.17, 0, 360, "metal1", { steps: 18 });
      s.arc(0, 0, 0.02, 0.82, 0.08, 20, 80, "white", { steps: 4, glow: 0.8 });
      s.within(0, 0, 0, [0, 0, -60], () => {
        s.box(0, -1.2, 0, 0.2, 0.3, 0.2, "metal2", { bevel: 0.04 });
        s.box(0, -2.1, 0, 0.3, 0.9, 0.3, "wood2", { bevel: 0.08 });
      });
    }).rx = -LEAN;

    const cat = new Cat(kit, HOME, 60, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [lens, ticks] = [$("lens"), many("tick", 3)];
    let t = 0.8;
    vanish(story, t, ticks);
    t += 0.6;
    // The cat watches for as long as the glass is at work, without turning its back on the visitor.
    cat.look(story, t, 24, 10, SHEETS.length * 1.7);
    SHEETS.forEach(({ x }, index) => {
      // Over to the sheet, a small circle on it, and it is ticked.
      story.to(lens, { x: x - 0.2, duration: 0.5, ease: "power2.inOut" }, t);
      story.to(lens, { y: LENS[1] + 0.5, duration: 0.25, ease: "power2.out" }, t);
      story.to(lens, { y: LENS[1], duration: 0.25, ease: "power2.in" }, t + 0.25);
      t += 0.55;
      story.to(lens, { x: x + 0.3, y: LENS[1] + 0.35, duration: 0.3, ease: "sine.inOut" }, t);
      story.to(lens, { x: x - 0.1, y: LENS[1] - 0.5, duration: 0.3, ease: "sine.inOut" }, t + 0.3);
      story.to(lens, { x: x - 0.2, y: LENS[1], duration: 0.25, ease: "sine.inOut" }, t + 0.6);
      t += 0.8;
      pop(story, t, ticks[index]);
      emit(t, "star", [x + 0.9, 3.6, Z + 0.6], 1);
      t += 0.35;
    });
    t = cat.bounce(story, t, 0.8);
    story.to(lens, { x: LENS[0], duration: 0.9, ease: "power2.inOut" }, t);
    cat.nod(story, t + 0.2, 2);
    hold(story, t + 1.8);
  },
};

export default about;
