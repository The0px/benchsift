import { advanceAll, Timeline } from "./anim";
import type { Kit } from "./kit";
import { clamp, compose, mat4, mix, multiply, Spring, transform, type Vec3 } from "./math";
import { Node } from "./node";

/*
 * BenchSift's cat as a jointed toy: a body on its hips, a big head on a neck,
 * two ears, two eyes that blink, four legs and a tail in three pieces. A pose
 * is a set of joint angles, and moving from one to another is a tween; on top
 * of whatever a story asks, the cat breathes, sways its tail, blinks, twitches
 * an ear and follows the pointer with its head, so it is never quite still.
 * It faces the viewer (`+z`) when its yaw is 0, and its feet are its origin.
 */

type Joint = "hips" | "neck" | "head" | "legFL" | "legFR" | "legBL" | "legBR" | "tail0" | "tail1" | "tail2" | "earL" | "earR";
type Field = "x" | "y" | "z" | "rx" | "ry" | "rz" | "sx" | "sy" | "sz";
type Pose = Record<Joint, Partial<Record<Field, number>>>;
export type PoseName = keyof typeof POSES;

const LEG = 1.25;
/** Where a front leg hangs from, on the hips, and the middle of its sole, on the leg. */
const SHOULDER: Vec3 = [0.55, -0.4, 1.7];
/** The underside of a front paw, on the leg: its middle, and the two ends it lands with. */
const SOLE = { sole: [0, -LEG, 0.12], toes: [0, -LEG, 0.51], heel: [0, -LEG, -0.27] } as const satisfies Record<string, Vec3>;
/** How far forward of where it rests a front leg swings, in degrees: to reach out, and to come down on something. */
export const PAW = { out: 62, down: 36 } as const;
/** How short a front leg folds while its paw is carried out or back: it goes over what it is about to pat, not through it. */
const FOLD = 0.55;
/** Half the thickness of a front leg, and how far the toes of a hind paw are ahead of its leg. */
const THICK = 0.31;
const HIND_TOES = 0.53;
type Side = "L" | "R";
/** Which point of which front paw is asked about. */
export interface Reach {
  /** The pose the cat is in. */
  pose?: PoseName;
  side?: Side;
  /** The end of the sole that touches first: the toes when the paw strikes forward, the heel when it comes down on something. Its middle otherwise. */
  lands?: keyof typeof SOLE;
}
/** Every joint of every pose names the same fields, so a tween between two poses leaves nothing behind. */
const pose = (values: { [J in Joint]?: Partial<Record<Field, number>> }): Pose => ({
  hips: { y: 0, z: 0, rx: 0, sy: 1, ...values.hips },
  neck: { rx: 0, ...values.neck },
  head: { rx: 0, ry: 0, rz: 0, y: 0, ...values.head },
  legFL: { rx: 0, sy: 1, ...values.legFL },
  legFR: { rx: 0, sy: 1, ...values.legFR },
  legBL: { x: -0.6, y: LEG, z: -0.75, rx: 0, sy: 1, ...values.legBL },
  legBR: { x: 0.6, y: LEG, z: -0.75, rx: 0, sy: 1, ...values.legBR },
  tail0: { x: 0, y: 2.3, z: -1.2, rx: -28, ry: 0, rz: 0, ...values.tail0 },
  tail1: { rx: 14, rz: 0, ...values.tail1 },
  tail2: { rx: 22, rz: 0, ...values.tail2 },
  earL: { rz: 0, rx: 0, ...values.earL },
  earR: { rz: 0, rx: 0, ...values.earR },
});

const SIT_TILT = 56;
/**
 * Gathered before a jump: how high the hips are and how far the chest dips,
 * where the hind legs hang from and how far back they kick. No paw goes under
 * what the cat stands on: the front legs are straight down and as long as the
 * lowered chest leaves room for, the hind legs as long as puts their toes on
 * the ground.
 */
