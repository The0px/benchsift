import { Cat, pawReach } from "../cat";
import type { Ink } from "../inks";
import { hold, pop, vanish } from "../moves";
import type { Scene } from "../play";

/*
 * The Harness Leaderboard, agent harnesses ranked with the model inside them
 * held fixed: one glowing block, the model, and three rigs that each close
 * their own cradle on it and read it a different score. The cat nudges the
 * block from one rig to the next.
 */

const CAT_SIZE = 0.8;
/** The cat faces along the lane the block slides on. */
const FACING = 90;
/** How far forward the cat's leg swings to nudge the block: low, so its toes meet the side of a block that stands on the ground. */
const NUDGE = 36;
const [ASIDE, MIDDLE, AHEAD] = pawReach(NUDGE, { pose: "sit", lands: "toes", size: CAT_SIZE });
/** The model: a block the cat's toes strike at half its height. */
const BLOCK = MIDDLE * 2;
/** The line the block slides along, in front of the rigs. */
const LANE = 1.1;
/** The rigs: where each stands along the lane, its colours, how full its gauge reads and the way it climbs there. */
const RIGS = [
  { x: -0.9, tone: "h2", ink: "rose", score: 0.6, climb: "steps(5)" },
  { x: 1.7, tone: "h3", ink: "yellow", score: 0.38, climb: "elastic.out(1, 0.5)" },
  { x: 4.3, tone: "h1", ink: "green", score: 1, climb: "power2.out" },
] as const satisfies ReadonlyArray<{ x: number; tone: Ink; ink: Ink; score: number; climb: string }>;
const LAST = RIGS.length - 1;
/** A cradle: the plate it lays against the back of the block, the bars that go round it, and the room they leave it. */
const CRADLE = { plate: 0.14, bar: 0.14, gap: 0.08 };
/** How far behind the lane the front of a cradle waits: the cat sits before the rig it has just emptied, and its tail lies that way. */
const CLEAR = 1.5;
/** Where a cradle is when its plate is against the block, and when it is drawn back. */
const HELD = LANE - BLOCK / 2;
const AWAY = LANE - CLEAR - CRADLE.bar - CRADLE.gap - BLOCK;
/** A mast: the cradle drawn back stops just short of its front. */
const MAST = { width: 1.3, depth: 0.9, foot: 0.36, tall: 4.4 };
const FRONT = AWAY - CRADLE.plate - 0.06;
const BACK = FRONT - MAST.depth / 2;
/** The arm a cradle slides out on, and the socket it comes out of. */
const ARM = { y: 0.5, thick: 0.2, socket: 0.03 };
/** The gauge on the front of a mast: high enough to be read over the head of the cat that sits before the rigs. */
const GAUGE = { y: 2.75, full: 1.4, width: 0.3 };
/** How high over its place a new block appears. */
const FALL = 2.6;

/** Where the cat sits, facing along the lane, for its paw to meet the near side of a block that stands at `x`. */
const seat = (x: number): [number, number] => [x - BLOCK / 2 - AHEAD, LANE + ASIDE];

