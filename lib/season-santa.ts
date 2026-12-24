import type { Backdrop } from "@/lib/season-backdrop";
import { between, CALM, isDark, prefersStill, runFrames, watchPresence } from "@/lib/season-stage";
import { GIFT_EVENT, SLEIGH_EVENT } from "@/lib/season-tree";
import { moonAt } from "@/lib/season-winter";

/*
 * Le traîneau du Père Noël, dans le ciel du panorama : derrière la page, devant
 * la lune. Tout l'attelage suit une même courbe, chacun avec son retard : c'est
 * ce qui le fait onduler, plonger et boucler. Entre deux passages, rien n'est
 * dessiné et le calque rend sa mémoire.
 */

const FIRST_PASS = 5000;
const GREETING = 900;
/** Les écarts entre le premier renne, les suivants et le traîneau, le long de la courbe. */
const TEAM = [0, 56, 112];
const SLEIGH = 196;
const SPEED = 250;

/** Un point de passage : x et y en parts du panorama, puis la taille, qui dit la distance. */
type Pass = readonly [number, number, number];
interface Flight { loops: boolean; passes: (aspect: number, moon: { x: number; y: number }) => Pass[] }

const FLIGHTS: Record<"moon" | "loop" | "turn", Flight> = {
  // Il sort de derrière les montagnes, minuscule, et vient passer devant la lune.
  moon: { loops: false, passes: (_, moon) => [[0.1, 0.78, 0.38], [0.19, 0.54, 0.44], [0.32, 0.31, 0.54], [0.48, 0.24, 0.66], [0.65, 0.4, 0.8], [moon.x - 0.03, moon.y + 0.03, 0.86], [1.02, 0.36, 1.05], [1.3, 0.62, 1.25], [1.6, 0.8, 1.3]] },
  loop: { loops: true, passes: (aspect) => {
    const reach = 0.145;
    const circle = Array.from({ length: 9 }, (_, index): Pass => {
      const angle = (index / 8) * Math.PI * 2;
      return [0.6 + (Math.sin(angle) * reach * 1.25 + (index - 4) * 0.02) / aspect, 0.35 + Math.cos(angle) * reach, 0.56 + index * 0.012];
    });
    return [[-0.3, 0.42, 0.5], [-0.05, 0.36, 0.5], [0.18, 0.24, 0.52], [0.4, 0.42, 0.54], ...circle, [0.76, 0.44, 0.74], [0.9, 0.3, 0.86], [1.15, 0.26, 1.1], [1.6, 0.3, 1.2]];
  } },
  // Il traverse au loin, fait demi-tour vers nous et repasse tout près.
  turn: { loops: false, passes: () => [[1.2, 0.3, 0.32], [1, 0.33, 0.34], [0.8, 0.23, 0.4], [0.62, 0.25, 0.46], [0.49, 0.24, 0.54], [0.42, 0.33, 0.64], [0.47, 0.45, 0.76], [0.6, 0.45, 0.88], [0.78, 0.33, 0.98], [0.96, 0.4, 1.08], [1.25, 0.26, 1.2], [1.7, 0.2, 1.25]] },
};
const PROGRAMME = ["moon", "loop", "turn"] as const;

interface Spot { x: number; y: number; scale: number; angle: number; facing: number }
interface Mark extends Spot { along: number }
interface Dust { x: number; y: number; vx: number; vy: number; life: number; span: number; size: number; phase: number }
interface Parcel { x: number; y: number; vy: number; age: number; scale: number }

/** Relève la courbe à pas réguliers ; `along` compte en tailles de traîneau, pour garder les écarts au loin. */
function plot(passes: Pass[], width: number, height: number, size: number, loops: boolean): Mark[] {
  const marks: Mark[] = [];
  let along = 0;
  const spline = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  for (let leg = 0; leg < passes.length - 1; leg += 1) {
    const [a, b, c, d] = [passes[Math.max(0, leg - 1)], passes[leg], passes[leg + 1], passes[Math.min(passes.length - 1, leg + 2)]];
    for (let index = 0; index < 48; index += 1) {
      const t = index / 48;
      const mark: Mark = { x: spline(a[0], b[0], c[0], d[0], t) * width, y: spline(a[1], b[1], c[1], d[1], t) * height, scale: spline(a[2], b[2], c[2], d[2], t) * size, angle: 0, facing: 1, along: 0 };
      const last = marks.at(-1);
      if (last) along += Math.hypot(mark.x - last.x, mark.y - last.y) / ((mark.scale + last.scale) / 2);
      mark.along = along;
      marks.push(mark);
    }
  }
  let turned = 0;
  marks.forEach((mark, index) => {
    const before = marks[Math.max(0, index - 1)];
    const after = marks[Math.min(marks.length - 1, index + 1)];
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    if (loops) {
      // L'angle se cumule : dans la boucle, l'attelage a vraiment la tête en bas.
      const raw = Math.atan2(dy, dx);
      turned += Math.atan2(Math.sin(raw - turned), Math.cos(raw - turned));
      mark.angle = turned;
    } else {
      // Au demi-tour, il pivote : son profil se resserre, puis s'ouvre dans l'autre sens.
      const run = Math.hypot(dx, dy) || 1;
      mark.facing = Math.max(-1, Math.min(1, (dx / run) * 1.7));
      mark.angle = Math.atan2(dy, Math.abs(dx) + run * 0.35);
    }
  });
  return marks;
}