const CROUCH = { hips: 1.2, dip: 8, hung: 0.95, kick: 30 };
const CROUCHED = {
  front: (CROUCH.hips + SHOULDER[1] * Math.cos((CROUCH.dip * Math.PI) / 180) - SHOULDER[2] * Math.sin((CROUCH.dip * Math.PI) / 180)) / LEG,
  back: (CROUCH.hung - HIND_TOES * Math.sin((CROUCH.kick * Math.PI) / 180)) / (LEG * Math.cos((CROUCH.kick * Math.PI) / 180)),
};
/** Lying down, the body is squashed this much, and its front legs lie flat on the ground before it. */
const LAIN = { squash: 0.92, legs: -90 };
const POSES = {
  /** On its haunches, front legs straight, tail laid round to its side. */
  sit: pose({
    hips: { y: 0.62, z: -0.6, rx: -SIT_TILT },
    neck: { rx: SIT_TILT },
    legFL: { rx: SIT_TILT, sy: 1.45 },
    legFR: { rx: SIT_TILT, sy: 1.45 },
    legBL: { x: -1.02, y: 0.34, z: -0.55, rx: -90 },
    legBR: { x: 1.02, y: 0.34, z: -0.55, rx: -90 },
    tail0: { x: 0.5, y: 0.3, z: -1.25, rx: 0, ry: 0, rz: -90 },
    tail1: { rx: 62 },
    tail2: { rx: 52 },
  }),
  /** On four legs, tail up. */
  stand: pose({ hips: { y: 1.65, z: -0.8 } }),
  /** Gathered before a jump. */
  crouch: pose({
    hips: { y: CROUCH.hips, z: -0.8, rx: CROUCH.dip },
    neck: { rx: -CROUCH.dip },
    legFL: { rx: -CROUCH.dip, sy: CROUCHED.front }, legFR: { rx: -CROUCH.dip, sy: CROUCHED.front },
    legBL: { x: -0.6, y: CROUCH.hung, z: -0.75, rx: CROUCH.kick, sy: CROUCHED.back }, legBR: { x: 0.6, y: CROUCH.hung, z: -0.75, rx: CROUCH.kick, sy: CROUCHED.back },
    tail0: { y: 1.9, rx: -62 },
  }),
  /** In the air: legs thrown out front and back. */
  leap: pose({
    hips: { y: 1.65, z: -0.8, rx: -14 },
    neck: { rx: 14 },
    legFL: { rx: -52 }, legFR: { rx: -52 },
    legBL: { rx: 48 }, legBR: { rx: 48 },
    tail0: { rx: -70 },
    earL: { rx: -18 }, earR: { rx: -18 },
  }),
  /** Lying down, head on its paws. */
  sleep: pose({
    hips: { y: THICK - SHOULDER[1] * LAIN.squash, z: -0.8, rx: 0, sy: LAIN.squash },
    neck: { rx: 0 },
    head: { y: -0.95, rz: 8, rx: 6 },
    legFL: { rx: LAIN.legs, sy: 0.9 }, legFR: { rx: LAIN.legs, sy: 0.9 },
    legBL: { x: -0.95, y: 0.34, z: -0.75, rx: -90 }, legBR: { x: 0.95, y: 0.34, z: -0.75, rx: -90 },
    tail0: { x: 0.5, y: 0.3, z: -1.45, rx: 0, rz: -90 },
    tail1: { rx: 70 },
    tail2: { rx: 60 },
    earL: { rz: 10 }, earR: { rz: -10 },
  }),
} satisfies Record<string, Pose>;

/**
 * How far a front paw is from the feet of a cat (to its side, up and ahead of
 * it, in scene units) once its leg has swung `swing` degrees forward of where
 * its pose rests it. For a cat on its feet, of `size` 1, unless told.
 */
export function pawReach(swing: number, { pose = "stand", side = "R", lands = "sole", size = 1 }: Reach & { size?: number } = {}): Vec3 {
  const { hips, [`legF${side}` as const]: leg } = POSES[pose];
  const [body, limb] = [mat4(), mat4()];
  compose(body, 0, hips.y ?? 0, hips.z ?? 0, hips.rx ?? 0, 0, 0, 1, hips.sy ?? 1, 1);
  compose(limb, (side === "L" ? -1 : 1) * SHOULDER[0], SHOULDER[1], SHOULDER[2], (leg.rx ?? 0) - swing, 0, 0, 1, leg.sy ?? 1, 1);
  const [aside, up, ahead] = transform(multiply(limb, body, limb), SOLE[lands]);
  return [aside * size, up * size, ahead * size];
}

/** What a cat can raise around itself when it lands or is pleased. */
export interface CatEffects {
  dust: (at: Vec3) => void;
  hearts: (at: Vec3) => void;
}

