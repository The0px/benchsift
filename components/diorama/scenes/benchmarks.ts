import { Cat } from "../cat";
import { hold, pop, vanish } from "../moves";
import { CHECK, mark } from "../props";
import type { Scene } from "../play";

/*
 * The benchmarks hub: three test stands for what the site measures, a score
 * chart, a stopwatch and stacks of coins for the price. The cat goes from one
 * to the next; each runs its test and earns its tick.
 */

const STANDS = [-4.9, 0, 4.9] as const;
const Z = -1.1;
const TOP = 0.9;
const BARS = [1.9, 1.3, 0.75];
const COINS = [[-0.7, 0], [-0.7, 1], [-0.7, 2], [-0.7, 3], [0.05, 0], [0.05, 1], [0.8, 0]] as const;
const COIN = 0.2;
const HOME: [number, number, number] = [-2.4, 0, 2.3];

const benchmarks: Scene = {
  view: { yaw: 22, pitch: 22, lift: 0.8 },
  rest: 2.2,

  build(kit) {
    kit.tile(16.8, 7.8);
    STANDS.forEach((x, index) => {
      kit.part(`stand${index}`, [x, 0, Z], (s) => {
        s.box(0, 0, 0, 3.5, TOP - 0.22, 2.7, "h3", { bevel: 0.1 });
        s.box(0, TOP - 0.22, 0, 3.8, 0.22, 3, "h2", { bevel: 0.08 });
      });
      kit.part(`tick${index}`, [x, 4.5, Z], (s) => mark(s, CHECK, 0, 0, 0, 0.17, "green"), { flat: true });
    });

    // The score: three bars before a dark panel.
    kit.part("panel", [STANDS[0], TOP, Z - 0.95], (s) => {
      s.box(0, 0, 0, 3.1, 2.6, 0.24, "metal1", { bevel: 0.07 });
      s.box(0, 0.16, 0.1, 2.8, 2.28, 0.08, "night", { bevel: 0.02 });
      for (let line = 0; line < 3; line++) s.box(0, 0.6 + line * 0.62, 0.15, 2.6, 0.03, 0.02, "metal3", { bevel: 0 });
    });
    BARS.forEach((height, index) => {
      const bar = kit.part(`bar${index}`, [STANDS[0] - 0.85 + index * 0.85, TOP, Z - 0.3], (s) => s.box(0, 0, 0, 0.6, 1, 0.6, (["yellow", "rose", "sky"] as const)[index], { bevel: 0.06, glow: 0.25 }));
      bar.sy = height;
    });

    // The speed: a stopwatch whose hand goes round.
    kit.part("watch", [STANDS[1], TOP, Z - 0.2], (s) => {
      s.box(0, 0, 0, 1.5, 0.36, 0.8, "metal3", { bevel: 0.06 });
      s.cyl(0, 1.33, 0, 1.25, 0.54, "yellow", { sides: 28, turn: [90, 0, 0] });
      s.cyl(0, 1.57, 0.27, 1.02, 0.06, "white", { sides: 28, turn: [90, 0, 0] });
      for (let hour = 0; hour < 12; hour++) s.within(0, 1.6, 0.31, [0, 0, hour * 30], () => s.box(0, 0.76, 0, 0.07, hour % 3 ? 0.12 : 0.2, 0.03, "ink", { bevel: 0 }));
      s.box(0, 2.82, 0, 0.36, 0.3, 0.36, "metal2", { bevel: 0.05 });
      s.within(0, 1.6, 0, [0, 0, -45], () => s.box(0, 1.22, 0, 0.28, 0.24, 0.3, "metal2", { bevel: 0.05 }));
    });
    kit.part("hand", [STANDS[1], TOP + 1.6, Z + 0.14], (s) => {
      s.box(0, -0.12, 0, 0.11, 0.95, 0.05, "red", { bevel: 0.02 });
      s.cyl(0, -0.07, 0, 0.13, 0.14, "ink", { sides: 12, turn: [90, 0, 0] });
    }, { flat: true });

    // The price: coins in three stacks.
    COINS.forEach(([x, level], index) => {
      kit.part(`coin${index}`, [STANDS[2] + x, TOP + level * COIN, Z + (x === 0.05 ? 0.3 : -0.2)], (s) => {
        s.cyl(0, 0, 0, 0.5, COIN - 0.03, "gold", { sides: 18 });
        s.cyl(0, COIN - 0.03, 0, 0.4, 0.03, "yellow", { sides: 18 });
      });
    });

    const cat = new Cat(kit, HOME, 0, "sit");
    cat.root.s = 0.8;
    return cat;
  },

  play({ story, $, many, cat, emit }) {
    const [bars, ticks, coins, hand] = [many("bar", 3), many("tick", 3), many("coin", COINS.length), $("hand")];
    // Start over: the bars fall, the coins and the ticks go.
    let t = 0.7;
    vanish(story, t, ticks, 0.22);
    story.to(bars, { sy: 0.08, duration: 0.3, ease: "power2.in", stagger: 0.05 }, t);
    vanish(story, t + 0.1, coins, 0.2);
    t += 0.7;

    // The score.
    t = cat.walk(story, t, [STANDS[0] + 0.4, 2.2], { face: -172 });
    bars.forEach((bar, index) => story.to(bar, { sy: BARS[index], duration: 0.7, ease: "elastic.out(1, 0.55)" }, t + index * 0.14));
    cat.look(story, t, 0, 22, 1);
    t += 1.05;
    pop(story, t, ticks[0]);
    emit(t, "star", [STANDS[0] + 1.4, 5.2, Z], 1);

    // The speed.
    t = cat.walk(story, t + 0.3, [STANDS[1] + 0.3, 2.2], { face: -176 });
    story.fromTo(hand, { rz: 0 }, { rz: -720, duration: 1.1, ease: "power2.inOut" }, t);
    t += 1.15;
    pop(story, t, ticks[1]);
    emit(t, "star", [STANDS[1] - 1.3, 5.1, Z], 1);

    // The price.
    t = cat.walk(story, t + 0.3, [STANDS[2] - 0.2, 2.2], { face: 178 });
    coins.forEach((coin, index) => {
      const at = t + index * 0.11;
      const y = TOP + COINS[index][1] * COIN;
      story.set(coin, { s: 1 }, at);
      story.fromTo(coin, { y: y + 3 }, { y, duration: 0.3, ease: "power2.in" }, at);
      story.fromTo(coin, { sy: 0.6 }, { sy: 1, duration: 0.3, ease: "elastic.out(1.3, 0.4)" }, at + 0.3);
    });
    t += coins.length * 0.11 + 0.45;
    pop(story, t, ticks[2]);
    emit(t, "star", [STANDS[2] + 1.5, 5, Z], 1);
    t = cat.bounce(story, t + 0.1, 0.9);

    // Back to its place.
    t = cat.walk(story, t + 0.1, [HOME[0], HOME[2]], { face: 0 });
    cat.nod(story, t + 0.1, 2);
    hold(story, t + 1.6);
  },
};

export default benchmarks;
