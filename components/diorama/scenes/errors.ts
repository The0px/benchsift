import type { ErrorKind } from "@/lib/error-kind";
import { ERROR_STATUS } from "@/lib/error-kind";
import { Cat, PAW, pawReach } from "../cat";
import { DIGITS } from "../glyphs";
import type { Kit } from "../kit";
import { hold, pop, rattle, vanish } from "../moves";
import type { Node } from "../node";
import { BANG, QUESTION, mark } from "../props";
import type { Act, Scene } from "../play";

/*
 * The error pages: the status code stands on the tile as three block digits,
 * and the cat is beside it with what fits the error. A lost connection has no
 * code: it shows a router's signal and a plug come loose from its power strip.
 */

const TONES = ["h1", "h2", "h3"] as const;
const DIGIT_X = [-6.5, -3.5, -0.5];
const DIGIT_Z = -0.9;
const HOME: [number, number, number] = [6.2, 0, 1];
const FACING = -26;
/** The line the cat walks behind the code: half a digit's depth and half the width of its own head away from it, and room for its paws to turn. */
const BEHIND = DIGIT_Z - 1.7;
/**
 * Where it sits when it has something to do with its paws: clear of the code,
 * and within reach of the thing, which it turns to without showing the visitor
 * its back.
 */
const BESIDE: [number, number, number] = [3.1, 0, 0.6];
const BESIDE_FACING = 28;
const CAT_SIZE = 0.8;
const Z_FROM: [number, number, number] = [HOME[0] + 0.9, 2.6, HOME[2]];
/** The padlock: where it stands, how it is turned, and half its width. The cat sits facing its side to strike it. */
const LOCK: [number, number, number] = [6.35, 0, 1.1];
const LOCK_TURN = -16;
const LOCK_SIDE = 1.25;
const LOCK_FACED = LOCK_TURN + 90;
/** The hourglass: where it stands, the height of one bulb, and how much sand has run at rest. */
const GLASS = [6.2, 0.07] as const;
const BULB = 1.5;
const REST = 0.45;
/**
 * Its three posts, by the angle they stand at round it: turned upside down
 * they fall on each other's places. The cat strikes the one nearest to it.
 */
const POSTS = { radius: 1.08, thick: 0.09, turns: [90, 330, 210] };
const STRIKE = 78;
const [STRUCK] = POSTS.turns.slice(-1).map((turn) => [
  GLASS[0] + POSTS.radius * Math.cos((turn * Math.PI) / 180) - POSTS.thick * Math.sin((STRIKE * Math.PI) / 180),
  GLASS[1] - POSTS.radius * Math.sin((turn * Math.PI) / 180) - POSTS.thick * Math.cos((STRIKE * Math.PI) / 180),
] as const);
/** The router and the middle of the signal over it. */
const ROUTER: [number, number, number] = [-4.4, 0, -0.4];
const SIGNAL: [number, number, number] = [ROUTER[0], 1.7, ROUTER[2] - 0.6];
const WAVES = [1.3, 2.3, 3.3];
/** The power strip on the ground, and how far to its side the router's lead reaches the ground. */
const STRIP = { x: 5.6, z: 0, height: 0.36, lead: 1.6 };
/** The cat waits before the lead, then sits behind the strip, facing the visitor, and its paw comes down before it. */
const WAITING: [number, number, number] = [2.6, 0, 1.7];
const PUSHING = 12;
/** How far forward the cat's leg swings over the plug, lifted and pushing it home. */
const PUSH = { out: 104, down: 82 };
/** The plug: as tall as the paw pushes it down to, how far it stands out of the strip when loose, and how it then leans. */
const PLUG = { height: pawReach(PUSH.down, { pose: "sit", lands: "heel", size: CAT_SIZE })[1] - STRIP.height, loose: 0.34, lean: 18 };

