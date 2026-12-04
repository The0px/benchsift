import { advanceAll, Timeline } from "./anim";
import type { Cat } from "./cat";
import { Kit, type Frame, type Mesh } from "./kit";
import { clamp, lookAt, mat4, multiply, ortho, Spring, type Mat4, type Vec3 } from "./math";
import type { Node } from "./node";
import { OVER_SPAN, type Shot } from "./renderer";
import { Sparks, type SparkKind } from "./sparks";

/*
 * A scene being played: it is built, assembles itself when it arrives, then
 * plays its story in a loop while the cat lives its own life. The scene floats
 * and turns a little towards the pointer; it can be grabbed and spun, and
 * springs back; clicking the cat makes it jump.
 *
 * Nothing here touches the page or WebGL: whoever shows the scene (stage.ts)
 * says how much time has passed and where the visitor points, and is handed
 * back one frame to draw. A test plays a whole story the same way.
 */

export type { Timeline };

/** What a scene's story is written with. */
export interface Act {
  /** One loop of the story, to write on. */
  story: Timeline;
  kit: Kit;
  $: (name: string) => Node;
  many: (name: string, count: number) => Node[];
  cat: Cat;
  /** Throw sparks from a point of the scene, when the story reaches `at`. */
  emit: (at: number, kind: SparkKind, from: Vec3 | (() => Vec3), count?: number, power?: number) => void;
  /** Give the whole scene a knock. */
  jolt: (at: number, strength?: number) => void;
}

export interface Scene {
  /**
   * From where the camera looks (degrees right of the front, and above the
   * horizon). It frames the finished scene by itself; `lift` keeps room above
   * for what jumps or flies, and `pad` around, in scene units.
   */
  view?: { yaw?: number; pitch?: number; lift?: number; pad?: number };
  /** Seconds of rest between two loops of the story. */
  rest?: number;
  /** It stands on the page instead of floating over it on a tile. */
  stands?: boolean;
  /** Build the scene finished and at rest; return its cat. */
  build: (kit: Kit) => Cat | null;
  /** How it arrives, when the way every scene assembles itself does not suit it; it must end on the scene as built. */
  arrive?: (intro: Timeline, kit: Kit, cat: Cat | null) => void;
  /** Write one loop of the story; it starts from the scene at rest and must bring it back there. */
  play?: (act: Act) => void;
}

/** Where the visitor points, as whoever shows the scene sees it. */
export interface Pointing {
  /** From the top-left corner of the scene's box, in CSS pixels. */
  x: number;
  y: number;
  /** From the middle of the box: -1 to 1 across the window, and up. */
  across: number;
  up: number;
}

const YAW = 24;
const PITCH = 22;
/** How far below the tile's top the page lies, for the shadow that falls on it. */
const FLOOR = -2.1;
const RAD = Math.PI / 180;
/**
 * How much taller than its box the picture of a scene is, all of it above:
 * what jumps or flies out of the top of the box is not cut. The box frames the
 * scene at rest; whoever shows it gives the canvas the extra height.
 */
export const BLEED = 0.2;
/** Seconds between the cat closing its eyes and the scene going still. */
const DOZE = 2.4;
/** Towards the sun: over the viewer's left shoulder, by day and by night. */
const SUN: Vec3 = (() => {
  const [x, y, z] = [-0.52, 0.92, 0.58];
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
})();

/**
 * What the camera must frame to show the whole scene from (`yaw`, `pitch`):
 * the point to look at, half the width and height seen from there, and how
 * far the light has to reach.
 */
