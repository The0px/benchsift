import type { Timeline } from "./anim";
import type { Ink } from "./inks";
import type { Vec3 } from "./math";
import { Node } from "./node";
import { Shape, STRIDE } from "./shape";

/*
 * What a scene is built with: named parts, each drawn once as solids and then
 * moved as a whole, standing on a tile that floats over the page. A scene's
 * `build` describes it finished and at rest; its story starts from there.
 */

export interface PartOptions {
  /** The part it rides on; the scene itself by default. */
  on?: Node;
  /** It throws no shadow: flat marks, lights. */
  flat?: boolean;
  /** Left out of the way the scene assembles itself when it arrives. */
  loose?: boolean;
}

/** What a scene that answers the pointer is told every frame. */
export interface Frame {
  /** Seconds since the last frame. */
  seconds: number;
  /** Where the pointer is on the canvas, in CSS pixels, when it is over the page. */
  pointer: readonly [number, number] | null;
  /** Where a point of the scene is on the canvas, in CSS pixels. */
  project: (at: Vec3) => [number, number];
  /** CSS pixels to one unit of the scene. */
  unit: number;
}

/** Bytes a vertex takes once packed: three floats of position, the normal and the glow as four signed bytes, then the ink, whether it throws a shadow, and its part's slot. */
export const VERTEX_BYTES = 20;

/** A whole scene as the renderer takes it: every triangle in one buffer, each vertex naming the part that places it. */
export interface Mesh {
  data: ArrayBuffer;
  count: number;
  /** The parts that draw something, in the order of their slots. */
  nodes: Node[];
}

/** A part that arrives with the scene: where it stands, and how long after the tile. */
export interface Arrival { node: Node; order: number }

export class Kit {
  readonly root = new Node("scene");
  readonly arrivals: Arrival[] = [];
  /** Called every frame with the seconds since the scene started: flags that wave, lights that pulse. */
  tick: ((time: number, frame: Frame) => void) | null = null;
  /** Called when the scene is clicked away from its cat, instead of the knock it gets by default. */
  tap: ((x: number, y: number) => void) | null = null;
  /**
   * Plays a timeline of its own beside the story, for what answers the
   * visitor. Whatever else was moving the targets it `takes` lets go of them.
   * Set by whoever plays the scene.
   */
  spawn: (write: (timeline: Timeline) => void, takes?: readonly object[]) => void = () => {};
  /** Set by a `tick` while what it moves is still settling: the scene is then drawn at its livelier pace. */
  lively = false;
  /** Where the tile is and half its size, for the shadow it throws on the page. */
  ground: [x: number, z: number, halfWidth: number, halfDepth: number] = [0, 0, 6, 3.5];
  private readonly parts = new Map<string, Node>();
  private readonly shapes = new Map<Node, Shape>();

  /**
   * A part named `name`, placed at `at`. `draw` builds it around its own
   * origin, which is the point it turns and scales about.
   */
  part(name: string, at: Vec3, draw?: ((shape: Shape) => void) | null, options: PartOptions = {}): Node {
    const node = new Node(name);
    [node.x, node.y, node.z] = at;
    node.cast = !options.flat;
    (options.on ?? this.root).add(node);
    this.parts.set(name, node);
    if (draw) {
      const shape = new Shape();
      draw(shape);
      this.shapes.set(node, shape);
    }
    if (!options.on && !options.loose) this.arrivals.push({ node, order: this.arrivals.length });
    return node;
  }

  $(name: string): Node {
    const node = this.parts.get(name);
    if (!node) throw new Error(`No part named "${name}" in this scene`);
    return node;
  }

  /** Parts numbered from zero: `many("bar", 3)` is `bar0`, `bar1`, `bar2`. */
  many(name: string, count: number): Node[] {
    return Array.from({ length: count }, (_, index) => this.$(`${name}${index}`));
  }

  /**
   * The tile a scene stands on: its top is the ground (`y = 0`), a lighter
   * layer over a deeper body, with rounded corners.
   */
  tile(width: number, depth: number, look: { top?: Ink; body?: Ink; at?: Vec3 } = {}): Node {
    this.ground = [look.at?.[0] ?? 0, look.at?.[2] ?? 0, width / 2, depth / 2];
    return this.part("tile", look.at ?? [0, 0, 0], (shape) => {
      shape.plate(0, -0.42, 0, width, 0.42, depth, 1.1, look.top ?? "h4", { bevel: 0.14 });
      shape.plate(0, -1.5, 0, width, 1.08, depth, 1.1, look.body ?? "h5", { bevel: 0 });
    });
  }

  /** All the triangles of the scene packed in one buffer; each part remembers its slice and takes a slot. */
  finish(): Mesh {
    let count = 0;
    for (const shape of this.shapes.values()) count += shape.data.length / STRIDE;
    const data = new ArrayBuffer(count * VERTEX_BYTES);
    const [floats, signed, bytes, shorts] = [new Float32Array(data), new Int8Array(data), new Uint8Array(data), new Uint16Array(data)];
    const nodes: Node[] = [];
    let vertex = 0;
    for (const [node, shape] of this.shapes) {
      const source = shape.data;
      node.start = vertex;
      node.count = source.length / STRIDE;
      node.slot = nodes.length;
      nodes.push(node);
      for (let from = 0; from < source.length; from += STRIDE, vertex++) {
        const at = vertex * VERTEX_BYTES;
        floats[at / 4] = source[from];
        floats[at / 4 + 1] = source[from + 1];
        floats[at / 4 + 2] = source[from + 2];
        signed[at + 12] = Math.round(source[from + 3] * 127);
        signed[at + 13] = Math.round(source[from + 4] * 127);
        signed[at + 14] = Math.round(source[from + 5] * 127);
        signed[at + 15] = Math.round(source[from + 7] * 127);
        bytes[at + 16] = source[from + 6];
        bytes[at + 17] = node.cast ? 1 : 0;
        shorts[at / 2 + 9] = node.slot;
      }
    }
    this.shapes.clear();
    return { data, count, nodes };
  }
}