function code(kit: Kit, status: number): Node[] {
  return String(status).split("").map((digit, index) => kit.part(`digit${index}`, [DIGIT_X[index], 0, DIGIT_Z], (s) => {
    s.pixels(DIGITS[digit], -1.25, 0, 0, 0.5, 0.95, { "#": TONES[index] }, { bevel: 0.07 });
  }));
}

function cat(kit: Kit, asleep = false, at = HOME, facing = FACING): Cat {
  const actor = new Cat(kit, at, facing, asleep ? "sleep" : "sit");
  actor.root.s = CAT_SIZE;
  return actor;
}

/** A letter that drifts up from the sleeping cat. */
function snore(kit: Kit): void {
  for (let index = 0; index < 2; index++) {
    kit.part(`z${index}`, Z_FROM, (s) => s.pixels(["###", "..#", ".#.", "#..", "###"], -0.24, 0, 0, 0.16, 0.14, { "#": "h1" }, { glow: 0.7 }), { loose: true, flat: true }).s = 0;
  }
}
function snoring({ story, many }: Act, from = 0.4): void {
  many("z", 2).forEach((letter, index) => {
    const at = from + index * 1.6;
    story.fromTo(letter, { x: Z_FROM[0], y: Z_FROM[1], rz: 0, s: 0 }, { x: Z_FROM[0] + 1 + index * 0.3, y: Z_FROM[1] + 2.2, rz: -14, duration: 2.3, ease: "sine.out" }, at);
    story.to(letter, { s: 0.9 + index * 0.35, duration: 0.5, ease: "back.out(2)" }, at);
    story.to(letter, { s: 0, duration: 0.6, ease: "power1.in" }, at + 1.7);
  });
}

/** Share the sand between the two bulbs: `run` is how much of it has gone down, from 0 to 1. */
function pour(above: Node, below: Node, run: number): void {
  above.s = Math.cbrt(1 - run);
  below.s = Math.cbrt(run);
}

