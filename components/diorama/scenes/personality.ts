import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { BANG, HEART, robot } from "../props";
import type { Shape } from "../shape";
import type { Scene } from "../play";

/*
 * AA-PersonalityBench, the traits of a model's voice: a robot that speaks in
 * three moods, one bubble each, while the sliders of the desk behind it move
 * to match; the cat answers each in its own way.
 */

const BOT: [number, number, number] = [1.6, 0, 0.7];
const DESK = { x: 3.6, z: -1.5 };
const SLOTS = 4;
const MIXES = [[0.9, 0.2, 0.5, 0.3], [0.3, 0.9, 0.2, 0.6], [0.5, 0.4, 0.95, 0.15]];
const REST = [0.5, 0.6, 0.35, 0.7];
const SMILE = [".#####.", "#######", "#o###o#", "#######", "#o###o#", "##ooo##", ".#####."];
const HOME: [number, number, number] = [-4.7, 0, 1.4];
/** A bubble stands over the robot's shoulder, in front of its antenna: its tail comes down beside the lamp, towards the head. */
const BUBBLE: [number, number, number] = [BOT[0] - 1.05, 3.5, BOT[2] + 0.3];

const personality: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.9 },
  rest: 2,

  build(kit) {
    kit.tile(13.6, 7.2);
    // The desk of sliders, one a trait.
    const desk = kit.part("desk", [DESK.x, 0, DESK.z], (s) => {
      for (const x of [-1.9, 1.9]) s.box(x, 0, 0, 0.3, 1.5, 1.3, "metal3", { bevel: 0.06 });
      s.within(0, 1.5, 0, [28, 0, 0], () => {
        s.box(0, 0, 0, 4.6, 0.36, 2.8, "h2", { bevel: 0.1 });
        for (let slot = 0; slot < SLOTS; slot++) {
          s.box(-1.5 + slot, 0.36, 0, 0.16, 0.04, 2.1, "night", { bevel: 0 });
          s.box(-1.5 + slot, 0.36, 1.2, 0.36, 0.05, 0.14, (["yellow", "rose", "sky", "green"] as const)[slot], { bevel: 0, glow: 0.8 });
        }
      });
    });
    REST.forEach((value, slot) => {
      const mount = kit.part(`slot${slot}`, [-1.5 + slot, 1.5, 0], null, { on: desk });
      mount.rx = 28;
      kit.part(`knob${slot}`, [0, 0.4, 0.9 - value * 1.8], (s) => s.box(0, 0, 0, 0.56, 0.3, 0.34, "white", { bevel: 0.07 }), { on: mount });
    });

    const bot = robot(kit, "bot", BOT, { trim: "h2" });
    bot.root.ry = -22;
    // Its three bubbles: a laugh, a compliment, a blunt word.
    const marks = [
      (s: Shape) => s.pixels(SMILE, -0.56, 0.3, 0.3, 0.16, 0.08, { "#": "yellow", o: "night" }, { glow: 0.5 }),
      (s: Shape) => s.pixels(HEART, -0.5, 0.42, 0.3, 0.2, 0.08, { "#": "rose" }, { glow: 0.5 }),
      (s: Shape) => s.pixels(BANG, -0.18, 0.3, 0.3, 0.18, 0.08, { "#": "red" }, { glow: 0.5 }),
    ];
    marks.forEach((draw, index) => {
      kit.part(`bubble${index}`, BUBBLE, (s) => {
        s.box(0, 0, 0, 2.3, 1.7, 0.5, "white", { bevel: 0.22 });
        s.box(0.5, -0.3, 0, 0.5, 0.5, 0.4, "white", { bevel: 0.08, turn: [0, 0, 45] });
        draw(s);
      }, { loose: true, flat: true }).s = 0;
    });
    kit.tick = (time) => {
      bot.light.s = Math.sin(time * 5) > 0 ? 1 : 0.6;
    };

    const cat = new Cat(kit, HOME, 60, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [bubbles, knobs, head, armL, armR] = [many("bubble", 3), many("knob", SLOTS), $("bot.head"), $("bot.armL"), $("bot.armR")];
    const mix = (at: number, values: readonly number[]) => knobs.forEach((knob, slot) => story.to(knob, { z: 0.9 - values[slot] * 1.8, duration: 0.45, ease: "back.out(1.6)" }, at + slot * 0.05));
    let t = 0.8;
    bubbles.forEach((bubble, index) => {
      mix(t, MIXES[index]);
      t += 0.45;
      // It speaks.
      story.set(bubble, { x: BUBBLE[0], y: BUBBLE[1] }, t);
      pop(story, t, bubble, 1, 0.3);
      story.to(head, { rx: -8, duration: 0.12, yoyo: true, repeat: 3 }, t);
      story.to(index % 2 ? armL : armR, { rx: -120, duration: 0.2, ease: "back.out(2)" }, t);
      story.to(index % 2 ? armL : armR, { rx: 0, duration: 0.3 }, t + 0.9);
      // The cat answers: a laugh, a tilt of the head, a start.
      if (index === 0) cat.bounce(story, t + 0.35, 0.8);
      else if (index === 1) { cat.tilt(story, t + 0.35, 18, 0.7); emit(t + 0.5, "heart", () => cat.crown, 2); }
      else cat.wow(story, t + 0.3, 0.7);
      t += 1.3;
      story.to(bubble, { y: BUBBLE[1] + 1.2, duration: 0.3, ease: "power1.in" }, t);
      vanish(story, t + 0.05, bubble, 0.25);
      t += 0.4;
    });
    mix(t, REST);
    cat.nod(story, t + 0.2, 2);
    hold(story, t + 1.9);
  },
};

export default personality;
