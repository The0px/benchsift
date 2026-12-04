import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { CHECK, grasp, mark, monitor, robot } from "../props";
import type { Scene } from "../play";

/*
 * The coding agents: a robot at its keyboard, typing while its lines come up
 * on the big screen behind it; the last one passes, and it throws its arms up.
 */

const SCREEN = { x: 1.9, z: -1.9, foot: 1 };
const LINES = [{ width: 2.6, ink: "h1" }, { width: 3.5, ink: "white" }, { width: 1.9, ink: "white" }, { width: 3.1, ink: "h1" }, { width: 2.3, ink: "green" }] as const;
const BOT: [number, number, number] = [2.2, 0, 0.5];
/** How far forward the robot's arms swing over the keys: lifted, where they stay between two lines, and typing. */
const TYPING = { up: 76, down: 66 };
/** The keyboard: how it slopes towards the viewer, how thick it is to the top of its keys, and its rows from the one nearest the robot. */
const KEYS = { slope: 18, thick: 0.21, rows: [-0.26, 0, 0.26] };
/** The desk under it: as high, and as far before the robot, as puts the first row under its hands when they come down. */
const DESK = (() => {
  const [, up, ahead] = grasp(TYPING.down, -1);
  const [sin, cos] = [Math.sin((KEYS.slope * Math.PI) / 180), Math.cos((KEYS.slope * Math.PI) / 180)];
  return { height: up - KEYS.thick * cos + KEYS.rows[0] * sin, ahead: ahead - KEYS.thick * sin - KEYS.rows[0] * cos };
})();
const HOME: [number, number, number] = [-4.5, 0, 1.4];

const agents: Scene = {
  view: { yaw: 24, pitch: 22 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.4, 7.2);
    const screen = kit.part("screen", [SCREEN.x, 0, SCREEN.z], (s) => {
      monitor(s, 5.6, 3.5, SCREEN.foot);
      s.box(0, SCREEN.foot + 3.02, 0.18, 5.24, 0.28, 0.04, "metal3", { bevel: 0 });
      for (const [dot, ink] of (["red", "yellow", "green"] as const).entries()) s.box(-2.3 + dot * 0.3, SCREEN.foot + 3.08, 0.2, 0.16, 0.16, 0.03, ink, { bevel: 0, glow: 0.8 });
      LINES.forEach((_, row) => s.box(-2.3, SCREEN.foot + 2.52 - row * 0.46, 0.18, 0.16, 0.2, 0.04, "violet", { bevel: 0, glow: 0.8 }));
    });
    LINES.forEach(({ width, ink }, row) => {
      const line = kit.part(`line${row}`, [-2, SCREEN.foot + 2.52 - row * 0.46, 0.18], (s) => s.box(0.5, 0, 0, 1, 0.2, 0.04, ink, { bevel: 0, glow: 0.9 }), { on: screen, flat: true });
      line.sx = width;
    });
    kit.part("tick", [SCREEN.x + 1.9, SCREEN.foot + 3.9, SCREEN.z], (s) => mark(s, CHECK, 0, 0, 0, 0.17, "green"), { flat: true });

    const bot = robot(kit, "bot", BOT, { trim: "h2" });
    // At its keyboard, its hands wait over the keys: from its sides they would have to come up through them.
    bot.armL.rx = bot.armR.rx = -TYPING.up;
    // The desk it types at, low enough for its hands.
    kit.part("console", [BOT[0], 0, BOT[2] + DESK.ahead], (s) => {
      s.box(0, 0, 0, 2.3, DESK.height, 0.9, "h2", { bevel: 0.1 });
      s.within(0, DESK.height, 0, [KEYS.slope, 0, 0], () => {
        s.box(0, 0, 0, 2.2, 0.16, 0.9, "night", { bevel: 0.04 });
        KEYS.rows.forEach((z, row) => { for (let key = 0; key < 7; key++) s.box(-0.84 + key * 0.28, 0.16, z, 0.2, KEYS.thick - 0.16, 0.18, row === 2 && key > 1 && key < 5 ? "h1" : "metal1", { bevel: 0.01 }); });
      });
    });
    kit.tick = (time) => {
      bot.light.s = Math.sin(time * 5) > 0 ? 1 : 0.6;
      bot.head.dry = Math.sin(time * 0.8) * 4;
    };

    const cat = new Cat(kit, HOME, 60, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [lines, tick, head, armL, armR] = [many("line", LINES.length), $("tick"), $("bot.head"), $("bot.armL"), $("bot.armR")];
    let t = 0.8;
    vanish(story, t, tick);
    story.to(lines, { sx: 0, duration: 0.24, ease: "power2.in", stagger: 0.04 }, t);
    t += 0.7;

    // It types, and the lines are written one after the other.
    story.to(head, { rx: 12, duration: 0.2 }, t);
    cat.look(story, t + 0.2, 28, 18, 3);
    t += 0.2;
    LINES.forEach(({ width }, row) => {
      const at = t + row * 0.52;
      for (let tap = 0; tap < 5; tap++) story.to(tap % 2 ? armL : armR, { rx: -TYPING.down, duration: 0.05, yoyo: true, repeat: 1, ease: "power1.inOut" }, at + tap * 0.1);
      story.to(lines[row], { sx: width, duration: 0.46, ease: "steps(9)" }, at);
    });
    t += LINES.length * 0.52 + 0.1;

    // Passed.
    pop(story, t, tick);
    emit(t, "star", [SCREEN.x - 2.6, SCREEN.foot + 4.3, SCREEN.z], 1);
    emit(t + 0.15, "confetti", [BOT[0], 3.6, BOT[2]], 10, 0.7);
    story.to([armL, armR], { rx: -168, duration: 0.26, ease: "back.out(2.5)" }, t);
    story.to(head, { rx: -10, duration: 0.2 }, t);
    story.to($("bot"), { y: 0.5, duration: 0.16, ease: "power2.out", yoyo: true, repeat: 3 }, t + 0.05);
    cat.bounce(story, t + 0.15, 0.9);
    t += 1.3;
    story.to([armL, armR], { rx: -TYPING.up, duration: 0.4, ease: "power2.inOut" }, t);
    story.to(head, { rx: 0, duration: 0.3 }, t);
    cat.nod(story, t + 0.1, 2);
    hold(story, t + 1.8);
  },
};

export default agents;
