import { between, CALM, FIRE_OFFSET, fitCanvas, isDark, LIVELY, prefersStill, runFrames, SLOW } from "@/lib/season-stage";
import { createTree, GIFT_EVENT, SLEIGH_EVENT } from "@/lib/season-tree";

/*
 * Le feu de camp de Noël, et son sapin (lib/season-tree.ts). Les flammes penchent sous le vent du pointeur, un clic
 * remue les braises. Les flocons qui fondent autour sont ceux de la page
 * (lib/season-snow.ts).
 */

interface Ember { x: number; y: number; vx: number; vy: number; life: number; size: number }

const TREE_OFFSET = 62;

/** Les langues de feu, de la plus large à la plus chaude. */
const TONGUES = [
  { colour: "#d9411e", width: 17, height: 42, speed: 5.2 },
  { colour: "#f28a1c", width: 12, height: 31, speed: 6.4 },
  { colour: "#ffd65a", width: 7, height: 19, speed: 7.9 },
];

export function startCampfire(canvas: HTMLCanvasElement, button: HTMLElement): () => void {
  const embers: Ember[] = [];
  let width = 0;
  let height = 0;
  let context: CanvasRenderingContext2D | null = null;
  let time = between(0, 10);
  let wind = 0;
  let heat = 1;
  let lastX: number | null = null;
  let stirredAt = 0;
  const tree = createTree();

  const drawGround = (ink: CanvasRenderingContext2D, fireX: number, dark: boolean) => {
    const level = height - 13;
    ink.beginPath();
    ink.moveTo(0, height);
    ink.lineTo(0, level - 5);
    // La neige s'est retirée autour du feu.
    ink.bezierCurveTo(fireX * 0.4, level - 13, fireX - 46, level - 6, fireX - 30, level + 5);
    ink.bezierCurveTo(fireX - 12, level + 9, fireX + 12, level + 9, fireX + 30, level + 5);
    ink.bezierCurveTo(fireX + 48, level - 7, width - (width - fireX) * 0.4, level - 12, width, level - 3);
    ink.lineTo(width, height);
    ink.closePath();
    const snow = ink.createLinearGradient(0, level - 12, 0, height);
    snow.addColorStop(0, dark ? "#dcebf4" : "#ffffff");
    snow.addColorStop(1, dark ? "#8fb0c4" : "#cfe0e9");
    ink.fillStyle = snow;
    ink.fill();
    if (!dark) { ink.strokeStyle = "#b9ced9"; ink.lineWidth = 1; ink.stroke(); }
  };

  const drawLogs = (ink: CanvasRenderingContext2D, fireX: number, y: number) => {
    for (const [angle, shade] of [[-0.2, "#5b3620"], [0.2, "#74462a"]] as const) {
      ink.save();
      ink.translate(fireX, y);
      ink.rotate(angle);
      ink.fillStyle = shade;
      ink.beginPath();
      ink.roundRect(-23, -4, 46, 8, 4);
      ink.fill();
      ink.fillStyle = "#d9a672";
      ink.beginPath();
      ink.ellipse(angle < 0 ? -20.5 : 20.5, 0, 2.2, 3.3, 0, 0, 6.3);
      ink.fill();
      ink.restore();
    }
  };

  const drawFlame = (ink: CanvasRenderingContext2D, fireX: number, y: number, tongue: (typeof TONGUES)[number], index: number) => {
    const flicker = Math.sin(time * tongue.speed + index) * 0.09 + Math.sin(time * tongue.speed * 1.7 + index * 2) * 0.06;
    const tall = tongue.height * heat * (1 + flicker);
    const wide = tongue.width * (0.85 + heat * 0.15);
    const lean = wind * tall * 0.5 + Math.sin(time * 3.1 + index) * 2.4;
    ink.fillStyle = tongue.colour;
    ink.beginPath();
    ink.moveTo(fireX - wide, y - 3);
    ink.bezierCurveTo(fireX - wide * 1.25, y - tall * 0.42, fireX - wide * 0.2 + lean * 0.4, y - tall * 0.55, fireX + lean, y - tall);
    ink.bezierCurveTo(fireX + wide * 0.35 + lean * 0.5, y - tall * 0.62, fireX + wide * 1.3, y - tall * 0.4, fireX + wide, y - 3);
    ink.quadraticCurveTo(fireX, y + 5, fireX - wide, y - 3);
    ink.fill();
    // Une petite langue se détache sur le côté.
    const side = index % 2 ? 1 : -1;
    const small = tall * (0.52 + 0.1 * Math.sin(time * tongue.speed * 1.3));
    ink.beginPath();
    ink.moveTo(fireX + side * wide * 0.2, y - 2);
    ink.quadraticCurveTo(fireX + side * wide * 1.5, y - small * 0.4, fireX + side * wide * 0.95 + lean * 0.5, y - small);
    ink.quadraticCurveTo(fireX + side * wide * 1.7, y - small * 0.3, fireX + side * wide, y - 2);
    ink.fill();
  };

  const step = (dt: number) => {
    if (!context) return null;
    const ink = context;
    const dark = isDark();
    const fireX = width / 2 + FIRE_OFFSET;
    const y = height - 14;
    time += dt;
    wind += -wind * Math.min(1, dt * 2.4);
    heat += (1 - heat) * Math.min(1, dt * 1.1);
    if (Math.random() < dt * 2.2 * heat) embers.push({ x: fireX + between(-9, 9), y: y - between(10, 26), vx: between(-6, 6), vy: between(-36, -18), life: between(0.7, 1.5), size: between(0.7, 1.4) });

    ink.clearRect(0, 0, width, height);
    const radius = (62 + Math.sin(time * 7) * 3) * (0.8 + heat * 0.2);
    const glow = ink.createRadialGradient(fireX, y - 14, 2, fireX, y - 14, radius);
    glow.addColorStop(0, dark ? "rgb(255 150 50 / .38)" : "rgb(255 160 60 / .32)");
    glow.addColorStop(1, "rgb(255 150 50 / 0)");
    ink.fillStyle = glow;
    ink.fillRect(fireX - radius, 0, radius * 2, height);

    drawGround(ink, fireX, dark);
    const playing = tree.step(dt);
    tree.draw(ink, width / 2 + TREE_OFFSET, height - 19, wind, dark);
    drawLogs(ink, fireX, y + 3);
    TONGUES.forEach((tongue, index) => drawFlame(ink, fireX, y, tongue, index));

    for (let i = embers.length - 1; i >= 0; i -= 1) {
      const ember = embers[i];
      ember.life -= dt;
      if (ember.life <= 0) { embers.splice(i, 1); continue; }
      ember.vx += (wind * 90 + Math.sin(time * 5 + i) * 14) * dt;
      ember.x += ember.vx * dt;
      ember.y += ember.vy * dt;
      ink.globalAlpha = Math.min(1, ember.life * 2);
      ink.fillStyle = dark ? "#ffc861" : "#d9651e";
      ink.beginPath();
      ink.arc(ember.x, ember.y, ember.size, 0, 6.3);
      ink.fill();
    }
    ink.globalAlpha = 1;
    return playing || performance.now() - stirredAt < 1500 ? LIVELY : Math.abs(wind) > 0.08 ? CALM : SLOW;
  };

  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    context = width ? fitCanvas(canvas, width, height, 2) : null;
    if (still) step(0);
  };
  const still = prefersStill();
  const onMove = (event: PointerEvent) => {
    if (lastX !== null) wind = Math.max(-1, Math.min(1, wind + (event.clientX - lastX) * 0.022));
    lastX = event.clientX;
  };
  const onLeave = () => { lastX = null; };
  // Le pointeur choisit le feu ou le sapin ; au clavier, les deux jouent.
  const onStir = (event: MouseEvent) => {
    if (still) return;
    const nearTree = event.clientX - canvas.getBoundingClientRect().left > width / 2;
    if (event.detail === 0 || nearTree) { tree.touch(); window.dispatchEvent(new Event(SLEIGH_EVENT)); }
    if (event.detail > 0 && nearTree) { frames?.wake(); return; }
    stirredAt = performance.now();
    heat = Math.min(1.9, heat + 0.65);
    for (let i = 0; i < 26 && embers.length < 120; i += 1) embers.push({ x: width / 2 + FIRE_OFFSET + between(-12, 12), y: height - between(16, 30), vx: between(-34, 34), vy: between(-95, -35), life: between(0.6, 1.7), size: between(0.8, 1.7) });
    frames?.wake();
  };
  const onGift = () => { tree.receive(); frames?.wake(); };
  const sized = new ResizeObserver(resize);
  const themed = new MutationObserver(() => { if (still) step(0); else frames?.wake(); });

  resize();
  const frames = still ? null : runFrames(step, { within: canvas });
  sized.observe(canvas);
  themed.observe(document.documentElement, { attributeFilter: ["class"] });
  if (!still) button.addEventListener("pointermove", onMove);
  button.addEventListener("pointerleave", onLeave);
  button.addEventListener("click", onStir);
  window.addEventListener(GIFT_EVENT, onGift);
  return () => {
    frames?.stop();
    sized.disconnect();
    themed.disconnect();
    button.removeEventListener("pointermove", onMove);
    button.removeEventListener("pointerleave", onLeave);
    button.removeEventListener("click", onStir);
    window.removeEventListener(GIFT_EVENT, onGift);
  };
}
