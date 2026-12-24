import { glow, seeded, type Backdrop, type Layer, type Scenery } from "@/lib/season-backdrop";
import { DRIFTING, isDark, prefersStill, runFrames } from "@/lib/season-stage";

/*
 * Le panorama de Noël : une nuit polaire avec son aurore, ou un matin de neige
 * en thème clair. L'aurore est dessinée sur une toile minuscule que le
 * navigateur étire : c'est ce qui la rend floue, et presque gratuite.
 */

const VEIL_WIDTH = 200;
const VEIL_HEIGHT = 60;

/** Ce que le décor garde d'éclat à cet endroit : le texte des pages est à gauche, et partout sur téléphone et tablette. */
function bright(x: number, width: number): number {
  if (width < 1000) return 0;
  const share = Math.max(0, Math.min(1, (x / width - 0.42) / 0.24));
  return share * share * (3 - 2 * share);
}

interface Star { x: number; y: number; size: number; phase: number }

export function moonAt(width: number, height: number): { x: number; y: number; radius: number } {
  // Plus l'écran est étroit, plus elle se range dans le coin : le texte prend toute la largeur.
  if (width < 640) return { x: width * 0.93, y: 90, radius: 12 };
  return width < 1000 ? { x: width * 0.92, y: height * 0.21, radius: 25 } : { x: width * 0.84, y: height * 0.33, radius: 43 };
}

function stars(width: number, height: number): Star[] {
  const random = seeded(7);
  return Array.from({ length: Math.round(width / 9) }, () => ({ x: random() * width, y: random() ** 1.3 * height * 0.62, size: 0.45 + random() ** 4 * (width < 1000 ? 0.25 : 1.25), phase: random() * 6.3 }));
}

function drawStar(ink: CanvasRenderingContext2D, { x, y, size }: Star, light: number): void {
  ink.globalAlpha = light;
  ink.fillStyle = "#e9f5ff";
  ink.beginPath();
  if (size < 1.2) ink.arc(x, y, size, 0, 6.3);
  else {
    // Les plus brillantes ont quatre branches.
    const reach = size * 3;
    ink.moveTo(x, y - reach);
    for (const [cx, cy] of [[reach, 0], [0, reach], [-reach, 0], [0, -reach]]) ink.quadraticCurveTo(x, y, x + cx, y + cy);
  }
  ink.fill();
  ink.globalAlpha = 1;
}

function drawMoon({ ink, width, height, dark }: Layer): void {
  const { x, y, radius } = moonAt(width, height);
  glow(ink, x, y, radius * (dark ? 4.6 : 5), dark ? "#cfe6e4" : "#ffdf9e", dark ? 0.32 : 0.6);
  ink.save();
  ink.beginPath();
  ink.arc(x, y, radius, 0, 6.3);
  ink.clip();
  const face = ink.createRadialGradient(x - radius * 0.35, y - radius * 0.4, radius * 0.1, x, y, radius * 1.15);
  face.addColorStop(0, dark ? "#fffdf2" : "#fffaf0");
  face.addColorStop(1, dark ? "#cfd9cf" : "#ffe6b3");
  ink.fillStyle = face;
  ink.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  if (dark) {
    ink.fillStyle = "rgb(120 142 138 / .2)";
    for (const [cx, cy, size] of [[-0.35, -0.2, 0.27], [0.24, -0.46, 0.17], [0.38, 0.16, 0.31], [-0.14, 0.44, 0.21], [-0.62, 0.3, 0.12], [0.05, -0.05, 0.1]]) {
      ink.beginPath();
      ink.arc(x + cx * radius, y + cy * radius, size * radius, 0, 6.3);
      ink.fill();
    }
  }
  ink.restore();
}

