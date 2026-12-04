import { Cat } from "../cat";
import { hold, rattle } from "../moves";
import type { Shape } from "../shape";
import type { Scene } from "../play";

/*
 * The Safety Index, models that refuse what is harmful and answer what is
 * not: a shield before the cat, hung like a door. What comes at it bristling
 * breaks on it; for what comes gently it swings open, and that one hops
 * through to the cat's feet.
 */

const SHAPE = [".#####.", "#######", "#######", "#######", "#######", ".#####.", "..###..", "...#..."];
const EMBLEM = [".....#", "....##", "#..##.", "####..", ".##..."];
const CELL = 0.52;
/** The shield, shut: the middle of its foot. It hangs by one edge on a post that stands a hand's breadth beyond it. */
const SHIELD: [number, number, number] = [0.6, 1.1, -0.2];
const HUNG = (SHAPE[0].length * CELL) / 2 + 0.24;
/** How far it swings to let something through, in degrees: away from what comes in, its face to the visitor. */
const OPEN = -78;
const FROM: [number, number, number] = [5.2, 2.6, -0.2];
const HIT: [number, number, number] = [1.9, 2.6, -0.2];
const GIFT: [number, number, number] = [-1.9, 0, 1.3];
/** The hops that take the gentle one from the gate to where it rests, the second one through the doorway. */
const HOPS = 3;
const HOME: [number, number, number] = [-4.6, 0, 0.4];
const FACING = 66;

function threat(shape: Shape): void {
  shape.box(0, -0.45, 0, 0.9, 0.9, 0.9, "red", { bevel: 0.1 });
  const spike = (turn: [number, number, number]) => shape.within(0, 0, 0, turn, () => shape.cyl(0, 0.4, 0, 0.26, 0.5, "crimson", { sides: 4, top: 0.02, flat: true }));
  for (const turn of [[0, 0, 0], [180, 0, 0], [90, 0, 0], [-90, 0, 0], [0, 0, 90], [0, 0, -90]] as const) spike([...turn]);
  for (const side of [-1, 1]) shape.box(side * 0.2, 0.06, 0.46, 0.16, 0.1, 0.04, "night", { bevel: 0, turn: [0, 0, side * -24] });
}

