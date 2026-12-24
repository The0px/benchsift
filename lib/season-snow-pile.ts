/** La neige posée sur le bord haut d'une carte ou d'un bouton : une hauteur tous les 4 px. */

export const CELL = 4;
export const PILE_CAP = 11;
/** Un bouton porte moins de neige qu'une carte : son texte est tout près. */
export const SMALL_CAP = 5.5;
/** Au-delà de cette pente entre deux cellules, la neige glisse. */
const REPOSE = 1.1;
/** Sur un arrondi, la neige tient mal : la hauteur permise y tombe à zéro. */
const SHOULDER = 14;
const BRUSH_RADIUS = 18;

export interface Pile {
  width: number;
  heights: Float32Array;
  cap: number;
  /** Largeur, à chaque bout, où la couche s'amincit. */
  shoulder: number;
}

function limit(pile: Pile, index: number): number {
  const x = index * CELL;
  const edge = Math.min(x, pile.width - x);
  if (edge >= pile.shoulder) return pile.cap;
  const share = Math.max(0, edge / pile.shoulder);
  return pile.cap * share * (2 - share);
}

/** Une couche de départ ondulée, pour qu'une carte ne paraisse jamais tracée à la règle. */
export function createPile(width: number, depth: number, cap = PILE_CAP, corner = 12): Pile {
  const pile: Pile = { width, heights: new Float32Array(Math.floor(width / CELL) + 1), cap, shoulder: Math.min(width / 2, corner + SHOULDER) };
  for (let i = 0; i < pile.heights.length; i += 1) {
    const wave = 0.75 + 0.25 * Math.sin(i * 0.21 + width) + 0.18 * Math.sin(i * 0.57 + width * 0.3);
    pile.heights[i] = Math.min(limit(pile, i), depth * wave);
  }
  return pile;
}

export function volume(pile: Pile): number {
  return pile.heights.reduce((sum, height) => sum + height, 0) * CELL;
}

/** Pose un flocon d'une surface donnée (en px²), étalé en petite bosse. */
export function deposit(pile: Pile, x: number, area: number): void {
  const center = Math.round(x / CELL);
  for (let offset = -3; offset <= 3; offset += 1) {
    const i = center + offset;
    if (i < 0 || i >= pile.heights.length) continue;
    pile.heights[i] = Math.min(limit(pile, i), pile.heights[i] + (area / CELL) * (4 - Math.abs(offset)) / 16);
  }
}

/** Fait glisser la neige des pentes trop raides. Renvoie vrai si quelque chose a bougé. */
export function settle(pile: Pile): boolean {
  const { heights } = pile;
  let moved = false;
  for (let i = 1; i < heights.length; i += 1) {
    const slope = heights[i] - heights[i - 1];
    if (Math.abs(slope) <= REPOSE) continue;
    const slide = (Math.abs(slope) - REPOSE) * 0.25 * Math.sign(slope);
    heights[i] -= slide;
    heights[i - 1] = Math.min(limit(pile, i - 1), heights[i - 1] + slide);
    if (Math.abs(slide) > 0.02) moved = true;
  }
  return moved;
}

/**
 * Le pointeur creuse là où il passe : une part de la neige est poussée devant
 * lui, le reste s'envole. Renvoie la surface envolée, en px².
 */
export function brush(pile: Pile, x: number, floor: number, direction: number): number {
  let dug = 0;
  for (let i = 0; i < pile.heights.length; i += 1) {
    const reach = Math.abs(i * CELL - x) / BRUSH_RADIUS;
    if (reach >= 1) continue;
    const target = Math.max(0, floor) + reach * reach * pile.cap;
    if (pile.heights[i] <= target) continue;
    dug += (pile.heights[i] - target) * CELL;
    pile.heights[i] = target;
  }
  if (dug > 0 && direction !== 0) deposit(pile, x + Math.sign(direction) * (BRUSH_RADIUS + 8), dug * 0.45);
  return direction === 0 ? dug : dug * 0.55;
}

/** Une secousse : la couche tombe presque toute. Renvoie la surface envolée, en px². */
export function shake(pile: Pile): number {
  const before = volume(pile);
  for (let i = 0; i < pile.heights.length; i += 1) pile.heights[i] *= 0.12;
  return before - volume(pile);
}
