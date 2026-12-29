import { isClipped, LEDGES, shapeOf, type Shape } from "@/lib/season-ledges";
import { brush, CELL, createPile, deposit, PILE_CAP, settle, shake, SMALL_CAP, type Pile } from "@/lib/season-snow-pile";
import { between, CALM, FIRE_OFFSET, fitCanvas, isDark, LIVELY, prefersStill, runFrames } from "@/lib/season-stage";

/*
 * La neige de Noël. Les flocons tombent sur une toile fixe ; chaque carte
 * et chaque bouton visible porte sa propre petite toile, posée dans la page, pour
 * que la neige accumulée défile exactement avec lui.
 */

interface Flake { x: number; y: number; vx: number; vy: number; size: number; phase: number; powder: boolean }
interface Ledge {
  card: Element;
  shape: Shape;
  canvas: HTMLCanvasElement;
  pile: Pile;
  left: number;
  top: number;
  width: number;
  /** Hauteur de la toile : la couche, plus l'arrondi qu'elle épouse. */
  tall: number;
  spot: string;
  hidden: boolean;
  /** À redessiner. */
  dirty: boolean;
  /** La couche glisse encore. */
  restless: boolean;
  /** Le visiteur y touche : à redessiner à chaque image. */
  urgent: number;
  painted: number;
}

const POINTER_REACH = 90;
const FLAKE_AREA = 3;
/** Px par seconde gagnés par une carte, en plus des flocons qui se posent : une dizaine de minutes pour la couvrir. */
const GROWTH = 0.006;
/** Sans changement connu, les places sont tout de même relues à ce rythme, en secondes. */
const REMEASURE = 1;
/** Après un geste ou un changement de page, elles le sont à chaque image, le temps que tout se pose. */
const UNSETTLED = 700;
const FIRE_REACH = 34;
/**
 * La neige qui tombe seule monte d'un dixième de pixel : une carte ne se redessine
 * alors que de temps en temps, et une seule par image.
 */
const REPAINT = 0.12;
const MAX_FLAKES = 220;

/** La neige tombée depuis l'arrivée sur le site : une page ouverte plus tard est déjà plus blanche. */
let fallen = 1.5;
const remembered = new WeakMap<Element, Pile>();