function drawPeaks({ ink, width, height, dark }: Layer): void {
  const random = seeded(21);
  const base = height * 0.8;
  const step = Math.max(105, width / 9);
  for (let x = -step * 0.3; x < width + step; x += step * (0.62 + random() * 0.5)) {
    const tall = height * (0.2 + random() * 0.2);
    const half = tall * (0.95 + random() * 0.4);
    const top = base - tall;
    const crest = x + (random() - 0.5) * half * 0.2;
    // Les arêtes : une pente éclairée par la lune, l'autre dans l'ombre.
    const edge = (side: number) => Array.from({ length: 7 }, (_, index) => {
      const share = (index + 1) / 7;
      return [crest + side * half * share + (random() - 0.5) * half * 0.09, top + tall * share + (random() - 0.5) * tall * 0.05] as const;
    });
    const [shade, lit] = [edge(-1), edge(1)];
    const spine = Array.from({ length: 6 }, (_, index) => [crest + ((index % 2 ? 1 : -1) * 0.06 - 0.02 * index) * half, top + (tall * (index + 1)) / 6] as const);
    const face = (side: readonly (readonly [number, number])[], from: string, to: string) => {
      const tone = ink.createLinearGradient(0, top, 0, base);
      tone.addColorStop(0, from);
      tone.addColorStop(1, to);
      ink.fillStyle = tone;
      ink.beginPath();
      ink.moveTo(crest, top);
      side.forEach((point) => ink.lineTo(...point));
      [...spine].reverse().forEach((point) => ink.lineTo(...point));
      ink.fill();
    };
    const vivid = bright(x, width) > 0.5;
    face(shade, dark ? (vivid ? "#2c4b4f" : "#1c3635") : "#cbdde3", dark ? "#122a29" : "#e6eff0");
    face(lit, dark ? (vivid ? "#64888a" : "#233b39") : "#ffffff", dark ? "#19352f" : "#edf4f3");
  }
}

function fir(ink: CanvasRenderingContext2D, x: number, y: number, size: number, tone: string, snow: string): void {
  ink.fillStyle = tone;
  ink.fillRect(x - size * 0.035, y - size * 0.12, size * 0.07, size * 0.14);
  for (let tier = 0; tier < 4; tier += 1) {
    const top = y - size * (1 - tier * 0.19);
    const bottom = y - size * (0.62 - tier * 0.18);
    const half = size * (0.13 + tier * 0.065);
    ink.fillStyle = tone;
    ink.beginPath();
    ink.moveTo(x, top);
    ink.quadraticCurveTo(x + half * 0.35, bottom - size * 0.08, x + half, bottom);
    ink.quadraticCurveTo(x, bottom + size * 0.055, x - half, bottom);
    ink.quadraticCurveTo(x - half * 0.35, bottom - size * 0.08, x, top);
    ink.fill();
    ink.fillStyle = snow;
    ink.beginPath();
    ink.moveTo(x, top);
    ink.quadraticCurveTo(x + half * 0.35, bottom - size * 0.08, x + half, bottom);
    ink.quadraticCurveTo(x + half * 0.42, bottom - size * 0.045, x + half * 0.16, bottom - size * 0.075);
    ink.quadraticCurveTo(x + half * 0.14, top + size * 0.09, x, top);
    ink.fill();
  }
}

function drawHouse(ink: CanvasRenderingContext2D, x: number, y: number, size: number, dark: boolean, church: boolean): void {
  const wall = dark ? "#2a2f2b" : "#b98f72";
  const roof = dark ? "#a9c4c9" : "#ffffff";
  const window = dark ? "#ffcf70" : "#7a5238";
  if (dark) glow(ink, x, y - size * 0.3, size * 1.7, "#ffb84d", 0.36);
  if (church) {
    ink.fillStyle = wall;
    ink.fillRect(x - size * 0.95, y - size * 1.35, size * 0.42, size * 1.35);
    ink.fillStyle = roof;
    ink.beginPath(); ink.moveTo(x - size * 1.02, y - size * 1.32); ink.lineTo(x - size * 0.74, y - size * 2.25); ink.lineTo(x - size * 0.46, y - size * 1.32); ink.fill();
    ink.fillStyle = window;
    ink.beginPath(); ink.arc(x - size * 0.74, y - size * 1.02, size * 0.1, 0, 6.3); ink.fill();
  } else {
    ink.fillStyle = wall;
    ink.fillRect(x + size * 0.18, y - size * 1.12, size * 0.16, size * 0.4);
  }
  ink.fillStyle = wall;
  ink.fillRect(x - size * 0.55, y - size * 0.6, size * 1.1, size * 0.62);
  ink.fillStyle = roof;
  ink.beginPath();
  ink.moveTo(x - size * 0.72, y - size * 0.5);
  ink.quadraticCurveTo(x - size * 0.3, y - size * 0.78, x, y - size * 1.12);
  ink.quadraticCurveTo(x + size * 0.3, y - size * 0.78, x + size * 0.72, y - size * 0.5);
  ink.quadraticCurveTo(x, y - size * 0.6, x - size * 0.72, y - size * 0.5);
  ink.fill();
  ink.fillStyle = window;
  for (const side of [-0.34, 0.14]) ink.fillRect(x + size * side, y - size * 0.4, size * 0.2, size * 0.22);
}

