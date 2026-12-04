import { Cat } from "../cat";
import { LETTERS } from "../glyphs";
import type { Kit } from "../kit";
import { Spring } from "../math";
import { hold } from "../moves";
import type { Node } from "../node";
import type { Scene, Timeline } from "../play";

/*
 * The footer's wordmark: BENCHSIFT standing across the page in blocks. Each
 * letter is a deep body faced with cubes, and every cube turns on itself to
 * show another side: they rain into place when the footer comes into view,
 * turn over under the pointer and stay yellow a moment behind it, and a click
 * sends a ring of them round from where it landed. The cat sits on the last
 * letter; in its story it taps it, the cubes turn one after the other to the
 * far end of the word and back, and it jumps the wave when it returns.
 *
 * A cube is never told where to be, only to turn once more: it chases that on
 * a spring, so a wave, a click and the pointer can ask at the same time
 * without one cutting the other short.
 */

const WORD = "BENCHSIFT";
const ROWS = 7;
/** How far a cube comes out of its letter while it turns. */
const POP = 0.7;
/** How close the pointer has to be to turn a cube, in cubes, and how long the cube then stays turned. */
const REACH = 2.2;
const LINGER = 0.45;
/** Seconds a wave takes to go from one column of cubes to the next. */
const PACE = 0.028;
const CAT_SIZE = 0.72;
/** How far forward its leg is when the cat's paw comes down: its heel is then on the cube before it, whose top is level with its seat. */
const TAP = 10;
/** Seconds a cube takes to turn over far enough for a paw to come back down on it. */
const TURNED = 0.7;

interface Cell { column: number; row: number; letter: number }

const SPANS: Array<{ from: number; width: number }> = [];
const CELLS: Cell[] = [];
let cursor = 0;
Array.from(WORD).forEach((char, letter) => {
  const glyph = LETTERS[char];
  SPANS.push({ from: cursor, width: glyph[0].length });
  glyph.forEach((row, line) => Array.from(row).forEach((cell, column) => {
    if (cell === "#") CELLS.push({ column: cursor + column, row: ROWS - 1 - line, letter });
  }));
  cursor += glyph[0].length + 1;
});
const WIDTH = cursor - 1;
const SEAT = SPANS[SPANS.length - 1];

/** A cube of a letter: where it rests, and how far it is turned by its fall, by the turns it was asked for and by the pointer. */
interface Dot extends Cell { node: Node; x: number; y: number; spin: number; flip: Spring; hover: Spring; until: number }

const DOTS = new WeakMap<Kit, Dot[]>();

/** Turn every cube over once, one column after the other from one end of the word. */
function sweep(story: Timeline, at: number, dots: Dot[], from: "left" | "right"): void {
  for (const dot of dots) {
    const wait = (from === "left" ? dot.column : WIDTH - 1 - dot.column) * PACE;
    story.call(() => { dot.flip.target += 360; }, undefined, at + wait);
  }
}

