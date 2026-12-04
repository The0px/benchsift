import type { Ink } from "./inks";
import type { Kit } from "./kit";
import type { Vec3 } from "./math";
import type { Node } from "./node";

/*
 * The small things a scene throws: confetti, dust at the cat's feet, hearts,
 * twinkles. Each is a part like any other, kept in a pool and thrown with a
 * speed; it falls, spins, bounces once off the ground and shrinks away.
 */

export type SparkKind = "confetti" | "shard" | "dust" | "heart" | "star";

const HEART = [".#.#.", "#####", "#####", ".###.", "..#.."];
const STAR = ["..#..", "..#..", "#####", "..#..", "..#.."];

interface Recipe {
  count: number;
  inks: readonly Ink[];
  /** Seconds it lasts, pull of the ground, and how fast it leaves. */
  life: number;
  gravity: number;
  speed: number;
  /** How much of its speed goes upwards rather than sideways. */
  lift: number;
  spin: number;
}

const RECIPES: Record<SparkKind, Recipe> = {
  confetti: { count: 36, inks: ["yellow", "h1", "rose", "white", "h3", "gold"], life: 1.7, gravity: 26, speed: 11, lift: 1.1, spin: 520 },
  shard: { count: 14, inks: ["red", "crimson", "orange"], life: 0.9, gravity: 24, speed: 8, lift: 0.8, spin: 700 },
  dust: { count: 10, inks: ["paper"], life: 0.5, gravity: -1.5, speed: 3.2, lift: 0.12, spin: 90 },
  heart: { count: 6, inks: ["rose"], life: 1.2, gravity: -5, speed: 1.6, lift: 0.9, spin: 0 },
  star: { count: 8, inks: ["yellow"], life: 0.75, gravity: 0, speed: 0, lift: 0, spin: 140 },
};

interface Spark { node: Node; kind: SparkKind; age: number; life: number; size: number; speed: [number, number, number]; spin: [number, number, number]; bounced: boolean }

export class Sparks {
  private readonly pool: Record<SparkKind, Spark[]> = { confetti: [], shard: [], dust: [], heart: [], star: [] };
  private readonly next: Record<SparkKind, number> = { confetti: 0, shard: 0, dust: 0, heart: 0, star: 0 };

  constructor(kit: Kit, extra: Partial<Record<SparkKind, readonly Ink[]>> = {}) {
    for (const kind of Object.keys(RECIPES) as SparkKind[]) {
      const recipe = RECIPES[kind];
      const inks = extra[kind] ?? recipe.inks;
      for (let index = 0; index < recipe.count; index++) {
        const ink = inks[index % inks.length];
        const node = kit.part(`spark.${kind}${index}`, [0, 0, 0], (shape) => {
          if (kind === "heart") shape.pixels(HEART, -0.4, -0.4, 0, 0.16, 0.16, { "#": ink }, { glow: 0.5 });
          else if (kind === "star") shape.pixels(STAR, -0.35, -0.35, 0, 0.14, 0.14, { "#": ink }, { glow: 1 });
          else if (kind === "dust") shape.ball(0, -0.2, 0, 0.2, ink, { coarse: true });
          else if (kind === "shard") shape.box(0, -0.13, 0, 0.26, 0.26, 0.26, ink, { bevel: 0.03 });
          else shape.box(0, -0.06, 0, 0.3, 0.12, 0.42, ink, { bevel: 0.02 });
        }, { loose: true, flat: kind !== "confetti" && kind !== "shard" });
        node.s = 0;
        this.pool[kind].push({ node, kind, age: 0, life: 0, size: 1, speed: [0, 0, 0], spin: [0, 0, 0], bounced: false });
      }
    }
  }

  /** The first vertex of the pool. Sparks are made after the scene, so everything from there on is theirs. */
  get start(): number {
    return this.pool.confetti[0].node.start;
  }

  /** Throw `count` of a kind from a point; `power` scales how hard. */
  emit(kind: SparkKind, at: Vec3, count = 6, power = 1): void {
    const recipe = RECIPES[kind];
    const pool = this.pool[kind];
    this.alive = true;
    for (let index = 0; index < count; index++) {
      const spark = pool[this.next[kind]++ % pool.length];
      const angle = Math.random() * Math.PI * 2;
      const out = recipe.speed * power * (0.45 + Math.random() * 0.75);
      const node = spark.node;
      [node.x, node.y, node.z] = [at[0] + (Math.random() - 0.5) * 0.4, at[1], at[2] + (Math.random() - 0.5) * 0.4];
      [node.rx, node.ry, node.rz] = recipe.spin ? [Math.random() * 360, Math.random() * 360, Math.random() * 360] : [0, 0, 0];
      spark.speed = [Math.cos(angle) * out * (1 - recipe.lift * 0.45), out * recipe.lift * (0.7 + Math.random() * 0.6), Math.sin(angle) * out * (1 - recipe.lift * 0.45)];
      spark.spin = [recipe.spin * (Math.random() - 0.5), recipe.spin * (Math.random() - 0.5), recipe.spin * (Math.random() - 0.5)];
      spark.age = 0;
      spark.life = recipe.life * (0.7 + Math.random() * 0.5);
      spark.size = 0.8 + Math.random() * 0.5;
      spark.bounced = false;
    }
  }

  /** Whether anything thrown is still in the air. */
  alive = false;

  step(seconds: number, ground = 0): void {
    if (!this.alive) return;
    this.alive = false;
    for (const kind of Object.keys(this.pool) as SparkKind[]) {
      const { gravity } = RECIPES[kind];
      for (const spark of this.pool[kind]) {
        if (spark.age >= spark.life) continue;
        const { node, speed } = spark;
        spark.age += seconds;
        if (spark.age >= spark.life) { node.s = 0; continue; }
        this.alive = true;
        speed[1] -= gravity * seconds;
        node.x += speed[0] * seconds;
        node.y += speed[1] * seconds;
        node.z += speed[2] * seconds;
        if ((kind === "confetti" || kind === "shard") && node.y < ground + 0.08 && speed[1] < 0) {
          node.y = ground + 0.08;
          speed[1] = spark.bounced ? 0 : -speed[1] * 0.32;
          speed[0] *= 0.5;
          speed[2] *= 0.5;
          spark.spin = [spark.spin[0] * 0.3, spark.spin[1] * 0.3, spark.spin[2] * 0.3];
          spark.bounced = true;
        }
        node.rx += spark.spin[0] * seconds;
        node.ry += spark.spin[1] * seconds;
        node.rz += spark.spin[2] * seconds;
        const left = 1 - spark.age / spark.life;
        // In with a pop, out by shrinking.
        node.s = spark.size * Math.min(1, spark.age / 0.07) * (kind === "star" ? Math.sin(Math.PI * (1 - left)) * 1.3 : Math.min(1, left * 3.2));
      }
    }
  }
}
