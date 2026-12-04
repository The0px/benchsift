import { Cat, PAW } from "../cat";
import { hold, hopUp } from "../moves";
import { gem } from "../props";
import type { Scene } from "../play";

/*
 * The model directory: a sieve, as in the site's name. The cat knocks on one
 * of its legs, it shakes, the grains fall through into the tray and the gems
 * stay on top.
 */

const SIEVE = { x: 1.6, z: -0.4, height: 3, width: 5, depth: 3.6 };
const GEMS = [{ x: -1.3, z: 0.3, ink: "rose" }, { x: 0.2, z: -0.5, ink: "yellow" }, { x: 1.4, z: 0.5, ink: "sky" }] as const;
const GRAINS = [[-1.6, -0.9], [-0.6, 0.9], [0.5, 0.2], [1.5, -0.8], [0.9, 1], [-1.1, 0.1], [0, -1.1], [1.8, 0.1]] as const;
/** Where its four legs stand under its corners, the one the cat knocks on last; and half their width. */
const LEGS = [[1, -1], [-1, -1], [1, 1], [-1, 1]].map(([x, z]) => [SIEVE.x + x * (SIEVE.width / 2 - 0.2), SIEVE.z + z * (SIEVE.depth / 2 - 0.2)] as const);
const [KNOCKED] = LEGS.slice(-1);
const LEG = 0.11;
const HOME: [number, number, number] = [-4.3, 0, 1.3];