export class Cat {
  readonly root: Node;
  /** How much it is walking, from 0 to 1: its legs swing as far as it has moved. */
  gait = 0;
  /** How many moves of a story have its head: while one does, the pointer no longer turns it and it stops swaying. */
  private holds = 0;
  /** How still the head is kept, from 0 to 1: it eases in and out of a story's hold. */
  private calm = 0;
  asleep = false;
  /** When the last jump written leaves the ground and when it touches down, in seconds of its story. */
  takeoff = 0;
  landing = 0;
  /** What carries the cat, while a story has it ride something: it puts the cat where its seat is, every frame. */
  private carried: ((root: Node) => void) | null = null;
  /**
   * The moments this loop of the story brings a front paw against something,
   * in seconds of the story, and the end of the sole that lands: `paw` and
   * `bat` note theirs as they are written. A scene times what answers a
   * strike on them, and what it puts under a paw can be checked against where
   * the paw comes.
   */
  readonly contacts: Array<{ at: number; side: Side; lands: keyof typeof SOLE }> = [];
  effects: CatEffects | null = null;
  private readonly joints = {} as Record<Joint, Node>;
  private readonly eyes: Node[] = [];
  /** Where the story has left the cat so far, while a timeline is being written. */
  private plan: { x: number; y: number; z: number; ry: number; pose: PoseName };
  private stride = 0;
  private last: [number, number] = [0, 0];
  private blink = 0;
  /** How far its eyes have closed by themselves, from 0 to 1: it nods off when nobody is there. */
  private drowse = 0;
  private nextBlink = 1.5;
  private nextTwitch = 3;
  private readonly lookYaw = new Spring(0, 60, 11);
  private readonly lookPitch = new Spring(0, 60, 11);
  private reacting = false;
  /** What it does by itself and by its own clock: a blink, a flick of an ear, its answer to a click. */
  private readonly own: Timeline[] = [];

  constructor(kit: Kit, at: Vec3, facing = 0, start: PoseName = "sit") {
    const root = this.root = kit.part("cat", at, null);
    root.ry = facing;
    const on = (name: string, parent: Node, where: Vec3, draw: Parameters<Kit["part"]>[2]) => kit.part(`cat.${name}`, where, draw, { on: parent });

    const hips = this.joints.hips = on("hips", root, [0, 0, 0], (s) => {
      s.box(0, -0.5, 0.8, 1.9, 1.6, 2.5, "fur", { bevel: 0.2 });
    });
    const neck = this.joints.neck = on("neck", hips, [0, 1.05, 1.5], (s) => {
      s.box(0, -0.3, 0.12, 2.06, 0.36, 1.78, "collar", { bevel: 0.08 });
      s.box(0, -0.52, 1.08, 0.38, 0.38, 0.3, "bell", { bevel: 0.08 });
    });
    const head = this.joints.head = on("head", neck, [0, 0, 0], (s) => {
      s.box(0, 0, 0.25, 2.5, 2, 2, "fur", { bevel: 0.24 });
      s.box(0, 0.22, 1.3, 1.02, 0.6, 0.24, "fur", { bevel: 0.1 });
      s.box(0, 0.6, 1.4, 0.34, 0.24, 0.14, "pink", { bevel: 0.05 });
      // Whiskers stand out past the cheeks.
      for (const side of [-1, 1]) {
        s.box(side * 1.5, 0.62, 1.05, 0.62, 0.06, 0.06, "fur", { bevel: 0, turn: [0, 0, side * 8] });
        s.box(side * 1.5, 0.4, 1.05, 0.62, 0.06, 0.06, "fur", { bevel: 0, turn: [0, 0, side * -8] });
      }
    });
    for (const side of [-1, 1] as const) {
      const eye = on(side < 0 ? "eyeL" : "eyeR", head, [side * 0.64, 1.14, 1.26], (s) => {
        s.box(0, -0.29, 0, 0.36, 0.58, 0.08, "eye", { bevel: 0.03 });
        s.box(-0.07, 0.08, 0.04, 0.12, 0.12, 0.04, "white", { bevel: 0, glow: 1 });
      });
      eye.cast = false;
      this.eyes.push(eye);
      // One grey ear: the cat's mark.
      this.joints[side < 0 ? "earL" : "earR"] = on(side < 0 ? "earL" : "earR", head, [side * 0.8, 1.94, 0.15], (s) => {
        s.cyl(0, 0, 0, 0.62, 0.86, side > 0 ? "patch" : "fur", { sides: 4, top: 0.1, flat: true, turn: [0, 45, 0] });
        s.box(0, 0.1, 0.3, 0.3, 0.34, 0.1, "pink", { bevel: 0.03, turn: [-24, 0, 0] });
      });
    }
    for (const [name, side] of [["legFL", -1], ["legFR", 1]] as const) {
      this.joints[name] = on(name, hips, [side * SHOULDER[0], SHOULDER[1], SHOULDER[2]], (s) => {
        s.box(0, -LEG, 0, THICK * 2, LEG, THICK * 2, "fur", { bevel: 0.12 });
        s.box(0, -LEG, 0.12, 0.7, 0.3, 0.78, "fur", { bevel: 0.1 });
      });
    }
    for (const name of ["legBL", "legBR"] as const) {
      this.joints[name] = on(name, root, [0, 0, 0], (s) => {
        s.box(0, -LEG, 0, 0.66, LEG, 0.7, "fur", { bevel: 0.12 });
        s.box(0, -LEG, 0.12, 0.72, 0.3, (HIND_TOES - 0.12) * 2, "fur", { bevel: 0.1 });
      });
    }
    let tail: Node = root;
    for (const name of ["tail0", "tail1", "tail2"] as const) {
      tail = this.joints[name] = on(name, tail, [0, name === "tail0" ? 0 : 0.95, 0], (s) => {
        s.box(0, -0.1, 0, 0.5, 1.15, 0.5, "fur", { bevel: 0.12 });
      });
    }
    this.plan = { x: at[0], y: at[1], z: at[2], ry: facing, pose: start };
    this.apply(start);
    this.last = [root.x, root.z];
  }

