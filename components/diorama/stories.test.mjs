import { describe, expect, test } from "bun:test";
import { Play } from "./play.ts";
import { ERROR_SCENES, SCENES, WORDMARK } from "./scenes/index.ts";

/*
 * Every scene is played here the way the page plays it, without a screen: its
 * entrance, then two loops of its story. A story is free to do what it likes
 * as long as these hold:
 * - it brings every part back to where the scene rests, so the next loop
 *   starts from the same place;
 * - nothing it moves leaves the picture, where it would be cut;
 * - it never asks for a number that is not one;
 * - what acts on something meets it: a paw that pats a key comes down on the
 *   key, a robot's hand is on the button it presses, a claw holds the crown
 *   by its band, and none of them goes through anything on its way.
 */

const STEP = 1 / 60;
/** The shapes of the boxes scenes are shown in (globals.css), as width over height: the narrowest and the widest. */
const BOXES = { page: [1.3, 1.34], hero: [1.15, 1.21], error: [2], wordmark: [53 / 13] };
const HEROES = new Set(["home", "benchmarks"]);

const scenes = [
  ...Object.entries(SCENES).map(([name, load]) => ({ name, load, boxes: HEROES.has(name) ? BOXES.hero : BOXES.page })),
  ...Object.entries(ERROR_SCENES).map(([name, load]) => ({ name: `error ${name}`, load, boxes: BOXES.error })),
  { name: "wordmark", load: WORDMARK, boxes: BOXES.wordmark },
];

const PLACES = ["x", "y", "z", "sx", "sy", "sz", "s"];
const TURNS = ["rx", "ry", "rz"];
/** Sparks are thrown at random and fade by themselves: they are no part of where a scene rests. */
const isSpark = (node) => node.name.startsWith("spark.");

/** A part is drawn unless its placement has no size. */
const drawn = (m) => m[0] !== 0 || m[1] !== 0 || m[2] !== 0 || m[4] !== 0 || m[5] !== 0 || m[6] !== 0 || m[8] !== 0 || m[9] !== 0 || m[10] !== 0;

/** Where a point of a part is in the scene, from the part's placement. */
const placed = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

function shown(node) {
  for (let at = node; at; at = at.parent) if (!at.visible || at.s === 0) return false;
  return true;
}

/** How the parts of a scene that has just played differ from those of one that only waited as long. */
function leftovers(played, waited) {
  const [a, b] = [[...played.kit.root.all()], [...waited.kit.root.all()]];
  const found = [];
  a.forEach((part, index) => {
    const rest = b[index];
    if (isSpark(part) || (!shown(part) && !shown(rest))) return;
    if (shown(part) !== shown(rest)) return found.push(`${part.name} is ${shown(part) ? "shown" : "hidden"}`);
    for (const field of PLACES) if (Math.abs(part[field] - rest[field]) > 1e-3) found.push(`${part.name}.${field} = ${part[field].toFixed(3)}, at rest ${rest[field].toFixed(3)}`);
    // A whole turn more or less is the same place.
    for (const field of TURNS) {
      const off = ((((part[field] - rest[field]) % 360) + 540) % 360) - 180;
      if (Math.abs(off) > 0.02) found.push(`${part.name}.${field} = ${part[field].toFixed(2)}, at rest ${rest[field].toFixed(2)}`);
    }
  });
  return found;
}

/** The box around each part's own triangles, and a way to tell how far outside the picture one of its points lands. */
function frameOf(play) {
  const points = new Float32Array(play.mesh.data);
  const boxes = play.mesh.nodes.map((node) => {
    const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (let index = node.start * 5; index < (node.start + node.count) * 5; index += 5) {
      for (let axis = 0; axis < 3; axis++) {
        low[axis] = Math.min(low[axis], points[index + axis]);
        high[axis] = Math.max(high[axis], points[index + axis]);
      }
    }
    return [low, high];
  });
  /** The part that is furthest outside the picture, and by how much of the picture's size. */
  return () => {
    const { view, placements } = play.shot;
    let worst = { by: 0, part: "" };
    play.mesh.nodes.forEach((node, slot) => {
      const m = placements.subarray(slot * 16, slot * 16 + 16);
      if (isSpark(node) || !drawn(m)) return;
      const outside = (x, y, z) => {
        const [wx, wy, wz] = placed(m, x, y, z);
        const [nx, ny] = [view[0] * wx + view[4] * wy + view[8] * wz + view[12], view[1] * wx + view[5] * wy + view[9] * wz + view[13]];
        return (Math.max(Math.abs(nx), Math.abs(ny)) - 1) / 2;
      };
      const [low, high] = boxes[slot];
      let far = 0;
      for (let corner = 0; corner < 8; corner++) far = Math.max(far, outside(corner & 1 ? high[0] : low[0], corner & 2 ? high[1] : low[1], corner & 4 ? high[2] : low[2]));
      if (far <= worst.by) return;
      // Its box says maybe: its triangles say for sure.
      for (let index = node.start * 5; index < (node.start + node.count) * 5; index += 5) {
        const by = outside(points[index], points[index + 1], points[index + 2]);
        if (by > worst.by) worst = { by, part: node.name };
      }
    });
    return worst;
  };
}

