import { between, isDark } from "@/lib/season-stage";

/*
 * Le moteur des feux d'artifice : fusées, étoiles et braises, pour un calque.
 * Les étoiles d'une bombe partent en sphère à la même vitesse et l'air les
 * freine : c'est ce qui donne une vraie fleur, dense au bord. Elles sont tracées
 * par lots de même teinte et de même éclat, pour en montrer un millier.
 */

export const SHELLS = ["peony", "chrysanthemum", "willow", "saturn", "palm", "crossette", "crackle", "heart"] as const;
export type Shell = (typeof SHELLS)[number] | "year";

export interface Burst { x: number; y: number; colour: string; kind: Shell; radius: number }
interface Star {
  x: number; y: number; vx: number; vy: number; life: number; span: number;
  colour: string;
  /** La teinte prise à mi-vie. */
  then: string;
  drag: number; fall: number; tail: number; thick: number;
  /** Braises laissées par seconde. */
  embers: number;
  end: "fade" | "strobe" | "split" | "crackle";
  hold: number; tx: number; ty: number;
}
interface Rocket { x: number; y: number; vx: number; vy: number; top: number; kind: Shell; colour: string; radius: number; age: number }

/** En clair, des teintes assez denses pour se voir sur l'aube. */
const palette = () => (isDark() ? ["#ff5d73", "#ffc84a", "#59b8ff", "#b98bff", "#5cf2b0", "#ff8a3d", "#ff7ad9"] : ["#d02a4e", "#c98a08", "#1f6fd1", "#7a3fd0", "#0f8a5a", "#d9581e", "#c22e96"]);
export const gold = () => (isDark() ? "#ffd27a" : "#b9800c");
const pick = <T,>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)];
const MAX_STARS = 1500;
const DRAG = 2.3;
const FALL = 46;

export interface Shells {
  launch: (kind: Shell, x: number, y: number, radius: number, from: { x: number; y: number }) => void;
  /** Quelques étincelles tirées d'un point. */
  spray: (x: number, y: number, count: number) => void;
  /** Dessine un pas ; vrai tant qu'il reste quelque chose en l'air. */
  step: (ink: CanvasRenderingContext2D, dt: number) => boolean;
  busy: () => boolean;
}