function frameOf(root: Node, mesh: Mesh, yaw: number, pitch: number, floor: number) {
  const [y, p] = [yaw * RAD, pitch * RAD];
  const eye = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
  const right = [Math.cos(y), 0, -Math.sin(y)];
  const up = [eye[1] * right[2] - eye[2] * right[1], eye[2] * right[0] - eye[0] * right[2], eye[0] * right[1] - eye[1] * right[0]];
  // Across, up and towards the camera, then the three axes of the scene.
  const low = [Infinity, Infinity, Infinity, Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity, -Infinity, -Infinity, -Infinity];
  const span = (axis: number, value: number) => {
    if (value < low[axis]) low[axis] = value;
    if (value > high[axis]) high[axis] = value;
  };
  // A vertex is five floats long, the first three its position.
  const points = new Float32Array(mesh.data);
  root.update(null, 0);
  for (const node of mesh.nodes) {
    if (node.stamp !== 0) continue;
    const m = node.world;
    for (let index = node.start * 5, end = (node.start + node.count) * 5; index < end; index += 5) {
      const [px, py, pz] = [points[index], points[index + 1], points[index + 2]];
      const x = m[0] * px + m[4] * py + m[8] * pz + m[12];
      const y = m[1] * px + m[5] * py + m[9] * pz + m[13];
      const z = m[2] * px + m[6] * py + m[10] * pz + m[14];
      span(0, x * right[0] + z * right[2]);
      span(1, x * up[0] + y * up[1] + z * up[2]);
      span(2, x * eye[0] + y * eye[1] + z * eye[2]);
      span(3, x);
      span(4, y);
      span(5, z);
      // The shadow the tile throws on the page has to fit too.
      if (y > 0.01) continue;
      const fall = (y - floor) / SUN[1];
      const [sx, sz] = [x - SUN[0] * fall, z - SUN[2] * fall];
      span(0, sx * right[0] + sz * right[2]);
      span(1, sx * up[0] + floor * up[1] + sz * up[2]);
    }
  }
  const mid = (axis: number) => (low[axis] + high[axis]) / 2;
  return {
    centre: [0, 1, 2].map((axis) => right[axis] * mid(0) + up[axis] * mid(1) + eye[axis] * mid(2)),
    up,
    halfWidth: (high[0] - low[0]) / 2,
    halfHeight: (high[1] - low[1]) / 2,
    reach: Math.hypot(high[3] - low[3], high[4] - low[4], high[5] - low[5]) / 2,
    /** The box of the scene at rest, along its own three axes. */
    low: low.slice(3),
    high: high.slice(3),
  };
}

/**
 * The scene seen from straight above, for what stands over a point and hides
 * the sky from it: a square around its box at rest, from just under the
 * ground to over whatever jumps. The square is never smaller than `least`,
 * the width at which the renderer's picture of it is as fine as it is read.
 */
function aboveOf(low: number[], high: number[], lift: number, least: number): Mat4 {
  const out = new Float32Array(16);
  const half = Math.max(least / 2, (high[0] - low[0]) / 2 + 1, (high[2] - low[2]) / 2 + 1);
  const [under, over] = [Math.min(low[1], 0) - 0.5, high[1] + lift + 1];
  out[0] = 1 / half;
  out[12] = -(low[0] + high[0]) / 2 / half;
  // The far side of the scene is the top of the picture: turned the other way, every face would show its back.
  out[9] = -1 / half;
  out[13] = (low[2] + high[2]) / 2 / half;
  // Nearest is highest.
  out[6] = -2 / (over - under);
  out[14] = 1 + (2 * under) / (over - under);
  out[15] = 1;
  return out;
}

export class Play {
  readonly kit = new Kit();
  readonly cat: Cat | null;
  readonly mesh: Mesh;
  /** The frame to draw, kept up to date by `step` and `pose`. */
  readonly shot: Shot;
  /** How many loops of the story have begun. */
  loops = 0;
  /** Set by whoever shows the scene while nobody has touched the page for a while: the story is not started again. */
  absent = false;
  /** The cat has nodded off and the scene has gone still: nothing moves until `wake`. */
  asleep = false;
  /** Seconds since the cat closed its eyes; 0 while it is awake. */
  private nodding = 0;
  /** Half the height of what the box shows, in scene units. */
  span = 1;
  private readonly sparks: Sparks;
  private readonly intro: Timeline | null = null;
  private story: Timeline | null = null;
  /** Seconds left before the next loop of the story. */
  private wait = 0;
  /** Timelines that answer the visitor, beside the story. */
  private readonly extras: Timeline[] = [];
  private readonly jolt = { value: 0 };
  private clock = 0;
  private stamp = 0;
  private width = 1;
  private height = 1;
  private readonly home: { yaw: number; pitch: number };
  private readonly target: Vec3;
  private readonly frame: ReturnType<typeof frameOf>;
  private readonly lift: number;
  private readonly pad: number;
  private readonly reach: number;
  private readonly yaw: Spring;
  private readonly pitch: Spring;
  private readonly spin = new Spring(0, 34, 6.5);
  private grabbed = false;
  private taken = 0;
  private readonly eye: [number, number, number] = [0, 0, 0];
  private readonly scratch: Mat4 = mat4();
  private readonly lens: Mat4 = mat4();
  private readonly told: { -readonly [Key in keyof Frame]: Frame[Key] };
  private readonly near: [number, number] = [0, 0];
  private readonly at: [number, number] = [0, 0];
  /** Vertices that are always drawn: those of the sparks come after, and are left out while none flies. */
  private readonly solid: number;

