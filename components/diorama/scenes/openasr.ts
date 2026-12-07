import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { CHECK, mark, monitor } from "../props";
import type { Scene } from "../play";

/*
 * The Open ASR Leaderboard, speech turned into text: the cat speaks into a
 * microphone, its voice runs down the cable, and a screen writes what it
 * said, one line at a time.
 */

const HOME: [number, number, number] = [-4.5, 0, 1.4];
const FACING = 62;
const RAD = Math.PI / 180;
/** Points of the cat's head, in its own measures: just in front of its mouth, and where the microphone stops short of it. */
const MOUTH: [number, number, number] = [0, 0.45, 1.72];
const TIP: [number, number, number] = [0, 0.45, 2.5];
/** How far the stand is from the end of its microphone, along the ground. */
const REACH = 1.7;
/** The microphone itself, from its grille back to where the arm takes it. */
const MIC = 1;
const SCREEN = { x: 2.6, z: -1.4, turn: -10, width: 5, height: 3.1, foot: 1 };
/** The lines of the transcript: how wide each is written. */
const LINES = [3.5, 2.7, 3.9, 1.9];
/** How far the three rings of the cat's voice reach from its mouth: the widest stops short of the microphone, even as it springs open. */
const RINGS = [0.16, 0.27, 0.38];

const openasr: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.9 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.2);
    const { width, height, foot } = SCREEN;
    const screen = kit.part("screen", [SCREEN.x, 0, SCREEN.z], (s) => monitor(s, width, height, foot));
    screen.ry = SCREEN.turn;
    // Each line turns and scales about its left end, so it is written from there.
    LINES.forEach((length, index) => {
      kit.part(`line${index}`, [-width / 2 + 0.55, foot + height - 0.75 - index * 0.5, 0.2], (s) => {
        s.box(length / 2, 0, 0, length, 0.2, 0.04, index % 2 ? "h1" : "h2", { bevel: 0, glow: 1 });
      }, { on: screen, flat: true });
    });
    kit.part("tick", [width / 2 - 0.95, foot + 0.5, 0.2], (s) => mark(s, CHECK, 0, 0, 0, 0.1, "green", 1), { on: screen, flat: true });

    const cat = new Cat(kit, HOME, FACING, "sit");
    cat.root.s = 0.8;

    // The microphone is set from the cat's mouth: its grille stops a little short of it, its stand beyond the cat's paws.
    const tip = cat.onHead(TIP);
    const ahead = [Math.sin(FACING * RAD), Math.cos(FACING * RAD)];
    const stand: [number, number, number] = [tip[0] + ahead[0] * REACH, 0, tip[2] + ahead[1] * REACH];
    const level = tip[1];
    const mic = kit.part("mic", stand, (s) => {
      s.cyl(0, 0, 0, 0.5, 0.14, "metal3", { sides: 16 });
      s.cyl(0, 0.14, 0, 0.07, level, "metal2", { sides: 8 });
      s.box(0, level - 0.13, 0, 0.26, 0.26, 0.26, "metal3", { bevel: 0.06 });
      // The arm, then the microphone lying along it: body, ring and grille.
      s.box(0, level - 0.05, (REACH - MIC) / 2, 0.1, 0.1, REACH - MIC, "metal2", { bevel: 0.03 });
      s.cyl(0, level - 0.25, REACH - 0.75, 0.16, 0.5, "night", { sides: 12, turn: [90, 0, 0] });
      s.cyl(0, level - 0.035, REACH - 0.47, 0.2, 0.07, "h2", { sides: 12, turn: [90, 0, 0], glow: 0.6 });
      s.ball(0, level - 0.22, REACH - 0.22, 0.22, "metal1");
    });
    // It faces the cat.
    mic.ry = FACING + 180;

    // The cat's voice: three rings that open from its mouth towards the microphone.
    const mouth = cat.onHead(MOUTH);
    RINGS.forEach((radius, index) => {
      const ring = kit.part(`wave${index}`, mouth, (s) => s.arc(0, 0, 0, radius, 0.05, -42, 42, "h2", { steps: 6, glow: 1 }), { loose: true, flat: true });
      ring.ry = FACING - 90;
      ring.s = 0;
    });

    // The cable, from the stand to the foot of the screen, and what runs down it.
    const [across, back] = [SCREEN.x - stand[0], SCREEN.z - stand[2]];
    const run = Math.hypot(across, back);
    const cable = kit.part("cable", stand, (s) => s.box(0, 0, run / 2, 0.1, 0.06, run, "night", { bevel: 0.02 }), { flat: true });
    cable.ry = Math.atan2(across, back) / RAD;
    kit.part("pulse", [0, 0.02, 0.6], (s) => s.box(0, 0, 0, 0.16, 0.1, 0.36, "h1", { bevel: 0.03, glow: 1 }), { on: cable, flat: true }).s = 0;
    return cat;
  },

  play({ story, $, many, cat }) {
    const [lines, waves, pulse, tick, cable] = [many("line", LINES.length), many("wave", RINGS.length), $("pulse"), $("tick"), $("cable")];
    const run = Math.hypot(SCREEN.x - cable.x, SCREEN.z - cable.z);
    let t = 0.8;
    // A new take: the screen is wiped.
    vanish(story, t, tick);
    story.to(lines, { sx: 0, duration: 0.24, ease: "power2.in", stagger: 0.05 }, t);
    t += 0.9;
    lines.forEach((line) => {
      // The cat nods, then says a line: its head is back up before its voice leaves it...
      const said = cat.nod(story, t, 1);
      waves.forEach((wave, index) => {
        pop(story, said + index * 0.08, wave, 1, 0.22);
        vanish(story, said + 0.4 + index * 0.08, wave, 0.16);
      });
      // ...it runs down the cable...
      pop(story, said + 0.3, pulse, 1, 0.12);
      story.fromTo(pulse, { z: 0.6 }, { z: run - 0.5, duration: 0.5, ease: "power1.inOut" }, said + 0.3);
      vanish(story, said + 0.72, pulse, 0.1);
      // ...and the screen writes it.
      story.to(line, { sx: 1, duration: 0.45, ease: "steps(8)" }, said + 0.8);
      t = said + 1.4;
    });
    // All of it is there: the cat reads it over.
    pop(story, t, tick);
    cat.look(story, t + 0.15, 38, 8, 1.3);
    hold(story, t + 2.2);
  },
};

export default openasr;
