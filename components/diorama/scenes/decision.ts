import { Cat } from "../cat";
import { clamp } from "../math";
import { hold, hopUp } from "../moves";
import { CHECK, CROSS, mark } from "../props";
import type { Scene } from "../play";

/*
 * The Decision Index, models that read a document and decide: files come down
 * a belt, which stops them under a reader whose lamp turns green or red, then
 * carries them onto a tray that turns to the bin that matches and tips them
 * into it.
 */

const BELT = { from: -2.9, to: 2.6, z: -0.5, top: 1.9 };
const LENGTH = BELT.to - BELT.from;
/** The reader: where its arch stands over the belt, and how high its lintel is. */
const READER = { x: 0.2, height: 3.5 };
const VERDICTS = ["yes", "no", "yes"] as const;
/** A file, and the height it lies at on the belt and on the tray. */
const FILE = { length: 1.2, depth: 1.5, thick: 0.12 };
const LIES = BELT.top + 0.04;
/** The tray past the end of the belt, as long as a file: `x` is its turning post, which a file comes to rest over. */
const TRAY = { length: FILE.length, depth: 1.8, x: BELT.to + 0.3 + FILE.length / 2 };
/** The bins stand clear of the tray whichever way it is turned. */
const BINS = { yes: [5.3, 0, BELT.z + 1.8], no: [5.3, 0, BELT.z - 1.8] } as const;
/** How far the tray tips to throw, and the way it turns for each bin. */
const TIP = -56;
const AIM = Object.fromEntries(Object.entries(BINS).map(([name, [x, , z]]) => [name, (Math.atan2(BELT.z - z, x - TRAY.x) * 180) / Math.PI])) as Record<keyof typeof BINS, number>;
/** Units a second: the belt and what it carries go together. */
const SPEED = 4.4;
/** A file is laid a whole turn of the belt before the tray: every tread is back in its place once it has got there. */
const ENTRY = TRAY.x - LENGTH;
/** The cat sits behind the head of the belt: what it watches goes away from it, and its face stays turned to the visitor. */
const HOME: [number, number, number] = [-4.9, 0, -2.3];
const FACING = 70;
/** How far the cat turns its head to see a place from where it sits, as far as a neck goes. */
const towards = (x: number, z: number) => clamp((Math.atan2(x - HOME[0], z - HOME[2]) * 180) / Math.PI - FACING, -40, 40);

