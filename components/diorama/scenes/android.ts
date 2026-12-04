import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { CHECK, grasp, mark, PALM, robot } from "../props";
import type { Scene } from "../play";

/*
 * Android Bench, long tasks on real Android apps: a phone on which an app is
 * built tile by tile under a robot's hand. It stands beside the screen, lays
 * its hand on the build button and presses it once for every tile; the bar
 * fills, the build passes, and it turns round to celebrate.
 */

const PHONE = { x: 3.2, z: -0.9, rise: 0.4, width: 3.3, height: 5.6, lean: -9 };
const APPS = [[0, 0, "yellow"], [1, 0, "rose"], [2, 0, "sky"], [0, 1, "white"], [1, 1, "h1"], [2, 1, "orange"]] as const;
/** The progress bar: where it starts on the screen, and how long it is when full. */
const BAR = { x: -0.65, y: 0.98, full: 1.9 };
/** How far the screen and what is drawn on it stand off the middle of the phone. */
const GLASS = 0.23;
const RAISED = 0.07;
/** How far forward the robot's arm swings to lay its hand on the screen. */
const REACH = 96;
/** The way the robot faces: at rest, with its hand just off the screen, and with its hand on it. */
const TURNS = { rest: 38, ready: 84, on: 90 };
const [HAND_ASIDE, HAND_UP, HAND_AHEAD] = grasp(REACH);
const LEAN = (PHONE.lean * Math.PI) / 180;
/** The build button, on the screen: across from its middle, and as high as the hand that presses it. */
const BUTTON = { x: -1.1, y: (HAND_UP - PHONE.rise + (GLASS + RAISED) * Math.sin(LEAN)) / Math.cos(LEAN), size: 0.5 };
/** The robot stands beside the screen, so that the side of its far hand lies on the button when it faces along it. */
const BOT: [number, number, number] = [
  PHONE.x + BUTTON.x + BUTTON.size / 4 - HAND_AHEAD,
  0,
  PHONE.z + BUTTON.y * Math.sin(LEAN) + (GLASS + RAISED) * Math.cos(LEAN) + HAND_ASIDE + PALM,
];
const HOME: [number, number, number] = [-4.8, 0, 1.5];

