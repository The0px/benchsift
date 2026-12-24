import { CORK_EVENT } from "@/lib/season-fireworks";
import { between, fitCanvas, isDark, LIVELY, prefersStill, runFrames } from "@/lib/season-stage";

/*
 * Le champagne du Nouvel An. Immobile tant qu'on n'y touche pas ; un clic secoue
 * la bouteille, le bouchon part et devient une fusée au-dessus de la page.
 */

interface Drop { x: number; y: number; vx: number; vy: number; life: number; size: number }

const TILT = 0.3;
const NECK = 58;
const SHAKE = 0.35;
const REFILL = 2.6;

export function startChampagne(canvas: HTMLCanvasElement, button: HTMLElement): () => void {
  const drops: Drop[] = [];
  let width = 0;
  let height = 0;
  let context: CanvasRenderingContext2D | null = null;
  /** Secondes depuis le clic ; au repos, bien après le retour du bouchon. */
  let since = 99;
  let flown = true;
  let fizz = 0;

  const bottleAt = () => ({ x: width / 2 - 62, y: height - 24 });
  const mouth = () => { const { x, y } = bottleAt(); return { x: x + Math.sin(TILT) * NECK, y: y - Math.cos(TILT) * NECK }; };

  const drawFlute = (ink: CanvasRenderingContext2D, x: number, foot: number, dark: boolean) => {
    ink.strokeStyle = dark ? "rgb(220 228 250 / .75)" : "#7a84a3";
    ink.lineWidth = 1.2;
    ink.fillStyle = "#efc04f";
    ink.beginPath();
    ink.moveTo(x - 5, foot - 38); ink.quadraticCurveTo(x - 4.5, foot - 17, x, foot - 15); ink.quadraticCurveTo(x + 4.5, foot - 17, x + 5, foot - 38);
    ink.fill();
    ink.beginPath();
    ink.moveTo(x - 5.5, foot - 46); ink.quadraticCurveTo(x - 5.5, foot - 16, x, foot - 14); ink.quadraticCurveTo(x + 5.5, foot - 16, x + 5.5, foot - 46);
    ink.moveTo(x, foot - 14); ink.lineTo(x, foot - 1);
    ink.moveTo(x - 6, foot); ink.lineTo(x + 6, foot);
    ink.stroke();
    ink.fillStyle = "#fff8e4";
    for (let i = 0; i < 5; i += 1) {
      const rise = (i * 0.21 + fizz * 0.7) % 1;
      ink.beginPath();
      ink.arc(x + Math.sin(i * 2.4) * 2.6, foot - 18 - rise * 19, 0.8, 0, 6.3);
      ink.fill();
    }
  };

  const draw = () => {
    if (!context) return;
    const ink = context;
    const dark = isDark();
    const { x, y } = bottleAt();
    const floor = height - 8;
    ink.clearRect(0, 0, width, height);
    ink.fillStyle = dark ? "rgb(245 196 81 / .5)" : "rgb(184 134 11 / .45)";
    ink.fillRect(0, floor, width, 1);

    ink.save();
    const jitter = since < SHAKE ? Math.sin(since * 90) * 0.07 : 0;
    ink.translate(x, y);
    ink.rotate(TILT + jitter);
    const glass = ink.createLinearGradient(-10, 0, 10, 0);
    glass.addColorStop(0, "#123d2c"); glass.addColorStop(0.35, "#2f7a58"); glass.addColorStop(1, "#0c2c20");
    ink.fillStyle = glass;
    ink.beginPath();
    ink.moveTo(-10, 8); ink.lineTo(-10, -18); ink.bezierCurveTo(-10, -30, -4, -32, -3.6, -42); ink.lineTo(3.6, -42); ink.bezierCurveTo(4, -32, 10, -30, 10, -18); ink.lineTo(10, 8);
    ink.fill();
    ink.fillStyle = "#e3ac2f";
    ink.beginPath(); ink.moveTo(-4.6, -34); ink.lineTo(-3.8, -NECK + 4); ink.lineTo(3.8, -NECK + 4); ink.lineTo(4.6, -34); ink.quadraticCurveTo(0, -30, -4.6, -34); ink.fill();
    ink.fillStyle = "#fbf3dc";
    ink.fillRect(-10, -16, 20, 11);
    ink.fillStyle = "#b8860b";
    ink.fillRect(-6, -11.5, 12, 1.6);
    if (since < SHAKE || since > REFILL) {
      ink.globalAlpha = since > REFILL ? Math.min(1, (since - REFILL) / 0.4) : 1;
      ink.fillStyle = "#d8b184";
      ink.beginPath(); ink.roundRect(-3.2, -NECK - 2, 6.4, 7, 2); ink.fill();
      ink.beginPath(); ink.ellipse(0, -NECK - 2.5, 4.8, 3, 0, 0, 6.3); ink.fill();
      ink.globalAlpha = 1;
    }
    ink.restore();

    // Le seau, devant la bouteille, et sa glace.
    ink.fillStyle = dark ? "#cfe3f5" : "#c3daea";
    for (const [dx, turn] of [[-15, 0.4], [-4, -0.2], [9, 0.6], [17, 0.1]]) {
      ink.save(); ink.translate(x + dx, floor - 31); ink.rotate(turn); ink.beginPath(); ink.roundRect(-4.5, -4.5, 9, 9, 2); ink.fill(); ink.restore();
    }
    const metal = ink.createLinearGradient(x - 24, 0, x + 24, 0);
    metal.addColorStop(0, "#8590ad"); metal.addColorStop(0.3, "#eef1fa"); metal.addColorStop(0.6, "#aab3cb"); metal.addColorStop(1, "#6f7a99");
    ink.fillStyle = metal;
    ink.beginPath(); ink.moveTo(x - 23, floor - 29); ink.lineTo(x - 17, floor); ink.lineTo(x + 17, floor); ink.lineTo(x + 23, floor - 29); ink.closePath(); ink.fill();
    ink.beginPath(); ink.roundRect(x - 25, floor - 32, 50, 4.5, 2.2); ink.fill();
    drawFlute(ink, x + 40, floor, dark);

    ink.fillStyle = dark ? "#fff3cf" : "#d9a21b";
    for (const drop of drops) { ink.globalAlpha = Math.min(1, drop.life * 2.5); ink.beginPath(); ink.arc(drop.x, drop.y, drop.size, 0, 6.3); ink.fill(); }
    ink.globalAlpha = 1;
  };

  const step = (dt: number) => {
    since += dt;
    if (since > SHAKE && !flown) {
      flown = true;
      const rect = canvas.getBoundingClientRect();
      const { x, y } = mouth();
      window.dispatchEvent(new CustomEvent(CORK_EVENT, { detail: { x: rect.left + x, y: rect.top + y } }));
    }
    if (since > SHAKE && since < 1.3) {
      const { x, y } = mouth();
      const force = 1 - (since - SHAKE);
      for (let i = 0; i < 4; i += 1) drops.push({ x, y, vx: Math.sin(TILT) * 90 * force + between(-26, 26), vy: -150 * force + between(-30, 30), life: between(0.4, 0.9), size: between(0.8, 2.2) });
    }
    if (since < 4) fizz += dt;
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const drop = drops[i];
      drop.life -= dt;
      drop.vy += 260 * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      if (drop.life <= 0 || drop.y > height - 8) drops.splice(i, 1);
    }
    draw();
    return since < 4 ? LIVELY : null;
  };

  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    context = width ? fitCanvas(canvas, width, height, 2) : null;
    draw();
  };
  const frames = prefersStill() ? null : runFrames(step, { idleAfter: Infinity, within: canvas });
  const pop = () => {
    if (!frames || since < REFILL) return;
    since = 0;
    flown = false;
    frames.wake();
  };
  const sized = new ResizeObserver(resize);
  const themed = new MutationObserver(draw);
  resize();
  sized.observe(canvas);
  themed.observe(document.documentElement, { attributeFilter: ["class"] });
  button.addEventListener("click", pop);
  return () => {
    frames?.stop();
    sized.disconnect();
    themed.disconnect();
    button.removeEventListener("click", pop);
  };
}
