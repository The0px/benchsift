/*
 * The colours a scene is painted with. Each one is a CSS custom property
 * (`--ink-<name>`, globals.css), so the theme, the page's source and a
 * creator's colour all reach the 3D scene the way they reach the rest of the
 * page; this file only reads them.
 */

export const INKS = [
  // Five tones of the scene's own hue, light to deep.
  "h1", "h2", "h3", "h4", "h5",
  // The cat.
  "fur", "patch", "pink", "eye", "collar", "bell",
  // Neutrals.
  "white", "paper", "ink", "night", "metal1", "metal2", "metal3",
  // Accents.
  "yellow", "gold", "red", "crimson", "green", "forest", "rose", "orange", "violet", "sky",
  // Wood, for what stands on the ground.
  "wood1", "wood2",
] as const;

export type Ink = (typeof INKS)[number];

const INDEX = new Map<string, number>(INKS.map((name, index) => [name, index]));
export const inkIndex = (name: Ink): number => INDEX.get(name) ?? 0;

const toLinear = (channel: number) => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

/**
 * Every ink as the page currently defines it, as linear RGB triplets. The
 * browser resolves the property (a hex, an `oklch()`, a `color-mix()`), and a
 * one-pixel canvas turns the result into numbers.
 */
export function readInks(host: HTMLElement): Float32Array {
  const out = new Float32Array(INKS.length * 3);
  const probe = document.createElement("i");
  probe.style.display = "none";
  host.append(probe);
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (context) {
    INKS.forEach((name, index) => {
      probe.style.color = `var(--ink-${name})`;
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = getComputedStyle(probe).color;
      context.fillRect(0, 0, 1, 1);
      const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
      out.set([toLinear(red), toLinear(green), toLinear(blue)], index * 3);
    });
  }
  probe.remove();
  return out;
}
