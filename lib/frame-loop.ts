type NextFrame = number | null;

export interface Frames {
  wake: () => void;
  stop: () => void;
}

interface Scene {
  step: (dt: number) => NextFrame;
  awake: boolean;
  due: number;
  last: number;
}

// The portrait and the turntable share one animation clock.
const scenes = new Set<Scene>();
let request = 0;
let timer = 0;

function schedule(): void {
  if (request || document.hidden) return;
  clearTimeout(timer);
  timer = 0;
  let due = Infinity;
  for (const scene of scenes) if (scene.awake) due = Math.min(due, scene.due);
  if (due === Infinity) return;
  const wait = due - performance.now();
  if (wait > 10) timer = window.setTimeout(() => { timer = 0; request = requestAnimationFrame(tick); }, wait - 8);
  else request = requestAnimationFrame(tick);
}

function tick(now: number): void {
  request = 0;
  for (const scene of scenes) {
    if (!scene.awake || scene.due > now + 4) continue;
    const dt = scene.last ? Math.min(0.2, (now - scene.last) / 1000) : 0.016;
    scene.last = now;
    const next = scene.step(dt);
    if (next === null) { scene.awake = false; scene.last = 0; continue; }
    // Align delayed frames and cap continuous animation at roughly 60 fps.
    scene.due = next > 0 ? (Math.floor(now / next + 0.2) + 1) * next : now + 12;
  }
  schedule();
}

export function runFrames(step: (dt: number) => NextFrame): Frames {
  const scene: Scene = { step, awake: true, due: 0, last: 0 };
  const wake = () => {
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
  document.addEventListener("visibilitychange", onVisibility);
  scenes.add(scene);
  schedule();
  return {
    wake,
    stop: () => {
      scenes.delete(scene);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

export function isDark(): boolean {
  return document.documentElement.classList.contains("dark");
}