function drawHills(layer: Layer): void {
  const { ink, width, height, dark } = layer;
  const random = seeded(4);
  const small = width < 640;
  const quiet = width < 1000;
  const ridges = [
    { level: 0.7, swell: 0.045, wave: 2.1, shift: 0.6, top: dark ? (quiet ? "#1d3632" : "#223f3a") : "#fbfdfd", low: dark ? "#132b26" : "#e2edec", tree: dark ? "#17332d" : "#b9d0c8", snow: dark ? "#3d625c" : "#f7fbfb", size: 22, count: 46 },
    { level: 0.775, swell: 0.05, wave: 1.5, shift: 3.4, top: dark ? (quiet ? "#1c352f" : "#2a4c45") : "#ffffff", low: dark ? "#0f231c" : "#e6f0ed", tree: dark ? "#0f2720" : "#8fb3a4", snow: dark ? "#54796f" : "#ffffff", size: 38, count: 26 },
    { level: 0.88, swell: 0.045, wave: 1.1, shift: 5.2, top: dark ? "#23413a" : "#ffffff", low: dark ? "#0b1812" : "#eff5f2", tree: dark ? "#0a1c16" : "#6d9a87", snow: dark ? "#6b9187" : "#ffffff", size: 60, count: 11 },
  ];
  ridges.forEach(({ level, swell, wave, shift, top, low, tree, snow, size, count }, depth) => {
    const crest = (x: number) => height * (level + swell * Math.sin((x / Math.max(width, 700)) * Math.PI * wave + shift) + swell * 0.3 * Math.sin((x / 700) * 7 + shift * 2));
    // La forêt pousse par bosquets ; elle laisse la place du village à droite, et celle du texte à gauche.
    const trees = Array.from({ length: Math.round((count * Math.max(width, 500)) / 1200) }, () => {
      const grove = Math.floor(random() * 5) / 5;
      return { x: (grove + (random() + random()) * 0.11) * width * 1.02, scale: 0.6 + random() * 0.6 };
    }).filter(({ x }) => depth !== 1 || (x > width * 0.52 && x < width * 0.71) || x > width * 0.95).sort((a, b) => a.scale - b.scale);
    if (depth !== 2 && !small) trees.forEach(({ x, scale }) => fir(ink, x, crest(x) + 3, size * scale * (small ? 0.8 : 1), tree, snow));
    const tone = ink.createLinearGradient(0, height * (level - swell), 0, height * (level + 0.2));
    tone.addColorStop(0, top);
    tone.addColorStop(1, low);
    ink.fillStyle = tone;
    ink.beginPath();
    ink.moveTo(0, height);
    for (let x = 0; x <= width + 8; x += 8) ink.lineTo(x, crest(x));
    ink.lineTo(width, height);
    ink.fill();
    if (depth === 1) {
      const scale = small ? 0.72 : 1;
      [[0.735, 13, 0], [0.775, 16, 0], [0.835, 17, 1], [0.868, 13, 0], [0.91, 16, 0], [0.945, 12, 0]].forEach(([at, tall, church]) => drawHouse(ink, at * width, crest(at * width) + (small ? 18 : 5), tall * scale, dark, church === 1 && !small));
    }
    if (depth === 2) trees.filter(({ x }) => x > width * 0.9).forEach(({ x, scale }) => fir(ink, x, crest(x) + 8, size * scale * (small ? 0.7 : 1), tree, snow));
  });
}

export const WINTER: Scenery = {
  sky: (layer) => {
    if (layer.dark) stars(layer.width, layer.height).forEach((star) => drawStar(layer.ink, star, layer.width < 1000 ? 0.4 : 0.75));
    drawMoon(layer);
  },
  land: (layer) => { drawPeaks(layer); drawHills(layer); },
};

