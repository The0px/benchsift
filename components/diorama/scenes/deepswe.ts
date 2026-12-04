import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import type { Scene } from "../play";

/*
 * DeepSWE, Datacurve's long software tasks: a flight of steps with a commit on
 * each, joined like a branch. The cat climbs it one commit at a time, and the
 * flag goes up when it reaches the top.
 */

const STEPS = [{ x: -2.7, height: 0.9 }, { x: -0.3, height: 1.8 }, { x: 2.1, height: 2.7 }, { x: 4.5, height: 3.6 }] as const;
const WIDTH = 2.4;
const DEPTH = 3;
const Z = -0.7;
const FRONT = Z + DEPTH / 2 + 0.06;
const NODES = STEPS.map(({ x, height }) => [x, height - 0.5] as const);
const POLE = { x: STEPS[3].x + 0.7, height: 3.2 };
const CLOTH = { down: 0.5, up: 2.3 };
const seat = (index: number): [number, number, number] => [STEPS[index].x - (index === 3 ? 0.35 : 0), STEPS[index].height, Z + 0.1];
/** The foot of the flight, in line with where the cat stands on each step: it climbs straight up, and its paws stay clear of the first step until it jumps. */
const HOME: [number, number, number] = [-5.5, 0, Z + 0.1];

const deepswe: Scene = {
  view: { yaw: 24, pitch: 22, lift: 1 },
  rest: 2,

  build(kit) {
    kit.tile(13.6, 7.2);
    STEPS.forEach(({ x, height }, index) => {
      kit.part(`step${index}`, [x, 0, Z], (s) => {
        s.box(0, 0, 0, WIDTH, height, DEPTH, (["h1", "h2", "h3", "h4"] as const)[index], { bevel: 0.1 });
        s.box(0, height - 0.5 - 0.24, DEPTH / 2 + 0.02, 0.48, 0.48, 0.06, "night", { bevel: 0.03 });
      });
    });
    // The branch: a dim line from each commit to the next, and the lit one over it.
    NODES.slice(0, -1).forEach(([x, y], index) => {
      const [nx, ny] = NODES[index + 1];
      const [length, angle] = [Math.hypot(nx - x, ny - y), (Math.atan2(ny - y, nx - x) * 180) / Math.PI];
      const wire = kit.part(`wire${index}`, [x, y, FRONT], (s) => s.box(length / 2, -0.05, 0, length, 0.1, 0.04, "night", { bevel: 0 }), { flat: true });
      const edge = kit.part(`edge${index}`, [x, y, FRONT + 0.03], (s) => s.box(0.5, -0.07, 0, 1, 0.14, 0.05, "green", { bevel: 0, glow: 1 }), { flat: true });
      wire.rz = edge.rz = angle;
      edge.sx = length;
    });
    NODES.forEach(([x, y], index) => {
      kit.part(`commit${index}`, [x, y, FRONT + 0.05], (s) => {
        s.cyl(0, -0.03, 0, 0.26, 0.12, "green", { sides: 14, turn: [90, 0, 0], glow: 1 });
        s.cyl(0, 0.02, 0.07, 0.11, 0.04, "white", { sides: 10, turn: [90, 0, 0], glow: 1 });
      }, { flat: true });
    });
    const pole = kit.part("pole", [POLE.x, STEPS[3].height, Z - 0.8], (s) => {
      s.cyl(0, 0, 0, 0.09, POLE.height, "metal1", { sides: 8 });
      s.ball(0, POLE.height - 0.05, 0, 0.16, "yellow");
    });
    let cloth = kit.part("cloth", [0.08, CLOTH.up, 0], null, { on: pole });
    for (let index = 0; index < 4; index++) {
      cloth = kit.part(`fold${index}`, [index ? 0.4 : 0, 0, 0], (s) => s.box(0.2, 0, 0, 0.42, 0.9, 0.06, index % 2 ? "forest" : "green", { bevel: 0.02 }), { on: cloth });
    }
    kit.tick = (time) => {
      for (let index = 0; index < 4; index++) kit.$(`fold${index}`).ry = Math.sin(time * 4.4 - index * 1.1) * (8 + index * 5);
    };

    const cat = new Cat(kit, seat(3), 20, "sit");
    cat.root.s = 0.74;
    return cat;
  },

  play({ story, $, many, cat, emit, jolt }) {
    const [commits, edges, cloth] = [many("commit", 4), many("edge", 3), $("cloth")];
    // Back to the start: the flag comes down, the branch goes dark, the cat jumps down.
    let t = 0.9;
    story.to(cloth, { y: CLOTH.down, duration: 0.6, ease: "power2.inOut" }, t);
    vanish(story, t + 0.2, commits);
    story.to(edges, { sx: 0, duration: 0.3, ease: "power2.in" }, t + 0.2);
    t += 0.7;
    t = cat.hop(story, t, seat(1), { stay: true, height: 1.4 });
    t = cat.hop(story, t, HOME, { face: 70, height: 1.2 });
    t = cat.look(story, t + 0.3, 20, 30, 0.8);

    // Up, one commit at a time.
    STEPS.forEach((_, index) => {
      t = cat.hop(story, t, seat(index), { stay: index < 3, face: index === 3 ? 20 : undefined, height: 1.7, duration: 0.42 });
      const landed = cat.landing;
      pop(story, landed, commits[index], 1, 0.3);
      jolt(landed, 0.25);
      if (index < 3) {
        const length = Math.hypot(NODES[index + 1][0] - NODES[index][0], NODES[index + 1][1] - NODES[index][1]);
        story.to(edges[index], { sx: length, duration: 0.3, ease: "power2.out" }, landed + 0.1);
      }
    });

    // Done: the flag goes up.
    story.to(cloth, { y: CLOTH.up, duration: 0.7, ease: "back.out(1.6)" }, t - 0.2);
    emit(t + 0.2, "confetti", [STEPS[3].x - 1.4, STEPS[3].height + 3.2, Z + 1], 16, 0.9);
    emit(t + 0.3, "star", [STEPS[3].x - 2.2, STEPS[3].height + 4.4, Z], 1);
    t = cat.bounce(story, t + 0.25, 0.9);
    cat.nod(story, t, 2);
    hold(story, t + 2.2);
  },
};

export default deepswe;