  /** Take a pose at once. */
  apply(name: PoseName): void {
    for (const [joint, fields] of Object.entries(POSES[name]) as Array<[Joint, Pose[Joint]]>) Object.assign(this.joints[joint], fields);
    this.asleep = name === "sleep";
  }

  /** Start writing a story from where the scene leaves the cat at rest. */
  begin(): void {
    const { root } = this;
    // The turns it made in the last story are forgotten, so they do not add up loop after loop.
    root.ry = ((((root.ry + 180) % 360) + 360) % 360) - 180;
    this.plan = { x: root.x, y: root.y, z: root.z, ry: root.ry, pose: this.plan.pose };
    // A story cut short may have left its hold on the head, or the cat on its ride.
    this.holds = 0;
    this.carried = null;
    this.contacts.length = 0;
  }

  /** Move into a pose; returns when it is done. */
  to(timeline: Timeline, at: number, name: PoseName, duration = 0.28, ease = "power2.inOut"): number {
    for (const [joint, fields] of Object.entries(POSES[name]) as Array<[Joint, Pose[Joint]]>) {
      timeline.to(this.joints[joint], { ...fields, duration, ease }, at);
    }
    timeline.call(() => { this.asleep = name === "sleep"; }, undefined, at);
    this.plan.pose = name;
    return at + duration;
  }

  /** Turn on the spot to a yaw, by the shorter way round. */
  face(timeline: Timeline, at: number, yaw: number, duration = 0.22): number {
    const delta = ((((yaw - this.plan.ry) % 360) + 540) % 360) - 180;
    if (Math.abs(delta) < 1) return at;
    this.plan.ry += delta;
    timeline.to(this.root, { ry: this.plan.ry, duration, ease: "power2.inOut" }, at);
    return at + duration;
  }

  /**
   * Walk to a place on the ground: get up, turn towards it, go, then turn to
   * `then.face` and sit unless told to stay up.
   */
  walk(timeline: Timeline, at: number, [x, z]: readonly [number, number], then: { face?: number; stay?: boolean; speed?: number } = {}): number {
    const [dx, dz] = [x - this.plan.x, z - this.plan.z];
    const distance = Math.hypot(dx, dz);
    let time = at;
    if (this.plan.pose !== "stand") time = this.to(timeline, time, "stand", 0.24);
    if (distance > 0.05) {
      time = this.face(timeline, time, (Math.atan2(dx, dz) * 180) / Math.PI, 0.2);
      const duration = distance / (then.speed ?? 6.5);
      // Its legs get into their swing and out of it within the walk, however short: they are still when it gets there.
      const [into, out] = [Math.min(0.12, duration / 2), Math.min(0.16, duration / 2)];
      timeline.to(this, { gait: 1, duration: into }, time);
      timeline.to(this.root, { x, z, duration, ease: "none" }, time);
      timeline.to(this, { gait: 0, duration: out }, time + duration - out);
      this.plan.x = x;
      this.plan.z = z;
      time += duration;
    }
    if (then.face != null) time = this.face(timeline, time, then.face, 0.22);
    if (!then.stay) time = this.to(timeline, time, "sit", 0.26);
    return time;
  }