export function createShells({ onBurst, writeYear }: { onBurst: (burst: Burst) => void; writeYear: () => { x: number; y: number }[] }): Shells {
  const stars: Star[] = [];
  const rockets: Rocket[] = [];
  const flashes: { x: number; y: number; age: number; colour: string; radius: number }[] = [];

  const add = (x: number, y: number, vx: number, vy: number, options: Partial<Star> = {}) => {
    if (stars.length >= MAX_STARS) return;
    const span = options.span ?? between(1.2, 1.7);
    const colour = options.colour ?? gold();
    stars.push({ x, y, vx, vy, span, colour, then: colour, drag: DRAG, fall: FALL, tail: 0.13, thick: 2.1, embers: 0, end: "fade", hold: 0, tx: 0, ty: 0, ...options, life: span });
  };

  /** Répartit des directions sur une sphère, vue sous un angle au hasard. */
  const sphere = (count: number, throwStar: (dx: number, dy: number, index: number) => void) => {
    const roll = between(0, 6.3);
    for (let index = 0; index < count; index += 1) {
      const z = 1 - (2 * (index + 0.5)) / count;
      const ring = Math.sqrt(1 - z * z);
      const angle = index * 2.39996 + roll;
      throwStar(Math.cos(angle) * ring, z * 0.94 + Math.sin(angle) * ring * 0.34, index);
    }
  };

  const burst = ({ x, y, kind, colour, radius }: Rocket) => {
    onBurst({ x, y, colour, kind, radius });
    flashes.push({ x, y, age: 0, colour, radius });
    const power = radius * DRAG;
    const second = pick(palette());
    switch (kind) {
      case "year":
        for (const point of writeYear()) add(x, y, 0, 0, { hold: 2.1, span: between(1.1, 2), tx: x + point.x, ty: y + point.y, end: "strobe", thick: 2.7, tail: 0.03, fall: 30 });
        return;
      case "willow":
        // Le saule doré : il s'ouvre, puis coule longtemps en laissant ses braises.
        sphere(72, (dx, dy) => add(x, y, dx * power * 0.95, dy * power * 0.85 - 24, { span: between(2.3, 3.2), drag: 1.75, fall: 58, tail: 0.22, thick: 1.8, embers: 8 }));
        return;
      case "palm":
        for (let branch = 0; branch < 9; branch += 1) {
          const angle = (branch / 9) * Math.PI * 2 + between(-0.15, 0.15);
          for (let index = 0; index < 5; index += 1) add(x, y, Math.cos(angle) * power * (1.15 - index * 0.06), Math.sin(angle) * power * (1.05 - index * 0.06) - 30, { colour, then: gold(), span: between(1.7, 2.2), fall: 78, tail: 0.15, thick: 3.2 - index * 0.4, embers: index ? 0 : 16 });
        }
        return;
      case "saturn": {
        sphere(64, (dx, dy) => add(x, y, dx * power * 0.52, dy * power * 0.52, { colour }));
        const tilt = between(-0.6, 0.6);
        for (let index = 0; index < 60; index += 1) {
          const angle = (index / 60) * Math.PI * 2;
          const [a, b] = [Math.cos(angle) * 1.15, Math.sin(angle) * 0.34];
          add(x, y, (a * Math.cos(tilt) - b * Math.sin(tilt)) * power, (a * Math.sin(tilt) + b * Math.cos(tilt)) * power, { colour: second, tail: 0.1 });
        }
        return;
      }
      case "heart":
        for (let index = 0; index < 54; index += 1) {
          const t = (index / 54) * Math.PI * 2;
          add(x, y, (Math.sin(t) ** 3) * power * 0.95, (-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17) * power * 0.95, { colour: isDark() ? "#ff5d73" : "#d02a4e", span: between(1.5, 1.9), fall: 34, tail: 0.04, thick: 2.3 });
        }
        return;
      case "crossette":
        sphere(16, (dx, dy) => add(x, y, dx * power * 0.95, dy * power * 0.95, { colour, then: second, span: between(0.72, 0.8), end: "split", tail: 0.1, thick: 2.6, embers: 14 }));
        return;
      case "crackle":
        sphere(70, (dx, dy) => add(x, y, dx * power * 0.9, dy * power * 0.9, { colour, span: between(0.8, 1.35), end: "crackle" }));
        return;
      case "chrysanthemum":
        sphere(92, (dx, dy) => add(x, y, dx * power, dy * power, { colour: gold(), then: colour, span: between(1.6, 2.1), tail: 0.2, thick: 1.7, embers: 5, end: "strobe" }));
        return;
      default:
        sphere(120, (dx, dy) => add(x, y, dx * power, dy * power, { colour, then: second, embers: 1.5 }));
        sphere(26, (dx, dy) => add(x, y, dx * power * 0.45, dy * power * 0.45, { colour: isDark() ? "#ffffff" : gold(), end: "strobe", span: between(1.3, 1.8) }));
    }
  };

  const lots = new Map<string, { colour: string; light: number; thick: number; path: number[] }>();
  const queue = (star: Star, light: number, colour: string) => {
    const level = Math.max(1, Math.round(light * 5));
    const key = `${colour}${level}${Math.round(star.thick * 2)}`;
    let lot = lots.get(key);
    if (!lot) { lot = { colour, light: level / 5, thick: star.thick, path: [] }; lots.set(key, lot); }
    lot.path.push(star.x, star.y, star.x - star.vx * star.tail, star.y - star.vy * star.tail + 0.1);
  };

  const finish = (star: Star) => {
    if (star.end === "split") {
      for (let index = 0; index < 4; index += 1) {
        const angle = Math.atan2(star.vy, star.vx) + Math.PI / 4 + (index * Math.PI) / 2;
        add(star.x, star.y, Math.cos(angle) * 105, Math.sin(angle) * 105, { colour: star.then, span: between(0.7, 0.95), tail: 0.11, embers: 6 });
      }
    } else if (star.end === "crackle") {
      for (let index = 0; index < 5; index += 1) add(star.x, star.y, between(-120, 120), between(-120, 90), { colour: isDark() ? "#fff6dc" : gold(), span: between(0.14, 0.36), thick: 1.5, drag: 4 });
    }
  };

  return {
    busy: () => rockets.length + stars.length + flashes.length > 0,
    launch: (kind, x, y, radius, from) => {
      if (rockets.length > 12) return;
      const pull = 210;
      const speed = Math.sqrt(2 * pull * Math.max(40, from.y - y));
      rockets.push({ x: from.x, y: from.y, vx: (x - from.x) / (speed / pull), vy: -speed, top: y, kind, colour: pick(palette()), radius, age: 0 });
    },
    spray: (x, y, count) => {
      for (let index = 0; index < count; index += 1) {
        const angle = between(-Math.PI * 0.95, -Math.PI * 0.05);
        const speed = between(70, 250);
        add(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, { span: between(0.4, 0.85), fall: 300, thick: 1.6, tail: 0.04, end: "strobe" });
      }
    },
    step: (ink, dt) => {
      const dark = isDark();
      ink.lineCap = "round";
      if (dark) ink.globalCompositeOperation = "lighter";
      for (let index = flashes.length - 1; index >= 0; index -= 1) {
        const flash = flashes[index];
        flash.age += dt;
        if (flash.age > 0.55) { flashes.splice(index, 1); continue; }
        const fade = (1 - flash.age / 0.55) ** 2;
        const reach = flash.radius * (0.7 + flash.age);
        const halo = ink.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, reach);
        halo.addColorStop(0, dark ? "#ffffff" : flash.colour);
        halo.addColorStop(0.18, flash.colour);
        halo.addColorStop(1, `${flash.colour}00`);
        ink.globalAlpha = fade * (dark ? 0.6 : 0.24);
        ink.fillStyle = halo;
        ink.fillRect(flash.x - reach, flash.y - reach, reach * 2, reach * 2);
      }
      for (let index = rockets.length - 1; index >= 0; index -= 1) {
        const rocket = rockets[index];
        rocket.age += dt;
        rocket.vy += 210 * dt;
        rocket.x += (rocket.vx + Math.sin(rocket.age * 17) * 11) * dt;
        rocket.y += rocket.vy * dt;
        if (rocket.vy > -16 || rocket.y <= rocket.top) { rockets.splice(index, 1); burst(rocket); continue; }
        for (let count = dt * 75; count > Math.random(); count -= 1) add(rocket.x, rocket.y, between(-13, 13), between(15, 60), { span: between(0.25, 0.75), thick: 1.3, tail: 0.02, end: "strobe" });
        ink.globalAlpha = 0.95;
        ink.strokeStyle = dark ? "#fff0cc" : gold();
        ink.lineWidth = 2.2;
        ink.beginPath();
        ink.moveTo(rocket.x, rocket.y);
        ink.lineTo(rocket.x - rocket.vx * 0.05, rocket.y - rocket.vy * 0.06);
        ink.stroke();
      }
      lots.clear();
      for (let index = stars.length - 1; index >= 0; index -= 1) {
        const star = stars[index];
        if (star.hold > 0) {
          // Les étoiles de l'année rejoignent leur place et y scintillent avant de couler.
          star.hold -= dt;
          const pull = Math.min(1, dt * 6);
          star.vx = ((star.tx - star.x) * pull) / dt;
          star.vy = ((star.ty - star.y) * pull) / dt;
          if (star.hold <= 0) { star.vx = between(-14, 14); star.vy = between(-8, 16); }
        } else {
          star.life -= dt;
          const slow = Math.exp(-star.drag * dt);
          star.vx *= slow;
          star.vy = star.vy * slow + star.fall * dt;
        }
        if (star.life <= 0) {
          stars[index] = stars[stars.length - 1];
          stars.pop();
          finish(star);
          continue;
        }
        star.x += star.vx * dt;
        star.y += star.vy * dt;
        const left = star.life / star.span;
        if (star.embers && left > 0.2 && Math.random() < star.embers * dt) add(star.x, star.y, between(-6, 6), between(-4, 8), { colour: star.then, span: between(0.35, 0.9), thick: 1.1, fall: 26, tail: 0.01, end: "strobe" });
        if (star.end === "strobe" && left < 0.55 && Math.random() < 0.42) continue;
        queue(star, Math.min(1, left * 1.7), dark && left > 0.9 && !star.tx ? "#ffffff" : left > 0.52 ? star.colour : star.then);
      }
      for (const { colour, light, thick, path } of lots.values()) {
        ink.beginPath();
        for (let index = 0; index < path.length; index += 4) { ink.moveTo(path[index], path[index + 1]); ink.lineTo(path[index + 2], path[index + 3]); }
        ink.strokeStyle = colour;
        if (dark && thick > 1.4) {
          ink.globalAlpha = light * 0.2;
          ink.lineWidth = thick * 3.6;
          ink.stroke();
        }
        ink.globalAlpha = light;
        ink.lineWidth = thick;
        ink.stroke();
      }
      ink.globalAlpha = 1;
      ink.globalCompositeOperation = "source-over";
      return rockets.length + stars.length + flashes.length > 0;
    },
  };
}
