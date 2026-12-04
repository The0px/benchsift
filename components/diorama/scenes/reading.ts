import { Cat } from "../cat";
import { hold } from "../moves";
import { book } from "../props";
import type { Scene } from "../play";

/*
 * The pages to read at leisure (privacy, legal notice, accessibility): the cat
 * asleep on a pile of books, beside a mug that steams and a book left open.
 */

const PILE = { x: 0.6, z: -0.3 };
const MUG = { x: 3.6, z: 1 };
const Z_FROM: [number, number, number] = [PILE.x + 1.3, 3.5, PILE.z];

const reading: Scene = {
  view: { yaw: 24, pitch: 22, lift: 1.2 },
  rest: 0.6,

  build(kit) {
    kit.tile(10.6, 6.4);
    kit.part("pile", [PILE.x, 0, PILE.z], (s) => {
      s.within(0, 0, 0, [0, 6, 0], () => book(s, 4.6, 3.2, 0.62, "h2"));
      s.within(0.1, 0.62, 0, [0, -5, 0], () => book(s, 4.2, 2.9, 0.5, "rose"));
      s.within(-0.1, 1.12, 0.05, [0, 3, 0], () => book(s, 4.4, 3, 0.56, "yellow"));
    });
    // A book left open on the ground.
    kit.part("open", [-3.4, 0, 1.6], (s) => {
      s.box(0, 0, 0, 2.5, 0.1, 1.7, "h1", { bevel: 0.03 });
      for (const side of [-1, 1]) {
        s.within(side * 0.6, 0.12, 0, [0, 0, side * -9], () => {
          s.box(0, 0, 0, 1.15, 0.12, 1.5, "white", { bevel: 0.03 });
          for (let line = 0; line < 4; line++) s.box(0, 0.12, -0.45 + line * 0.3, 0.8, 0.02, 0.08, "metal2", { bevel: 0 });
        });
      }
    }).ry = 24;
    kit.part("mug", [MUG.x, 0, MUG.z], (s) => {
      s.cyl(0, 0, 0, 0.55, 1.05, "white", { sides: 20, top: 0.62 });
      s.cyl(0, 1.02, 0, 0.5, 0.05, "wood2", { sides: 20 });
      s.arc(0.62, 0.52, 0, 0.3, 0.12, -90, 90, "white", { steps: 6 });
      s.box(0, 0.42, 0.57, 0.3, 0.26, 0.05, "h2", { bevel: 0 });
    });
    for (let index = 0; index < 3; index++) kit.part(`steam${index}`, [MUG.x, 1.3, MUG.z], (s) => s.ball(0, -0.2, 0, 0.2, "paper"), { loose: true, flat: true }).s = 0;
    for (let index = 0; index < 2; index++) {
      kit.part(`z${index}`, Z_FROM, (s) => s.pixels(["###", "..#", ".#.", "#..", "###"], -0.24, 0, 0, 0.16, 0.14, { "#": "h1" }, { glow: 0.7 }), { loose: true, flat: true }).s = 0;
    }

    const cat = new Cat(kit, [PILE.x - 0.1, 1.68, PILE.z + 0.1], 62, "sleep");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, many }) {
    const [steam, zs] = [many("steam", 3), many("z", 2)];
    steam.forEach((puff, index) => {
      const at = 0.2 + index * 1.4;
      story.fromTo(puff, { y: 1.3, x: MUG.x, s: 0 }, { y: 3.4, x: MUG.x + (index % 2 ? 0.4 : -0.3), duration: 2.2, ease: "sine.out" }, at);
      story.to(puff, { s: 1.5, duration: 0.7, ease: "power1.out" }, at);
      story.to(puff, { s: 0, duration: 1.2, ease: "power1.in" }, at + 1);
    });
    zs.forEach((letter, index) => {
      const at = 0.9 + index * 1.7;
      story.fromTo(letter, { x: Z_FROM[0], y: Z_FROM[1], rz: 0, s: 0 }, { x: Z_FROM[0] + 1.2 + index * 0.3, y: Z_FROM[1] + 2.1, rz: -14, duration: 2.3, ease: "sine.out" }, at);
      story.to(letter, { s: 0.8 + index * 0.35, duration: 0.5, ease: "back.out(2)" }, at);
      story.to(letter, { s: 0, duration: 0.6, ease: "power1.in" }, at + 1.7);
    });
    hold(story, 5);
  },
};

export default reading;