const android: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.7 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.2);
    const { width, height } = PHONE;
    // The dock is narrow enough to stay clear of the robot's hand, which hangs beside it at rest.
    kit.part("dock", [PHONE.x, 0, PHONE.z], (s) => {
      s.box(0, 0, 0, 2, PHONE.rise, 1.8, "h3", { bevel: 0.1 });
      s.box(0, PHONE.rise, -0.5, 1.6, 0.5, 0.5, "h2", { bevel: 0.08 });
    });
    const phone = kit.part("phone", [PHONE.x, PHONE.rise, PHONE.z], (s) => {
      s.plate(0, 0, 0, width, 0.44, height, 0.42, "night", { turn: [90, 0, 0], bevel: 0.1 });
    });
    phone.rx = PHONE.lean;
    // The screen is drawn on a frame of its own, upright against the phone.
    const screen = kit.part("screen", [0, 0, GLASS], (s) => {
      s.box(0, height / 2 - (height - 0.5) / 2 + 0.03, 0, width - 0.4, height - 0.5, 0.03, "h5", { bevel: 0 });
      s.box(0, height - 0.72, 0.02, 0.9, 0.16, 0.03, "night", { bevel: 0 });
      s.box(BAR.x + BAR.full / 2, BAR.y - 0.08, 0.02, BAR.full + 0.16, 0.36, 0.02, "night", { bevel: 0 });
      // The build button: a key with a mark to press.
      s.box(BUTTON.x, BUTTON.y - BUTTON.size / 2, 0.02, BUTTON.size, BUTTON.size, RAISED - 0.02, "white", { bevel: 0.05, glow: 0.5 });
      s.box(BUTTON.x, BUTTON.y - 0.1, RAISED, 0.2, 0.2, 0.02, "h2", { bevel: 0, turn: [0, 0, 45] });
    }, { on: phone, flat: true });
    APPS.forEach(([column, row, ink], index) => {
      kit.part(`app${index}`, [-0.92 + column * 0.92, height - 1.75 - row * 0.95, 0.03], (s) => {
        s.box(0, -0.34, 0, 0.7, 0.7, 0.07, ink, { bevel: 0.06, glow: 0.6 });
        s.box(0, -0.1, 0.05, 0.3, 0.22, 0.03, "night", { bevel: 0 });
      }, { on: screen, flat: true });
    });
    kit.part("bar", [BAR.x, BAR.y, 0.04], (s) => s.box(0.5, 0, 0, 1, 0.2, 0.03, "green", { bevel: 0, glow: 1 }), { on: screen, flat: true }).sx = BAR.full;
    kit.part("tick", [0, 1.75, 0.06], (s) => mark(s, CHECK, 0, 0, 0, 0.15, "green", 0.9), { on: screen, flat: true });

    const bot = robot(kit, "bot", BOT, { body: "h2", trim: "white" });
    bot.root.ry = TURNS.rest;
    kit.tick = (time) => {
      bot.light.s = Math.sin(time * 5) > 0 ? 1 : 0.6;
      bot.head.drz = Math.sin(time * 1.3) * 3;
    };

    const cat = new Cat(kit, HOME, 60, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [apps, bar, tick, hand, other, head, bot] = [many("app", APPS.length), $("bar"), $("tick"), $("bot.armR"), $("bot.armL"), $("bot.head"), $("bot")];
    let t = 0.8;
    vanish(story, t, tick);
    vanish(story, t + 0.05, apps, 0.2);
    story.to(bar, { sx: 0, duration: 0.3, ease: "power2.in" }, t);
    t += 0.8;

    // The robot turns to the screen and brings its hand over the button.
    story.to(bot, { ry: TURNS.ready, duration: 0.34, ease: "power2.inOut" }, t);
    story.to(hand, { rx: -REACH, duration: 0.3, ease: "back.out(1.6)" }, t + 0.08);
    story.to(head, { ry: 24, duration: 0.24 }, t + 0.1);
    cat.look(story, t, 26, 22, 3.2);
    t += 0.5;
    // A press for every tile: its body turns the last few degrees and its hand meets the glass.
    apps.forEach((app, index) => {
      const at = t + index * 0.34;
      story.to(bot, { ry: TURNS.on, duration: 0.07, yoyo: true, repeat: 1, ease: "power1.inOut" }, at);
      pop(story, at + 0.07, app, 1, 0.3);
      story.to(bar, { sx: (BAR.full * (index + 1)) / APPS.length, duration: 0.3, ease: "power2.out" }, at + 0.07);
    });
    t += APPS.length * 0.34 + 0.2;

    // Passed: it turns back to the visitor, arms up.
    pop(story, t, tick, 1, 0.36);
    story.to(bot, { ry: TURNS.rest, duration: 0.3, ease: "back.out(1.4)" }, t);
    story.to([hand, other], { rx: -165, duration: 0.24, ease: "back.out(2.5)" }, t + 0.1);
    story.to(head, { ry: 0, duration: 0.2 }, t);
    story.to(bot, { y: 0.55, duration: 0.16, ease: "power2.out", yoyo: true, repeat: 3 }, t + 0.3);
    emit(t + 0.1, "confetti", [PHONE.x - 0.5, 5.4, PHONE.z + 1], 14, 0.8);
    emit(t + 0.2, "star", [PHONE.x + 2, 5.6, PHONE.z], 1);
    cat.bounce(story, t + 0.15, 0.9);
    t += 1.5;
    story.to([hand, other], { rx: 0, duration: 0.4, ease: "power2.inOut" }, t);
    cat.nod(story, t + 0.1, 2);
    hold(story, t + 1.9);
  },
};

export default android;