const decision: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.7 },
  rest: 2,

  build(kit) {
    kit.tile(13.6, 7.4);
    const belt = kit.part("belt", [(BELT.from + BELT.to) / 2, 0, BELT.z], (s) => {
      for (const x of [-LENGTH / 2 + 0.5, LENGTH / 2 - 0.5]) for (const z of [-0.6, 0.6]) s.box(x, 0, z, 0.24, BELT.top - 0.3, 0.24, "metal2", { bevel: 0.05 });
      s.box(0, BELT.top - 0.32, 0, LENGTH + 0.4, 0.3, 1.9, "metal1", { bevel: 0.08 });
      s.box(0, BELT.top - 0.04, 0, LENGTH, 0.06, 1.5, "night", { bevel: 0.02 });
      for (const x of [-LENGTH / 2, LENGTH / 2]) s.cyl(x, BELT.top - 0.92, 0, 0.3, 1.6, "metal3", { sides: 12, turn: [90, 0, 0] });
    });
    // Marks on the belt, which run with it. `run.x` is how far it has turned: only a story moves it.
    const run = kit.part("run", [0, 0, 0], null, { on: belt });
    const treads = Array.from({ length: 6 }, (_, index) => kit.part(`tread${index}`, [(index + 0.5) * (LENGTH / 6) - LENGTH / 2, BELT.top + 0.02, 0], (s) => s.box(0, 0, 0, 0.12, 0.02, 1.4, "metal3", { bevel: 0 }), { on: belt, flat: true }));
    kit.tick = () => {
      treads.forEach((tread, index) => { tread.x = ((((index + 0.5) * (LENGTH / 6) + run.x) % LENGTH) + LENGTH) % LENGTH - LENGTH / 2; });
    };

    // The reader: an arch over the belt with its two lamps, and the light it sheds on the file under it.
    kit.part("reader", [READER.x, 0, BELT.z], (s) => {
      for (const z of [-1.2, 1.2]) s.box(0, 0, z, 0.36, READER.height, 0.36, "h2", { bevel: 0.08 });
      s.box(0, READER.height, 0, 0.7, 0.5, 2.9, "h1", { bevel: 0.1 });
      for (const z of [-0.5, 0.5]) s.box(0.38, READER.height + 0.12, z, 0.06, 0.3, 0.5, "night", { bevel: 0.02 });
    });
    kit.part("go", [READER.x + 0.42, READER.height + 0.12, BELT.z + 0.5], (s) => s.box(0, 0, 0, 0.06, 0.3, 0.5, "green", { bevel: 0.02, glow: 1 }), { flat: true }).s = 0;
    kit.part("stop", [READER.x + 0.42, READER.height + 0.12, BELT.z - 0.5], (s) => s.box(0, 0, 0, 0.06, 0.3, 0.5, "red", { bevel: 0.02, glow: 1 }), { flat: true }).s = 0;
    const fall = READER.height - LIES - FILE.thick;
    kit.part("beam", [READER.x, READER.height, BELT.z], (s) => s.box(0, -fall, 0, 0.1, fall, FILE.depth, "sky", { bevel: 0, glow: 1 }), { flat: true }).s = 0;

    // The tray: a post that turns, and a plate hinged on the side of the bins, whose other end tips up.
    const launcher = kit.part("launcher", [TRAY.x, 0, BELT.z], (s) => {
      s.cyl(0, 0, 0, 0.6, 0.24, "h3", { sides: 20 });
      s.cyl(0, 0.24, 0, 0.22, BELT.top - 0.5, "metal2", { sides: 12 });
      s.cyl(0, BELT.top - 0.26, 0, 0.36, 0.12, "metal1", { sides: 12 });
    });
    kit.part("tray", [TRAY.length / 2, LIES, 0], (s) => {
      s.box(-TRAY.length / 2, -0.18, 0, TRAY.length, 0.18, TRAY.depth, "h1", { bevel: 0.05 });
      for (const side of [-1, 1]) s.box(-TRAY.length / 2, 0, side * (TRAY.depth / 2 - 0.07), TRAY.length, 0.1, 0.14, "h2", { bevel: 0.03 });
    }, { on: launcher });

    for (const [name, at] of Object.entries(BINS)) {
      const yes = name === "yes";
      kit.part(`bin.${name}`, [...at], (s) => {
        s.box(0, 0, 0, 2.2, 0.2, 2.2, "h3", { bevel: 0.06 });
        for (const side of [-1, 1]) {
          s.box(side * 1, 0.2, 0, 0.2, 1.3, 2.2, "h2", { bevel: 0.06 });
          s.box(0, 0.2, side * 1, 1.8, 1.3, 0.2, "h2", { bevel: 0.06 });
        }
        s.box(0, 1.5, 0, 2.3, 0.16, 2.3, yes ? "green" : "red", { bevel: 0.05 });
        s.box(0, 1.5, 0, 1.8, 0.2, 1.8, "night", { bevel: 0 });
        mark(s, yes ? CHECK : CROSS, 0, 0.5, 1.12, 0.13, yes ? "green" : "red", 0.8);
      });
    }
    VERDICTS.forEach((_, index) => {
      kit.part(`file${index}`, [ENTRY, LIES, BELT.z], (s) => {
        s.box(0, 0, 0, FILE.length, FILE.thick, FILE.depth, "white", { bevel: 0.03 });
        s.box(0, FILE.thick, -0.5, 0.9, 0.02, 0.22, (["yellow", "rose", "sky"] as const)[index], { bevel: 0 });
        for (let line = 0; line < 3; line++) s.box(-0.08, FILE.thick, -0.14 + line * 0.26, 0.74, 0.02, 0.1, "metal2", { bevel: 0 });
      }, { loose: true }).s = 0;
    });

    const cat = new Cat(kit, HOME, FACING, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [files, beam, launcher, tray, run] = [many("file", VERDICTS.length), $("beam"), $("launcher"), $("tray"), $("run")];
    /** The belt carries a file to `x` at its own pace, and the cat follows it there. */
    const carry = (at: number, file: (typeof files)[number], from: number, x: number) => {
      const duration = (x - from) / SPEED;
      story.to(file, { x, duration, ease: "none" }, at);
      story.to(run, { x: `+=${x - from}`, duration, ease: "none" }, at);
      cat.gaze(story, at, towards(x, BELT.z), 4, duration, "sine.inOut");
      return at + duration;
    };
    let t = 0.8;
    VERDICTS.forEach((verdict, index) => {
      const [file, lamp, bin] = [files[index], $(verdict === "yes" ? "go" : "stop"), $(`bin.${verdict}`)];
      const to = BINS[verdict];
      // Laid on the belt, which takes it under the reader and stops.
      story.set(file, { x: ENTRY, z: BELT.z, rx: 0, ry: 0, rz: 0 }, t);
      story.fromTo(file, { s: 0, y: LIES + 0.8 }, { s: 1, y: LIES, duration: 0.25, ease: "power2.in" }, t);
      cat.gaze(story, t, towards(ENTRY, BELT.z), 4);
      t = carry(t + 0.3, file, ENTRY, READER.x);
      story.set(beam, { s: 1 }, t);
      story.fromTo(beam, { sy: 0 }, { sy: 1, duration: 0.14 }, t);
      story.to(beam, { sy: 0, duration: 0.14 }, t + 0.3);
      story.set(beam, { s: 0 }, t + 0.46);
      story.set(lamp, { s: 1 }, t + 0.3);
      story.to(lamp, { s: 1.5, duration: 0.1, yoyo: true, repeat: 1 }, t + 0.3);
      t += 0.5;
      // On to the tray, which turns to its bin.
      t = carry(t, file, READER.x, TRAY.x);
      story.to([launcher, file], { ry: AIM[verdict], duration: 0.2, ease: "power2.inOut" }, t);
      t += 0.24;
      // The tray tips, and the file flies off it into the bin.
      story.to(tray, { rz: TIP, duration: 0.12, ease: "power2.in" }, t);
      story.to(tray, { rz: 0, duration: 0.4, ease: "bounce.out" }, t + 0.2);
      story.to(launcher, { ry: 0, duration: 0.3, ease: "power2.inOut" }, t + 0.45);
      cat.gaze(story, t, towards(to[0], to[2]), 8, 0.4);
      t += 0.04;
      story.to(file, { x: to[0], z: to[2], duration: 0.5, ease: "none" }, t);
      story.to(file, { y: BELT.top + 1.5, duration: 0.22, ease: "power2.out" }, t);
      story.to(file, { y: 1.3, duration: 0.28, ease: "power2.in" }, t + 0.22);
      story.to(file, { rz: -200, duration: 0.5, ease: "none" }, t);
      story.to(file, { s: 0, duration: 0.12 }, t + 0.46);
      hopUp(story, t + 0.46, bin, 0.3);
      emit(t + 0.5, verdict === "yes" ? "star" : "shard", [to[0], 2.2, to[2]], verdict === "yes" ? 1 : 4, 0.5);
      story.set(lamp, { s: 0 }, t + 0.6);
      t += 0.8;
    });
    // The belt has made a whole number of turns: its count starts again from nothing.
    story.set(run, { x: 0 }, t);
    const [x, , z] = BINS[VERDICTS[VERDICTS.length - 1]];
    t = cat.look(story, t, towards(x, z), 0, 0.2);
    cat.nod(story, t, 2);
    hold(story, t + 1.6);
  },
};

export default decision;