describe.each(scenes)("$name", ({ load, boxes }) => {
  test.each(boxes)("plays twice in a box %f wide for 1 high", async (aspect) => {
    const scene = (await load()).default;
    const play = new Play(scene);
    // The same scene with no story: where every part is when nothing has happened but time.
    const waiting = new Play({ ...scene, play: undefined });
    for (const each of [play, waiting]) each.resize(400 * aspect, 400);
    const outside = frameOf(play);

    let [time, loops, worst] = [0, 0, { by: 0, part: "", at: 0 }];
    const unrested = [];
    while (play.loops < 3 && time < 180) {
      play.step(STEP, null);
      waiting.step(STEP, null);
      time += STEP;
      if (!play.shot.placements.every(Number.isFinite) || !play.shot.view.every(Number.isFinite)) throw new Error(`a number is not one at ${time.toFixed(2)} s`);
      if (play.loops !== loops) {
        // A loop is about to start: the one before must have put everything back.
        if (loops > 0) unrested.push(...leftovers(play, waiting).map((what) => `after loop ${loops}: ${what}`));
        loops = play.loops;
      }
      const now = outside();
      if (now.by > worst.by) worst = { ...now, at: time };
    }

    expect(play.loops).toBe(3);
    expect(unrested).toEqual([]);
    // Half a hundredth of the picture is a pixel or two: an edge grazed, not a part cut.
    expect(`${worst.part} ${(worst.by * 100).toFixed(1)}% outside at ${worst.at.toFixed(1)} s`).toBe(worst.by > 0.005 ? "nothing outside the picture" : `${worst.part} ${(worst.by * 100).toFixed(1)}% outside at ${worst.at.toFixed(1)} s`);
  });
});

describe.each(scenes)("$name", ({ load, boxes }) => {
  test("shows nothing but its tile before it assembles", async () => {
    const scene = (await load()).default;
    // A scene that writes its own entrance is free to start with its parts in sight.
    if (scene.arrive) return;
    const play = new Play(scene);
    play.resize(400 * boxes[0], 400);
    play.step(STEP, null);
    const early = play.mesh.nodes.filter((node, slot) => node.name !== "tile" && drawn(play.shot.placements.subarray(slot * 16, slot * 16 + 16)));
    expect(early.map((node) => node.name)).toEqual([]);
  });
});

test("a scene nobody watches falls asleep, and wakes when someone comes back", async () => {
  const play = new Play((await SCENES.catalog()).default);
  play.resize(520, 400);
  for (let time = 0; time < 30 && play.loops < 1; time += STEP) play.step(STEP, null);
  play.absent = true;
  for (let time = 0; time < 60 && !play.asleep; time += STEP) play.step(STEP, null);
  expect(play.asleep).toBe(true);
  // It finished the story it had begun, and did not start another.
  expect(play.loops).toBe(1);
  play.absent = false;
  play.wake();
  expect(play.asleep).toBe(false);
  for (let time = 0; time < 3; time += STEP) play.step(STEP, null);
  expect(play.loops).toBe(2);
});

/*
 * Contacts. They are measured on the triangles a scene draws, where the frame
 * last put them: how far a point is from a part, and how deep inside one.
 */

