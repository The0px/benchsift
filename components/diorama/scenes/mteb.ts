import type { Timeline } from "../anim";
import { Cat } from "../cat";
import { bearing } from "../math";
import { hold, pop, vanish } from "../moves";
import type { Node } from "../node";
import { book, CHECK, mark } from "../props";
import type { Scene } from "../play";

/*
 * MTEB, the embedding benchmark: texts turned into points, where what means
 * the same ends up together. The points lie on the shelf in the order they
 * were read, each flies to its own kind, and the cat goes to see how they
 * fell.
 */

const KINDS = [{ x: 0.6, z: -1.9, ink: "sky" }, { x: 3.4, z: -0.9, ink: "rose" }, { x: 5.3, z: 0.9, ink: "yellow" }] as const;
/** The kind of each point, in the order they lie on the shelf. */
const ORDER = [0, 1, 2, 1, 0, 2, 2, 0, 1];
/** Low and in front, so that it hides nothing of where the points land. */
const SHELF = { x: 0.2, z: 2.1, width: 6.2, depth: 0.9, height: 0.45 };
const PLATE = { radius: 1.05, height: 0.12 };
const BALL = 0.3;
/** Where a point lies on the shelf. */
const mixed = (index: number): [number, number, number] => [SHELF.x - 1.8 + index * 0.56, SHELF.height, SHELF.z];
/** Where it lands among its kind: three of each, round the middle of their plate. */
const sorted = (index: number): [number, number, number] => {
  const kind = KINDS[ORDER[index]];
  const nth = ORDER.slice(0, index).filter((other) => other === ORDER[index]).length;
  const turn = ((nth * 120 + 90) * Math.PI) / 180;
  return [kind.x + Math.cos(turn) * 0.46, PLATE.height, kind.z + Math.sin(turn) * 0.46];
};
/** Seconds a point is in the air, and from one leaving to the next. */
const FLIGHT = 0.55;
const EVERY = 0.3;
const HOME: [number, number, number] = [-5.4, 0, -0.3];
const FACING = 90;
/** How far the cat turns its head from where it sits: to the shelf, and to the plates. */
const LOOKS = { shelf: bearing([HOME[0], HOME[2]], [SHELF.x, SHELF.z]) - FACING, plates: bearing([HOME[0], HOME[2]], [KINDS[1].x, KINDS[1].z]) - FACING };
/** Where the cat goes to look at the nearest kind, short of its plate. */
const NEAR: [number, number] = [KINDS[0].x - 3, KINDS[0].z];

/** A point flies to a place over everything that stands in the scene, and gives a little when it lands. */
function fly(story: Timeline, at: number, ball: Node, [x, y, z]: readonly [number, number, number], peak: number): void {
  story.to(ball, { x, z, duration: FLIGHT, ease: "power1.inOut" }, at);
  story.to(ball, { y: peak, duration: FLIGHT / 2, ease: "power2.out" }, at);
  story.to(ball, { y, duration: FLIGHT / 2, ease: "power2.in" }, at + FLIGHT / 2);
  story.to(ball, { sy: 0.8, duration: 0.07, yoyo: true, repeat: 1, ease: "power1.out" }, at + FLIGHT);
}

const mteb: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.6 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.2);
    // The shelf the texts are read from, their pile at one end.
    kit.part("shelf", [SHELF.x, 0, SHELF.z], (s) => {
      for (const x of [-1, 1]) s.box(x * (SHELF.width / 2 - 0.4), 0, 0, 0.3, SHELF.height - 0.2, SHELF.depth - 0.2, "wood2", { bevel: 0.04 });
      s.box(0, SHELF.height - 0.2, 0, SHELF.width, 0.2, SHELF.depth, "wood1", { bevel: 0.06 });
      s.within(-SHELF.width / 2 + 0.5, SHELF.height, 0, [0, 8, 0], () => book(s, 0.8, 0.7, 0.2, "h2"));
      s.within(-SHELF.width / 2 + 0.5, SHELF.height + 0.2, 0, [0, -10, 0], () => book(s, 0.72, 0.64, 0.18, "h1"));
    });
    KINDS.forEach(({ x, z, ink }, index) => {
      kit.part(`kind${index}`, [x, 0, z], (s) => {
        s.cyl(0, 0, 0, PLATE.radius, PLATE.height, "h3", { sides: 28 });
        s.cyl(0, PLATE.height, 0, 0.16, 0.02, ink, { sides: 12, glow: 0.8 });
      });
    });
    ORDER.forEach((kind, index) => {
      kit.part(`point${index}`, sorted(index), (s) => s.ball(0, 0, 0, BALL, KINDS[kind].ink, { glow: 0.25 }));
    });
    kit.part("tick", [3.2, 3.3, -1.3], (s) => mark(s, CHECK, 0, 0, 0, 0.17, "green"), { flat: true });

    const cat = new Cat(kit, HOME, FACING, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [points, tick] = [many("point", ORDER.length), $("tick")];
    // Read again: every point goes back to the shelf, in the order of the texts.
    let t = 0.9;
    vanish(story, t, tick);
    points.forEach((point, index) => fly(story, t + index * 0.05, point, mixed(index), 2.6));
    cat.gaze(story, t, LOOKS.shelf, -4, 0.4);
    t += (ORDER.length - 1) * 0.05 + FLIGHT + 0.6;

    // Each leaves in turn for its own kind, and the cat's head goes from the shelf to the plates.
    cat.gaze(story, t, LOOKS.plates, 4, (ORDER.length - 1) * EVERY + FLIGHT, "sine.inOut");
    points.forEach((point, index) => fly(story, t + index * EVERY, point, sorted(index), 2.3));
    t += (ORDER.length - 1) * EVERY + FLIGHT + 0.2;
    pop(story, t, tick);
    emit(t, "star", [4, 3.9, -1], 1);
    cat.wow(story, t, 0.6);
    t = cat.look(story, t, LOOKS.plates, 4, 0.5);

    // It goes to see the nearest kind, and is pleased.
    t = cat.walk(story, t, NEAR, { face: FACING });
    t = cat.look(story, t, 0, -12, 0.8);
    t = cat.bounce(story, t, 0.8);
    t = cat.walk(story, t + 0.2, [HOME[0], HOME[2]], { face: FACING });
    cat.nod(story, t + 0.1, 2);
    hold(story, t + 1.8);
  },
};

export default mteb;