  /** Gather, jump to a place on an arc, and land with a squash; `then.stay` keeps it on its feet. */
  hop(timeline: Timeline, at: number, [x, y, z]: Vec3, then: { face?: number; stay?: boolean; height?: number; duration?: number } = {}): number {
    const { root } = this;
    const [dx, dz] = [x - this.plan.x, z - this.plan.z];
    const peak = Math.max(this.plan.y, y) + (then.height ?? 2.4);
    const duration = then.duration ?? 0.46 + Math.hypot(dx, dz) * 0.022;
    let time = at;
    if (Math.hypot(dx, dz) > 0.3) time = this.face(timeline, time, (Math.atan2(dx, dz) * 180) / Math.PI, 0.16);
    this.to(timeline, time, "crouch", 0.16, "power2.out");
    timeline.to(root, { sy: 0.86, sx: 1.06, sz: 1.06, duration: 0.16, ease: "power2.out" }, time);
    time += 0.18;
    this.takeoff = time;
    this.to(timeline, time, "leap", 0.14, "power2.out");
    timeline.to(root, { sy: 1.1, sx: 0.95, sz: 0.95, duration: 0.14, ease: "power2.out" }, time);
    timeline.to(root, { x, z, duration, ease: "none" }, time);
    const rise = duration * (0.5 + clamp((this.plan.y - y) * 0.03, -0.12, 0.12));
    timeline.to(root, { y: peak, duration: rise, ease: "power2.out" }, time);
    timeline.to(root, { y, duration: duration - rise, ease: "power2.in" }, time + rise);
    time += duration;
    this.landing = time;
    // It lands on its feet: its legs are back under it by the time it touches, and what stands before it is not run through.
    this.to(timeline, time - 0.12, "stand", 0.12, "power1.in");
    timeline.call(() => this.effects?.dust([root.x, root.y, root.z]), undefined, time);
    timeline.to(root, { sy: 0.8, sx: 1.1, sz: 1.1, duration: 0.07, ease: "power1.out" }, time);
    timeline.to(root, { sy: 1, sx: 1, sz: 1, duration: 0.5, ease: "elastic.out(1.1, 0.42)" }, time + 0.07);
    this.plan = { ...this.plan, x, y, z };
    if (then.face != null) this.face(timeline, time + 0.05, then.face, 0.2);
    return (then.stay ? time + 0.22 : this.to(timeline, time, "sit", 0.22, "power2.out")) + 0.12;
  }

  /** A pleased little jump on the spot. */
  bounce(timeline: Timeline, at: number, height = 1.1): number {
    const { root } = this;
    const y = this.plan.y;
    timeline.to(root, { sy: 0.88, duration: 0.09, ease: "power1.out" }, at);
    timeline.to(root, { y: y + height, sy: 1.08, duration: 0.2, ease: "power2.out" }, at + 0.09);
    timeline.to(root, { y, duration: 0.18, ease: "power2.in" }, at + 0.29);
    timeline.to(root, { sy: 0.86, duration: 0.06 }, at + 0.47);
    timeline.to(root, { sy: 1, duration: 0.4, ease: "elastic.out(1.2, 0.45)" }, at + 0.53);
    return at + 0.75;
  }

  /**
   * Ride what moves under it from `at` until `until`: `carry` is handed the
   * cat every frame and puts it on its seat, so the two never part. A jump
   * written to start at `until` leaves from wherever the ride has got to.
   */
  ride(timeline: Timeline, at: number, until: number, carry: (root: Node) => void): void {
    timeline.call(() => { this.carried = carry; }, undefined, at);
    timeline.call(() => { this.carried = null; }, undefined, until);
  }