/** Nearer than this, in scene units, a paw is on what it hits: it is some six times as long. Deeper than this into something, it has gone through it. */
const TOUCH = 0.08;
/** A hand or a claw that holds something is on it to within this. */
const HELD = 0.03;
/** How close to something a limb has to be for its distance to it to be worth measuring. */
const NEAR = 0.2;
/** These measure a whole story triangle by triangle: they are given the time it takes on a busy machine. */
const UNHURRIED = 30_000;

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (from, way, share) => [from[0] + way[0] * share, from[1] + way[1] * share, from[2] + way[2] * share];
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The box around some points: its lowest and its highest corner. */
function around(points) {
  const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const point of points) {
    for (let axis = 0; axis < 3; axis++) {
      low[axis] = Math.min(low[axis], point[axis]);
      high[axis] = Math.max(high[axis], point[axis]);
    }
  }
  return [low, high];
}
const inside = (point, [low, high]) => point.every((value, axis) => value >= low[axis] && value <= high[axis]);
const meet = (a, b) => a[0].every((value, axis) => value <= b[1][axis]) && b[0].every((value, axis) => value <= a[1][axis]);

/** The point of the triangle `abc` that is nearest to `p`. */
function closest(p, a, b, c) {
  const [ab, ac, ap] = [minus(b, a), minus(c, a), minus(p, a)];
  const [d1, d2] = [dot(ab, ap), dot(ac, ap)];
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = minus(p, b);
  const [d3, d4] = [dot(ab, bp), dot(ac, bp)];
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return along(a, ab, d1 / (d1 - d3));
  const cp = minus(p, c);
  const [d5, d6] = [dot(ab, cp), dot(ac, cp)];
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return along(a, ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return along(b, minus(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6)));
  return along(along(a, ab, vb / (va + vb + vc)), ac, vc / (va + vb + vc));
}

/** A scene measured on what it draws, as it was last placed. Parts are told by their slot. */
function measure(play) {
  const points = new Float32Array(play.mesh.data);
  const { nodes } = play.mesh;
  const placement = (part) => play.shot.placements.subarray(part * 16, part * 16 + 16);
  const own = (index) => [points[index * 5], points[index * 5 + 1], points[index * 5 + 2]];
  const corner = (m, index) => placed(m, points[index * 5], points[index * 5 + 1], points[index * 5 + 2]);
  const key = (index) => own(index).map((value) => Math.round(value * 2000)).join();
  /** The corners of each part, each of them once, and the box around them. */
  const corners = nodes.map((node) => {
    const seen = new Map();
    for (let index = node.start; index < node.start + node.count; index++) seen.set(key(index), own(index));
    return [...seen.values()];
  });
  const boxes = corners.map(around);
  /** Each part as the solid pieces it is drawn with, a list of triangles each: two triangles that share a corner are of the same piece. */
  const pieces = nodes.map((node) => {
    const group = Array.from({ length: node.count / 3 }, (_, triangle) => triangle);
    const find = (triangle) => {
      while (group[triangle] !== triangle) triangle = group[triangle] = group[group[triangle]];
      return triangle;
    };
    const seen = new Map();
    for (let index = 0; index < node.count; index++) {
      const [at, triangle] = [key(node.start + index), Math.floor(index / 3)];
      if (seen.has(at)) group[find(triangle)] = find(seen.get(at));
      else seen.set(at, triangle);
    }
    const sorted = new Map();
    group.forEach((_, triangle) => sorted.set(find(triangle), [...(sorted.get(find(triangle)) ?? []), node.start + triangle * 3]));
    return [...sorted.values()];
  });
  return {
    nodes,
    slot(name) {
      const part = nodes.findIndex((node) => node.name === name);
      if (part < 0) throw new Error(`the scene has no part called ${name}`);
      return part;
    },
    shown: (part) => drawn(placement(part)),
    /** Every corner of a part, in the scene. */
    shape: (part) => corners[part].map(([x, y, z]) => placed(placement(part), x, y, z)),
    /** The box around a part, in the scene. */
    box(part) {
      const [m, [low, high]] = [placement(part), boxes[part]];
      return around(Array.from({ length: 8 }, (_, index) => placed(m, (index & 1 ? high : low)[0], (index & 2 ? high : low)[1], (index & 4 ? high : low)[2])));
    },
    /** How far a point of the scene is from the nearest point of a part. */
    far(point, part) {
      const [m, node] = [placement(part), nodes[part]];
      let least = Infinity;
      for (let index = node.start; index < node.start + node.count; index += 3) least = Math.min(least, apart(closest(point, corner(m, index), corner(m, index + 1), corner(m, index + 2)), point));
      return least;
    },
    /**
     * How deep a point of the scene is inside a part, 0 when it is outside it:
     * behind every face of one of its pieces, by at least that much. A piece
     * that is hollowed is told from the outside only, which errs on the side
     * of finding nothing.
     */
    deep(point, part) {
      const m = placement(part);
      let deepest = 0;
      for (const piece of pieces[part]) {
        let least = Infinity;
        for (const first of piece) {
          const [a, b, c] = [corner(m, first), corner(m, first + 1), corner(m, first + 2)];
          const normal = cross(minus(b, a), minus(c, a));
          const size = Math.hypot(...normal);
          if (size < 1e-9) continue;
          least = Math.min(least, -dot(minus(point, a), normal) / size);
          if (least <= deepest) break;
        }
        // Behind every face of a piece that is not closed is not yet inside it: the point also has to be among its corners.
        if (least !== Infinity && least > deepest && inside(point, around(piece.flatMap((first) => [corner(m, first), corner(m, first + 1), corner(m, first + 2)])))) deepest = least;
      }
      return deepest;
    },
  };
}

