/*
 * Ce qui, sur une page, a un bord où la neige se pose et que la lumière d'une
 * fusée éclaire : les cartes, les boutons, les champs et la barre d'onglets.
 * Reconnus à leur apparence, sans marque à poser page par page.
 */

export interface Shape {
  /** Rayon de l'arrondi du haut, en px. */
  corner: number;
  /** Une commande (bouton, champ), par opposition à une carte. */
  small: boolean;
  /** L'élément fixe ou collant qui le porte (barre du haut, barre latérale, onglets), ou null s'il défile avec la page. */
  host: HTMLElement | null;
  /** Le cadre défilant qui peut le couper, s'il y en a un. */
  clip: Element | null;
}

const CARDS = ".surface, [data-ledge]";
export const LEDGES = `${CARDS}, button, a, label, input, select, [role="group"], [role="combobox"]`;
/** Ce qui s'ouvre par-dessus la page. */
const APART = "[data-cookie-banner], [data-language-suggestion], [role=dialog], [role=menu], [role=listbox], dialog, [popover], .garland, .campfire, [data-variant=ghost]";

function visible(colour: string): boolean {
  if (colour === "transparent") return false;
  const alpha = colour.match(/[,/]\s*([\d.]+)\)$/);
  return !colour.startsWith("rgba") && !colour.includes("/") ? true : Number(alpha?.[1] ?? 1) > 0.05;
}

/** La forme d'un élément à bord franc, ou null s'il n'a ni fond ni filet. */
export function shapeOf(element: Element): Shape | null {
  if (element.closest(APART)) return null;
  // Dans la barre latérale, seule la page ouverte a un fond : un survol n'en est pas un.
  if (element.closest(".app-sidebar") && !element.matches("[data-active=true]")) return null;
  const card = element.matches(CARDS);
  const parent = element.parentElement;
  if (card && parent?.closest(".surface")) return null;
  const { offsetWidth: width, offsetHeight: height } = element as HTMLElement;
  if (!width || !height || (card ? width < 120 : width < 30 || height < 26 || height > 72)) return null;
  const style = getComputedStyle(element);
  if (!card) {
    if (!visible(style.backgroundColor) && !(parseFloat(style.borderTopWidth) > 0 && visible(style.borderTopColor))) return null;
    // Une option dans sa piste, une croix dans son champ : c'est le contenant qui compte.
    for (let up = parent; up && up !== document.body && !up.matches(CARDS); up = up.parentElement) {
      if (up.matches(LEDGES) && shapeOf(up)) return null;
    }
  }
  let host = style.position === "fixed" ? (element as HTMLElement) : null;
  let clip: Element | null = null;
  for (let up = parent; up && up !== document.body; up = up.parentElement) {
    const { position, overflowX } = getComputedStyle(up);
    if (!host && up instanceof HTMLElement && (position === "fixed" || position === "sticky")) host = up;
    if (!clip && overflowX !== "visible") clip = up;
  }
  return { corner: Math.min(parseFloat(style.borderTopLeftRadius) || 0, height / 2, 22), small: !card, host, clip };
}

/** Vrai si l'élément est coupé par son cadre défilant : son bord ne porte alors plus rien. */
export function isClipped(rect: DOMRect, clip: Element | null): boolean {
  if (!clip) return false;
  const frame = clip.getBoundingClientRect();
  return rect.left < frame.left - 1 || rect.right > frame.right + 1 || rect.top < frame.top - 1 || rect.top > frame.bottom;
}