  /** Turn the head (degrees right, degrees up) and keep it there for `hold` seconds. */
  look(timeline: Timeline, at: number, yaw: number, pitch = 0, hold = 0.8): number {
    const { head } = this.joints;
    timeline.to(head, { ry: yaw, rx: -pitch, duration: 0.24, ease: "power2.out" }, at);
    timeline.to(head, { ry: 0, rx: 0, duration: 0.3, ease: "power2.inOut" }, at + hold);
    return this.still(timeline, at, hold + 0.3);
  }

  /**
   * Where a point of the head is in the scene, as the cat is posed now: for
   * what a scene sets on its head or brings to it. Asked while a scene is
   * built, before anything moves.
   */
  onHead(point: Vec3): Vec3 {
    // Placed for no frame: a part still hidden must not pass for one already drawn.
    this.root.update(null, -1);
    return transform(this.joints.head.world, point);
  }

  /**
   * Keep the head exactly where the story puts it for a while: what touches
   * it then, or is taken from it, meets it where it was drawn.
   */
  still(timeline: Timeline, at: number, duration: number): number {
    timeline.call(() => { this.holds++; }, undefined, at);
    timeline.call(() => { this.holds = Math.max(0, this.holds - 1); }, undefined, at + duration);
    return at + duration;
  }

  /** Turn the head (degrees right, degrees up) and leave it there until the next `look`: for following what moves. */
  gaze(timeline: Timeline, at: number, yaw: number, pitch = 0, duration = 0.24, ease = "power2.out"): number {
    timeline.to(this.joints.head, { ry: yaw, rx: -pitch, duration, ease }, at);
    return this.still(timeline, at, duration);
  }

  /** Tilt the head to one side, the way a puzzled cat does. */
  tilt(timeline: Timeline, at: number, roll = 16, hold = 0.9): number {
    const { head } = this.joints;
    timeline.to(head, { rz: roll, duration: 0.22, ease: "back.out(2)" }, at);
    timeline.to(head, { rz: 0, duration: 0.28, ease: "power2.inOut" }, at + hold);
    return at + hold + 0.28;
  }

  /** Nod `times`. */
  nod(timeline: Timeline, at: number, times = 2): number {
    const { head } = this.joints;
    for (let index = 0; index < times; index++) {
      timeline.to(head, { rx: 16, duration: 0.11, ease: "power1.out" }, at + index * 0.26);
      timeline.to(head, { rx: 0, duration: 0.15, ease: "power1.inOut" }, at + index * 0.26 + 0.11);
    }
    return at + times * 0.26;
  }

  /**
   * Reach out a front paw and tap with it, `times`: it comes down a quarter
   * of a second after `at`, and every 0.22 s after that. `swing` says how far
   * forward the leg is when lifted and when down, for what is not at the
   * height a paw usually pats, and how long the paw is held up after its last
   * tap, for what needs the room to move.
   */
  paw(timeline: Timeline, at: number, times = 1, side: Side = "R", swing: { out?: number; down?: number; hold?: number } = {}): number {
    const leg = this.joints[`legF${side}`];
    const { rx: rest = 0, sy: long = 1 } = POSES[this.plan.pose][`legF${side}`];
    const [out, down] = [swing.out ?? PAW.out, swing.down ?? PAW.down];
    // The paw is picked up before it is carried out, and the leg is straight again by the time it is.
    timeline.to(leg, { sy: long * FOLD, duration: 0.07, ease: "power2.out" }, at);
    timeline.to(leg, { rx: rest - out, duration: 0.13, ease: "power2.out" }, at + 0.03);
    timeline.to(leg, { sy: long, duration: 0.07, ease: "power1.in" }, at + 0.09);
    for (let index = 0; index < times; index++) {
      timeline.to(leg, { rx: rest - down, duration: 0.09, ease: "power1.in" }, at + 0.16 + index * 0.22);
      timeline.to(leg, { rx: rest - out, duration: 0.13, ease: "power1.out" }, at + 0.25 + index * 0.22);
      this.contacts.push({ at: at + 0.25 + index * 0.22, side, lands: "heel" });
    }
    const end = at + 0.16 + times * 0.22 + (swing.hold ?? 0);
    // It comes back the way it went: folded, and set down from above.
    timeline.to(leg, { sy: long * FOLD, duration: 0.07, ease: "power1.out" }, end);
    timeline.to(leg, { rx: rest, duration: 0.2, ease: "power2.inOut" }, end);
    timeline.to(leg, { sy: long, duration: 0.08, ease: "power1.in" }, end + 0.12);
    return end + 0.2;
  }