/** Sparks and the ground are no obstacle, and nobody runs into a part of itself. */
const others = (scene, owner) => scene.nodes.flatMap((node, part) => (isSpark(node) || node.name === "tile" || node.name === owner || node.name.startsWith(`${owner}.`) ? [] : [part]));

/** Plays a scene's entrance; false if no story follows it. */
function arrive(play) {
  for (let time = 0; time < 60 && play.loops < 1; time += STEP) play.step(STEP, null);
  return play.loops === 1;
}

describe.each(scenes)("$name", ({ load, boxes }) => {
  test("every pat and strike of the cat's paw lands on something", async () => {
    const play = new Play((await load()).default);
    play.resize(400 * boxes[0], 400);
    const { cat } = play;
    if (!arrive(play) || !cat?.contacts.length) return;
    const scene = measure(play);
    const scenery = others(scene, "cat");
    const missed = [];
    for (const { at, side, lands } of [...cat.contacts].sort((a, b) => a.at - b.at)) {
      // To the very moment the story has the paw land.
      while (play.storyTime >= 0 && play.storyTime < at - 1e-9) play.step(Math.min(STEP, at - play.storyTime), null);
      if (play.storyTime < 0) {
        missed.push(`the story ends before the pat of ${at.toFixed(2)} s`);
        break;
      }
      const sole = cat.sole(side, lands);
      const [far, part] = scenery.filter((part) => scene.shown(part)).reduce((best, part) => { const far = scene.far(sole, part); return far < best[0] ? [far, part] : best; }, [Infinity, -1]);
      if (far > TOUCH) missed.push(`at ${at.toFixed(2)} s the ${side} paw comes ${far.toFixed(2)} short of ${scene.nodes[part]?.name ?? "anything"}`);
    }
    expect(missed).toEqual([]);
  }, UNHURRIED);

  test("the cat's front paws and the robots' hands go through nothing", async () => {
    const play = new Play((await load()).default);
    play.resize(400 * boxes[0], 400);
    const scene = measure(play);
    // What an actor touches things with: a cat's front legs, a robot's arms.
    const limbs = scene.nodes.flatMap((node, part) => (/^cat\.legF[LR]$|\.arm[LR]$/.test(node.name) ? [{ part, name: node.name, scenery: others(scene, node.name.split(".")[0]) }] : []));
    if (!limbs.length || !arrive(play)) return;
    const through = new Map();
    for (let time = 0; time < 120 && play.storyTime >= 0; time += STEP) {
      play.step(STEP, null);
      for (const limb of limbs) {
        if (!scene.shown(limb.part)) continue;
        const reach = scene.box(limb.part);
        let shape = null;
        for (const part of limb.scenery) {
          if (!scene.shown(part)) continue;
          const box = scene.box(part);
          if (!meet(reach, box)) continue;
          for (const point of (shape ??= scene.shape(limb.part))) {
            if (!inside(point, box)) continue;
            const deep = scene.deep(point, part);
            const pair = `${limb.name} in ${scene.nodes[part].name}`;
            if (deep > TOUCH && deep > (through.get(pair)?.deep ?? 0)) through.set(pair, { deep, at: play.storyTime });
          }
        }
      }
    }
    expect([...through].map(([pair, { deep, at }]) => `${pair}, ${deep.toFixed(2)} deep at ${at.toFixed(2)} s`)).toEqual([]);
  }, UNHURRIED);
});

