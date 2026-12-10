import { Cat, pawReach } from "../cat";
import { hold, pop } from "../moves";
import type { Scene } from "../play";

/*
 * The Openness Index, how much of a model its makers hand over: a chest shut
 * with a padlock, and a key beside the cat. The cat presses it, the padlock
 * springs, the lid lifts, and out rise what an open model shares: its
 * weights, its data and its method. Then they settle back and the chest shuts.
 */

const CAT_SIZE = 0.8;
const HOME: [number, number, number] = [-4.9, 0, 1.6];
const FACING = 82;
/** How far forward the cat's leg swings over the key, lifted and pressing. */
const PRESS = { out: 90, down: 66 };
/** The key: its size, how far it goes down, and how high it rests for the paw to take it all the way down. */
const KEY = { width: 1.5, height: 0.56, travel: 0.2 };
const KEY_Y = pawReach(PRESS.down, { pose: "sit", lands: "heel", size: CAT_SIZE })[1] + KEY.travel - KEY.height;
/** The chest: where its foot is, its size, and how far its lid opens. */
const CHEST = { x: 2, z: -1.3, width: 4.6, height: 2.2, depth: 2.6, lid: 0.5, open: -105, wall: 0.24, bottom: 0.36 };
/** What rises out of it, side by side, and how high over the chest it floats. */
const GIFTS = [-1.4, 0, 1.4] as const;
const RISE = 1.6;