  /** `still` leaves the scene as it was built: no entrance, no story. */
  constructor(readonly scene: Scene, still = false) {
    const { kit } = this;
    const cat = this.cat = scene.build(kit);
    const sparks = this.sparks = new Sparks(kit);
    const mesh = this.mesh = kit.finish();
    this.solid = sparks.start;
    const { root } = kit;

    const home = this.home = { yaw: scene.view?.yaw ?? YAW, pitch: scene.view?.pitch ?? PITCH };
    const floor = scene.stands ? 0 : FLOOR;
    const frame = this.frame = frameOf(root, mesh, home.yaw, home.pitch, floor);
    this.lift = scene.view?.lift ?? 0.6;
    this.pad = scene.view?.pad ?? 0.35;
    const target = this.target = [0, 1, 2].map((axis) => frame.centre[axis] + frame.up[axis] * (this.lift / 2)) as unknown as Vec3;
    this.reach = frame.reach + this.lift + 2;
    this.yaw = new Spring(home.yaw, 46, 10);
    this.pitch = new Spring(home.pitch, 46, 10);

    this.shot = {
      // Every row ends on the 1 a placement ends with, which is never rewritten for a part without size.
      placements: new Float32Array(Math.max(1, mesh.nodes.length) * 16).map((_, index) => (index % 16 === 15 ? 1 : 0)),
      count: this.solid,
      view: mat4(),
      light: mat4(),
      above: scene.stands ? null : aboveOf(frame.low, frame.high, this.lift, OVER_SPAN),
      sun: SUN,
      floor,
      tile: kit.ground,
    };
    lookAt(this.scratch, [target[0] + SUN[0], target[1] + SUN[1], target[2] + SUN[2]], target);
    multiply(this.shot.light, ortho(this.lens, this.reach, this.reach, this.reach + 2), this.scratch);
    this.told = { seconds: 0, pointer: null, project: (point) => this.project(point), unit: 1 };

    kit.spawn = (write, takes) => {
      if (takes) this.release(takes);
      const timeline = new Timeline();
      write(timeline);
      this.extras.push(timeline);
    };
    if (cat) {
      const toLocal = ([x, y, z]: Vec3): Vec3 => [(x - root.x) / root.s, (y - root.y - root.dy) / root.s, (z - root.z) / root.s];
      cat.effects = {
        dust: (at) => sparks.emit("dust", at, 7),
        hearts: (at) => sparks.emit("heart", toLocal(at), 4),
      };
    }
    if (still) return;

    // The scene assembles itself: the tile first, then what stands on it, each dropping into place.
    const intro = this.intro = new Timeline();
    if (scene.arrive) scene.arrive(intro, kit, cat);
    else kit.arrivals.forEach(({ node, order }) => {
      if (!node.visible || node.s === 0) return;
      const [size, height] = [node.s, node.y];
      if (order === 0) {
        // The tile comes up from under the page and bobs; it grows without overshooting much, as the box leaves it little room on its sides.
        intro.fromTo(node, { s: 0 }, { s: size, duration: 0.55, ease: "back.out(1)" }, 0);
        intro.fromTo(node, { y: height - 2.5 }, { y: height, duration: 0.9, ease: "elastic.out(1, 0.62)" }, 0);
      } else {
        const at = 0.22 + order * 0.075;
        intro.fromTo(node, { s: 0 }, { s: size, duration: 0.34, ease: "back.out(2.2)" }, at);
        intro.fromTo(node, { y: height + 2.6 }, { y: height, duration: 0.62, ease: "bounce.out" }, at);
      }
    });
    // Nothing shows before its turn.
    intro.prime();
  }

