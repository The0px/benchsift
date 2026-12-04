import { compose, mat4, multiply, type Mat4 } from "./math";

/*
 * A piece of a scene that moves as one: where it is, how it is turned and
 * scaled, the triangles it draws, and the pieces that ride on it. Its own
 * numbers are plain fields so a tween can drive them directly.
 */
export class Node {
  x = 0; y = 0; z = 0;
  /** Degrees: pitch, yaw, roll. */
  rx = 0; ry = 0; rz = 0;
  sx = 1; sy = 1; sz = 1;
  /** Scales the three axes at once. */
  s = 1;
  /**
   * Added on top of the fields above by what runs every frame (breathing,
   * looking around), so it never fights a story's tweens.
   */
  dy = 0; drx = 0; dry = 0; drz = 0; dsy = 0;
  visible = true;
  /** Whether it throws a shadow. */
  cast = true;
  /** Its triangles, as a slice of the scene's vertices. */
  start = 0;
  count = 0;
  /** The row it writes in the scene's table of placements (renderer.ts), when it draws something. */
  slot = -1;
  /** The frame it was last placed in: a part left out of a frame, hidden or riding on a hidden one, keeps an older stamp. */
  stamp = -1;
  parent: Node | null = null;
  readonly children: Node[] = [];
  readonly world: Mat4 = mat4();
  private readonly local: Mat4 = mat4();

  constructor(readonly name: string) {}

  add<T extends Node>(child: T): T {
    child.parent?.children.splice(child.parent.children.indexOf(child), 1);
    child.parent = this;
    this.children.push(child);
    return child;
  }

  /** Place the node and everything on it in the world, for the frame `stamp`. What is hidden is left where it was. */
  update(parent: Mat4 | null = null, stamp = 0): void {
    if (!this.visible || this.s === 0) return;
    const { s, children } = this;
    if (parent) {
      compose(this.local, this.x, this.y + this.dy, this.z, this.rx + this.drx, this.ry + this.dry, this.rz + this.drz, this.sx * s, (this.sy + this.dsy) * s, this.sz * s);
      multiply(this.world, parent, this.local);
    } else {
      compose(this.world, this.x, this.y + this.dy, this.z, this.rx + this.drx, this.ry + this.dry, this.rz + this.drz, this.sx * s, (this.sy + this.dsy) * s, this.sz * s);
    }
    this.stamp = stamp;
    for (let index = 0; index < children.length; index++) children[index].update(this.world, stamp);
  }

  /** Itself and every node under it that is shown. */
  *shown(): Generator<Node> {
    if (!this.visible || this.s === 0) return;
    yield this;
    for (const child of this.children) yield* child.shown();
  }

  /** Itself and every node under it. */
  *all(): Generator<Node> {
    yield this;
    for (const child of this.children) yield* child.all();
  }
}