function spotAt(marks: Mark[], along: number): Spot {
  let low = 0;
  let high = marks.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (marks[middle].along <= along) low = middle; else high = middle;
  }
  const [a, b] = [marks[low], marks[high]];
  const share = Math.max(0, Math.min(1, (along - a.along) / (b.along - a.along || 1)));
  const mix = (from: number, to: number) => from + (to - from) * share;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), scale: mix(a.scale, b.scale), angle: mix(a.angle, b.angle), facing: mix(a.facing, b.facing) };
}

function line(ink: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], colour: string, width: number): void {
  ink.strokeStyle = colour;
  ink.lineWidth = width;
  ink.beginPath();
  points.forEach(([x, y]) => ink.lineTo(x, y));
  ink.stroke();
}
function disc(ink: CanvasRenderingContext2D, x: number, y: number, radius: number, colour: string): void {
  ink.fillStyle = colour;
  ink.beginPath();
  ink.arc(x, y, radius, 0, 6.3);
  ink.fill();
}
/** Une étincelle à quatre branches. */
function gleam(ink: CanvasRenderingContext2D, x: number, y: number, reach: number): void {
  ink.beginPath();
  ink.moveTo(x, y - reach);
  for (const [dx, dy] of [[reach, 0], [0, reach], [-reach, 0], [0, -reach]]) ink.quadraticCurveTo(x, y, x + dx, y + dy);
  ink.fill();
}

