import type { Node } from "./node";
import type { Timeline } from "./anim";

/*
 * Moves a story is written with. Each takes the time it starts at, in seconds
 * from the beginning of the loop, and returns the time it ends at: a story is
 * a chain of these, so nothing depends on where the timeline's cursor is.
 */

type Targets = Node | Node[];

/** Appear with a small overshoot. */
export function pop(story: Timeline, at: number, target: Targets, size = 1, duration = 0.34): number {
  story.fromTo(target, { s: 0 }, { s: size, duration, ease: "back.out(2.6)" }, at);
  return at + duration;
}

/** Shrink away. */
export function vanish(story: Timeline, at: number, target: Targets, duration = 0.2): number {
  story.to(target, { s: 0, duration, ease: "back.in(2.2)" }, at);
  return at + duration;
}

/** A jump on the spot, with a squash before and after. */
export function hopUp(story: Timeline, at: number, node: Node, height = 0.9): number {
  const y = node.y;
  story.to(node, { sy: 0.88, duration: 0.08, ease: "power1.out" }, at);
  story.to(node, { y: y + height, sy: 1.06, duration: 0.2, ease: "power2.out" }, at + 0.08);
  story.to(node, { y, duration: 0.18, ease: "power2.in" }, at + 0.28);
  story.to(node, { sy: 0.9, duration: 0.06 }, at + 0.46);
  story.to(node, { sy: 1, duration: 0.4, ease: "elastic.out(1.2, 0.4)" }, at + 0.52);
  return at + 0.7;
}

/** Shake from side to side and come to rest: something that refuses, or is rattled. */
export function rattle(story: Timeline, at: number, node: Node, field: "rz" | "ry" | "rx" | "x" = "rz", amount = 9, times = 4): number {
  const rest = node[field];
  for (let index = 0; index < times; index++) {
    story.to(node, { [field]: rest + (index % 2 ? -amount : amount) * (1 - index / (times + 1)), duration: 0.06, ease: "power1.inOut" }, at + index * 0.06);
  }
  story.to(node, { [field]: rest, duration: 0.3, ease: "elastic.out(1.4, 0.3)" }, at + times * 0.06);
  return at + times * 0.06 + 0.3;
}

/** Hold the story still until `at`, so a loop ends on a pause. */
export function hold(story: Timeline, at: number): void {
  story.to({}, { duration: 0.01 }, at);
}
