import { Cat, pawReach } from "../cat";
import { bearing } from "../math";
import { hold, pop, vanish } from "../moves";
import { gem, mark, monitor, QUESTION, STAR } from "../props";
import type { Scene } from "../play";

/*
 * LMArena, blind votes between two answers: two screens write their answer
 * with nobody's name on them, the cat reads both and presses the button of
 * the one it prefers. Only then does each show whose it was, and the rating
 * of the one chosen goes up.
 */

const CAT_SIZE = 0.8;
/** How far forward the cat's leg swings over a button, lifted and pressing: the buttons are as high as its paw then comes down. */
const PRESS = { out: 92, down: 75 };
const BUTTONS = pawReach(PRESS.down, { pose: "sit", lands: "heel", size: CAT_SIZE })[1];
const PAD = { x: -2.35, z: -0.6 };
/** The two buttons, on the pad: the one the cat presses, and the other. */
const BUTTON = { x: -0.15, chosen: -0.36, other: 0.36 };
const CHOSEN: [number, number] = [PAD.x + BUTTON.x, PAD.z + BUTTON.chosen];
const FACING = 90;
const SCREEN = { width: 3, height: 2.2, foot: 1.1 };
/** One screen behind the other, both to the right of the buttons: the cat reads them without turning its face away. */
const SCREENS = [{ x: -0.6, z: -2, ink: "sky", rated: -1 }, { x: 4, z: 0.9, ink: "rose", rated: 1 }] as const;
/** Each answer: how long its lines are. */
const LINES = [2, 1.5, 1.8];
/** How far to the side of its screen a rating stands (on the side `rated` says, where the other screen does not hide it), and how high: before the vote, then for the answer chosen and for the other. */
const RATING = { x: SCREEN.width / 2 + 0.55, height: 3, even: 0.72, won: 1, lost: 0.5 };
/** Where the cat sits at the buttons, its paw over the one it presses, and how far it turns its head from there to read each screen. */
const SEAT: [number, number] = (() => {
  const [aside, , ahead] = pawReach(PRESS.down, { pose: "sit", lands: "heel", size: CAT_SIZE });
  return [CHOSEN[0] - ahead, CHOSEN[1] + aside];
})();
const READS = SCREENS.map(({ x, z }) => bearing(SEAT, [x, z]) - FACING);
const HOME: [number, number, number] = [-5.3, 0, 1.7];

const lmarena: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.7 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.2);
    SCREENS.forEach(({ x, z, ink, rated }, index) => {
      const screen = kit.part(`screen${index}`, [x, 0, z], (s) => {
        monitor(s, SCREEN.width, SCREEN.height, SCREEN.foot);
        s.box(rated * RATING.x, 0, 0, 0.7, 0.16, 0.7, "metal3", { bevel: 0.05 });
      });
      LINES.forEach((length, line) => {
        kit.part(`line${index * LINES.length + line}`, [-1.05, SCREEN.foot + 1.5 - line * 0.42, 0.2], (s) => s.box(length / 2, 0, 0, length, 0.16, 0.03, "paper", { bevel: 0, glow: 0.6 }), { on: screen, flat: true });
      });
      kit.part(`rating${index}`, [rated * RATING.x, 0.16, 0], (s) => s.box(0, 0, 0, 0.4, RATING.height, 0.4, ink, { bevel: 0.06, glow: 0.5 }), { on: screen }).sy = index ? RATING.lost : RATING.won;
      // Over each screen: a question mark while the vote is blind, then whose answer it was.
      kit.part(`ask${index}`, [0, SCREEN.foot + SCREEN.height + 0.3, 0], (s) => mark(s, QUESTION, 0, 0, 0, 0.14, "paper"), { on: screen, flat: true }).s = 0;
      kit.part(`name${index}`, [0, SCREEN.foot + SCREEN.height + 0.25, 0], (s) => gem(s, 0.34, ink), { on: screen, flat: true });
    });
    kit.part("star", [SCREENS[0].x + SCREENS[0].rated * RATING.x, 0.16 + RATING.height + 0.2, SCREENS[0].z], (s) => mark(s, STAR, 0, 0, 0, 0.11, "yellow", 1), { flat: true });

    // The buttons, on a shelf at the height the cat's paw comes down.
    const pad = kit.part("pad", [PAD.x, 0, PAD.z], (s) => {
      s.box(0.2, 0, 0, 0.6, BUTTONS - 0.36, 0.9, "h3", { bevel: 0.08 });
      s.box(0, BUTTONS - 0.36, 0, 1.1, 0.3, 1.6, "h2", { bevel: 0.08 });
    });
    const button = (name: string, z: number, ink: "sky" | "rose") => kit.part(name, [BUTTON.x, BUTTONS - 0.06, z], (s) => s.box(0, 0, 0, 0.42, 0.06, 0.42, ink, { bevel: 0.02, glow: 0.5 }), { on: pad });
    button("yes", BUTTON.chosen, SCREENS[0].ink);
    button("no", BUTTON.other, SCREENS[1].ink);

    const cat = new Cat(kit, HOME, 60, "sit");
    cat.root.s = CAT_SIZE;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [lines, ratings, asks, names, star, yes] = [many("line", SCREENS.length * LINES.length), many("rating", 2), many("ask", 2), many("name", 2), $("star"), $("yes")];
    // A new round: the names go, the answers are wiped, the ratings are level again.
    let t = 0.9;
    vanish(story, t, [star, ...names]);
    story.to(lines, { sx: 0, duration: 0.2, ease: "power2.in" }, t);
    story.to(ratings, { sy: RATING.even, duration: 0.5, ease: "power2.inOut" }, t);
    pop(story, t + 0.25, asks);
    t += 0.9;

    // The cat sits at the buttons and reads each answer as it is written.
    t = cat.walk(story, t, SEAT, { face: FACING });
    READS.forEach((yaw, index) => {
      cat.gaze(story, t, yaw, 14, 0.3);
      LINES.forEach((_, line) => story.to(lines[index * LINES.length + line], { sx: 1, duration: 0.3, ease: "power1.out" }, t + 0.2 + line * 0.24));
      t += 1.15;
    });
    t = cat.tilt(story, t, 14, 0.5);
    cat.gaze(story, t, READS[0], 14, 0.25);
    t += 0.3;

    // Its vote: the button gives under its paw, and only then is each answer signed.
    const end = cat.paw(story, t, 1, "R", PRESS);
    const voted = t + 0.25;
    story.to(yes, { sy: 0.5, duration: 0.08, yoyo: true, repeat: 1, ease: "power1.out" }, voted);
    emit(voted, "heart", [CHOSEN[0], BUTTONS + 0.5, CHOSEN[1]], 3, 0.6);
    vanish(story, voted + 0.1, asks);
    pop(story, voted + 0.3, names);
    story.to(ratings[0], { sy: RATING.won, duration: 0.6, ease: "back.out(1.8)" }, voted + 0.4);
    story.to(ratings[1], { sy: RATING.lost, duration: 0.6, ease: "power2.inOut" }, voted + 0.4);
    pop(story, voted + 0.9, star);
    emit(voted + 0.9, "star", [SCREENS[0].x + SCREENS[0].rated * RATING.x, 4.4, SCREENS[0].z + 0.4], 1);
    t = end + 0.3;
    cat.wow(story, t, 0.6);
    t = cat.look(story, t, READS[0], 16, 0.6);
    t = cat.bounce(story, t, 0.8);
    t = cat.walk(story, t + 0.2, [HOME[0], HOME[2]], { face: 60 });
    cat.nod(story, t + 0.1, 2);
    hold(story, t + 1.8);
  },
};

export default lmarena;