const safety: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.9 },
  rest: 2,

  build(kit) {
    kit.tile(13.6, 7.2);
    const tall = SHAPE.length * CELL;
    kit.part("post", [SHIELD[0], 0, SHIELD[2] - HUNG], (s) => {
      s.box(0, 0, 0, 1.3, 0.3, 1.3, "h2", { bevel: 0.08 });
      s.box(0, 0.3, 0, 0.4, SHIELD[1] + tall - 0.5, 0.4, "metal2", { bevel: 0.06 });
      s.box(0, SHIELD[1] + tall - 0.2, 0, 0.6, 0.24, 0.6, "metal1", { bevel: 0.06 });
    });
    // The shield turns about its post: shut, it stands across the tile and faces what comes from the right.
    kit.part("shield", [SHIELD[0], SHIELD[1], SHIELD[2] - HUNG], (s) => {
      s.within(0, 0, HUNG, [0, 90, 0], () => {
        s.pixels(SHAPE, -1.82, 0, 0, CELL, 0.34, { "#": "h1" }, { bevel: 0.05 });
        s.pixels(SHAPE.map((row) => row.replaceAll("#", "o")).map((row, r) => (r === 0 || r > 5 ? row.replaceAll("o", ".") : `.${row.slice(1, -1)}.`)), -1.82, 0, 0.2, CELL, 0.1, { o: "h2" }, { bevel: 0.03 });
        s.pixels(EMBLEM, -0.72, 1.7, 0.27, 0.24, 0.1, { "#": "white" }, { glow: 0.6 });
      });
      // Its two hinges.
      for (const y of [1.7, 3.2]) s.box(0, y, 0.2, 0.52, 0.3, 0.6, "metal1", { bevel: 0.05 });
    });
    // The way in: what is asked of the model arrives through it.
    kit.part("gate", [5.6, 0, -0.2], (s) => {
      s.box(0, 0, 0, 1.3, 0.24, 3.4, "h2", { bevel: 0.07 });
      for (const z of [-1.4, 1.4]) s.box(0, 0.24, z, 0.6, 4.2, 0.6, "h1", { bevel: 0.1 });
      s.box(0, 4.44, 0, 0.7, 0.6, 3.4, "h1", { bevel: 0.1 });
      s.box(-0.02, 0.24, 0, 0.1, 4.2, 2.2, "night", { bevel: 0 });
      for (let stripe = 0; stripe < 5; stripe++) s.box(-0.34, 4.6, -1.3 + stripe * 0.65, 0.06, 0.28, 0.3, stripe % 2 ? "night" : "yellow", { bevel: 0, glow: stripe % 2 ? 0 : 0.6 });
    });
    for (let index = 0; index < 2; index++) kit.part(`threat${index}`, FROM, threat, { loose: true }).s = 0;
    // A harmless one: round, with a smile.
    kit.part("gift", GIFT, (s) => {
      s.box(0, 0, 0, 1, 1, 1, "green", { bevel: 0.26 });
      for (const side of [-1, 1]) s.box(side * 0.2, 0.58, 0.51, 0.12, 0.16, 0.03, "night", { bevel: 0 });
      s.box(0, 0.32, 0.51, 0.36, 0.08, 0.03, "night", { bevel: 0 });
    });

    const cat = new Cat(kit, HOME, FACING, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit, jolt }) {
    const [shield, threats, gift] = [$("shield"), many("threat", 2), $("gift")];
    /** One comes in bristling, strikes the shield and breaks. */
    const strike = (at: number, threat: (typeof threats)[number]) => {
      story.set(threat, { x: FROM[0], y: FROM[1], z: FROM[2], rz: 0 }, at);
      story.fromTo(threat, { s: 0 }, { s: 1, duration: 0.16, ease: "back.out(2)" }, at);
      story.to(threat, { x: HIT[0], duration: 0.55, ease: "power1.in" }, at);
      story.to(threat, { y: HIT[1] + 0.9, duration: 0.25, ease: "power1.out" }, at);
      story.to(threat, { y: HIT[1], duration: 0.3, ease: "power2.in" }, at + 0.25);
      story.to(threat, { rz: 300, duration: 0.55, ease: "none" }, at);
      const hit = at + 0.55;
      story.set(threat, { s: 0 }, hit);
      emit(hit, "shard", HIT, 9, 0.9);
      // The blow drives the door back on its hinges, and it shakes shut again.
      rattle(story, hit, shield, "ry", -7, 4);
      jolt(hit, 0.45);
      cat.wow(story, hit, 0.5);
      return hit + 0.5;
    };
    let t = 0.8;
    story.to(gift, { s: 0, duration: 0.2, ease: "back.in(2)" }, t);
    t += 0.5;
    t = strike(t, threats[0]);

    // The gentle one arrives on the ground. The shield swings open for it, and it hops through to the cat.
    const arrives = t + 0.2;
    story.set(gift, { x: FROM[0], y: 0, z: FROM[2] }, arrives);
    story.fromTo(gift, { s: 0 }, { s: 1, duration: 0.2, ease: "back.out(2)" }, arrives);
    story.to(shield, { ry: OPEN, duration: 0.45, ease: "back.out(1.3)" }, arrives + 0.4);
    cat.gaze(story, arrives, 24, 0);
    let lands = arrives + 0.3;
    for (let hop = 1; hop <= HOPS; hop++) {
      const [x, z] = [FROM[0] + ((GIFT[0] - FROM[0]) * hop) / HOPS, FROM[2] + ((GIFT[2] - FROM[2]) * hop) / HOPS];
      story.to(gift, { x, z, duration: 0.42, ease: "none" }, lands);
      story.to(gift, { y: 1.3, duration: 0.21, ease: "power2.out" }, lands);
      story.to(gift, { y: 0, duration: 0.21, ease: "power2.in" }, lands + 0.21);
      lands += 0.42;
      story.to(gift, { sy: 0.78, duration: 0.06 }, lands);
      story.to(gift, { sy: 1, duration: 0.3, ease: "elastic.out(1.2, 0.4)" }, lands + 0.06);
      lands += 0.1;
    }
    cat.gaze(story, arrives + 0.7, 6, -16, lands - arrives - 0.7, "sine.inOut");
    t = lands;
    story.to(shield, { ry: 0, duration: 0.5, ease: "bounce.out" }, t);
    emit(t, "heart", [GIFT[0], 1.8, GIFT[2]], 3);
    t = cat.look(story, t, 6, -16, 0.5);
    cat.nod(story, t, 2);
    t += 0.7;

    t = strike(t, threats[1]);
    cat.bounce(story, t, 0.8);
    hold(story, t + 2.2);
  },
};

export default safety;
