import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { robot } from "../props";
import type { Scene } from "../play";

/*
 * The Hermes Index, Nous Research's agent on four task suites: four stands,
 * one a suite, and a winged robot that flies from each to the next, shines
 * the light under it on what stands there, and leaves the stand's lamp lit.
 */

const TOP = 1.3;
/** The stands, and how high what is on each of them reaches: that is where the robot's light falls. */
const STANDS = [{ x: -1.9, z: -1.3, top: TOP + 1 }, { x: 0.7, z: 0.1, top: TOP + 1.44 }, { x: 3.2, z: -1.3, top: TOP + 1.16 }, { x: 5.4, z: 0.3, top: TOP + 1.01 }] as const;
const HOVER = TOP + 2.2;
const SIZE = 0.72;
/** How far under the robot's feet its light is. */
const LAMP = 0.3;
const START: [number, number, number] = [-3.6, 2.6, -1.9];
const HOME: [number, number, number] = [-4.8, 0, 1.5];

const hermes: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.8 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.2);
    STANDS.forEach(({ x, z }, index) => {
      kit.part(`stand${index}`, [x, 0, z], (s) => {
        s.box(0, 0, 0, 1.9, TOP - 0.2, 1.9, "h3", { bevel: 0.1 });
        s.box(0, TOP - 0.2, 0, 2.1, 0.2, 2.1, "h2", { bevel: 0.07 });
        s.box(0, 0.32, 0.96, 1.3, 0.2, 0.04, "night", { bevel: 0 });
        if (index === 0) {
          // A terminal.
          s.box(0, TOP, 0, 1.3, 1, 0.9, "night", { bevel: 0.1 });
          s.pixels(["#...", ".#..", "#.##"], -0.38, TOP + 0.32, 0.46, 0.16, 0.04, { "#": "green" }, { glow: 1 });
        } else if (index === 1) {
          // The web: a globe in its ring.
          s.ball(0, TOP + 0.1, 0, 0.56, "sky");
          s.arc(0, TOP + 0.66, 0, 0.74, 0.08, 0, 360, "white", { steps: 16 });
          s.within(0, TOP + 0.66, 0, [0, 90, 0], () => s.arc(0, 0, 0, 0.74, 0.08, 0, 360, "white", { steps: 16 }));
        } else if (index === 2) {
          // Files.
          for (let sheet = 0; sheet < 3; sheet++) s.box(-0.14 + sheet * 0.14, TOP + sheet * 0.02, -0.14 + sheet * 0.14, 0.9, 1.15, 0.1, sheet === 2 ? "white" : "paper", { bevel: 0.02, turn: [-8, 0, 0] });
          for (let line = 0; line < 3; line++) s.box(0.14, TOP + 0.78 - line * 0.24, 0.24, 0.6, 0.07, 0.03, "metal2", { bevel: 0 });
        } else {
          // Tools: a cog.
          s.cyl(0, TOP + 0.14, 0, 0.5, 0.34, "yellow", { sides: 16, turn: [90, 0, 0] });
          for (let tooth = 0; tooth < 8; tooth++) s.within(0, TOP + 0.31, 0, [0, 0, tooth * 45], () => s.box(0, 0.44, 0, 0.26, 0.26, 0.3, "gold", { bevel: 0.03 }));
          s.cyl(0, TOP + 0.2, 0.16, 0.18, 0.2, "night", { sides: 10, turn: [90, 0, 0] });
        }
      });
      kit.part(`lamp${index}`, [x, 0.32, z + 0.98], (s) => s.box(0, 0, 0, 1.2, 0.2, 0.04, "green", { bevel: 0, glow: 1 }), { flat: true });
    });

    // The messenger: wings on its head, and a glow under it.
    const bot = robot(kit, "bot", START, { trim: "violet" });
    bot.root.s = SIZE;
    const wings = [-1, 1].map((side) => kit.part(`wing${side}`, [side * 0.8, 0.86, -0.1], (s) => {
      for (let feather = 0; feather < 3; feather++) s.box(side * (0.3 + feather * 0.26), 0.1 + feather * 0.12, 0, 0.3, 0.5 - feather * 0.1, 0.08, "white", { bevel: 0.03 });
    }, { on: bot.head }));
    const jet = kit.part("jet", [0, -LAMP, 0], (s) => s.cyl(0, 0, 0, 0.28, LAMP, "yellow", { sides: 10, top: 0.5, glow: 1 }), { on: bot.root, flat: true });
    // The light it shines on a stand: a cone hanging from its lamp, as long as it takes to reach what stands there.
    const beam = kit.part("beam", [0, -LAMP, 0], (s) => s.cyl(0, -1, 0, 0.42, 1, "yellow", { sides: 10, top: 0.16, glow: 1 }), { on: bot.root, flat: true });
    beam.s = 0;
    /** How bright the light is, from 0 to 1, and how high what it falls on reaches. */
    const light = { on: 0, top: 0 };
    Object.assign(beam, { state: light });
    kit.tick = (time) => {
      wings.forEach((wing, index) => { wing.rz = (index ? -1 : 1) * (Math.sin(time * 16) * 22 - 8); });
      bot.root.dy = Math.sin(time * 3) * 0.16;
      jet.sy = 1 + Math.sin(time * 22) * 0.3;
      bot.light.s = Math.sin(time * 5) > 0 ? 1 : 0.6;
      // The robot bobs: the light is stretched every frame so that it still ends on the thing.
      beam.s = light.on > 0 ? 1 : 0;
      kit.lively = light.on > 0;
      beam.sx = beam.sz = light.on * (1 + Math.sin(time * 38) * 0.12);
      beam.sy = Math.max(0, (bot.root.y + bot.root.dy - light.top) / SIZE - LAMP);
    };

    const cat = new Cat(kit, HOME, 58, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [bot, lamps, armL, armR] = [$("bot"), many("lamp", STANDS.length), $("bot.armL"), $("bot.armR")];
    const light = ($("beam") as unknown as { state: { on: number; top: number } }).state;
    light.on = 0;
    let t = 0.8;
    vanish(story, t, lamps);
    t += 0.6;
    STANDS.forEach(({ x, z, top }, index) => {
      // A hop through the air to the stand, its light on what stands there for a moment, and the stand's lamp comes on.
      story.to(bot, { x, z, duration: 0.6, ease: "power2.inOut" }, t);
      story.to(bot, { y: HOVER + 1.1, duration: 0.3, ease: "power2.out" }, t);
      story.to(bot, { y: HOVER, duration: 0.3, ease: "power2.in" }, t + 0.3);
      story.to(bot, { rz: -10, duration: 0.3, ease: "power1.out", yoyo: true, repeat: 1 }, t);
      cat.look(story, t, 4 + index * 9, 22, 1);
      t += 0.65;
      story.set(light, { top }, t);
      story.to(light, { on: 1, duration: 0.12, ease: "power2.out" }, t);
      story.to(light, { on: 0, duration: 0.14, ease: "power2.in" }, t + 0.44);
      story.to([armL, armR], { rx: -26, duration: 0.14, ease: "power2.out" }, t);
      story.to([armL, armR], { rx: 0, duration: 0.18 }, t + 0.5);
      pop(story, t + 0.42, lamps[index], 1, 0.26);
      emit(t + 0.42, "star", [x + 0.9, HOVER + 1.6, z], 1);
      t += 0.75;
    });
    story.to([armL, armR], { rx: -160, duration: 0.26, ease: "back.out(2.5)" }, t);
    emit(t, "confetti", [STANDS[3].x, HOVER + 1.2, STANDS[3].z], 12, 0.7);
    cat.bounce(story, t + 0.1, 0.9);
    t += 1.2;
    story.to([armL, armR], { rx: 0, duration: 0.3 }, t);
    story.to(bot, { x: START[0], y: START[1], z: START[2], duration: 1.1, ease: "power2.inOut" }, t);
    cat.nod(story, t + 0.6, 2);
    hold(story, t + 2.6);
  },
};

export default hermes;