const catalog: Scene = {
  view: { yaw: 24, pitch: 22 },
  rest: 2.4,

  build(kit) {
    kit.tile(13.4, 7.2);

    // The tray under the sieve, with what has already fallen.
    kit.part("tray", [SIEVE.x, 0, SIEVE.z], (s) => {
      s.box(0, 0, 0, SIEVE.width - 0.4, 0.2, SIEVE.depth - 0.4, "h2", { bevel: 0.06 });
      s.box(0, 0.2, -(SIEVE.depth - 0.4) / 2 + 0.1, SIEVE.width - 0.4, 0.42, 0.2, "h1", { bevel: 0.05 });
      s.box(0, 0.2, (SIEVE.depth - 0.4) / 2 - 0.1, SIEVE.width - 0.4, 0.42, 0.2, "h1", { bevel: 0.05 });
      s.box(-(SIEVE.width - 0.4) / 2 + 0.1, 0.2, 0, 0.2, 0.42, SIEVE.depth - 0.8, "h1", { bevel: 0.05 });
      s.box((SIEVE.width - 0.4) / 2 - 0.1, 0.2, 0, 0.2, 0.42, SIEVE.depth - 0.8, "h1", { bevel: 0.05 });
      const pile = [[-0.9, 0.2, 0.34], [-0.3, -0.4, 0.3], [0.4, 0.3, 0.38], [0.9, -0.2, 0.3], [0.1, 0, 0.5], [-0.5, 0.5, 0.26], [1.2, 0.5, 0.24], [-1.3, -0.5, 0.24]];
      for (const [x, z, size] of pile) s.box(x, 0.2, z, size, size, size, "paper", { bevel: 0.05, turn: [0, x * 70, 0] });
    });

    // The sieve: a wooden frame on four legs, a mesh across it.
    const legs = LEGS.map(([x, z], index) => kit.part(`leg${index}`, [x, 0, z], (s) => s.box(0, 0, 0, LEG * 2, SIEVE.height, LEG * 2, "metal2", { bevel: 0.05 })));
    const sieve = kit.part("sieve", [SIEVE.x, SIEVE.height, SIEVE.z], (s) => {
      const [w, d] = [SIEVE.width, SIEVE.depth];
      s.box(0, 0, -d / 2 + 0.15, w, 0.6, 0.3, "wood1", { bevel: 0.07 });
      s.box(0, 0, d / 2 - 0.15, w, 0.6, 0.3, "wood1", { bevel: 0.07 });
      s.box(-w / 2 + 0.15, 0, 0, 0.3, 0.6, d - 0.6, "wood2", { bevel: 0.07 });
      s.box(w / 2 - 0.15, 0, 0, 0.3, 0.6, d - 0.6, "wood2", { bevel: 0.07 });
      for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 0.5) s.box(x, 0.08, 0, 0.07, 0.07, d - 0.6, "metal3", { bevel: 0 });
      for (let z = -d / 2 + 0.6; z < d / 2 - 0.3; z += 0.5) s.box(0, 0.1, z, w - 0.6, 0.07, 0.07, "metal3", { bevel: 0 });
    });
    GEMS.forEach(({ x, z, ink }, index) => {
      const stone = kit.part(`gem${index}`, [x, 0.2, z], (s) => gem(s, 0.62, ink), { on: sieve });
      stone.ry = index * 40;
    });
    GRAINS.forEach(([x, z], index) => {
      kit.part(`grain${index}`, [SIEVE.x + x, 0.5, SIEVE.z + z], (s) => s.box(0, 0, 0, 0.3, 0.3, 0.3, "paper", { bevel: 0.05, turn: [0, index * 50, 0] }), { loose: true }).s = 0;
    });

    // The legs lean with the frame they carry.
    kit.tick = () => {
      const lean = (-Math.asin((sieve.x - SIEVE.x) / SIEVE.height) * 180) / Math.PI;
      for (const leg of legs) leg.rz = lean;
    };

    const cat = new Cat(kit, HOME, 62, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [sieve, gems, grains] = [$("sieve"), many("gem", GEMS.length), many("grain", GRAINS.length)];
    let t = 0.8;
    // Sitting, its head stays clear of the frame that shakes over the leg.
    t = cat.walk(story, t, cat.stance([KNOCKED[0] - LEG, KNOCKED[1]], 90, PAW.out, { pose: "sit", lands: "toes" }), { face: 90 });
    cat.bat(story, t, 3);

    // Every knock sends the frame away from the paw, and it has swung back to where it stood when the next one lands:
    // the leg is there to be hit each time. After the last one it shakes on, and settles.
    const knocks = cat.contacts.map((knock) => knock.at);
    const beat = (knocks[1] - knocks[0]) / 4;
    /** The frame goes to each of `sides` in turn from `at`, a `beat` apiece: the time it gets to the last. */
    const swing = (at: number, sides: readonly number[]) => {
      sides.forEach((side, index) => story.to(sieve, { x: SIEVE.x + side, duration: beat, ease: "sine.inOut" }, at + index * beat));
      return at + sides.length * beat;
    };
    for (const at of knocks.slice(0, -1)) swing(at, [0.28, -0.2, 0.1, 0]);
    story.to(sieve, { x: SIEVE.x, duration: 0.5, ease: "elastic.out(1.3, 0.3)" }, swing(knocks[knocks.length - 1], [0.28, -0.28, 0.24, -0.2, 0.14, -0.08]));
    // The grains go through, the gems dance on the mesh.
    [t] = knocks;
    grains.forEach((grain, index) => {
      const at = t + 0.05 + index * 0.1;
      story.set(grain, { s: 1, y: SIEVE.height - 0.2 }, at);
      story.to(grain, { y: 0.45, duration: 0.42, ease: "power2.in" }, at);
      story.to(grain, { ry: `+=${200 + index * 30}`, duration: 0.42, ease: "none" }, at);
      story.to(grain, { s: 0, duration: 0.18, ease: "power1.in" }, at + 0.44);
    });
    gems.forEach((stone, index) => {
      hopUp(story, t + 0.1 + index * 0.16, stone, 0.9);
      hopUp(story, t + 0.75 + index * 0.12, stone, 0.5);
      story.to(stone, { ry: "+=360", duration: 1.3, ease: "power2.out" }, t + 0.1 + index * 0.16);
      emit(t + 1.5 + index * 0.18, "star", [SIEVE.x + GEMS[index].x + 0.5, SIEVE.height + 2.2 + (index % 2) * 0.5, SIEVE.z + GEMS[index].z], 1);
    });
    t += 1.7;
    cat.wow(story, t - 0.5, 0.7);

    t = cat.walk(story, t + 0.4, [HOME[0], HOME[2]], { face: 62 });
    cat.nod(story, t + 0.1, 2);
    hold(story, t + 1.4);
  },
};

export default catalog;