const harness: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.9 },
  rest: 2.2,

  build(kit) {
    kit.tile(12.4, 6.8);
    const { plate, bar, gap } = CRADLE;
    const [room, high] = [BLOCK + 2 * gap, BLOCK + gap];

    const rigs = RIGS.map(({ x, tone, ink, score }, index) => {
      // Each mast has its own crest, and its lamp stands on it.
      const top = MAST.tall + [0.16, 0, 0.3][index];
      const mast = kit.part(`mast${index}`, [x, 0, BACK], (s) => {
        s.box(0, 0, 0, MAST.width + 0.26, MAST.foot, MAST.depth, "metal3", { bevel: 0.08 });
        s.box(0, MAST.foot, 0, MAST.width, MAST.tall - MAST.foot, MAST.depth, tone, { bevel: 0.1 });
        s.box(0, ARM.y - 0.08, (MAST.depth + ARM.socket) / 2, 0.36, 0.36, ARM.socket, "night", { bevel: 0 });
        s.box(0, GAUGE.y - 0.07, MAST.depth / 2, GAUGE.width + 0.16, GAUGE.full + 0.14, 0.04, "night", { bevel: 0 });
        if (index === 0) s.box(0, MAST.tall, 0, MAST.width + 0.3, 0.16, MAST.depth, "metal2", { bevel: 0.05 });
        else if (index === 1) for (const side of [-1, 1]) s.box(side * (MAST.width / 2 + 0.08), GAUGE.y, 0, 0.18, 1, 0.5, "metal2", { bevel: 0.05 });
        else s.box(0, MAST.tall, 0, 0.8, 0.3, 0.6, "metal2", { bevel: 0.06 });
        s.cyl(0, top, 0, 0.24, 0.08, "metal3", { sides: 12 });
      });
      // The gauge fills from its foot.
      kit.part(`gauge${index}`, [0, GAUGE.y, MAST.depth / 2 + 0.03], (s) => s.box(0, 0, 0, GAUGE.width, 1, 0.04, ink, { bevel: 0, glow: 1 }), { on: mast, flat: true }).sy = GAUGE.full * score;
      kit.part(`lamp${index}`, [0, top + 0.08, 0], (s) => s.ball(0, 0, 0, 0.2, ink, { glow: 1 }), { on: mast, flat: true });

      // The cradle, from the front of its plate: two rails over the block's sides and a hoop before it. Nothing of it
      // is over the block or across its sides, so it slides round a block that stands there, and a block slides out of it.
      const cradle = kit.part(`cradle${index}`, [x, 0, index === LAST ? HELD : AWAY], (s) => {
        s.box(0, 0, -plate / 2, room + 2 * bar, high + bar, plate, tone, { bevel: 0.04 });
        for (const side of [-1, 1]) {
          s.box(side * (room + bar) / 2, high, (BLOCK + gap) / 2, bar, bar, BLOCK + gap, "metal1", { bevel: 0.03 });
          s.box(side * (room + bar) / 2, 0, BLOCK + gap + bar / 2, bar, high + bar, bar, "metal1", { bevel: 0.03 });
        }
        s.box(0, high, BLOCK + gap + bar / 2, room, bar, bar, "metal1", { bevel: 0.03 });
      });
      // Its arm is drawn one unit long, back from the plate, and stretched to its socket on the mast.
      const arm = kit.part(`arm${index}`, [0, ARM.y, -plate], (s) => s.box(0, 0, -0.5, ARM.thick, ARM.thick, 1, "metal2", { bevel: 0 }), { on: cradle });
      return { cradle, arm };
    });
    const reach = () => {
      for (const { cradle, arm } of rigs) arm.sz = cradle.z - plate - FRONT - ARM.socket;
    };
    reach();
    kit.tick = reach;

    // The model, marked like the ones the comparison page weighs. The side the paw strikes is left bare.
    kit.part("model", [RIGS[LAST].x, 0, LANE], (s) => {
      s.box(0, 0, 0, BLOCK, BLOCK, BLOCK, "sky", { bevel: 0.1, glow: 0.45 });
      s.box(-0.12, 0.34, BLOCK / 2, 0.46, 0.3, 0.04, "white", { bevel: 0, glow: 1 });
      s.box(0.28, 0.42, BLOCK / 2, 0.14, 0.14, 0.04, "night", { bevel: 0 });
      s.box(0, BLOCK - 0.02, 0, 0.44, 0.04, 0.44, "white", { bevel: 0, glow: 1 });
    });

    const [x, z] = seat(RIGS[LAST].x);
    const cat = new Cat(kit, [x, 0, z], FACING, "sit");
    cat.root.s = CAT_SIZE;
    return cat;
  },

  play({ story, $, many, cat, emit, jolt }) {
    const [model, cradles, gauges, lamps] = [$("model"), many("cradle", RIGS.length), many("gauge", RIGS.length), many("lamp", RIGS.length)];
    /**
     * A rig closes its cradle on the block that stands before it, lights up and reads it; the cat, once it is free
     * to, looks at the gauge. The time the gauge has settled, and the time the cat looks away.
     */
    const fit = (at: number, index: number, free: number) => {
      // No overshoot: the plate stops against the block.
      story.to(cradles[index], { z: HELD, duration: 0.5, ease: "power2.inOut" }, at);
      pop(story, at + 0.5, lamps[index], 1, 0.26);
      story.to(gauges[index], { sy: GAUGE.full * RIGS[index].score, duration: 0.6, ease: RIGS[index].climb }, at + 0.55);
      return [at + 1.15, cat.look(story, Math.max(at + 0.5, free), 46, 14, 0.7)];
    };
    const letGo = (at: number, index: number) => {
      story.to(cradles[index], { z: AWAY, duration: 0.4, ease: "power2.inOut" }, at);
      return at + 0.4;
    };
    /** The cat's paw sends the block on to the next rig: the time the paw is back down, and the time the block gets there. */
    const nudge = (at: number, index: number) => {
      const down = cat.bat(story, at, 1, "R", NUDGE);
      const struck = cat.contacts[cat.contacts.length - 1].at;
      story.to(model, { x: RIGS[index + 1].x, duration: 0.6, ease: "power2.out" }, struck);
      return [down, struck + 0.6];
    };

    // Another model to try: the readings are wiped, and the last rig lets go of the one it held.
    let t = 0.8;
    vanish(story, t, lamps, 0.2);
    story.to(gauges, { sy: 0, duration: 0.24, ease: "power2.in", stagger: 0.05 }, t);
    vanish(story, letGo(t, LAST), model);
    // The cat goes back along the lane to the first rig. The new model comes down before it once it has sat:
    // on its feet, its nose is where the block falls.
    t = cat.walk(story, t, seat(RIGS[0].x), { face: FACING });
    cat.look(story, t, 0, 24, 0.4);
    story.set(model, { x: RIGS[0].x, y: FALL }, t);
    story.fromTo(model, { s: 0 }, { s: 1, duration: 0.16, ease: "back.out(2)" }, t);
    story.to(model, { y: 0, duration: 0.3, ease: "power2.in" }, t);
    t += 0.3;
    story.to(model, { sy: 0.88, duration: 0.06, ease: "power1.out" }, t);
    story.to(model, { sy: 1, duration: 0.4, ease: "elastic.out(1.2, 0.4)" }, t + 0.06);
    jolt(t, 0.2);
    cat.wow(story, t, 0.5);

    // Each rig tries it in turn. A cradle is drawn back before the paw strikes, and the cat follows the block.
    let [read, watched] = fit(t + 0.1, 0, t);
    for (let index = 0; index < LAST; index++) {
      const freed = letGo(read + 0.1, index);
      const [down, there] = nudge(Math.max(freed + 0.05, watched - 0.3), index);
      const sat = cat.walk(story, down + 0.04, seat(RIGS[index + 1].x), { face: FACING });
      [read, watched] = fit(there + 0.05, index + 1, sat);
    }

    // The same model, three scores.
    emit(read, "star", [RIGS[LAST].x + 1, MAST.tall + 1, BACK], 1);
    cat.nod(story, watched, 2);
    hold(story, watched + 1.6);
  },
};

export default harness;