export function startSanta(backdrop: Backdrop, invited: boolean): () => void {
  if (prefersStill()) return () => {};
  const presence = watchPresence();
  const dust: Dust[] = [];
  let parcel: Parcel | null = null;
  let marks: Mark[] | null = null;
  let timer = 0;
  let time = 0;
  let along = 0;
  let turn = 0;
  let dropAt = 0;
  /** Le balancement du traîneau : il suit l'attelage avec un temps de retard, et dépasse un peu. */
  let swing = 0;
  let swingSpeed = 0;
  let trail: { x: number; y: number; scale: number; age: number }[] = [];

  const drawDeer = (ink: CanvasRenderingContext2D, gait: number, leader: boolean) => {
    const coat = "#8f5d36";
    const far = "#67421f";
    ink.save();
    ink.rotate(Math.sin(gait + 0.6) * 0.09);
    ink.translate(0, -Math.abs(Math.sin(gait / 2 + 0.4)) * 3);
    // Le galop : la hanche balance, le genou se replie quand la patte revient.
    const leg = (hip: number, phase: number, colour: string, front: boolean) => {
      const reach = Math.sin(gait + phase);
      const fold = Math.max(0, Math.cos(gait + phase));
      const thigh = (front ? 0.25 : -0.2) + reach * 0.85;
      const shin = thigh + (front ? -1 : 0.75) * fold * 1.25;
      const knee = [hip + Math.sin(thigh) * 9, 4 + Math.cos(thigh) * 9] as const;
      const hoof = [knee[0] + Math.sin(shin) * 9.5, knee[1] + Math.cos(shin) * 9.5] as const;
      line(ink, [[hip, 3], knee], colour, 3.4);
      line(ink, [knee, hoof], colour, 2.1);
      disc(ink, hoof[0], hoof[1], 1.4, "#2b1a10");
    };
    leg(-10, 0.5, far, false);
    leg(9, 2.5, far, true);
    ink.fillStyle = coat;
    ink.beginPath();
    ink.moveTo(-15, -4);
    ink.bezierCurveTo(-10, -9.5, 2, -7, 8, -8);
    ink.bezierCurveTo(12, -10, 13.5, -15, 16, -21);
    ink.lineTo(22, -16);
    ink.bezierCurveTo(20, -9, 19, 0, 13, 5);
    ink.bezierCurveTo(6, 8, 0, 3.5, -8, 5.5);
    ink.bezierCurveTo(-15, 7, -18, 1, -15, -4);
    ink.fill();
    ink.fillStyle = "#e6cfae";
    ink.beginPath(); ink.moveTo(20, -12); ink.quadraticCurveTo(19, -1, 13, 4.5); ink.quadraticCurveTo(14, -4, 17.5, -13); ink.fill();
    leg(-12, 0, coat, false);
    leg(11, 2.1, coat, true);
    const nod = Math.sin(gait + 1.2) * 0.1;
    ink.save();
    ink.translate(18, -18);
    ink.rotate(nod);
    ink.fillStyle = coat;
    ink.beginPath(); ink.moveTo(-3, -4); ink.quadraticCurveTo(3, -7, 7, -2.5); ink.lineTo(12, 0.5); ink.quadraticCurveTo(13, 4, 8, 4.2); ink.quadraticCurveTo(1, 5.5, -3, 3); ink.fill();
    ink.beginPath(); ink.ellipse(-4, -4.6, 3.8, 1.6, 0.5 + nod * 3, 0, 6.3); ink.fill();
    const antler = isDark() ? "#e2c59a" : "#a47a4a";
    for (const [lean, thick] of [[-2.5, 1.3], [1.5, 1.7]] as const) {
      ink.strokeStyle = antler;
      ink.lineWidth = thick;
      ink.beginPath();
      ink.moveTo(0, -4); ink.bezierCurveTo(-5 + lean, -9, -6 + lean, -14, 0 + lean, -20);
      ink.moveTo(-3.6 + lean * 0.8, -10); ink.quadraticCurveTo(-8 + lean, -12, -9 + lean, -16);
      ink.moveTo(-3.6 + lean, -14); ink.quadraticCurveTo(1 + lean, -14, 3 + lean, -18);
      ink.stroke();
    }
    disc(ink, 4.4, -1.8, 1, "#1d1510");
    if (leader) {
      ink.globalAlpha = 0.24 + Math.sin(time * 6) * 0.07;
      disc(ink, 12.4, 1.4, 9, "#ff4d4d");
      ink.globalAlpha = 1;
      disc(ink, 12.4, 1.4, 2.7, "#ee2733");
      disc(ink, 11.7, 0.6, 0.8, "#ffd9d9");
    } else disc(ink, 12, 1.4, 1.5, "#2a1a10");
    ink.restore();
    disc(ink, -16, -4.5, 2.7, "#f3e6d3");
    line(ink, [[9.5, -9], [12, 5]], "#c8313c", 2.8);
    line(ink, [[-3, -7], [-2, 4.5]], "#c8313c", 2);
    disc(ink, 12.5, 6, 1.9, "#f2c14e");
    ink.restore();
  };

  /** Le traîneau, son attache au milieu des patins. */
  const drawSleigh = (ink: CanvasRenderingContext2D) => {
    ink.save();
    ink.translate(-34, -4);
    const gold = "#e0a526";
    // Le sac et ses paquets.
    ink.fillStyle = "#7a5230";
    ink.beginPath(); ink.moveTo(8, 2); ink.bezierCurveTo(-3, -16, 4, -31, 17, -30); ink.bezierCurveTo(31, -30, 33, -12, 29, 2); ink.fill();
    ink.save(); ink.translate(13, -31); ink.rotate(-0.25); ink.fillStyle = "#2f8f5b"; ink.fillRect(-6, -6, 12, 11); ink.fillStyle = "#f6e3a8"; ink.fillRect(-1.2, -6, 2.4, 11); ink.restore();
    ink.save(); ink.translate(25, -30); ink.rotate(0.3); ink.fillStyle = "#3a6fc4"; ink.fillRect(-5, -5, 10, 9); ink.fillStyle = "#f6e3a8"; ink.fillRect(-5, -1.6, 10, 2.2); ink.restore();
    // Le Père Noël.
    ink.fillStyle = "#c8232f";
    ink.beginPath(); ink.moveTo(31, 3); ink.bezierCurveTo(29, -17, 36, -24, 44, -23); ink.bezierCurveTo(53, -21, 55, -8, 54, 3); ink.fill();
    ink.fillStyle = "#1f1a17"; ink.fillRect(31, -6, 23.5, 3.4);
    ink.fillStyle = gold; ink.fillRect(43, -6.6, 5, 4.6);
    // Une main tient les rênes, l'autre salue par moments.
    const pull = Math.sin(time * 9) * 1.2;
    line(ink, [[44, -16], [54, -12 + pull], [62, -14 + pull]], "#a91b26", 5.4);
    disc(ink, 63, -14 + pull, 3, "#1f1a17");
    const hail = Math.max(0, Math.sin(time * 0.9)) ** 0.5;
    const wave = Math.sin(time * 11) * 4 * hail;
    line(ink, [[37, -17], [32 - hail * 3, -14 - hail * 11], [30 + wave, -8 - hail * 27]], "#c8232f", 5);
    disc(ink, 30 + wave, -9 - hail * 28, 2.9, "#1f1a17");
    disc(ink, 46, -28, 6.6, "#f3c6a2");
    ink.fillStyle = "#ffffff";
    ink.beginPath(); ink.moveTo(40, -29); ink.quadraticCurveTo(39, -16, 48, -15); ink.quadraticCurveTo(56, -18, 53, -27); ink.quadraticCurveTo(47, -23, 40, -29); ink.fill();
    disc(ink, 52.6, -29, 1.7, "#eb9c86");
    disc(ink, 49.6, -31, 0.9, "#1d1510");
    // Le bonnet flotte au vent de la course.
    const flap = Math.sin(time * 8) * 2;
    ink.fillStyle = "#c8232f";
    ink.beginPath(); ink.moveTo(39.5, -32); ink.quadraticCurveTo(42, -44, 32, -42 + flap); ink.quadraticCurveTo(45, -49, 53, -33.5); ink.fill();
    line(ink, [[39.5, -32], [53, -33.5]], "#ffffff", 3.6);
    disc(ink, 31, -41.5 + flap, 2.7, "#ffffff");
    // La caisse, devant tout le monde.
    ink.fillStyle = "#a31c28";
    ink.beginPath(); ink.moveTo(-4, -14); ink.quadraticCurveTo(1, -2, 14, -3); ink.lineTo(52, -3); ink.quadraticCurveTo(66, -3, 68, -15); ink.quadraticCurveTo(74, 4, 60, 13); ink.lineTo(9, 13); ink.quadraticCurveTo(-6, 9, -4, -14); ink.fill();
    ink.strokeStyle = gold; ink.lineWidth = 1.8;
    ink.beginPath(); ink.moveTo(-4, -14); ink.quadraticCurveTo(1, -2, 14, -3); ink.lineTo(52, -3); ink.quadraticCurveTo(66, -3, 68, -15); ink.stroke();
    ink.beginPath(); ink.moveTo(16, 5); ink.quadraticCurveTo(33, 10, 51, 5); ink.stroke();
    line(ink, [[16, 13], [14, 20]], gold, 1.8);
    line(ink, [[52, 13], [54, 20]], gold, 1.8);
    ink.beginPath(); ink.moveTo(-3, 20.5); ink.lineTo(66, 20.5); ink.bezierCurveTo(80, 20, 82, 5, 73, 6); ink.stroke();
    ink.restore();
  };

  const drawTrail = (ink: CanvasRenderingContext2D, dt: number, dark: boolean) => {
    trail.forEach((point) => { point.age += dt; point.y += dt * 4; });
    trail = trail.filter(({ age }) => age < 2.6);
    if (dark) ink.globalCompositeOperation = "lighter";
    // Le ruban de lumière s'affine et s'éteint derrière les patins.
    ink.lineCap = "butt";
    for (let index = 1; index < trail.length; index += 1) {
      const [a, b] = [trail[index - 1], trail[index]];
      const fresh = 1 - b.age / 2.6;
      ink.globalAlpha = fresh * fresh * (dark ? 0.2 : 0.26);
      line(ink, [[a.x, a.y], [b.x, b.y]], dark ? "#ffc766" : "#eebb52", (2 + fresh * 17) * b.scale);
      ink.globalAlpha = fresh * fresh * 0.62;
      line(ink, [[a.x, a.y], [b.x, b.y]], dark ? "#ffe9b8" : "#d99a1c", (0.4 + fresh * 2.8) * b.scale);
    }
    for (let index = dust.length - 1; index >= 0; index -= 1) {
      const grain = dust[index];
      grain.life -= dt;
      if (grain.life <= 0) { dust.splice(index, 1); continue; }
      grain.vx *= 1 - dt * 1.4;
      grain.vy += dt * 9;
      grain.x += (grain.vx + Math.sin(time * 2 + grain.phase) * 5) * dt;
      grain.y += grain.vy * dt;
      const left = grain.life / grain.span;
      ink.globalAlpha = Math.min(1, left * 1.6) * (0.35 + 0.65 * Math.abs(Math.sin(time * 5 + grain.phase)));
      ink.fillStyle = dark ? (grain.phase > 3 ? "#fff3cf" : "#ffd27a") : grain.phase > 3 ? "#d18f12" : "#b8750a";
      if (grain.size > 1.25) gleam(ink, grain.x, grain.y, grain.size * 3.1 * (0.5 + left * 0.5));
      else { ink.beginPath(); ink.arc(grain.x, grain.y, grain.size, 0, 6.3); ink.fill(); }
    }
    ink.globalAlpha = 1;
    ink.globalCompositeOperation = "source-over";
    ink.lineCap = "round";
  };

  /** Un cadeau descend en parachute et se perd derrière les collines. */
  const drawParcel = (ink: CanvasRenderingContext2D, dt: number) => {
    if (!parcel) return;
    parcel.age += dt;
    const open = Math.min(1, Math.max(0, (parcel.age - 0.45) / 0.5));
    parcel.vy += (open ? 24 - parcel.vy : 160) * dt * (open ? 3 : 1);
    parcel.y += parcel.vy * dt;
    parcel.x += Math.sin(parcel.age * 1.5) * 9 * dt * open;
    if (parcel.y > backdrop.height * 0.95) { parcel = null; return; }
    ink.save();
    ink.translate(parcel.x, parcel.y);
    ink.scale(parcel.scale, parcel.scale);
    ink.rotate(Math.sin(parcel.age * 1.5 + 0.6) * 0.2 * open);
    if (open) {
      ink.save();
      ink.translate(0, -30);
      ink.scale(0.25 + open * 0.75, open);
      ink.strokeStyle = isDark() ? "#d9e6ea" : "#7d6a58";
      ink.lineWidth = 0.7;
      ink.beginPath();
      for (const x of [-17, -6, 6, 17]) { ink.moveTo(x, 0); ink.lineTo(0, 24); }
      ink.stroke();
      for (let slice = 0; slice < 5; slice += 1) {
        const [from, to] = [-18 + slice * 7.2, -10.8 + slice * 7.2];
        ink.fillStyle = slice % 2 ? "#fff6ec" : "#d5303c";
        ink.beginPath();
        ink.moveTo(from, 0);
        ink.quadraticCurveTo(from * 0.9, -15, 0, -18);
        ink.quadraticCurveTo(to * 0.9, -15, to, 0);
        ink.quadraticCurveTo((from + to) / 2, -3.4, from, 0);
        ink.fill();
      }
      ink.restore();
    }
    ink.fillStyle = "#2f8f5b"; ink.fillRect(-6.5, -6, 13, 12);
    ink.fillStyle = "#ffe08a"; ink.fillRect(-1.3, -6, 2.6, 12); ink.fillRect(-6.5, -1.5, 13, 2.6);
    ink.restore();
  };

  const place = (ink: CanvasRenderingContext2D, { x, y, scale, facing }: Spot, angle: number, draw: () => void) => {
    ink.save();
    ink.translate(x, y);
    // Jamais tout à fait plat : au milieu du demi-tour, il garde un peu d'épaisseur.
    const profile = Math.abs(facing) < 0.16 ? (facing < 0 ? -0.16 : 0.16) : facing;
    ink.scale(scale * profile, scale);
    ink.rotate(angle);
    draw();
    ink.restore();
  };

  const step = (dt: number) => {
    const ink = backdrop.stage();
    if (!marks || !ink) return null;
    time += dt;
    const dark = isDark();
    const end = marks[marks.length - 1].along;
    const lead = spotAt(marks, along);
    // Il prend de la vitesse en plongeant et ralentit en montant.
    along += dt * SPEED * (1 + Math.max(-0.35, Math.min(0.6, Math.sin(lead.angle) * 0.75)));
    ink.clearRect(0, 0, backdrop.width, backdrop.height);
    ink.lineCap = ink.lineJoin = "round";

    const flying = along - SLEIGH < end - 60;
    const course = marks;
    const bob = (spot: Spot, lag: number): Spot => ({ ...spot, y: spot.y + Math.sin(time * 4.4 - lag) * 3.2 * spot.scale });
    const team = TEAM.map((gap, index) => bob(spotAt(course, along - gap), index * 0.9));
    const sleigh = bob(spotAt(course, along - SLEIGH), 3);
    swingSpeed += ((sleigh.angle - swing) * 46 - swingSpeed * 5.5) * dt;
    swing += swingSpeed * dt;

    if (flying && along > SLEIGH * 0.7) {
      const back = { x: sleigh.x - Math.cos(swing) * 30 * sleigh.scale * sleigh.facing, y: sleigh.y + (18 - Math.sin(swing) * 30) * sleigh.scale };
      const last = trail.at(-1);
      if (!last || Math.hypot(last.x - back.x, last.y - back.y) > 3) trail.push({ ...back, scale: sleigh.scale, age: 0 });
      for (let count = dt * 85; count > Math.random() && dust.length < 260; count -= 1) {
        const span = between(1, 2.8);
        dust.push({ x: back.x + between(-14, 24) * sleigh.scale, y: back.y + between(-5, 5) * sleigh.scale, vx: between(-16, 16), vy: between(-9, 12), life: span, span, size: between(0.5, 1.7) * (0.55 + sleigh.scale * 0.6), phase: between(0, 6.3) });
      }
      if (dropAt && along > dropAt) { dropAt = 0; parcel = { x: sleigh.x, y: sleigh.y, vy: -14, age: 0, scale: Math.max(0.6, sleigh.scale * 1.05) }; }
    }
    drawTrail(ink, dt, dark);
    drawParcel(ink, dt);

    if (flying) {
      // Les rênes pendent d'un harnais à l'autre et tressautent avec l'allure.
      const hold = (spot: Spot, angle: number, x: number, y: number) => {
        const [dx, dy] = [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
        return [spot.x + dx * spot.scale * spot.facing, spot.y + dy * spot.scale] as const;
      };
      let from = hold(sleigh, swing, 29, -17);
      for (let index = team.length - 1; index >= 0; index -= 1) {
        const to = hold(team[index], team[index].angle, 10, -5);
        ink.strokeStyle = dark ? "#e0ba70" : "#7a4a20";
        ink.lineWidth = 1.3 * team[index].scale;
        ink.beginPath();
        ink.moveTo(...from);
        ink.quadraticCurveTo((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + (7 + Math.sin(time * 9 + index) * 2.5) * team[index].scale, ...to);
        ink.stroke();
        from = to;
      }
      place(ink, sleigh, swing, () => drawSleigh(ink));
      for (let index = team.length - 1; index >= 0; index -= 1) place(ink, team[index], team[index].angle, () => drawDeer(ink, time * 12.5 - index * 0.9, index === 0));
    }
    // Il se dessine dans les mêmes images que la neige : à 60 par seconde, il doublerait leur coût.
    if (flying || dust.length || parcel) return CALM;
    marks = null;
    trail = [];
    backdrop.rest();
    plan(between(35_000, 70_000));
    window.dispatchEvent(new Event(GIFT_EVENT));
    return null;
  };
  const frames = runFrames(step, { idleAfter: Infinity });

  const fly = () => {
    if (marks) return;
    if (document.hidden || !presence.present() || !backdrop.visible() || !backdrop.width) { plan(6000); return; }
    const { width, height } = backdrop;
    const flight = FLIGHTS[PROGRAMME[turn % PROGRAMME.length]];
    turn += 1;
    const moon = moonAt(width, height);
    const size = Math.max(0.5, Math.min(0.92, width / 1350));
    marks = plot(flight.passes(width / height, { x: moon.x / width, y: moon.y / height }), width, height, size, flight.loops);
    // Rien à voir hors de l'écran : il commence à son bord.
    along = (marks.find(({ x }) => x > -40 && x < width + 40) ?? marks[0]).along;
    swing = marks[0].angle;
    swingSpeed = 0;
    dropAt = marks[marks.length - 1].along * between(0.45, 0.6);
    frames.wake();
  };
  const plan = (delay: number) => { clearTimeout(timer); timer = window.setTimeout(fly, delay); };
  const onCall = () => { if (!marks) plan(700); };
  window.addEventListener(SLEIGH_EVENT, onCall);
  plan(invited ? GREETING : FIRST_PASS);
  return () => {
    clearTimeout(timer);
    window.removeEventListener(SLEIGH_EVENT, onCall);
    frames.stop();
    presence.stop();
    backdrop.rest();
  };
}