  /**
   * Strike forward with a front paw, `times`: the sole is furthest out, `out`
   * degrees forward, 0.12 s after `at` and every 0.26 s after that. What it
   * hits is hit then.
   */
  bat(timeline: Timeline, at: number, times = 1, side: Side = "R", out: number = PAW.out): number {
    const leg = this.joints[`legF${side}`];
    const rest = POSES[this.plan.pose][`legF${side}`].rx ?? 0;
    for (let index = 0; index < times; index++) {
      timeline.to(leg, { rx: rest - out, duration: 0.12, ease: "power2.in" }, at + index * 0.26);
      timeline.to(leg, { rx: rest - out + 28, duration: 0.14, ease: "power2.out" }, at + index * 0.26 + 0.12);
      this.contacts.push({ at: at + index * 0.26 + 0.12, side, lands: "toes" });
    }
    const end = at + times * 0.26;
    timeline.to(leg, { rx: rest, duration: 0.2, ease: "power2.inOut" }, end);
    return end + 0.2;
  }

  /** How far a front paw is from this cat's feet, in the pose the story has it in unless told another: see `pawReach`. */
  reach(swing: number, how: Reach = {}): Vec3 {
    return pawReach(swing, { pose: this.plan.pose, ...how, size: this.root.s });
  }

  /** Where to stand, facing `yaw`, for that paw to be over the point (`x`, `z`) of the scene. On its feet unless told another pose. */
  stance([x, z]: readonly [number, number], yaw: number, swing: number, how: Reach = {}): [number, number] {
    const [aside, , ahead] = this.reach(swing, { pose: "stand", ...how });
    const [sin, cos] = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
    return [x - aside * cos - ahead * sin, z + aside * sin - ahead * cos];
  }

  /** Where that paw is in the scene, from where the story has left the cat. */
  touches(swing: number, how: Omit<Reach, "pose"> = {}): Vec3 {
    const { x, y, z, ry } = this.plan;
    const [aside, up, ahead] = this.reach(swing, how);
    const [sin, cos] = [Math.sin((ry * Math.PI) / 180), Math.cos((ry * Math.PI) / 180)];
    return [x + aside * cos + ahead * sin, y + up, z - aside * sin + ahead * cos];
  }

  /** Where a point of the sole of a front paw is in the scene, as the cat was last placed. */
  sole(side: Side, lands: keyof typeof SOLE = "sole"): Vec3 {
    return transform(this.joints[`legF${side}`].world, SOLE[lands]);
  }

  /** Eyes wide and ears up for a moment. */
  wow(timeline: Timeline, at: number, hold = 0.7): number {
    timeline.to(this.eyes, { sy: 1.35, sx: 1.15, duration: 0.12, ease: "back.out(3)" }, at);
    timeline.to([this.joints.earL, this.joints.earR], { rx: -14, duration: 0.12 }, at);
    timeline.to(this.eyes, { sy: 1, sx: 1, duration: 0.2 }, at + hold);
    timeline.to([this.joints.earL, this.joints.earR], { rx: 0, duration: 0.2 }, at + hold);
    return at + hold + 0.2;
  }

  /** Where its head is in the scene, for whatever appears over it. */
  get crown(): Vec3 {
    const world = this.joints.head.world;
    return [world[12], world[13] + 2.2, world[14]];
  }

  /** Clicked: a spin in the air, with hearts. */
  react(): void {
    if (this.reacting || this.asleep) return;
    this.reacting = true;
    const { root } = this;
    this.own.push(new Timeline(() => { this.reacting = false; root.dy = 0; root.dry = 0; root.dsy = 0; })
      .to(root, { dsy: -0.14, duration: 0.09, ease: "power1.out" }, 0)
      .to(root, { dy: 2.1, dsy: 0.08, duration: 0.26, ease: "power2.out" }, 0.09)
      .to(root, { dry: 360, duration: 0.5, ease: "power2.inOut" }, 0.09)
      .call(() => this.effects?.hearts(this.crown), undefined, 0.19)
      .to(root, { dy: 0, duration: 0.22, ease: "power2.in" }, 0.59)
      .to(root, { dsy: -0.16, duration: 0.06 }, 0.81)
      .to(root, { dsy: 0, duration: 0.45, ease: "elastic.out(1.2, 0.4)" }, 0.87));
  }