const SCENES: Record<ErrorKind, Scene> = {
  // Lost: a question over its head, then it goes to look through the zero.
  notFound: {
    rest: 2,
    build(kit) {
      // Deeper than the other error pages': the cat goes round the back of the code, and sits there.
      kit.tile(16.6, 7.4);
      code(kit, ERROR_STATUS.notFound ?? 404);
      const actor = cat(kit);
      kit.part("ask", [HOME[0], 4.5, HOME[2]], (s) => mark(s, QUESTION, 0, 0, 0, 0.2, "yellow", 0.8), { loose: true, flat: true }).s = 0;
      kit.part("found", [DIGIT_X[1], 4.3, DIGIT_Z], (s) => mark(s, BANG, 0, 0, 0, 0.2, "yellow", 0.8), { loose: true, flat: true }).s = 0;
      return actor;
    },
    play({ story, $, cat: actor }) {
      const [ask, found] = [$("ask"), $("found")];
      let t = 0.7;
      pop(story, t, ask);
      story.to(ask, { y: 4.8, duration: 0.5, ease: "sine.inOut", yoyo: true, repeat: 3 }, t);
      actor.look(story, t + 0.2, -42, 4, 0.7);
      actor.look(story, t + 1.3, 30, 4, 0.6);
      actor.tilt(story, t + 2.3, 16, 0.7);
      t += 3.3;
      vanish(story, t, ask);
      // Round the back of the code, to look through the zero. It sits before it turns to the zero and turns
      // away before it gets up: on its feet and facing the code, it would be longer than the room behind it.
      t = actor.walk(story, t, [2.3, BEHIND], { stay: true });
      t = actor.walk(story, t, [DIGIT_X[1], BEHIND], { stay: true });
      t = actor.to(story, t, "sit", 0.26);
      t = actor.face(story, t, 0);
      actor.wow(story, t, 0.9);
      pop(story, t, found);
      actor.tilt(story, t + 0.9, -14, 0.7);
      t += 2.2;
      vanish(story, t, found);
      t = actor.face(story, t, 90);
      t = actor.walk(story, t, [2.3, BEHIND], { stay: true });
      t = actor.walk(story, t, [HOME[0], HOME[2]], { face: FACING });
      hold(story, t + 1.2);
    },
  },

  // No entry: a padlock as big as the cat, which does not give.
  forbidden: {
    rest: 2,
    build(kit) {
      kit.tile(16.6, 6.4);
      code(kit, ERROR_STATUS.forbidden ?? 403);
      const lock = kit.part("lock", LOCK, (s) => {
        s.box(0, 0, 0, 2.5, 2, 1.1, "yellow", { bevel: 0.22 });
        s.box(0, 0.2, 0, 2.56, 0.2, 1.16, "gold", { bevel: 0.05 });
        s.cyl(0, 1.2, 0.56, 0.3, 0.1, "night", { sides: 14, turn: [90, 0, 0] });
        s.box(0, 0.55, 0.57, 0.22, 0.66, 0.08, "night", { bevel: 0.03 });
      });
      lock.ry = LOCK_TURN;
      kit.part("shackle", [0, 2, 0], (s) => {
        for (const x of [-0.72, 0.72]) s.box(x, -0.3, 0, 0.36, 1.2, 0.36, "metal1", { bevel: 0.09 });
        s.arc(0, 0.9, 0, 0.72, 0.36, 0, 180, "metal1", { bevel: 0.09 });
      }, { on: lock });
      kit.part("sign", [7.4, 0, -1.8], (s) => {
        s.box(0, 0, 0, 0.8, 0.2, 0.8, "metal3", { bevel: 0.06 });
        s.cyl(0, 0.2, 0, 0.09, 2.5, "metal1", { sides: 8 });
        s.cyl(0, 3.36, 0, 0.9, 0.2, "red", { sides: 28, turn: [90, 0, 0] });
        s.box(0, 3.32, 0.11, 1.2, 0.28, 0.04, "white", { bevel: 0, glow: 0.7 });
      }).ry = LOCK_TURN;
      return cat(kit, false, BESIDE, BESIDE_FACING);
    },
    play({ story, $, cat: actor, jolt, emit }) {
      const [lock, shackle, sign] = [$("lock"), $("shackle"), $("sign")];
      let t = 0.8;
      // It sits down facing the side of the lock, where its paw lands.
      const [sin, cos] = [Math.sin((LOCK_TURN * Math.PI) / 180), Math.cos((LOCK_TURN * Math.PI) / 180)];
      const side = [LOCK[0] - LOCK_SIDE * cos, LOCK[2] + LOCK_SIDE * sin] as const;
      t = actor.walk(story, t, actor.stance(side, LOCK_FACED, PAW.out, { pose: "sit", lands: "toes" }), { face: LOCK_FACED });
      // It tries the lock twice, two blows each time; the lock rattles and holds.
      for (let attempt = 0; attempt < 2; attempt++) {
        actor.bat(story, t, 2);
        const hit = t + 0.12;
        rattle(story, hit, lock, "rz", 7, 6);
        story.to(shackle, { y: 2.22, duration: 0.08, ease: "power2.out", yoyo: true, repeat: 3 }, hit);
        story.to(sign, { s: 1.12, duration: 0.1, ease: "power1.inOut", yoyo: true, repeat: 3 }, hit);
        jolt(hit, 0.3);
        emit(hit + 0.02, "shard", [side[0] - 0.1, 1.5, side[1] + 0.3], 3, 0.5);
        t += 1.15;
      }
      actor.tilt(story, t, -18, 0.9);
      t += 1.4;
      t = actor.walk(story, t, [BESIDE[0], BESIDE[2]], { face: BESIDE_FACING });
      hold(story, t + 1.4);
    },
  },

  // Too fast: the sand of an hourglass has to run down first. The cat turns it over, and waits again.
  rateLimited: {
    rest: 0.3,
    build(kit) {
      kit.tile(16.6, 6.4);
      code(kit, ERROR_STATUS.rateLimited ?? 429);
      // It turns about its neck, where its origin is.
      const glass = kit.part("glass", [GLASS[0], BULB + 0.3, GLASS[1]], (s) => {
        for (const y of [-BULB - 0.3, BULB]) {
          s.cyl(0, y, 0, 1.3, 0.3, "wood1", { sides: 24 });
          s.cyl(0, y + (y < 0 ? 0.3 : -0.08), 0, 1.14, 0.08, "wood2", { sides: 24 });
        }
        for (const turn of POSTS.turns) s.within(0, 0, 0, [0, turn, 0], () => s.cyl(POSTS.radius, -BULB, 0, POSTS.thick, BULB * 2, "wood2", { sides: 8 }));
        s.cyl(0, -0.12, 0, 0.2, 0.24, "metal1", { sides: 12 });
      });
      // The sand above hangs from the neck, the sand below is heaped on the base.
      kit.part("above", [0, 0, 0], (s) => s.cyl(0, 0.06, 0, 0.1, BULB - 0.16, "yellow", { sides: 20, top: 0.98 }), { on: glass, flat: true });
      kit.part("below", [0, -BULB, 0], (s) => s.cyl(0, 0.02, 0, 0.98, BULB - 0.16, "yellow", { sides: 20, top: 0.1 }), { on: glass, flat: true });
      kit.part("thread", [0, 0, 0], (s) => s.box(0, -BULB, 0, 0.09, BULB, 0.09, "gold", { bevel: 0 }), { on: glass, flat: true });
      pour(kit.$("above"), kit.$("below"), REST);
      return cat(kit, false, BESIDE, BESIDE_FACING);
    },
    play({ story, $, cat: actor, emit }) {
      const [glass, above, below, thread] = [$("glass"), $("above"), $("below"), $("thread")];
      const sand = { run: REST };
      const flow = (at: number, to: number, duration: number) => story.to(sand, { run: to, duration, ease: "none", onUpdate: () => pour(above, below, sand.run) }, at);
      // The rest of the sand runs down.
      flow(0, 1, 2.4);
      actor.look(story, 0.3, 30, 4, 1.7);
      story.set(thread, { s: 0 }, 2.4);
      actor.tilt(story, 2.5, 14, 0.6);
      // The cat goes and turns it over: a blow on the foot of a post sends it round, away from the paw.
      let t = actor.walk(story, 3.3, actor.stance(STRUCK, STRIKE, PAW.out, { pose: "sit", lands: "toes" }), { face: STRIKE });
      actor.bat(story, t, 1);
      t += 0.12;
      story.to(glass, { y: BULB + 1.1, duration: 0.24, ease: "power2.out" }, t);
      story.to(glass, { rz: 180, duration: 0.62, ease: "back.inOut(1.5)" }, t + 0.06);
      story.to(glass, { y: BULB + 0.3, duration: 0.34, ease: "bounce.out" }, t + 0.6);
      emit(t + 0.72, "dust", [GLASS[0], 0.1, GLASS[1] + 0.9], 5);
      // Upside down, the full half is the top one again.
      story.set(glass, { rz: 0 }, t + 0.96);
      story.call(() => { sand.run = 0; pour(above, below, 0); }, undefined, t + 0.96);
      story.set(thread, { s: 1 }, t + 0.96);
      flow(t + 0.97, REST, 2.4 * REST);
      t = actor.walk(story, t + 1.1, [BESIDE[0], BESIDE[2]], { face: BESIDE_FACING });
      hold(story, t + 0.4);
    },
  },

  // Broken: the last digit overheats, smokes and throws sparks.
  server: {
    rest: 1.8,
    build(kit) {
      kit.tile(16.6, 6.4);
      code(kit, ERROR_STATUS.server ?? 500);
      kit.part("hot", [DIGIT_X[2], 0, DIGIT_Z], (s) => s.pixels(DIGITS["0"], -1.3, -0.05, 0, 0.52, 1.02, { "#": "red" }, { bevel: 0.07, glow: 0.75 }), { loose: true }).s = 0;
      for (let index = 0; index < 4; index++) kit.part(`smoke${index}`, [DIGIT_X[2], 3.7, DIGIT_Z], (s) => s.ball(0, -0.3, 0, 0.3, "metal2"), { loose: true, flat: true }).s = 0;
      // A toolbox left open beside it.
      kit.part("tools", [3.3, 0, 2.2], (s) => {
        s.box(0, 0, 0, 1.9, 0.8, 1, "red", { bevel: 0.08 });
        s.box(0, 0.8, 0, 1.3, 0.14, 0.2, "night", { bevel: 0.04 });
        s.box(-0.5, 0.94, 0, 0.14, 0.3, 0.14, "night", { bevel: 0.03 });
        s.box(0.5, 0.94, 0, 0.14, 0.3, 0.14, "night", { bevel: 0.03 });
        s.box(0, 1.14, 0, 1.2, 0.14, 0.16, "metal1", { bevel: 0.04 });
        s.box(0, 0.28, 0.51, 0.4, 0.26, 0.04, "yellow", { bevel: 0.02 });
      }).ry = -18;
      return cat(kit);
    },
    play({ story, $, many, cat: actor, emit, jolt }) {
      const [hot, smoke, digit] = [$("hot"), many("smoke", 4), $("digit2")];
      let t = 0.8;
      // It heats up, shakes, and blows.
      story.set(hot, { s: 1 }, t);
      story.fromTo(hot, { sy: 0.02 }, { sy: 1, duration: 1.1, ease: "power1.in" }, t);
      rattle(story, t + 0.6, digit, "x", 0.12, 8);
      rattle(story, t + 0.6, hot, "x", 0.12, 8);
      actor.look(story, t + 0.3, -44, 8, 1.2);
      t += 1.25;
      emit(t, "shard", [DIGIT_X[2] + 0.6, 3.2, DIGIT_Z + 0.6], 10, 1);
      jolt(t, 0.8);
      actor.wow(story, t, 0.8);
      // The cat jumps back.
      actor.hop(story, t + 0.02, [HOME[0] + 1, 0, HOME[2] + 0.6], { face: FACING - 20, height: 1.6, duration: 0.36 });
      smoke.forEach((puff, index) => {
        const at = t + 0.1 + index * 0.4;
        story.fromTo(puff, { x: DIGIT_X[2] + (index % 2 ? 0.5 : -0.4), y: 3.6, s: 0 }, { y: 6.6, x: DIGIT_X[2] + (index % 2 ? 1.1 : -0.9), duration: 1.7, ease: "sine.out" }, at);
        story.to(puff, { s: 1.7, duration: 0.5, ease: "power1.out" }, at);
        story.to(puff, { s: 0, duration: 0.9, ease: "power1.in" }, at + 0.8);
      });
      t += 1.6;
      emit(t, "shard", [DIGIT_X[2] - 0.5, 2.4, DIGIT_Z + 0.6], 5, 0.7);
      story.to(hot, { sy: 0.02, duration: 1.4, ease: "power1.inOut" }, t + 0.4);
      story.set(hot, { s: 0 }, t + 1.85);
      t = actor.walk(story, t + 1.2, [HOME[0], HOME[2]], { face: FACING });
      actor.tilt(story, t + 0.1, 14, 0.8);
      hold(story, t + 1.8);
    },
  },

  // Down for maintenance: a barrier, a cone, and the cat asleep while it lasts.
  unavailable: {
    rest: 0.5,
    build(kit) {
      kit.tile(16.6, 6.4);
      code(kit, ERROR_STATUS.unavailable ?? 503);
      kit.part("barrier", [-3.2, 0, 2.3], (s) => {
        for (const x of [-2.6, 2.6]) {
          s.box(x, 0, 0, 0.3, 1.5, 0.3, "metal2", { bevel: 0.06 });
          s.box(x, 0, 0, 0.3, 0.16, 1.1, "metal3", { bevel: 0.05 });
        }
        for (let band = 0; band < 9; band++) s.box(-2.4 + band * 0.6, 0.86, 0.02, 0.6, 0.5, 0.2, band % 2 ? "night" : "yellow", { bevel: 0.03 });
      });
      kit.part("cone", [2.6, 0, 2.2], (s) => {
        s.box(0, 0, 0, 0.9, 0.12, 0.9, "orange", { bevel: 0.03 });
        s.cyl(0, 0.12, 0, 0.34, 1, "orange", { sides: 14, top: 0.08 });
        s.cyl(0, 0.46, 0, 0.25, 0.2, "white", { sides: 14, top: 0.2 });
      });
      snore(kit);
      return cat(kit, true);
    },
    play(act) {
      snoring(act);
      hold(act.story, 4.4);
    },
  },

  // Offline: the plug falls out of its socket and the router's signal collapses, until the cat pushes it back in.
  network: {
    rest: 2.2,
    build(kit) {
      kit.tile(16.6, 6.4);
      const router = kit.part("router", ROUTER, (s) => {
        s.box(0, 0, 0, 4.2, 1.1, 2.1, "white", { bevel: 0.2 });
        s.box(0, 0.32, 1.05, 3.5, 0.42, 0.04, "night", { bevel: 0.02 });
        for (const x of [-1.6, 1.6]) {
          s.box(x, 1.05, -0.65, 0.46, 0.24, 0.46, "metal2", { bevel: 0.05 });
          s.cyl(x, 1.2, -0.65, 0.13, 2.1, "night", { sides: 8, turn: [0, 0, x < 0 ? 10 : -10] });
        }
      });
      kit.part("on", [0, 0.45, 1.08], (s) => { for (const x of [-1.3, -0.85, -0.4]) s.box(x, 0, 0, 0.26, 0.16, 0.04, "green", { bevel: 0, glow: 1 }); }, { on: router, flat: true });
      kit.part("off", [0, 0.45, 1.08], (s) => s.box(-1.3, 0, 0, 0.26, 0.16, 0.04, "red", { bevel: 0, glow: 1 }), { on: router, flat: true }).s = 0;
      // The signal, and the faint trace of where it should be.
      WAVES.forEach((radius, index) => {
        kit.part(`trace${index}`, SIGNAL, (s) => s.arc(0, 0, 0, radius, 0.16, 44, 136, "h5", { bevel: 0.03 }), { flat: true });
        kit.part(`wave${index}`, SIGNAL, (s) => s.arc(0, 0, 0, radius, 0.5, 40, 140, TONES[index], { bevel: 0.1 }));
      });
      // The power strip, and the router's lead running to it along the ground.
      kit.part("socket", [STRIP.x, 0, STRIP.z], (s) => {
        s.box(0, 0, 0, 2.6, STRIP.height, 1.3, "white", { bevel: 0.1 });
        s.box(0, STRIP.height - 0.03, 0, 1.5, 0.05, 0.9, "paper", { bevel: 0.01 });
        for (const x of [-0.26, 0.26]) s.box(x, STRIP.height + 0.02, 0, 0.14, 0.02, 0.3, "night", { bevel: 0 });
        s.box(0.98, STRIP.height, 0.3, 0.3, 0.08, 0.3, "h2", { bevel: 0.03 });
      });
      const run = STRIP.x - STRIP.lead - (ROUTER[0] + 2.1);
      kit.part("lead", [STRIP.x - STRIP.lead - run / 2, 0, STRIP.z], (s) => s.box(0.11, 0, 0, run + 0.22, 0.14, 0.22, "night", { bevel: 0.06 }));
      // The plug stands in the strip on its two pins; its lead leaves it on the router's side and goes down to the ground.
      kit.part("plug", [STRIP.x, STRIP.height, STRIP.z], (s) => {
        s.box(0, 0, 0, 1, PLUG.height, 0.7, "h2", { bevel: 0.16 });
        for (const x of [-0.26, 0.26]) s.box(x, -0.34, 0, 0.14, 0.36, 0.3, "metal1", { bevel: 0.03 });
        s.box(-STRIP.lead / 2 - 0.2, PLUG.height / 2 - 0.11, 0, STRIP.lead - 0.4, 0.22, 0.22, "night", { bevel: 0.06 });
        s.box(-STRIP.lead, -STRIP.height - PLUG.loose, 0, 0.22, PLUG.height / 2 + 0.11 + STRIP.height + PLUG.loose, 0.22, "night", { bevel: 0.06 });
      });
      return cat(kit, false, WAITING, BESIDE_FACING);
    },
    play({ story, $, many, cat: actor, emit, jolt }) {
      const [waves, plug, on, off] = [many("wave", 3), $("plug"), $("on"), $("off")];
      let t = 0.9;
      // The plug works loose: it jumps half out of the strip and leans there.
      rattle(story, t, plug, "rz", 5, 4);
      t += 0.5;
      story.to(plug, { y: STRIP.height + PLUG.loose, duration: 0.16, ease: "back.out(2.4)" }, t);
      story.to(plug, { rz: -PLUG.lean, duration: 0.34, ease: "bounce.out" }, t + 0.08);
      emit(t + 0.1, "shard", [STRIP.x, STRIP.height + 0.5, STRIP.z + 0.4], 4, 0.5);
      story.set(on, { s: 0 }, t + 0.2).set(off, { s: 1 }, t + 0.2);
      [...waves].reverse().forEach((wave, index) => story.to(wave, { s: 0, duration: 0.3, ease: "back.in(1.8)" }, t + 0.3 + index * 0.22));
      story.to(off, { s: 0, duration: 0.01, yoyo: true, repeat: 5, repeatDelay: 0.3 }, t + 0.6);
      actor.wow(story, t + 0.2, 0.6);
      actor.look(story, t + 0.3, 30, -8, 1.2);
      actor.tilt(story, t + 1.7, 16, 0.7);
      t += 2.8;
      // The cat jumps the lead, goes round the end of the strip to sit behind it, and pushes the plug home with one paw.
      const seat = actor.stance([STRIP.x, STRIP.z - 0.1], PUSHING, PUSH.down, { pose: "sit", lands: "heel" });
      const over: [number, number, number] = [WAITING[0], 0, seat[1]];
      t = actor.hop(story, t, over, { stay: true, height: 1 });
      t = actor.walk(story, t, seat, { face: PUSHING });
      actor.paw(story, t, 1, "R", PUSH);
      const home = t + 0.25;
      story.to(plug, { y: STRIP.height, rz: 0, duration: 0.04, ease: "none" }, home - 0.04);
      jolt(home, 0.4);
      emit(home, "star", [STRIP.x + 1.2, 2.4, STRIP.z + 0.6], 1);
      story.set(off, { s: 0 }, home + 0.02).set(on, { s: 1 }, home + 0.02);
      waves.forEach((wave, index) => story.to(wave, { s: 1, duration: 0.55, ease: "elastic.out(1, 0.5)" }, home + 0.1 + index * 0.2));
      emit(home + 0.7, "star", [SIGNAL[0] + 2.9, SIGNAL[1] + 3, SIGNAL[2]], 1);
      t = actor.bounce(story, home + 0.6, 0.9);
      t = actor.walk(story, t, [over[0], over[2]], { stay: true });
      t = actor.hop(story, t, WAITING, { face: BESIDE_FACING, height: 1 });
      hold(story, t + 1.6);
    },
  },
};

/** The scene of an error page. */
export function errorScene(kind: ErrorKind): Scene {
  return { view: { yaw: 22, pitch: 21, lift: 0.9 }, ...SCENES[kind] };
}
