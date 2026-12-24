import { fitCanvas, isDark } from "@/lib/season-stage";

/*
 * Le panorama derrière le haut de chaque page : le ciel au fond, puis ce qui y
 * vole (traîneau, fusées), puis le relief devant. Il défile avec la page. Ciel
 * et relief sont peints une fois, à l'arrivée et au changement de thème.
 */

export interface Layer { ink: CanvasRenderingContext2D; width: number; height: number; dark: boolean }
export interface Backdrop {
  width: number;
  height: number;
  /** Où le panorama commence dans la fenêtre, à droite de la barre latérale. */
  left: number;
  sky: Layer | null;
  land: Layer | null;
  /** Le calque du milieu, à la taille du panorama ; vidé par `rest` pour rendre sa mémoire. */
  stage: () => CanvasRenderingContext2D | null;
  rest: () => void;
  /** Vrai si assez du panorama est à l'écran pour qu'un passage se voie. */
  visible: () => boolean;
  stop: () => void;
}
export interface Scenery { sky: (layer: Layer) => void; land: (layer: Layer) => void }

/** Un hasard rejouable : le même paysage à chaque visite et à chaque redimensionnement. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function glow(ink: CanvasRenderingContext2D, x: number, y: number, radius: number, colour: string, alpha: number): void {
  const halo = ink.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, colour);
  halo.addColorStop(0.4, `${colour}55`);
  halo.addColorStop(1, `${colour}00`);
  ink.save();
  ink.globalAlpha *= alpha;
  ink.fillStyle = halo;
  ink.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ink.restore();
}

export function createBackdrop(host: HTMLElement, scenery: Scenery): Backdrop {
  const [skyCanvas, stageCanvas, landCanvas] = ["sky", "stage", "land"].map((name) => host.querySelector<HTMLCanvasElement>(`[data-layer="${name}"]`));
  let stageInk: CanvasRenderingContext2D | null = null;
  const backdrop: Backdrop = {
    width: 0, height: 0, left: 0, sky: null, land: null,
    stage: () => {
      if (!stageInk && stageCanvas) stageInk = fitCanvas(stageCanvas, backdrop.width, backdrop.height, 1.5);
      return stageInk;
    },
    rest: () => {
      if (stageCanvas) stageCanvas.width = stageCanvas.height = 0;
      stageInk = null;
    },
    visible: () => window.scrollY < backdrop.height * 0.45,
    stop: () => { sized.disconnect(); themed.disconnect(); delete host.dataset.ready; },
  };
  const paint = () => {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !skyCanvas || !landCanvas) return;
    Object.assign(backdrop, { width: rect.width, height: rect.height, left: rect.left });
    backdrop.rest();
    const dark = isDark();
    const layer = (canvas: HTMLCanvasElement): Layer | null => {
      // Le ciel est repeint par ses étoiles : moins dense, il coûte moitié moins.
      const ink = fitCanvas(canvas, rect.width, rect.height, canvas === skyCanvas ? 1.5 : 2);
      return ink && { ink, width: rect.width, height: rect.height, dark };
    };
    backdrop.sky = layer(skyCanvas);
    backdrop.land = layer(landCanvas);
    if (backdrop.sky) scenery.sky(backdrop.sky);
    if (backdrop.land) {
      scenery.land(backdrop.land);
      // Le relief se perd dans le fond de la page.
      const { ink, width, height } = backdrop.land;
      const ground = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
      const fade = ink.createLinearGradient(0, height * 0.74, 0, height);
      fade.addColorStop(0, `${ground}00`);
      fade.addColorStop(1, ground);
      ink.fillStyle = fade;
      ink.fillRect(0, height * 0.74, width, height * 0.26);
    }
    host.dataset.ready = "";
  };
  const sized = new ResizeObserver(() => {
    const { width, height, left } = host.getBoundingClientRect();
    if (width !== backdrop.width || height !== backdrop.height || left !== backdrop.left) paint();
  });
  let dark = isDark();
  const themed = new MutationObserver(() => { if (isDark() !== dark) { dark = isDark(); paint(); } });
  paint();
  sized.observe(host);
  themed.observe(document.documentElement, { attributeFilter: ["class"] });
  return backdrop;
}