const wordmark: Scene = {
  view: { yaw: 7, pitch: 13, lift: 1.6, pad: 0.5 },
  rest: 4.5,
  stands: true,

  build(kit) {
    kit.ground = [0, 0, WIDTH / 2, 1];
    SPANS.forEach(({ from, width }, index) => {
      kit.part(`body${index}`, [from + width / 2 - WIDTH / 2, 0, -0.5], (s) => s.pixels(LETTERS[WORD[index]], -width / 2, 0, 0, 1, 1, { "#": "h5" }, { bevel: 0.05 }));
    });
    const dots: Dot[] = CELLS.map((cell, index) => {
      const [x, y] = [cell.column + 0.5 - WIDTH / 2, cell.row + 0.5];
      // Its origin is its middle, which it turns about; BENCH and SIFT take two tones of the page's blue.
      const node = kit.part(`dot${index}`, [x, y, 0.5], (s) => s.box(0, -0.48, 0, 0.96, 0.96, 0.96, cell.letter < 5 ? "h3" : "h1", { bevel: 0.1, faces: { top: "white", back: "yellow", bottom: "h2" } }));
      return { ...cell, node, x, y, spin: 0, flip: new Spring(0, 110, 15), hover: new Spring(0, 150, 13), until: 0 };
    });
    DOTS.set(kit, dots);

    const cat = new Cat(kit, [SEAT.from + SEAT.width / 2 - WIDTH / 2, ROWS, -0.35], -22, "sit");
    cat.root.s = CAT_SIZE;

    // Where the cubes are on the canvas: the same projection for all of them, read once a frame.
    let origin: [number, number] = [0, 0];
    let across: [number, number] = [1, 0];
    let up: [number, number] = [0, -1];
    let unit = 1;
    const onCanvas = (dot: Dot): [number, number] => [origin[0] + dot.x * across[0] + dot.y * up[0], origin[1] + dot.x * across[1] + dot.y * up[1]];

    kit.tick = (time, frame) => {
      origin = frame.project([0, 0, 1]);
      const [right, above] = [frame.project([1, 0, 1]), frame.project([0, 1, 1])];
      across = [right[0] - origin[0], right[1] - origin[1]];
      up = [above[0] - origin[0], above[1] - origin[1]];
      unit = frame.unit;
      let turning = false;
      for (const dot of dots) {
        if (frame.pointer) {
          const [x, y] = onCanvas(dot);
          if (Math.hypot(x - frame.pointer[0], y - frame.pointer[1]) < REACH * unit) dot.until = time + LINGER;
        }
        dot.hover.target = time < dot.until ? 180 : 0;
        const turned = dot.spin + dot.flip.step(frame.seconds) + dot.hover.step(frame.seconds);
        // Back where it started, it forgets the turns it has made.
        if (dot.flip.resting) dot.flip.value = dot.flip.target = 0;
        else turning = true;
        if (!dot.hover.resting) turning = true;
        dot.node.rx = turned;
        dot.node.z = 0.5 + POP * Math.abs(Math.sin((turned * Math.PI) / 180));
      }
      kit.lively = turning;
    };

    // A click: the cubes turn over in a ring that widens from it.
    kit.tap = (x, y) => {
      kit.spawn((ring) => {
        for (const dot of dots) {
          const [dx, dy] = onCanvas(dot);
          ring.call(() => { dot.flip.target += 360; }, undefined, (Math.hypot(dx - x, dy - y) / unit) * 0.035);
        }
      });
    };
    return cat;
  },

  // The bodies rise from the page, the cubes rain onto them from the bottom row up, and the cat lands last.
  arrive(intro, kit, cat) {
    SPANS.forEach((_, index) => intro.fromTo(kit.$(`body${index}`), { sy: 0.001 }, { sy: 1, duration: 0.7, ease: "elastic.out(1, 0.75)" }, index * 0.045));
    for (const dot of DOTS.get(kit) ?? []) {
      const at = 0.28 + dot.column * 0.014 + dot.row * 0.05 + Math.random() * 0.22;
      intro.fromTo(dot.node, { s: 0 }, { s: 1, duration: 0.12, ease: "power1.out" }, at);
      // From a band just over the word: higher, the picture would cut them.
      intro.fromTo(dot.node, { y: ROWS + 1.6 + Math.random() * 2.2 }, { y: dot.y, duration: 0.7, ease: "bounce.out" }, at);
      intro.fromTo(dot, { spin: -270 }, { spin: 0, duration: 0.6, ease: "power2.out" }, at);
    }
    if (!cat) return;
    const at = 0.28 + WIDTH * 0.014 + ROWS * 0.05 + 0.5;
    intro.fromTo(cat.root, { s: 0 }, { s: CAT_SIZE, duration: 0.2, ease: "back.out(2)" }, at);
    intro.fromTo(cat.root, { y: ROWS + 2.4 }, { y: ROWS, duration: 0.6, ease: "bounce.out" }, at);
  },

  play({ story, kit, cat }) {
    const dots = DOTS.get(kit) ?? [];
    // The cat taps its letter, and the cubes turn over all the way to the far end. Its paw stays up while the
    // cube it tapped turns under it, and the cube its other paw rests on has to wait for the wave to come back.
    const tap = 1;
    const [across] = cat.touches(0, { side: "L", lands: "toes" });
    const held = dots.find((dot) => dot.row === ROWS - 1 && Math.abs(dot.x - across) < 0.5);
    cat.paw(story, tap, 1, "R", { down: TAP, hold: TURNED });
    sweep(story, tap + 0.28, dots.filter((dot) => dot !== held), "right");
    cat.look(story, tap + 0.5, -24, 0, WIDTH * PACE + 0.4);
    // The wave comes back, and the cat jumps it.
    const back = tap + 0.28 + WIDTH * PACE + 0.55;
    sweep(story, back, dots, "left");
    const under = back + SEAT.from * PACE;
    cat.wow(story, under - 0.5, 0.5);
    cat.bounce(story, under - 0.02, 1.6);
    cat.nod(story, under + 1, 2);
    hold(story, under + 2.4);
  },
};

export default wordmark;
