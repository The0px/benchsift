import { Cat } from "../cat";
import { hold, vanish } from "../moves";
import type { Node } from "../node";
import type { Scene } from "../play";

/*
 * The comparison page: a pair of scales with a plate over each end of its
 * beam. Two models drop onto them and weigh one against the other, then the
 * cat jumps onto one and settles it.
 */

/** Where the beam turns, how far in front of its pillar it swings, and how long each of its arms is. */
const PIVOT = [1.4, 1.7, -0.5] as const;
const FRONT = 0.24;
const ARM = 2.6;
/** A plate stands on a stem over each end of the beam, with nothing above it. */
const PLATE = { stem: 0.5, radius: 1.5, thick: 0.14 };
const FLOOR = PLATE.stem + PLATE.thick;
/** A model is a low block that covers its plate: a sitting cat has room for its four feet on top. */
const MODEL = { width: 2.1, height: 0.9, depth: 2 };
/** How far the beam leans with the cat on one side. */
const LEAN = 15;
/** The cat sits far enough from the scales for its chest to clear the rim of a plate when it jumps onto it. */
const HOME: [number, number, number] = [-3.7, 0, 2.1];
const FACING = 62;

/** Puts the cat on the model of the left-hand plate, wherever the beam has taken it. */
const seated = (beam: Node) => (cat: Node) => {
  const turn = (beam.rz * Math.PI) / 180;
  cat.x = PIVOT[0] - ARM * Math.cos(turn);
  cat.y = PIVOT[1] - ARM * Math.sin(turn) + FLOOR + MODEL.height;
};

