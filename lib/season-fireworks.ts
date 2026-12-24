import { celebratedYear } from "@/lib/season";
import type { Backdrop } from "@/lib/season-backdrop";
import { towerAt, towerHalf } from "@/lib/season-city";
import { isClipped, LEDGES, shapeOf, type Shape } from "@/lib/season-ledges";
import { createShells, SHELLS, type Burst, type Shell } from "@/lib/season-shells";
import { between, fitCanvas, isDark, LIVELY, prefersStill, runFrames, watchPresence } from "@/lib/season-stage";

/*
 * Le spectacle du Nouvel An. Les salves partent de derrière les toits du
 * panorama, sous la page ; le bouquet, l'année et les fusées que l'on tire d'un
 * clic passent devant. Chaque explosion éclaire le bord des cartes et des
 * boutons voisins. Entre deux salves, aucune image n'est dessinée.
 */

export const CORK_EVENT = "benchsift:cork";

/** La lueur d'une explosion et les bords qu'elle éclaire. */
interface Light { x: number; y: number; age: number; colour: string; scrollY: number; edges: Path2D; pinned: Path2D }

const LIGHT_REACH = 420;
const LIGHT_SPAN = 1.1;
const CONTROLS = "a, button, input, select, textarea, label, summary, [role], [popover], canvas, svg, table, .surface";
const SEEN = "benchsift_fireworks";
/** Les figures d'une salve : départ en ms, écart au centre, hauteur, taille. */
const SALVOS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[0, 0, 0.3, 1.25]],
  [[0, -0.13, 0.36, 0.9], [130, 0.13, 0.36, 0.9]],
  [[0, -0.2, 0.42, 0.7], [220, -0.07, 0.32, 0.85], [440, 0.07, 0.28, 0.95], [660, 0.2, 0.36, 0.75]],
  [[0, 0, 0.4, 0.7], [650, 0, 0.27, 1.3]],
  [[0, -0.16, 0.4, 0.75], [0, 0.16, 0.4, 0.75], [750, 0, 0.26, 1.2]],
];
const pick = <T,>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)];

/** Les points qui dessinent l'année, centrés sur zéro. */
function yearPoints(year: number, width: number): { x: number; y: number }[] {
  const canvas = document.createElement("canvas");
  const size = Math.min(170, width * 0.31);
  canvas.width = Math.ceil(size * 2.6);
  canvas.height = Math.ceil(size * 1.1);
  const ink = canvas.getContext("2d", { willReadFrequently: true });
  if (!ink) return [];
  ink.font = `700 ${size}px ${getComputedStyle(document.body).fontFamily}`;
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.fillText(String(year), canvas.width / 2, canvas.height / 2);
  const { data } = ink.getImageData(0, 0, canvas.width, canvas.height);
  const gap = Math.max(4, Math.round(size / 23));
  const points: { x: number; y: number }[] = [];
  for (let y = 0; y < canvas.height; y += gap) {
    for (let x = 0; x < canvas.width; x += gap) {
      if (data[(y * canvas.width + x) * 4 + 3] > 128) points.push({ x: x - canvas.width / 2, y: y - canvas.height / 2 });
    }
  }
  return points;
}