  /** Let its eyes close and its head sink where it sits, or start awake again. */
  doze(on: boolean): void {
    this.own.push(new Timeline().to(this, { drowse: on ? 1 : 0, duration: on ? 1.3 : 0.16, ease: on ? "sine.inOut" : "power2.out" }));
  }

  /** In the middle of something quick, which deserves the livelier pace. */
  get busy(): boolean {
    return this.reacting;
  }

  /**
   * What the cat does by itself, every frame. `pointer` is where the visitor
   * points, from the cat's own place on screen: -1 to 1 across and up.
   */
  life(time: number, seconds: number, pointer: readonly [number, number] | null): void {
    const { hips, head, earL, earR, tail0, tail1, tail2, legFL, legFR, legBL, legBR } = this.joints;
    const { root } = this;
    advanceAll(this.own, seconds);
    this.carried?.(root);

    // Legs swing as far as the cat has travelled.
    this.stride += Math.hypot(root.x - this.last[0], root.z - this.last[1]) * 2.6;
    this.last[0] = root.x;
    this.last[1] = root.z;
    const swing = Math.sin(this.stride) * 30 * this.gait;
    legFL.drx = swing; legBR.drx = swing;
    legFR.drx = -swing; legBL.drx = -swing;
    hips.dy = Math.abs(Math.cos(this.stride)) * 0.1 * this.gait;

    // Breathing, slower and deeper asleep.
    const { drowse } = this;
    hips.dsy = Math.sin(time * (this.asleep ? 1.5 : 2.4)) * (this.asleep ? 0.035 : mix(0.014, 0.03, drowse));

    // The tail sways from its base to its tip, each piece a beat behind. Laid on the ground, it only lifts:
    // the other half of the sway would take it into what the cat sits on.
    const lively = this.asleep ? 0.25 : (1 + this.gait) * (1 - 0.75 * drowse);
    const laid = Math.abs(tail0.rz) > 45;
    const flick = (beat: number) => (laid ? Math.abs(Math.sin(beat / 2)) : Math.sin(beat));
    tail0.drx = (laid ? 0 : Math.sin(time * 1.7)) * 5 * lively;
    tail1.drz = flick(time * 1.7 - 0.8) * 9 * lively;
    tail2.drz = flick(time * 1.7 - 1.6) * 14 * lively;
    tail1.drx = Math.sin(time * 1.3 - 0.5) * 6 * lively;

    // Blinks, at uneven intervals.
    this.nextBlink -= seconds;
    if (this.nextBlink <= 0) {
      this.nextBlink = 1.6 + Math.random() * 3.6;
      this.own.push(new Timeline().to(this, { blink: 1, duration: 0.06 }).to(this, { blink: 0, duration: 0.11 }, 0.11));
    }
    const shut = this.asleep ? 1 : Math.max(this.blink, drowse);
    for (const eye of this.eyes) eye.dsy = -(eye.sy - 0.1) * shut;

    // An ear flicks now and then.
    this.nextTwitch -= seconds;
    if (this.nextTwitch <= 0 && !this.asleep && drowse < 0.5) {
      this.nextTwitch = 2.4 + Math.random() * 4.5;
      const ear = Math.random() < 0.5 ? earL : earR;
      const way = ear === earL ? 1 : -1;
      this.own.push(new Timeline().to(ear, { drz: 20 * way, duration: 0.07 }).to(ear, { drz: 0, duration: 0.16 }).to(ear, { drz: 14 * way, duration: 0.06 }).to(ear, { drz: 0, duration: 0.2 }));
    }

    // The head follows the pointer and sways a little, unless a story holds it or the cat sleeps.
    const held = this.holds > 0;
    this.calm += ((held ? 1 : 0) - this.calm) * (1 - Math.exp(-seconds * 10));
    const loose = 1 - this.calm;
    const free = pointer && !held && !this.asleep && drowse < 0.5;
    this.lookYaw.target = free ? clamp(pointer[0] * 46, -40, 40) : 0;
    this.lookPitch.target = free ? clamp(pointer[1] * 26, -16, 22) : 0;
    head.dry = this.lookYaw.step(seconds) * loose;
    head.drx = (-this.lookPitch.step(seconds) + Math.sin(time * 0.9) * 1.2) * loose + drowse * 9;
    head.drz = Math.sin(time * 0.7) * 1.5 * loose;
  }
}
