import { glow, seeded, type Backdrop, type Layer, type Scenery } from "@/lib/season-backdrop";
import { prefersStill } from "@/lib/season-stage";

/*
 * Le panorama du Nouvel An : une ville la nuit, ou à l'aube en thème clair. Les
 * fusées partent de derrière ses toits. Son horloge donne l'heure du visiteur,
 * des fenêtres s'allument et s'éteignent.
 */

interface Pane { x: number; y: number; width: number; height: number; lit: boolean; wall: string }

const LIT = ["#ffd987", "#ffc65c", "#fff0c9", "#ffb65a"];
let panes: Pane[] = [];

export function towerAt(width: number, height: number): { x: number; foot: number; tall: number } {
  return { x: width * (width < 640 ? 0.8 : 0.87), foot: height * 0.84, tall: height * (width < 640 ? 0.42 : 0.56) };
}
/** La demi-largeur de la tour à une hauteur donnée, de 0 au pied à 1 au sommet. */
export function towerHalf(share: number, tall: number): number {
  return tall * (0.012 + 0.17 * (1 - share) ** 2.7);
}

function drawTower({ ink, width, height, dark }: Layer): void {
  const { x, foot, tall } = towerAt(width, height);
  if (dark) glow(ink, x, foot - tall * 0.4, tall * 0.75, "#ffb64a", 0.24);
  const tone = ink.createLinearGradient(0, foot - tall, 0, foot);
  tone.addColorStop(0, dark ? "#ffd98c" : "#d9c3b0");
  tone.addColorStop(1, dark ? "#b87a2c" : "#c9b4b4");
  ink.strokeStyle = ink.fillStyle = tone;
  ink.lineCap = "round";
  const at = (share: number) => foot - tall * share;
  for (const side of [-1, 1]) {
    ink.lineWidth = 2;
    ink.beginPath();
    for (let share = 0; share <= 1; share += 0.04) ink.lineTo(x + side * towerHalf(share, tall), at(share));
    ink.stroke();
    ink.lineWidth = 1.2;
    ink.beginPath();
    for (let share = 0; share <= 0.42; share += 0.04) ink.lineTo(x + side * towerHalf(share, tall) * 0.5, at(share));
    ink.stroke();
  }
  // Le treillis croisé, plus serré vers le haut.
  ink.lineWidth = 0.7;
  ink.beginPath();
  for (let share = 0.04; share < 0.94;) {
    const next = share + 0.075 * (1 - share * 0.55);
    ink.moveTo(x - towerHalf(share, tall), at(share)); ink.lineTo(x + towerHalf(next, tall), at(next));
    ink.moveTo(x + towerHalf(share, tall), at(share)); ink.lineTo(x - towerHalf(next, tall), at(next));
    share = next;
  }
  ink.stroke();
  for (const share of [0.2, 0.42, 0.93]) {
    const half = towerHalf(share, tall) + 3;
    ink.fillRect(x - half, at(share) - 1.5, half * 2, 3.4);
  }
  ink.fillRect(x - 0.7, at(1.07), 1.4, tall * 0.08);
}

function clockAt(width: number, height: number): { x: number; y: number; radius: number } {
  return { x: width * (width < 640 ? 0.56 : 0.745), y: height * 0.6, radius: width < 640 ? 9 : 12.5 };
}

function drawClock({ ink, width, height, dark }: Layer): void {
  const { x, y, radius } = clockAt(width, height);
  ink.fillStyle = dark ? "#fff1cf" : "#ffffff";
  ink.strokeStyle = dark ? "#c08a3a" : "#8d96b8";
  ink.lineWidth = 1.6;
  ink.beginPath(); ink.arc(x, y, radius, 0, 6.3); ink.fill(); ink.stroke();
  const now = new Date();
  const hand = (turn: number, reach: number, thick: number) => {
    ink.lineWidth = thick;
    ink.lineCap = "round";
    ink.strokeStyle = "#1b2145";
    ink.beginPath();
    ink.moveTo(x, y);
    ink.lineTo(x + Math.sin(turn * Math.PI * 2) * radius * reach, y - Math.cos(turn * Math.PI * 2) * radius * reach);
    ink.stroke();
  };
  hand(((now.getHours() % 12) + now.getMinutes() / 60) / 12, 0.5, 2);
  hand(now.getMinutes() / 60, 0.76, 1.3);
}

function drawBelfry(layer: Layer, wall: string): void {
  const { ink, width, height, dark } = layer;
  const { x, y, radius } = clockAt(width, height);
  const half = radius * 1.45;
  if (dark) glow(ink, x, y, radius * 5, "#ffd48a", 0.3);
  ink.fillStyle = wall;
  ink.fillRect(x - half, y - radius * 1.7, half * 2, height);
  ink.fillRect(x - half - 3, y - radius * 1.9, half * 2 + 6, 4);
  ink.beginPath();
  ink.moveTo(x - half, y - radius * 1.8);
  ink.quadraticCurveTo(x - half * 0.4, y - radius * 2.8, x, y - radius * 5);
  ink.quadraticCurveTo(x + half * 0.4, y - radius * 2.8, x + half, y - radius * 1.8);
  ink.fill();
  drawClock(layer);
}