export function startFireworks(canvas: HTMLCanvasElement, backdrop: Backdrop, celebrate: boolean): () => void {
  if (prefersStill()) return () => {};
  const lights: Light[] = [];
  const shapes = new WeakMap<Element, Shape | false>();
  const timers = new Set<number>();
  let width = 0;
  let height = 0;
  let context: CanvasRenderingContext2D | null = null;
  let frontDrawn = false;
  /** Secondes de scintillement qui restent à la tour. */
  let sparkling = 0;

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    context = fitCanvas(canvas, width, height, 1.5);
  };
  const later = (delay: number, run: () => void) => {
    const id = window.setTimeout(() => { timers.delete(id); run(); }, delay);
    timers.add(id);
  };

  /** Relève les bords à portée : une seule lecture de la page par explosion. */
  const light = ({ x, y, colour }: Burst) => {
    if (y < -LIGHT_REACH || y > height + LIGHT_REACH || lights.length > 5) return;
    const edges = new Path2D();
    const pinned = new Path2D();
    for (const element of document.querySelectorAll(LEDGES)) {
      const rect = element.getBoundingClientRect();
      if (!rect.width || rect.bottom < 0 || rect.top > height || rect.left > x + LIGHT_REACH || rect.right < x - LIGHT_REACH || rect.top > y + LIGHT_REACH || rect.bottom < y - LIGHT_REACH) continue;
      let shape = shapes.get(element);
      if (shape === undefined) { shape = shapeOf(element) ?? false; shapes.set(element, shape); }
      if (!shape || isClipped(rect, shape.clip)) continue;
      (shape.host ? pinned : edges).roundRect(rect.left, rect.top, rect.width, rect.height, shape.corner);
    }
    lights.push({ x, y, age: 0, colour, scrollY: window.scrollY, edges, pinned });
  };
  const writeYear = () => yearPoints(celebratedYear(new Date()), width);
  const front = createShells({ onBurst: light, writeYear });
  // Le panorama défile avec la page : ses explosions se ramènent à la fenêtre.
  const rear = createShells({ onBurst: (burst) => light({ ...burst, x: burst.x + backdrop.left, y: burst.y - window.scrollY }), writeYear });

  const drawLights = (ink: CanvasRenderingContext2D, dt: number) => {
    const dark = isDark();
    for (let i = lights.length - 1; i >= 0; i -= 1) {
      const lamp = lights[i];
      lamp.age += dt;
      if (lamp.age > LIGHT_SPAN) { lights.splice(i, 1); continue; }
      const fade = (1 - lamp.age / LIGHT_SPAN) ** 2;
      const halo = ink.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, LIGHT_REACH);
      halo.addColorStop(0, lamp.colour);
      halo.addColorStop(1, `${lamp.colour}00`);
      ink.fillStyle = halo;
      ink.globalAlpha = fade * (dark ? 0.16 : 0.08);
      ink.fillRect(lamp.x - LIGHT_REACH, lamp.y - LIGHT_REACH, LIGHT_REACH * 2, LIGHT_REACH * 2);
      ink.strokeStyle = halo;
      ink.lineWidth = 1.6;
      ink.globalAlpha = fade;
      ink.stroke(lamp.pinned);
      ink.save();
      ink.translate(0, lamp.scrollY - window.scrollY);
      ink.stroke(lamp.edges);
      ink.restore();
    }
    ink.globalAlpha = 1;
  };
  const drawSparkle = (ink: CanvasRenderingContext2D, dt: number) => {
    sparkling = Math.max(0, sparkling - dt);
    if (!sparkling) return;
    const { x, foot, tall } = towerAt(backdrop.width, backdrop.height);
    ink.fillStyle = isDark() ? "#ffffff" : "#e0a020";
    for (let i = 0; i < 26; i += 1) {
      const share = Math.random() ** 1.3;
      const size = between(0.6, 1.7);
      ink.globalAlpha = Math.min(1, sparkling) * between(0.5, 1);
      ink.fillRect(x + between(-1, 1) * towerHalf(share, tall), foot - tall * share, size, size);
    }
    ink.globalAlpha = 1;
  };

  const step = (dt: number) => {
    if (context && (front.busy() || lights.length || frontDrawn)) {
      context.clearRect(0, 0, width, height);
      drawLights(context, dt);
      const flying = front.step(context, dt);
      frontDrawn = flying || lights.length > 0;
    }
    if (rear.busy() || sparkling) {
      const ink = backdrop.stage();
      ink?.clearRect(0, 0, backdrop.width, backdrop.height);
      if (ink) { drawSparkle(ink, dt); rear.step(ink, dt); }
    }
    return front.busy() || rear.busy() || lights.length || sparkling || frontDrawn ? LIVELY : null;
  };

  resize();
  // Le bouquet va à son terme même sans geste : ce sont les lancers qui s'arrêtent.
  const frames = runFrames(step, { idleAfter: Infinity });
  const presence = watchPresence();

  const shoot = (kind: Shell, x: number, y: number, from = { x: x + between(-50, 50), y: height + 10 }) => {
    if (document.hidden) return;
    front.launch(kind, x, y, between(0.85, 1.15) * Math.min(165, width * 0.26), from);
    frames.wake();
  };
  const salvo = () => {
    const { width: span, height: tall } = backdrop;
    // Plutôt à droite : le titre et son texte sont à gauche.
    const centre = between(0.36, 0.8);
    const kind = pick(SHELLS);
    for (const [delay, offset, level, size] of pick(SALVOS)) {
      later(delay, () => {
        const x = span * (centre + offset * (span < 640 ? 1.4 : 1));
        rear.launch(size > 1 ? pick(["willow", "chrysanthemum", "peony", "palm"]) : kind, x, tall * level, tall * 0.21 * size * (span < 640 ? 0.75 : 1), { x: x + between(-24, 24), y: tall * 0.82 });
        frames.wake();
      });
    }
  };
  const bouquet = (rounds: number) => {
    sparkling = 9;
    for (let i = 0; i < rounds; i += 1) later(i * 340 + between(0, 120), () => shoot(SHELLS[i % SHELLS.length], width * (0.5 + (i % 2 ? 1 : -1) * between(0.08, 0.36)), height * between(0.16, 0.4)));
    later(rounds * 340 + 500, () => shoot("year", width / 2 + (width >= 1024 ? 120 : 0), height * 0.32));
  };
  let show = 0;
  const direct = () => later(between(2600, 5200), () => {
    if (!document.hidden && presence.present() && backdrop.visible() && !front.busy()) {
      show += 1;
      if (show % 6 === 0) sparkling = 5;
      salvo();
    }
    direct();
  });

  const onCork = (event: Event) => {
    const { x, y } = (event as CustomEvent<{ x: number; y: number }>).detail;
    shoot("crackle", Math.min(width - 60, x + width * between(0.15, 0.4)), Math.min(y - 80, height * between(0.16, 0.34)), { x, y });
  };
  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    // Un clic au clavier n'a pas de position : rien ne part du coin de l'écran.
    if (event.detail > 0 && event.target.closest("a, button, label, summary") && !event.target.closest(".campfire")) {
      front.spray(event.clientX, event.clientY, 24);
      frames.wake();
      return;
    }
    if (event.target.closest(CONTROLS) || window.getSelection()?.toString()) return;
    shoot(pick(SHELLS), event.clientX, Math.min(event.clientY, height - 80));
  };
  window.addEventListener("resize", resize);
  window.addEventListener("click", onClick);
  window.addEventListener(CORK_EVENT, onCork);

  let seen = false;
  try { seen = sessionStorage.getItem(SEEN) === "1"; sessionStorage.setItem(SEEN, "1"); } catch { /* Stockage refusé : le bouquet rejoue. */ }
  if (celebrate || !seen) later(500, () => bouquet(6));
  else later(900, salvo);
  direct();
  // Minuit chez le visiteur, si la page est restée ouverte.
  const now = new Date();
  const midnight = new Date(now.getFullYear() + 1, 0, 1).getTime() - now.getTime();
  if (midnight < 24 * 60 * 60 * 1000) later(midnight, () => bouquet(16));

  return () => {
    frames.stop();
    timers.forEach((id) => clearTimeout(id));
    window.removeEventListener("resize", resize);
    window.removeEventListener("click", onClick);
    window.removeEventListener(CORK_EVENT, onCork);
    presence.stop();
    context?.clearRect(0, 0, width, height);
  };
}