  /** The size of the scene's box on the page, in CSS pixels. */
  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  /**
   * Whether something is moving that deserves the livelier pace, the scene
   * turning to follow the pointer included. The rest of the time it only
   * floats and breathes: between two loops of its story, and while the story
   * itself only waits.
   */
  get busy(): boolean {
    if ((this.intro !== null && !this.intro.done) || this.story?.moving || this.sparks.alive || this.grabbed || this.kit.lively || !this.spin.resting || !this.yaw.resting || !this.pitch.resting || this.cat?.busy) return true;
    for (const extra of this.extras) if (extra.moving) return true;
    return false;
  }

  /** Seconds into the loop of the story being played; -1 during the entrance and between two loops. */
  get storyTime(): number {
    return this.story?.time ?? -1;
  }

  /** The story is written afresh for every loop, so a scene may play it differently each time. */
  private begin(): void {
    const { scene, kit, cat, sparks, jolt } = this;
    if (!scene.play) return;
    const story = this.story = new Timeline();
    this.loops++;
    cat?.begin();
    scene.play({
      story,
      kit,
      $: (name) => kit.$(name),
      many: (name, count) => kit.many(name, count),
      cat: cat as Cat,
      emit: (at, kind, from, count, power) => { story.call(() => sparks.emit(kind, typeof from === "function" ? from() : from, count, power), undefined, at); },
      jolt: (at, strength = 1) => { story.fromTo(jolt, { value: strength }, { value: 0, duration: 0.5, ease: "elastic.out(1.4, 0.3)" }, at); },
    });
  }

  private release(targets: readonly object[]): void {
    this.intro?.release(targets);
    this.story?.release(targets);
    for (const extra of this.extras) extra.release(targets);
  }

  /** Move everything forward by some seconds, and make the frame to draw. */
  step(seconds: number, pointing: Pointing | null): void {
    const { scene, kit, cat, intro, told } = this;
    const { root } = kit;
    this.clock += seconds;

    if (this.nodding > 0) {
      if ((this.nodding += seconds) > DOZE) this.asleep = true;
    } else if (intro && !intro.done) {
      if (intro.advance(seconds)) this.wait = 0.6;
    } else if (this.story) {
      if (this.story.advance(seconds)) {
        this.story = null;
        this.wait = scene.rest ?? 2.4;
      }
    } else if (intro && (this.wait -= seconds) <= 0) {
      // Nobody is watching: rather than play to an empty room, the cat nods off.
      if (this.absent) {
        this.nodding = Number.EPSILON;
        cat?.doze(true);
      } else this.begin();
    }
    advanceAll(this.extras, seconds);

    // The pointer: the scene turns a little towards it.
    const free = pointing !== null && !this.grabbed;
    this.yaw.target = this.home.yaw - (free ? pointing.across * 11 : 0);
    this.pitch.target = this.home.pitch - (free ? pointing.up * 5 : 0);
    this.aim(this.yaw.step(seconds) + this.spin.step(seconds), this.pitch.step(seconds));

    root.dy = (scene.stands ? 0 : Math.sin(this.clock * 1.1) * 0.14) - this.jolt.value * 0.5;
    root.dsy = -this.jolt.value * 0.06;
    if (cat) {
      let near: [number, number] | null = null;
      if (pointing) {
        const [cx, cy] = this.project(cat.crown);
        near = this.near;
        near[0] = clamp((pointing.x - cx) / 260, -1, 1);
        near[1] = clamp((cy - pointing.y) / 220, -1, 1);
      }
      cat.life(this.clock, seconds, near);
    }
    if (kit.tick) {
      told.seconds = seconds;
      told.unit = this.unit;
      if (free) {
        this.at[0] = pointing.x;
        this.at[1] = pointing.y;
        told.pointer = this.at;
      } else told.pointer = null;
      kit.tick(this.clock, told);
    }
    this.sparks.step(seconds);
    this.place();
  }