const compare: Scene = {
  view: { yaw: 22, pitch: 22, lift: 1.4 },
  rest: 2.2,

  build(kit) {
    kit.tile(12.4, 6.6);
    // The stand: a pillar the beam swings in front of, and the dial its needle is read against.
    kit.part("post", [PIVOT[0], 0, PIVOT[2]], (s) => {
      s.box(0, 0, 0, 3, 0.3, 2, "h2", { bevel: 0.08 });
      s.box(0, 0.3, 0, 1.7, 0.3, 1.2, "h1", { bevel: 0.08 });
      s.box(0, 0.6, 0, 0.5, PIVOT[1] + 0.3, 0.3, "metal1", { bevel: 0.06 });
      s.box(0, PIVOT[1] + 0.8, 0, 1.5, 0.62, 0.3, "h1", { bevel: 0.08 });
      s.box(0, PIVOT[1] + 1.14, 0.16, 0.08, 0.22, 0.03, "white", { bevel: 0, glow: 0.6 });
      for (const side of [-1, 1]) s.box(side * 0.45, PIVOT[1] + 1.14, 0.16, 0.06, 0.14, 0.03, "night", { bevel: 0 });
    });
    const beam = kit.part("beam", [...PIVOT], (s) => {
      s.box(0, -0.11, FRONT, ARM * 2 + 0.4, 0.22, 0.24, "metal2", { bevel: 0.05 });
      for (const side of [-1, 1]) s.cyl(side * ARM, -0.16, FRONT, 0.18, 0.32, "yellow", { sides: 10, turn: [90, 0, 0] });
      // The needle stands straight up when both sides weigh the same.
      s.box(0, 0, FRONT + 0.16, 0.1, 1.2, 0.06, "metal3", { bevel: 0 });
      s.box(0, 1.04, FRONT + 0.16, 0.2, 0.2, 0.08, "yellow", { bevel: 0.03, turn: [0, 0, 45] });
      s.ball(0, 0, FRONT + 0.12, 0.26, "yellow");
    });
    const plates = [-1, 1].map((side, index) => {
      const plate = kit.part(`plate${index}`, [side * ARM, 0, FRONT], (s) => {
        s.box(0, 0, 0, 0.22, PLATE.stem, 0.22, "metal3", { bevel: 0.04 });
        s.cyl(0, PLATE.stem - 0.12, 0, 0.5, 0.12, "h2", { sides: 16 });
        s.cyl(0, PLATE.stem, 0, PLATE.radius, PLATE.thick, "h1", { sides: 26, top: 1.08 });
      }, { on: beam });
      kit.part(`load${index}`, [0, FLOOR, 0], (s) => {
        s.box(0, 0, 0, MODEL.width, MODEL.height, MODEL.depth, index ? "rose" : "yellow", { bevel: 0.1 });
        s.box(-0.3, 0.3, MODEL.depth / 2, 0.8, 0.34, 0.04, "white", { bevel: 0, glow: 0.6 });
        s.box(0.6, 0.4, MODEL.depth / 2, 0.14, 0.14, 0.04, "night", { bevel: 0 });
      }, { on: plate });
      return plate;
    });
    kit.tick = () => {
      // The plates stay level whatever the beam does.
      for (const plate of plates) plate.rz = -beam.rz;
    };

    const cat = new Cat(kit, HOME, FACING, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit, jolt }) {
    const [beam, [left, right]] = [$("beam"), many("load", 2)];
    /** A model drops onto its plate: the time it lands. */
    const drop = (at: number, load: Node) => {
      story.set(load, { y: FLOOR + 2.6 }, at);
      story.fromTo(load, { s: 0 }, { s: 1, duration: 0.16, ease: "back.out(2)" }, at);
      story.to(load, { y: FLOOR, duration: 0.3, ease: "power2.in" }, at);
      return at + 0.3;
    };
    let t = 0.8;
    // Two new models. The plates are cleared; the first one to land takes its side down,
    vanish(story, t, [left, right]);
    cat.look(story, t, 12, 14, 3.3);
    t = drop(t + 0.6, left);
    story.to(beam, { rz: 16, duration: 0.18, ease: "power2.out" }, t);
    story.to(beam, { rz: 13, duration: 0.5, ease: "elastic.out(1.2, 0.4)" }, t + 0.18);
    // and the second brings the beam back: it swings, and comes to rest level.
    t = drop(t + 0.8, right);
    story.to(beam, { rz: 0, duration: 1.5, ease: "elastic.out(1.2, 0.26)" }, t);
    t += 1.7;

    // The cat settles it: onto the model on the left, which goes down under it with a bump.
    const settled = cat.hop(story, t, [PIVOT[0] - ARM, PIVOT[1] + FLOOR + MODEL.height, PIVOT[2] + FRONT], { face: 6, height: 0.5 });
    const landing = cat.landing;
    story.to(beam, { rz: LEAN + 3, duration: 0.2, ease: "power2.in" }, landing);
    story.to(beam, { rz: LEAN, duration: 0.5, ease: "elastic.out(1.3, 0.35)" }, landing + 0.2);
    // The other model is thrown up and comes back down.
    story.to(right, { y: FLOOR + 2.44, duration: 0.4, ease: "power2.out" }, landing + 0.1);
    story.to(right, { ry: 360, duration: 0.8, ease: "none" }, landing + 0.1);
    story.to(right, { y: FLOOR, duration: 0.4, ease: "power2.in" }, landing + 0.5);
    story.set(right, { ry: 0 }, landing + 0.95);
    jolt(landing + 0.2, 0.6);
    emit(landing + 0.25, "star", [PIVOT[0] + ARM, PIVOT[1] + FLOOR + 4.9, 0], 1);
    cat.wow(story, landing + 0.2, 0.6);

    // It rides the plate until it jumps off, and the beam comes back once its weight is gone.
    t = cat.hop(story, settled + 1.3, HOME, { face: FACING, height: 0.7 });
    cat.ride(story, landing, cat.takeoff, seated(beam));
    story.to(beam, { rz: 0, duration: 1.2, ease: "elastic.out(1.1, 0.3)" }, cat.takeoff);
    cat.nod(story, t + 0.2, 2);
    hold(story, t + 1.8);
  },
};

export default compare;