/** L'aurore qui ondule et les étoiles qui scintillent ; de lents nuages en thème clair. */
export function startWinter(backdrop: Backdrop, veil: HTMLCanvasElement): () => void {
  veil.width = VEIL_WIDTH;
  veil.height = VEIL_HEIGHT;
  const ink = veil.getContext("2d");
  if (!ink) return () => {};
  const curtain = document.createElement("canvas");
  curtain.width = 1;
  curtain.height = 64;
  const dye = curtain.getContext("2d");
  if (dye) {
    const tone = dye.createLinearGradient(0, 0, 0, 64);
    for (const [at, colour] of [[0, "#8a5cf000"], [0.3, "#7a62e055"], [0.62, "#2fc7a499"], [0.88, "#5df2a0ff"], [1, "#5df2a000"]] as const) tone.addColorStop(at, colour);
    dye.fillStyle = tone;
    dye.fillRect(0, 0, 1, 64);
  }
  const clouds = Array.from({ length: 7 }, (_, index) => ({ x: index * 34, y: 14 + ((index * 17) % 24), wide: 26 + ((index * 11) % 18), pace: 0.5 + (index % 3) * 0.3 }));
  let time = 40;
  let turn = 0;
  let twinkling: Star[] = [];
  let measured = 0;

  const drawVeil = () => {
    ink.clearRect(0, 0, VEIL_WIDTH, VEIL_HEIGHT);
    if (!isDark()) {
      for (const { x, y, wide, pace } of clouds) {
        const at = ((x + time * pace) % (VEIL_WIDTH + 90)) - 45;
        ink.save();
        ink.translate(at, y);
        ink.scale(1, 0.2);
        glow(ink, 0, 0, wide, "#ffffff", 0.9);
        ink.restore();
      }
      return;
    }
    for (let ribbon = 0; ribbon < 2; ribbon += 1) {
      const drift = time * (ribbon ? -0.13 : 0.17) + ribbon * 9;
      for (let x = 0; x < VEIL_WIDTH; x += 1) {
        // Le rideau se plie sur lui-même : ses plis serrés font les rayons.
        const fold = x * 0.055 + Math.sin(x * 0.031 + drift) * 1.7;
        const foot = 38 + ribbon * 5 + Math.sin(fold + drift * 1.6) * 8 + Math.sin(x * 0.02 - drift) * 7;
        const rays = 0.55 + 0.45 * Math.sin(fold * 9 + Math.sin(drift * 2 + x * 0.05) * 2.4);
        const swell = 0.5 + 0.5 * Math.sin(x * 0.024 + drift * 1.3 + ribbon * 2.6);
        const tall = 20 + 16 * swell + rays * 7;
        ink.globalAlpha = (0.22 + 0.78 * bright((x / VEIL_WIDTH) * backdrop.width, backdrop.width)) * (0.18 + 0.82 * swell * swell) * (0.45 + 0.55 * rays) * (ribbon ? 0.36 : 0.6);
        ink.drawImage(curtain, x, foot - tall, 1.4, tall);
      }
    }
    ink.globalAlpha = 1;
  };
  const twinkle = () => {
    const sky = backdrop.sky;
    if (!sky?.dark) return;
    if (measured !== sky.width) {
      measured = sky.width;
      const moon = moonAt(sky.width, sky.height);
      twinkling = stars(sky.width, sky.height).filter(({ x, y, size }) => size > 0.75 && Math.hypot(x - moon.x, y - moon.y) > moon.radius * 5);
    }
    for (const star of twinkling) {
      const reach = star.size * 3 + 1;
      sky.ink.clearRect(star.x - reach, star.y - reach, reach * 2, reach * 2);
      drawStar(sky.ink, star, 0.55 + 0.45 * Math.sin(time * 1.9 + star.phase));
    }
  };
  const step = (dt: number) => {
    time += dt;
    turn += 1;
    drawVeil();
    if (turn % 3 === 0) twinkle();
    return DRIFTING;
  };
  drawVeil();
  const themed = new MutationObserver(drawVeil);
  themed.observe(document.documentElement, { attributeFilter: ["class"] });
  const frames = prefersStill() ? null : runFrames(step, { within: veil });
  return () => { themed.disconnect(); frames?.stop(); };
}