  /** The frame of a scene that does not move: as it stands, seen from the front. */
  pose(): void {
    this.aim(this.home.yaw, this.home.pitch);
    this.told.unit = this.unit;
    this.kit.tick?.(0, this.told);
    this.place();
  }

  /** Point the camera, the whole scene fitting the box whatever its shape. */
  private aim(yaw: number, pitch: number): void {
    const { frame, target, eye } = this;
    const aspect = this.width / this.height;
    this.span = Math.max(frame.halfHeight + this.lift / 2 + this.pad, (frame.halfWidth + this.pad) / aspect);
    const [y, p] = [yaw * RAD, pitch * RAD];
    eye[0] = target[0] + Math.sin(y) * Math.cos(p);
    eye[1] = target[1] + Math.sin(p);
    eye[2] = target[2] + Math.cos(y) * Math.cos(p);
    lookAt(this.scratch, eye, target);
    multiply(this.shot.view, ortho(this.lens, this.span * aspect, this.span * (1 + BLEED), this.reach * 3), this.scratch);
    // The box keeps the bottom of the picture: what is added is above it.
    this.shot.view[13] -= BLEED / (1 + BLEED);
  }

  /** Put every part in the world, and write down where for the renderer. */
  private place(): void {
    const { shot, mesh } = this;
    const stamp = ++this.stamp;
    this.kit.root.update(null, stamp);
    const { placements } = shot;
    const { nodes } = mesh;
    for (let slot = 0; slot < nodes.length; slot++) {
      const node = nodes[slot];
      // A part that is hidden, or rides on one that is, has no size: its triangles are drawn nowhere.
      if (node.stamp === stamp) placements.set(node.world, slot * 16);
      else placements.fill(0, slot * 16, slot * 16 + 15);
    }
    shot.count = this.sparks.alive ? mesh.count : this.solid;
  }

  /** CSS pixels to one unit of the scene. */
  get unit(): number {
    return this.height / (this.span * 2);
  }

  /** Where a point of the scene is in its box, in CSS pixels from the top-left corner. */
  project([x, y, z]: Vec3): [number, number] {
    const m = this.shot.view;
    const [nx, ny] = [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13]];
    return [(nx * 0.5 + 0.5) * this.width, (0.5 - ny * 0.5) * this.height * (1 + BLEED) - this.height * BLEED];
  }

  /** Someone is back: the cat starts awake, and the story goes on. */
  wake(): void {
    const { cat } = this;
    if (this.nodding === 0) return;
    this.nodding = 0;
    this.asleep = false;
    this.wait = 0.9;
    if (!cat) return;
    cat.doze(false);
    this.kit.spawn((start) => { cat.wow(start, 0.1, 0.5); });
  }

  /** The visitor takes hold of the scene. */
  grab(): void {
    this.grabbed = true;
    this.taken = this.spin.value;
  }

  /** Turn it by so many degrees from where it was taken. */
  turn(degrees: number): void {
    if (this.grabbed) this.spin.value = this.spin.target = this.taken + degrees;
  }

  /** Let go: it carries on a little, then comes back round to face the front. */
  drop(): void {
    if (!this.grabbed) return;
    this.grabbed = false;
    this.spin.target = Math.round(this.spin.value / 360) * 360;
  }

  /** A click at a point of the box: on the cat, which jumps, or on the scene, which answers in its own way or takes a knock. */
  tap(x: number, y: number): void {
    const { cat, kit, jolt } = this;
    if (this.intro === null) return;
    if (cat) {
      const [cx, cy] = this.project(cat.crown);
      const size = this.unit * 2.6;
      if (Math.hypot(x - cx, y - cy + size * 0.5) < size) { cat.react(); return; }
    }
    if (kit.tap) { kit.tap(x, y); return; }
    kit.spawn((knock) => knock.fromTo(jolt, { value: 1 }, { value: 0, duration: 0.6, ease: "elastic.out(1.4, 0.3)" }, 0), [jolt]);
    this.sparks.emit("confetti", [0, 0.4, 0], 10, 0.8);
  }
}
