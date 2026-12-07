import { Cat } from "../cat";
import { bearing } from "../math";
import { hold, pop, vanish } from "../moves";
import type { Ink } from "../inks";
import type { Scene } from "../play";

/*
 * The examples gallery, what the models actually made: a wall with a picture,
 * a film and a recording. Each is made again under the eyes of the cat, which
 * sits at the end of the wall: the picture line by line, the film from its
 * first second, the sound bar by bar.
 */

const WALL = { x: 1, z: -2.2, width: 10.4, height: 4.3, depth: 0.3 };
/** The frames hang above the cat's head: it walks under them without hiding what they show. */
const FRAME = { width: 2.6, height: 2.2, foot: 1.7, edge: 0.15, step: 3.2 };
/** Where what a frame shows stands off the wall. */
const SHOWN = 0.33;
/** The foot of a frame's canvas, and its middle across. */
const CANVAS = FRAME.foot + FRAME.edge;
const middle = (index: number) => (index - 1) * FRAME.step;
const PICTURE = ["ssssys", "ssssss", "sgssfs", "gggfff", "gggggf"];
const PAINT: Record<string, Ink> = { s: "sky", y: "yellow", g: "green", f: "forest" };
const PIXEL = 0.3;
/** How high each bar of the recording stands. */
const BARS = [0.5, 0.9, 0.65, 1, 0.45, 0.8, 0.55];
const FILM = 1.9;
/** The cat sits at the end of the wall and looks along it: its face still shows, and it hides no frame. */
const HOME: [number, number, number] = [WALL.x + middle(0) - FRAME.step, 0, WALL.z + WALL.depth / 2 + 0.9];
const FACING = 90;
/** How far it turns its head to each frame, and up to them. */
const LOOKS = [0, 1, 2].map((index) => bearing([HOME[0], HOME[2]], [WALL.x + middle(index), WALL.z]) - FACING);
const UP = 22;
/** Where it goes to be pleased, in front of the wall and too far from it to hide anything. */
const FRONT: [number, number] = [WALL.x - 1, 1];

const examples: Scene = {
  view: { yaw: 24, pitch: 22, lift: 0.5 },
  rest: 2.2,

  build(kit) {
    kit.tile(13.6, 7.2);
    const wall = kit.part("wall", [WALL.x, 0, WALL.z], (s) => {
      s.box(0, 0, 0, WALL.width, WALL.height, WALL.depth, "h3", { bevel: 0.08 });
      s.box(0, 0, WALL.depth / 2 + 0.03, WALL.width, 0.3, 0.06, "h2", { bevel: 0.02 });
      (["paper", "night", "night"] as const).forEach((canvas, index) => {
        s.box(middle(index), FRAME.foot, 0.21, FRAME.width, FRAME.height, 0.12, "wood1", { bevel: 0.05 });
        s.box(middle(index), CANVAS, 0.27, FRAME.width - FRAME.edge * 2, FRAME.height - FRAME.edge * 2, 0.06, canvas, { bevel: 0.02 });
      });
      s.box(middle(1), CANVAS + 0.3, SHOWN - 0.02, FILM, 0.08, 0.02, "metal2", { bevel: 0 });
    });
    PICTURE.forEach((line, row) => {
      kit.part(`row${row}`, [middle(0) - (line.length * PIXEL) / 2, CANVAS + 0.2 + (PICTURE.length - 1 - row) * PIXEL, SHOWN], (s) => s.pixels([line], 0, 0, 0, PIXEL, 0.04, PAINT, { glow: 0.3 }), { on: wall, flat: true });
    });
    kit.part("play", [middle(1), CANVAS + 1.1, SHOWN], (s) => s.pixels(["#...", "##..", "###.", "####", "###.", "##..", "#..."], -0.28, -0.49, 0, 0.14, 0.04, { "#": "white" }, { glow: 1 }), { on: wall, flat: true });
    kit.part("film", [middle(1) - FILM / 2, CANVAS + 0.29, SHOWN], (s) => s.box(FILM / 2, 0, 0, FILM, 0.1, 0.04, "red", { bevel: 0, glow: 1 }), { on: wall, flat: true });
    BARS.forEach((height, index) => {
      kit.part(`bar${index}`, [middle(2) - 0.9 + index * 0.3, CANVAS + 0.3, SHOWN], (s) => s.box(0, 0, 0, 0.18, height * 1.3, 0.04, "rose", { bevel: 0, glow: 0.8 }), { on: wall, flat: true });
    });

    const cat = new Cat(kit, HOME, 60, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [rows, mark, film, bars] = [many("row", PICTURE.length), $("play"), $("film"), many("bar", BARS.length)];
    // The canvases are bare again.
    let t = 0.9;
    story.to([...rows, film], { sx: 0, duration: 0.25, ease: "power2.in" }, t);
    vanish(story, t, [mark, ...bars]);
    t += 0.8;

    // The picture comes line by line.
    t = cat.face(story, t, FACING);
    cat.gaze(story, t, LOOKS[0], UP, 0.3);
    rows.forEach((row, index) => story.to(row, { sx: 1, duration: 0.28, ease: "power1.out" }, t + 0.2 + index * 0.2));
    t += 1.6;

    // The film plays from its first second.
    cat.gaze(story, t, LOOKS[1], UP, 0.3);
    pop(story, t + 0.2, mark);
    story.to(film, { sx: 1, duration: 1.1, ease: "none" }, t + 0.4);
    t += 1.6;

    // The recording, bar by bar; then each moves to the sound.
    cat.gaze(story, t, LOOKS[2], UP, 0.3);
    bars.forEach((bar, index) => {
      pop(story, t + 0.2 + index * 0.07, bar, 1, 0.2);
      // A tall bar dips and a short one rises: none leaves its canvas.
      story.to(bar, { sy: BARS[index] > 0.7 ? 0.6 : 1.35, duration: 0.16, yoyo: true, repeat: 3, ease: "sine.inOut" }, t + 0.9 + index * 0.05);
    });
    emit(t + 1, "star", [WALL.x + middle(2) + 1.5, FRAME.foot + FRAME.height + 0.5, WALL.z + 0.8], 1);
    cat.wow(story, t + 1, 0.6);
    t = cat.look(story, t + 1.2, LOOKS[2], UP, 0.6);

    // It comes out in front of the wall, pleased with all three.
    t = cat.walk(story, t, FRONT, { face: 30 });
    t = cat.bounce(story, t, 0.9);
    t = cat.walk(story, t + 0.2, [HOME[0], HOME[2]], { face: 60 });
    cat.nod(story, t + 0.1, 2);
    hold(story, t + 1.8);
  },
};

export default examples;