/**
 * How limbs press something over the first loop of a scene's story, played
 * finely. For each limb: how far `short` of the target it stays at its
 * nearest, and how far `through` what the target stands on it goes at its
 * deepest.
 */
async function press(load, limbs, target, body = target) {
  const play = new Play((await load()).default);
  play.resize(520, 400);
  const scene = measure(play);
  const [to, behind] = [target, body].map((name) => scene.slot(name));
  const found = limbs.map((name) => ({ part: scene.slot(name), short: Infinity, through: 0 }));
  expect(arrive(play)).toBe(true);
  for (let time = 0; time < 120 && play.storyTime >= 0; time += STEP / 2) {
    play.step(STEP / 2, null);
    // Only the corners that are about to meet the target are worth measuring.
    const [low, high] = scene.box(to);
    const near = [low.map((value) => value - NEAR), high.map((value) => value + NEAR)];
    for (const limb of found) {
      if (!meet(scene.box(limb.part), near)) continue;
      for (const corner of scene.shape(limb.part)) {
        if (!inside(corner, near)) continue;
        limb.short = Math.min(limb.short, scene.far(corner, to));
        limb.through = Math.max(limb.through, scene.deep(corner, behind));
      }
    }
  }
  return found;
}

test("the typing robot's hands come down on its keys, and no further", async () => {
  for (const { short, through } of await press(SCENES.agents, ["bot.armL", "bot.armR"], "console")) {
    expect(short).toBeLessThan(HELD);
    expect(through).toBeLessThan(HELD);
  }
}, UNHURRIED);

test("the robot lays its hand on the build button to press it, and no further", async () => {
  // The button stands out of the phone: a hand in the phone has pushed it through.
  const [{ short, through }] = await press(SCENES.android, ["bot.armR"], "screen", "phone");
  expect(short).toBeLessThan(HELD);
  expect(through).toBeLessThan(HELD);
}, UNHURRIED);

test("the crane's claw closes on the crown where the cat wears it, holds it by its band, and sets it back there", async () => {
  const play = new Play((await SCENES.home()).default);
  play.resize(400 * BOXES.hero[0], 400);
  const scene = measure(play);
  const [worn, carried, claw] = ["crown", "carried", "claw"].map((name) => scene.slot(name));
  const fingers = [0, 1, 2, 3].map((index) => scene.slot(`finger${index}`));
  const seen = (part) => (scene.shown(part) ? scene.shape(part) : null);
  /** How far the crown moves as it changes hands: the same crown drawn by two parts, corner for corner. */
  const moved = (from, to) => Math.max(...from.map((corner, index) => apart(corner, to[index])));
  expect(arrive(play)).toBe(true);
  const found = { taken: null, grip: [], set: null };
  let before = { worn: seen(worn), carried: seen(carried) };
  for (let time = 0; time < 60 && play.loops < 2; time += STEP) {
    play.step(STEP, null);
    const now = { worn: seen(worn), carried: seen(carried) };
    if (now.carried && !before.carried && before.worn) {
      // The claw has just shut on the crown.
      found.taken = moved(before.worn, now.carried);
      const [low, high] = around(now.carried);
      found.plate = scene.box(claw)[0][1] - high[1];
      for (const finger of fingers) {
        const shape = scene.shape(finger);
        const foot = Math.min(...shape.map((corner) => corner[1]));
        // Its tip: how far it stands off the side of the crown, and how far over the crown's foot it stops.
        const off = Math.min(...shape.filter((corner) => corner[1] < foot + 0.1).map(([x, , z]) => Math.max(low[0] - x, x - high[0], low[2] - z, z - high[2])));
        found.grip.push({ off, over: foot - low[1] });
      }
    }
    if (now.worn && !before.worn && before.carried) found.set = moved(before.carried, now.worn);
    before = now;
  }
  expect(found.taken).toBeLessThan(HELD);
  expect(found.set).toBeLessThan(HELD);
  // The points of the crown are against the claw's plate, neither short of it nor in it.
  expect(Math.abs(found.plate)).toBeLessThan(HELD);
  expect(found.grip).toHaveLength(4);
  for (const { off, over } of found.grip) {
    // A finger's tip is on the band of the crown, not in it, and stops above the head the crown sits on.
    expect(off).toBeGreaterThan(-0.01);
    expect(off).toBeLessThan(TOUCH);
    expect(over).toBeGreaterThan(-0.01);
  }
}, UNHURRIED);