const openness: Scene = {
  view: { yaw: 24, pitch: 22 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.4, 7.2);
    const { width, height, depth, lid } = CHEST;
    kit.part("chest", [CHEST.x, 0, CHEST.z], (s) => {
      // Hollow: a bottom and four walls, so what it holds lies inside and leaves by the top.
      s.box(0, 0, 0, width, CHEST.bottom, depth, "wood2", { bevel: 0.1 });
      for (const z of [-1, 1]) s.box(0, 0, z * (depth - CHEST.wall) / 2, width, height, CHEST.wall, "wood2", { bevel: 0.08 });
      for (const x of [-1, 1]) s.box(x * (width - CHEST.wall) / 2, 0, 0, CHEST.wall, height, depth, "wood2", { bevel: 0.08 });
      // Its floor, dark, seen when the lid is up.
      s.box(0, CHEST.bottom, 0, width - 2 * CHEST.wall, 0.04, depth - 2 * CHEST.wall, "night", { bevel: 0 });
      s.box(0, 0.12, 0, width + 0.16, 0.24, depth + 0.16, "metal3", { bevel: 0.05 });
      for (const x of [-width / 2 + 0.5, width / 2 - 0.5]) s.box(x, 0, depth / 2 + 0.02, 0.3, height, 0.06, "metal2", { bevel: 0.02 });
      // The hasp the padlock hangs from.
      s.box(0, height - 0.5, depth / 2 + 0.04, 0.5, 0.5, 0.08, "metal1", { bevel: 0.03 });
    });
    // The lid turns about its back edge.
    kit.part("lid", [CHEST.x, height, CHEST.z - depth / 2], (s) => {
      s.box(0, 0, depth / 2, width + 0.08, lid, depth + 0.08, "wood1", { bevel: 0.1 });
      for (const x of [-width / 2 + 0.5, width / 2 - 0.5]) s.box(x, 0, depth / 2, 0.3, lid + 0.04, depth + 0.12, "metal2", { bevel: 0.02 });
    });
    kit.part("padlock", [CHEST.x, height - 0.62, CHEST.z + depth / 2 + 0.16], (s) => {
      s.box(0, 0, 0, 0.7, 0.6, 0.24, "yellow", { bevel: 0.08 });
      s.box(0, 0.6, 0, 0.5, 0.36, 0.12, "metal1", { bevel: 0.05 });
      s.box(0, 0.6, 0, 0.26, 0.24, 0.16, "night", { bevel: 0 });
      s.box(0, 0.22, 0.12, 0.1, 0.2, 0.03, "night", { bevel: 0 });
    });

    // What it holds rests on its floor.
    const floor = CHEST.bottom + 0.04;
    // The weights: a dumbbell.
    kit.part("gift0", [CHEST.x + GIFTS[0], floor, CHEST.z], (s) => {
      s.box(0, 0.32, 0, 0.9, 0.14, 0.14, "metal1", { bevel: 0.03 });
      for (const side of [-1, 1]) s.box(side * 0.5, 0.06, 0, 0.22, 0.66, 0.66, "sky", { bevel: 0.08, glow: 0.4 });
    }).s = 0;
    // The data: a stack of sheets.
    kit.part("gift1", [CHEST.x + GIFTS[1], floor, CHEST.z], (s) => {
      for (const [level, ink] of (["white", "green", "white"] as const).entries()) s.box(0.04 * (level % 2 ? 1 : -1), level * 0.2, 0, 0.8, 0.16, 0.6, ink, { bevel: 0.03, glow: level === 1 ? 0.6 : 0 });
    }).s = 0;
    // The method: a gear.
    kit.part("gift2", [CHEST.x + GIFTS[2], floor, CHEST.z], (s) => {
      s.box(0, 0, -0.1, 0.62, 0.62, 0.2, "violet", { bevel: 0.1, glow: 0.4 });
      for (let tooth = 0; tooth < 4; tooth++) s.box(0, 0.31, -0.1, 0.2, 0.86, 0.2, "violet", { bevel: 0.04, turn: [0, 0, tooth * 45] });
      s.box(0, 0.22, 0.02, 0.18, 0.18, 0.04, "night", { bevel: 0 });
    }).s = 0;

    const keybed = kit.part("keybed", [0, 0, 0], (s) => s.box(0, 0, 0, KEY.width + 0.34, KEY_Y, KEY.width + 0.34, "night", { bevel: 0.1 }));
    const key = kit.part("key", [0, KEY_Y, 0], (s) => {
      s.box(0, 0, 0, KEY.width, KEY.height, KEY.width, "white", { bevel: 0.14 });
      // A keyhole on its face.
      s.pixels([".##.", ".##.", "..#.", ".##."], -0.24, KEY.height, -0.3, 0.16, 0.05, { "#": "h3" }, { lay: true });
    });

    const cat = new Cat(kit, HOME, FACING, "sit");
    cat.root.s = CAT_SIZE;
    // The key lies under the paw: it comes down on the half nearest the cat.
    const [x, , z] = cat.touches(PRESS.down, { lands: "heel" });
    const beyond = KEY.width / 4;
    keybed.x = key.x = x + Math.sin((FACING * Math.PI) / 180) * beyond;
    keybed.z = key.z = z + Math.cos((FACING * Math.PI) / 180) * beyond;
    return cat;
  },

  play({ story, $, many, cat, emit, jolt }) {
    const [key, lid, padlock, gifts] = [$("key"), $("lid"), $("padlock"), many("gift", GIFTS.length)];
    const floor = gifts[0].y;
    let t = 1;

    // The press: the paw is down at t + 0.25, and the key goes with it.
    cat.paw(story, t, 1, "R", PRESS);
    const down = t + 0.25;
    story.to(key, { y: KEY_Y - KEY.travel, duration: 0.02, ease: "none" }, down - 0.02);
    story.to(key, { y: KEY_Y, duration: 0.3, ease: "elastic.out(1.2, 0.4)" }, down + 0.02);

    // The padlock springs off its hasp, and the lid lifts.
    t = down + 0.25;
    story.to(padlock, { y: padlock.y + 0.5, rz: -30, duration: 0.2, ease: "power2.out" }, t);
    story.to(padlock, { s: 0, duration: 0.2, ease: "back.in(2)" }, t + 0.2);
    emit(t + 0.2, "star", [CHEST.x, CHEST.height + 0.4, CHEST.z + CHEST.depth / 2 + 0.4], 2);
    jolt(t, 0.3);
    t += 0.35;
    story.to(lid, { rx: CHEST.open, duration: 0.6, ease: "back.out(1.4)" }, t);
    cat.wow(story, t, 0.5);
    t += 0.4;

    // What it shares rises out, one after the other.
    gifts.forEach((gift, index) => {
      const at = t + index * 0.35;
      story.set(gift, { s: 1 }, at);
      story.fromTo(gift, { y: floor }, { y: CHEST.height + RISE, duration: 0.55, ease: "back.out(1.6)" }, at);
      story.to(gift, { ry: 360, duration: 1.6, ease: "power1.inOut" }, at + 0.3);
      emit(at + 0.5, "star", [CHEST.x + GIFTS[index], CHEST.height + RISE + 0.9, CHEST.z], 1);
    });
    t += GIFTS.length * 0.35 + 0.4;
    cat.look(story, t, 30, 26, 1.2);
    cat.tilt(story, t + 0.4, -14, 0.8);
    t += 1.8;
    cat.bounce(story, t, 0.8);
    t += 1;

    // They settle back, the lid shuts and the padlock comes back on.
    story.to(gifts, { y: floor, duration: 0.4, ease: "power2.in", stagger: 0.12 }, t);
    for (const gift of gifts) story.set(gift, { s: 0, ry: 0 }, t + 0.7);
    t += 0.75;
    story.to(lid, { rx: 0, duration: 0.45, ease: "bounce.out" }, t);
    t += 0.5;
    story.set(padlock, { y: padlock.y, rz: 0 }, t);
    pop(story, t, padlock);
    t += 0.4;
    cat.nod(story, t, 2);
    hold(story, t + 1.6);
  },
};

export default openness;
