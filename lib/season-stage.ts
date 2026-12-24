/*
 * Le moteur commun des décors de fin d'année. Ce qui coûte, c'est chaque image
 * affichée : il en montre 60 par seconde quand un geste les demande, 30 sinon,
 * 20 pendant la lecture, et aucune quand l'onglet est caché ou que le visiteur ne touche plus à rien.
 */

/** Le délai avant l'image suivante, ou null pour s'arrêter jusqu'au prochain `wake`. */
export type NextFrame = number | null;
export const LIVELY = 0;
export const CALM = 30;
/** Pour le feu, puis pour l'aurore : des multiples du rythme calme, donc jamais une image de plus. */
export const SLOW = CALM * 2;
export const DRIFTING = CALM * 4;
/** Sans geste depuis ce temps, le visiteur lit : les scènes calmes passent à 20 images par seconde. */
const READING_AFTER = 5000;
const READING_PACE = 5 / 3;

/** Le feu brûle un peu à gauche du milieu de sa scène : le sapin est de l'autre côté. */
export const FIRE_OFFSET = -46;

const ACTIVITY = ["pointermove", "pointerdown", "scroll", "keydown"] as const;

export interface Frames {
  wake: () => void;
  stop: () => void;
}

export function prefersStill(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface Scene {
  step: (dt: number) => NextFrame;
  awake: boolean;
  shown: boolean;
  due: number;
  last: number;
  lastGesture: number;
  idleAfter: number;
}

/*
 * Toutes les scènes partagent une horloge : la neige et le feu se dessinent dans
 * la même image. Deux boucles séparées en afficheraient deux fois plus.
 */
const scenes = new Set<Scene>();
let request = 0;
let timer = 0;

function schedule(): void {
  if (request || document.hidden) return;
  clearTimeout(timer);
  timer = 0;
  let due = Infinity;
  for (const scene of scenes) if (scene.awake && scene.shown) due = Math.min(due, scene.due);
  if (due === Infinity) return;
  const wait = due - performance.now();
  if (wait > 10) timer = window.setTimeout(() => { timer = 0; request = requestAnimationFrame(tick); }, wait - 8);
  else request = requestAnimationFrame(tick);
}

function tick(now: number): void {
  request = 0;
  for (const scene of scenes) {
    if (!scene.awake || !scene.shown || scene.due > now + 4) continue;
    const dt = scene.last ? Math.min(0.2, (now - scene.last) / 1000) : 0.016;
    scene.last = now;
    const asked = scene.step(dt);
    const next = asked && scene.idleAfter !== Infinity && now - scene.lastGesture > READING_AFTER ? asked * READING_PACE : asked;
    if (next === null || now - scene.lastGesture > scene.idleAfter * 1000) { scene.awake = false; scene.last = 0; continue; }
    // Le rythme calme tombe sur une grille commune ; à 120 Hz, le rythme vif saute une image sur deux.
    scene.due = next > 0 ? (Math.floor(now / next + 0.2) + 1) * next : now + 12;
  }
  schedule();
}

/** `idleAfter` : secondes sans geste au bout desquelles le décor se fige. */
export function runFrames(step: (dt: number) => NextFrame, { idleAfter = 30, within }: { idleAfter?: number; within?: Element } = {}): Frames {
  const scene: Scene = { step, awake: true, shown: !within, due: 0, last: 0, lastGesture: performance.now(), idleAfter };
  const wake = () => {
    scene.lastGesture = performance.now();
    if (scene.awake) return;
    scene.awake = true;
    scene.due = 0;
    schedule();
  };
  const onVisibility = () => {
    if (!document.hidden) { scene.awake = false; wake(); return; }
    cancelAnimationFrame(request);
    clearTimeout(timer);
    request = timer = scene.last = 0;
  };
  const observer = within ? new IntersectionObserver(([entry]) => { scene.shown = entry.isIntersecting; scene.last = 0; schedule(); }) : null;

  if (within) observer?.observe(within);
  // Un décor sans délai de repos s'arrête de lui-même : les gestes ne le relancent pas.
  if (idleAfter !== Infinity) for (const type of ACTIVITY) window.addEventListener(type, wake, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  scenes.add(scene);
  schedule();
  return {
    wake,
    stop: () => {
      scenes.delete(scene);
      observer?.disconnect();
      for (const type of ACTIVITY) window.removeEventListener(type, wake);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

/** Sait si le visiteur est encore là : rien ne passe ni n'éclate devant une page oubliée. */
export function watchPresence(): { present: () => boolean; stop: () => void } {
  let last = performance.now();
  const seen = () => { last = performance.now(); };
  for (const type of ACTIVITY) window.addEventListener(type, seen, { passive: true });
  return {
    present: () => performance.now() - last < 20_000,
    stop: () => { for (const type of ACTIVITY) window.removeEventListener(type, seen); },
  };
}

/** Ajuste une toile à sa taille affichée ; rend son contexte, à l'échelle des px CSS. */
export function fitCanvas(canvas: HTMLCanvasElement, width: number, height: number, maxDensity: number): CanvasRenderingContext2D | null {
  const density = Math.min(window.devicePixelRatio || 1, maxDensity);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const context = canvas.getContext("2d");
  context?.setTransform(density, 0, 0, density, 0, 0);
  return context;
}

export function isDark(): boolean {
  return document.documentElement.classList.contains("dark");
}

export function between(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