export function startSnow(air: HTMLCanvasElement, ground: HTMLElement): () => void {
  const still = prefersStill();
  const ledges = new Map<Element, Ledge>();
  const flakes: Flake[] = [];
  const pointer = { x: -999, y: -999, vx: 0, vy: 0, at: 0, fromX: -999 };
  let width = 0;
  let height = 0;
  let context: CanvasRenderingContext2D | null = null;
  let scrollY = window.scrollY;
  let sinceMeasure = 0;
  let unsettledUntil = 0;
  /** Un calque dans chaque barre fixe : sa neige bouge avec elle, même quand la page rebondit. */
  const layers = new Map<HTMLElement, HTMLElement>();
  let fires: DOMRect[] = [];
  let brushedAt = -1000;
  let clock = 0;
  let sinceRepaint = 0;
  let turn = 0;

  const newFlake = (y: number): Flake => ({ x: between(-20, width + 20), y, vx: 0, vy: between(26, 58), size: between(1.1, 3), phase: between(0, 7), powder: false });

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    context = fitCanvas(air, width, height, 1);
    const wanted = still ? 0 : Math.round(Math.min(80, (width * height) / 16000));
    flakes.length = Math.min(flakes.length, wanted);
    while (flakes.length < wanted) flakes.push(newFlake(between(-height * 0.3, height)));
    measure();
  };

  /** Lit toutes les places d'abord, écrit ensuite : le navigateur ne recalcule la page qu'une fois. */
  const measure = () => {
    sinceMeasure = 0;
    const origins = new Map<HTMLElement, DOMRect>();
    const places = [...ledges.values()].map((ledge) => {
      const rect = ledge.card.getBoundingClientRect();
      const { host, clip } = ledge.shape;
      if (host && !origins.has(host)) origins.set(host, host.getBoundingClientRect());
      const origin = host && origins.get(host);
      const x = origin && host ? rect.left - origin.left - host.clientLeft : rect.left + window.scrollX;
      const y = origin && host ? rect.top - origin.top - host.clientTop : rect.top + window.scrollY;
      return { ledge, rect, x, y, hidden: isClipped(rect, clip) };
    });
    fires = [...document.querySelectorAll(".campfire")].map((fire) => fire.getBoundingClientRect()).filter(({ width: span, top }) => span > 0 && top < height);
    for (const { ledge, rect, x, y, hidden } of places) {
      if (Math.abs(rect.width - ledge.width) >= 1) resizeLedge(ledge, rect.width);
      ledge.left = rect.left;
      ledge.top = rect.top;
      if (ledge.hidden !== hidden) { ledge.hidden = hidden; ledge.canvas.style.visibility = hidden ? "hidden" : ""; }
      const spot = `translate(${x}px, ${y - ledge.pile.cap - 1}px)`;
      if (spot !== ledge.spot) { ledge.spot = spot; ledge.canvas.style.transform = spot; }
      if (ledge.dirty) paint(ledge);
    }
  };
  const resizeLedge = (ledge: Ledge, span: number) => {
    const { corner, small } = ledge.shape;
    const cap = small ? SMALL_CAP : PILE_CAP;
    const kept = remembered.get(ledge.card);
    ledge.width = span;
    ledge.pile = kept && Math.abs(kept.width - span) < 1 ? kept : createPile(span, Math.min(0.7, fallen / PILE_CAP) * cap, cap, corner);
    remembered.set(ledge.card, ledge.pile);
    ledge.tall = cap + corner + 2;
    fitCanvas(ledge.canvas, span, ledge.tall, 2);
    ledge.canvas.style.width = `${span}px`;
    ledge.canvas.style.height = `${ledge.tall}px`;
    ledge.dirty = ledge.restless = true;
  };

  const inView = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const shape = known.get(target);
      const ledge = ledges.get(target);
      if (isIntersecting && !ledge && shape) {
        const canvas = document.createElement("canvas");
        layerOf(shape.host).append(canvas);
        ledges.set(target, { card: target, shape, canvas, pile: createPile(CELL, 0), left: 0, top: 0, width: 0, tall: 0, spot: "", hidden: false, dirty: true, restless: true, urgent: 0, painted: 0 });
      } else if (!isIntersecting && ledge) drop(target);
    }
    measure();
  });
  const layerOf = (host: HTMLElement | null): HTMLElement => {
    if (!host) return ground;
    const existing = layers.get(host);
    if (existing?.isConnected) return existing;
    const layer = document.createElement("div");
    layer.className = "season-ground";
    layer.ariaHidden = "true";
    host.append(layer);
    layers.set(host, layer);
    return layer;
  };
  const drop = (card: Element) => {
    ledges.get(card)?.canvas.remove();
    ledges.delete(card);
  };
  const resized = new ResizeObserver(() => measure());
  const known = new Map<Element, Shape>();
  const discover = () => {
    for (const card of known.keys()) {
      // L'entrée ouverte de la barre latérale change sans quitter la page.
      if (card.isConnected && (!card.closest(".app-sidebar") || card.matches("[data-active=true]"))) continue;
      inView.unobserve(card);
      drop(card);
      known.delete(card);
    }
    for (const host of layers.keys()) if (!host.isConnected) layers.delete(host);
    for (const card of document.querySelectorAll(LEDGES)) {
      if (known.has(card)) continue;
      const shape = shapeOf(card);
      if (!shape) continue;
      known.set(card, shape);
      inView.observe(card);
    }
    measure();
  };
  let pendingDiscover = 0;
  const unsettle = () => { unsettledUntil = performance.now() + UNSETTLED; };
  // Un texte qui change (le compteur du disque, chaque seconde) ne déplace aucun rebord.
  const moves = (record: MutationRecord) =>
    record.type !== "childList" || [...record.addedNodes, ...record.removedNodes].some((node) => node.nodeType === Node.ELEMENT_NODE);
  const mutated = new MutationObserver((records) => {
    if (!records.some(moves)) return;
    unsettle();
    if (pendingDiscover) return;
    pendingDiscover = window.setTimeout(() => { pendingDiscover = 0; discover(); }, 200);
  });

  function paint(ledge: Ledge) {
    ledge.dirty = false;
    ledge.painted = clock;
    const ink = ledge.canvas.getContext("2d");
    if (!ink) return;
    const { pile, width: span, tall } = ledge;
    const { corner } = ledge.shape;
    const dark = isDark();
    // Sous l'arrondi, la base de la neige suit la courbe.
    const base = (x: number) => {
      const edge = Math.min(x, span - x);
      return pile.cap + 1 + (edge >= corner ? 0 : corner - Math.sqrt(corner * corner - (corner - edge) ** 2));
    };
    ink.clearRect(0, 0, span, tall);
    ink.beginPath();
    ink.moveTo(0, base(0));
    pile.heights.forEach((value, index) => ink.lineTo(Math.min(span, index * CELL), base(Math.min(span, index * CELL)) - value));
    const crest = new Path2D();
    pile.heights.forEach((value, index) => {
      if (value < 0.4) return;
      const x = Math.min(span, index * CELL);
      if ((pile.heights[index - 1] ?? 0) < 0.4) crest.moveTo(x, base(x) - value); else crest.lineTo(x, base(x) - value);
    });
    for (let x = span; x >= 0; x -= CELL) ink.lineTo(x, base(x) + Math.min(1.5, pile.heights[Math.floor(x / CELL)] ?? 0));
    ink.closePath();
    const shade = ink.createLinearGradient(0, 0, 0, pile.cap + 3);
    shade.addColorStop(0.2, dark ? "#f4faff" : "#ffffff");
    shade.addColorStop(1, dark ? "#a9c4d6" : "#b4cddb");
    ink.fillStyle = shade;
    ink.fill();
    // En clair, neige et fond sont presque de la même teinte : un trait bleuté la détache.
    ink.strokeStyle = dark ? "rgb(255 255 255 / .5)" : "#8dadbe";
    ink.lineWidth = 1;
    ink.stroke(crest);
  }

  const throwPowder = (area: number, x: () => number, top: number, push: number) => {
    for (let i = 0; i < Math.min(16, area / 7) && flakes.length < MAX_FLAKES; i += 1) {
      flakes.push({ x: x(), y: top - between(1, 8), vx: push * between(0.08, 0.26) + between(-30, 30), vy: between(-130, -40), size: between(0.8, 2), phase: 0, powder: true });
    }
  };

  const touch = (ledge: Ledge) => {
    const speed = Math.hypot(pointer.vx, pointer.vy);
    const recent = performance.now() - pointer.at < 120;
    const x = pointer.x - ledge.left;
    const above = ledge.top - pointer.y;
    const from = pointer.fromX - ledge.left;
    if (recent && speed > 20 && Math.max(x, from) > -10 && Math.min(x, from) < ledge.width + 10 && above > -16 && above < ledge.pile.cap + 8) {
      // Une souris rapide saute d'un point à l'autre : la neige est creusée tout le long du trajet.
      const strides = Math.max(1, Math.ceil(Math.abs(x - from) / 14));
      let thrown = 0;
      for (let i = 1; i <= strides; i += 1) thrown += brush(ledge.pile, from + ((x - from) * i) / strides, above - 5, x - from);
      if (thrown > 0) ledge.urgent = clock + 0.8;
      if (thrown > 1) {
        ledge.dirty = ledge.restless = true;
        brushedAt = performance.now();
        throwPowder(thrown, () => pointer.x + between(-12, 12), ledge.top, pointer.vx);
      }
    }
    if (ledge.restless) {
      ledge.restless = settle(ledge.pile);
      ledge.dirty = true;
    }
  };

  /** La couche monte aussi d'elle-même, une carte après l'autre. */
  const grow = (seconds: number) => {
    const all = [...ledges.values()];
    if (!all.length) return;
    turn = (turn + 1) % all.length;
    const ledge = all[turn];
    // Son tour revient toutes les `all.length` fois : elle reçoit la neige de tout ce temps.
    // Un bouton, plus bas, se couvre au même rythme apparent qu'une carte.
    const share = ledge.pile.cap / PILE_CAP;
    const drops = Math.min(40, Math.floor((ledge.width * GROWTH * share * seconds * all.length) / 6 + Math.random()));
    for (let i = 0; i < drops; i += 1) deposit(ledge.pile, Math.random() * ledge.width, 6);
    if (drops) ledge.dirty = ledge.restless = true;
  };
  const paintDue = (dt: number) => {
    clock += dt;
    sinceRepaint += dt;
    let waiting: Ledge | null = null;
    for (const ledge of ledges.values()) {
      if (!ledge.dirty || ledge.hidden) continue;
      if (ledge.urgent > clock) paint(ledge);
      else if (!waiting || ledge.painted < waiting.painted) waiting = ledge;
    }
    if (sinceRepaint < REPAINT) return;
    grow(sinceRepaint);
    sinceRepaint = 0;
    if (waiting) paint(waiting);
  };

  const step = (dt: number) => {
    if (!context) return null;
    fallen = Math.min(PILE_CAP, fallen + dt * GROWTH * 2);
    sinceMeasure += dt;
    const unsettled = performance.now() < unsettledUntil;
    const scrolled = window.scrollY - scrollY;
    scrollY = window.scrollY;
    if (scrolled) ledges.forEach((ledge) => { if (!ledge.shape.host) ledge.top -= scrolled; });
    if (unsettled || sinceMeasure > REMEASURE) measure();
    ledges.forEach((ledge) => { if (!ledge.hidden) touch(ledge); });

    context.clearRect(0, 0, width, height);
    context.fillStyle = isDark() ? "rgb(235 245 255 / .85)" : "#9db8c7";
    context.beginPath();
    for (let i = flakes.length - 1; i >= 0; i -= 1) {
      const flake = flakes[i];
      flake.phase += dt;
      const dx = flake.x - pointer.x;
      const dy = flake.y - pointer.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < POINTER_REACH) {
        const pull = (1 - distance / POINTER_REACH) * dt;
        flake.vx += (dx / distance) * 420 * pull + pointer.vx * 3 * pull;
        flake.vy += (dy / distance) * 260 * pull + pointer.vy * 2 * pull;
      }
      const cruise = 22 + flake.size * 14;
      flake.vx += (Math.sin(flake.phase * 0.9 + flake.size * 9) * 12 - flake.vx) * Math.min(1, dt * 1.6);
      flake.vy += flake.powder ? 260 * dt : (cruise - flake.vy) * Math.min(1, dt * 1.6);
      flake.x += flake.vx * dt;
      const before = flake.y;
      // Plus un flocon est gros, plus il est près : le défilement l'emporte davantage.
      flake.y += flake.vy * dt - scrolled * (0.2 + flake.size * 0.2);
      let landed = false;
      if (flake.vy > 0 && !scrolled) {
        for (const ledge of ledges.values()) {
          if (ledge.hidden || before > ledge.top || flake.y < ledge.top - ledge.pile.cap) continue;
          const x = flake.x - ledge.left;
          if (x < 4 || x > ledge.width - 4) continue;
          const crest = ledge.top - ledge.pile.heights[Math.min(ledge.pile.heights.length - 1, Math.round(x / CELL))];
          if (before <= crest && flake.y >= crest) {
            // Un flocon sur trois passe devant : la neige tombe aussi plus bas.
            if (!flake.powder && Math.floor(flake.phase * 10) % 3 === 0) continue;
            deposit(ledge.pile, x, flake.powder ? 3 : (FLAKE_AREA * ledge.pile.cap) / PILE_CAP);
            ledge.dirty = ledge.restless = true;
            landed = true;
            break;
          }
        }
      }
      for (const fire of fires) {
        if (flake.x < fire.left || flake.x > fire.right || flake.y < fire.top) continue;
        // Au feu, les flocons fondent avant la flamme, et les autres rejoignent la neige du sol.
        if (Math.hypot(flake.x - (fire.left + fire.width / 2 + FIRE_OFFSET), flake.y - fire.bottom + 32) < FIRE_REACH || (before < fire.bottom - 15 && flake.y >= fire.bottom - 15)) landed = true;
      }
      if (landed || flake.y > height + 6 || flake.y < -height * 0.4) {
        if (flake.powder) { flakes.splice(i, 1); continue; }
        flakes[i] = newFlake(flake.y < -height * 0.4 ? height : -6);
        continue;
      }
      if (flake.x < -24) flake.x = width + 20;
      else if (flake.x > width + 24) flake.x = -20;
      context.moveTo(flake.x + flake.size, flake.y);
      context.arc(flake.x, flake.y, flake.size, 0, 6.3);
    }
    context.fill();
    paintDue(dt);
    pointer.fromX = pointer.x;
    pointer.vx *= 0.86;
    pointer.vy *= 0.86;
    // 60 images par seconde seulement tant que de la neige vole ou que la page bouge.
    return unsettled || performance.now() - brushedAt < 700 ? LIVELY : CALM;
  };

  const onPointer = (event: PointerEvent) => {
    const now = performance.now();
    const seconds = Math.max(0.008, (now - pointer.at) / 1000);
    if (now - pointer.at >= 200) pointer.fromX = event.clientX;
    else {
      const clamp = (value: number) => Math.max(-900, Math.min(900, value));
      pointer.vx = clamp((event.clientX - pointer.x) / seconds);
      pointer.vy = clamp((event.clientY - pointer.y) / seconds);
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.at = now;
  };
  // Presser un bouton le secoue : sa neige tombe.
  const onPress = (event: PointerEvent) => {
    unsettle();
    if (!(event.target instanceof Element)) return;
    for (const ledge of ledges.values()) {
      if (!ledge.shape.small || !ledge.card.contains(event.target)) continue;
      const fell = shake(ledge.pile);
      ledge.urgent = clock + 0.8;
      ledge.dirty = true;
      brushedAt = performance.now();
      throwPowder(fell / 2, () => ledge.left + between(6, ledge.width - 6), ledge.top, 0);
    }
  };
  /** Un cadre défile sous la page : ses boutons ont bougé. */
  const onScroll = (event: Event) => { if (event.target !== document) unsettle(); };
  const themed = new MutationObserver(() => ledges.forEach(paint));

  resize();
  discover();
  mutated.observe(document.body, { childList: true, subtree: true, attributeFilter: ["data-active", "open"] });
  themed.observe(document.documentElement, { attributeFilter: ["class"] });
  resized.observe(document.body);
  window.addEventListener("resize", resize);
  if (!still) {
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPress, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
  }
  const frames = still ? null : runFrames(step);
  return () => {
    frames?.stop();
    clearTimeout(pendingDiscover);
    for (const observer of [mutated, themed, resized, inView]) observer.disconnect();
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("pointerdown", onPress);
    window.removeEventListener("scroll", onScroll, { capture: true });
    ground.replaceChildren();
    layers.forEach((layer) => layer.remove());
    context?.clearRect(0, 0, width, height);
  };
}