function fillPane(ink: CanvasRenderingContext2D, pane: Pane, index: number): void {
  ink.fillStyle = pane.wall;
  ink.fillRect(pane.x - 0.5, pane.y - 0.5, pane.width + 1, pane.height + 1);
  if (!pane.lit) return;
  ink.globalAlpha = 0.5 + (index % 5) * 0.1;
  ink.fillStyle = LIT[index % LIT.length];
  ink.fillRect(pane.x, pane.y, pane.width, pane.height);
  ink.globalAlpha = 1;
}

function drawRow(layer: Layer, { seed, level, rise, wide, wall, low, windows }: { seed: number; level: number; rise: number; wide: number; wall: string; low: string; windows: boolean }): void {
  const { ink, width, height, dark } = layer;
  const random = seeded(seed);
  for (let x = -10; x < width;) {
    const span = wide * (0.6 + random() * 0.9);
    // Le profil de la ville : plus haut par endroits, comme de vrais quartiers.
    const district = 0.55 + 0.45 * Math.sin((x / Math.max(width, 700)) * 9 + seed);
    const tall = height * rise * (0.35 + district * 0.4 + random() * 0.35);
    const top = height * level - tall;
    const tone = ink.createLinearGradient(0, top, 0, height * 0.95);
    tone.addColorStop(0, wall);
    tone.addColorStop(1, low);
    ink.fillStyle = tone;
    ink.fillRect(x, top, span + 0.6, height - top);
    const shape = random();
    ink.beginPath();
    if (shape < 0.2) { ink.moveTo(x, top); ink.lineTo(x + span, top - span * 0.4); ink.lineTo(x + span, top); }
    else if (shape < 0.38) ink.rect(x + span * 0.22, top - 9, span * 0.56, 10);
    else if (shape < 0.5) { ink.rect(x + span * 0.3, top - 7, span * 0.4, 8); ink.rect(x + span * 0.49, top - 30, 1.3, 24); }
    else if (shape < 0.6) ink.ellipse(x + span / 2, top + 1, span * 0.42, span * 0.3, 0, Math.PI, 0);
    ink.fill();
    if (windows && dark) {
      const pane = wide > 44 ? 3.4 : 2.4;
      const gap = pane * 2.3;
      const columns = Math.floor((span - gap) / gap);
      const inset = (span - columns * gap + gap - pane) / 2;
      // Aucune fenêtre là où la page pose son texte.
      for (let row = top + 9; row < height * 0.72; row += gap * 1.35) {
        const busy = random();
        for (let column = 0; column < columns; column += 1) {
          if (random() > 0.16 + busy * 0.3) continue;
          const next = { x: x + inset + column * gap, y: row, width: pane, height: pane * 1.3, lit: true, wall };
          panes.push(next);
          fillPane(ink, next, panes.length);
        }
      }
    }
    x += span + (random() < 0.2 ? wide * 0.25 : 0);
  }
}

export const CITY: Scenery = {
  sky: (layer) => {
    const { ink, width, height, dark } = layer;
    if (dark) {
      const random = seeded(12);
      ink.fillStyle = "#dfe6ff";
      for (let i = 0; i < width / 14; i += 1) {
        ink.globalAlpha = 0.3 + random() * 0.5;
        ink.beginPath();
        ink.arc(random() * width, random() ** 1.4 * height * 0.55, 0.4 + random() ** 3 * 0.8, 0, 6.3);
        ink.fill();
      }
      ink.globalAlpha = 1;
    } else glow(ink, width * 0.62, height * 0.72, width * 0.36, "#ffd9a8", 0.75);
    drawTower(layer);
  },
  land: (layer) => {
    const { width, dark } = layer;
    const small = width < 640 ? 0.75 : 1;
    panes = [];
    drawRow(layer, { seed: 3, level: 0.8, rise: 0.24, wide: 34 * small, wall: dark ? "#232a5c" : "#e3e7f6", low: dark ? "#161b40" : "#eceff9", windows: false });
    drawRow(layer, { seed: 9, level: 0.86, rise: 0.25, wide: 42 * small, wall: dark ? "#181e47" : "#d9dff2", low: dark ? "#0e1330" : "#e8ecf8", windows: true });
    drawBelfry(layer, dark ? "#131839" : "#d2d9ee");
    drawRow(layer, { seed: 17, level: 0.94, rise: 0.2, wide: 58 * small, wall: dark ? "#0f1431" : "#d2d9ee", low: dark ? "#080c1d" : "#eaeef8", windows: true });
  },
};

export function startCity(backdrop: Backdrop): () => void {
  // Une fenêtre toutes les deux secondes, et l'horloge : trop peu pour une boucle d'images.
  const timer = window.setInterval(() => {
    const land = backdrop.land;
    if (!land || document.hidden || !backdrop.visible()) return;
    drawClock(land);
    if (!land.dark || prefersStill() || !panes.length) return;
    const index = Math.floor(Math.random() * panes.length);
    const pane = panes[index];
    pane.lit = !pane.lit;
    fillPane(land.ink, pane, index);
  }, 2000);
  return () => clearInterval(timer);
}
