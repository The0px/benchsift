/*
 * Le sapin de Noël, à côté du feu. Ses ampoules respirent doucement ; un clic
 * les fait courir de bas en haut jusqu'à l'étoile et secoue la neige des
 * branches. Chaque passage du Père Noël laisse un cadeau à son pied.
 */

export const GIFT_EVENT = "benchsift:gift";
/** Demande un passage du traîneau tout de suite (clic sur le sapin). */
export const SLEIGH_EVENT = "benchsift:sleigh";
export const TREE_HEIGHT = 104;
const MAX_GIFTS = 5;

/** Les étages, du bas vers le haut : hauteur du bord, demi-largeur, hauteur de la pointe. */
const TIERS = [
  { edge: 10, half: 37, tip: 52 },
  { edge: 32, half: 29, tip: 70 },
  { edge: 53, half: 21, tip: 86 },
  { edge: 71, half: 13.5, tip: 100 },
];
const LIGHTS = ["#ff5964", "#ffd166", "#6fd3ff", "#ffffff"];
const GIFTS = [
  { x: 25, width: 14, height: 11, box: "#c8232f", ribbon: "#f6e3a8" },
  { x: -27, width: 12, height: 13, box: "#3a6fc4", ribbon: "#eef4fb" },
  { x: 38, width: 10, height: 8, box: "#e0a526", ribbon: "#a31c28" },
  { x: -39, width: 10, height: 8, box: "#8a5ac8", ribbon: "#f6e3a8" },
  { x: 13, width: 11, height: 9, box: "#2f8f5b", ribbon: "#ffffff" },
];
/** Une ampoule sur la guirlande de chaque étage : écart au tronc, hauteur, rang dans la course. */
const BULBS = TIERS.flatMap(({ edge, half }, tier) => {
  const count = 5 - tier;
  return Array.from({ length: count }, (_, index) => {
    const share = count === 1 ? 0 : (index / (count - 1)) * 2 - 1;
    return { x: share * half * 0.66, y: edge + 9 - (1 - share * share) * 4 + share * 1.5, order: tier + (share + 1) / 2, colour: LIGHTS[(index + tier * 2) % LIGHTS.length] };
  });
});

export interface Tree {
  /** Avance d'un pas ; vrai tant qu'un geste ou un cadeau est en train de jouer. */
  step: (dt: number) => boolean;
  draw: (ink: CanvasRenderingContext2D, x: number, ground: number, wind: number, dark: boolean) => void;
  touch: () => void;
  receive: () => void;
}

export function createTree(): Tree {
  let time = 0;
  /** Secondes depuis le dernier clic, puis depuis l'arrivée du dernier cadeau. */
  let touched = 99;
  let received = 99;
  let gifts = 1;

  const branches = (ink: CanvasRenderingContext2D, { edge, half, tip }: (typeof TIERS)[number]) => {
    ink.beginPath();
    ink.moveTo(0, -tip);
    ink.quadraticCurveTo(half * 0.32, -edge - (tip - edge) * 0.34, half, -edge);
    // Le bas de l'étage retombe en festons, comme des bouts de branches.
    for (let i = 0; i < 4; i += 1) {
      const from = half - (half / 2) * i;
      ink.quadraticCurveTo(from - half * 0.2, -edge + 6.5, from - half / 2, -edge + 1.5);
    }
    ink.quadraticCurveTo(-half * 0.32, -edge - (tip - edge) * 0.34, 0, -tip);
    ink.closePath();
  };

  const star = (ink: CanvasRenderingContext2D, y: number, radius: number) => {
    ink.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const reach = i % 2 ? radius * 0.45 : radius;
      ink.lineTo(Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    }
    ink.closePath();
    ink.fill();
  };

  return {
    step(dt) {
      time += dt;
      touched += dt;
      received += dt;
      return touched < 2 || received < 0.9;
    },
    touch: () => { touched = 0; },
    receive: () => { if (gifts < MAX_GIFTS) { gifts += 1; received = 0; } },
    draw(ink, x, ground, wind, dark) {
      ink.save();
      ink.translate(x, ground);
      ink.fillStyle = "#6b4429";
      ink.fillRect(-4, -14, 8, 15);
      ink.save();
      const shiver = touched < 0.7 ? Math.sin(touched * 34) * 0.035 * (1 - touched / 0.7) : 0;
      ink.transform(1, 0, -(wind * 0.05 + Math.sin(time * 0.9) * 0.006 + shiver), 1, 0, 0);
      TIERS.forEach((tier, index) => {
        const green = ink.createLinearGradient(-tier.half, 0, tier.half, 0);
        green.addColorStop(0, dark ? "#2f8a5c" : "#2c8a58");
        green.addColorStop(1, dark ? "#175238" : "#14613a");
        ink.fillStyle = green;
        branches(ink, tier);
        ink.fill();
        ink.strokeStyle = "rgb(5 40 24 / .35)";
        ink.lineWidth = 0.8;
        ink.stroke();
        // La neige tient au bout des branches ; un clic la fait tomber, elle revient ensuite.
        const kept = touched < 12 ? Math.max(0, (touched - 2) / 10) : 1;
        if (kept > 0) {
          ink.globalAlpha = kept;
          ink.strokeStyle = dark ? "#e3eff6" : "#ffffff";
          ink.lineWidth = 2.6;
          ink.lineCap = "round";
          for (const side of [-1, 1]) {
            ink.beginPath();
            ink.moveTo(side * tier.half * 0.95, -tier.edge - 0.6);
            ink.quadraticCurveTo(side * tier.half * 0.7, -tier.edge - 4.4, side * tier.half * (0.52 + index * 0.03), -tier.edge - (tier.tip - tier.edge) * 0.24);
            ink.stroke();
          }
          ink.globalAlpha = 1;
        }
        ink.strokeStyle = "rgb(224 165 38 / .75)";
        ink.lineWidth = 0.9;
        ink.beginPath();
        ink.moveTo(-tier.half * 0.74, -tier.edge - 7.5);
        ink.quadraticCurveTo(0, -tier.edge + 1.5, tier.half * 0.74, -tier.edge - 10.5);
        ink.stroke();
      });
      BULBS.forEach(({ x: at, y, order, colour }, index) => {
        const breath = 0.62 + 0.38 * Math.sin(time * 1.5 + index * 2.1);
        const run = touched < 2 ? Math.max(0, 1 - Math.abs(touched * 3.4 - order) * 0.9) : 0;
        const glow = Math.min(1, breath * 0.6 + run);
        ink.fillStyle = colour;
        ink.globalAlpha = glow * (dark ? 0.3 : 0.24);
        ink.beginPath(); ink.arc(at, -y, 4.6 + run * 3, 0, 6.3); ink.fill();
        ink.globalAlpha = 0.6 + glow * 0.4;
        ink.beginPath(); ink.arc(at, -y, 1.9 + run * 0.7, 0, 6.3); ink.fill();
      });
      const shine = touched > 1.1 && touched < 2 ? Math.sin(((touched - 1.1) / 0.9) * Math.PI) : 0;
      ink.fillStyle = "#ffd65a";
      ink.globalAlpha = (dark ? 0.24 : 0.2) + shine * 0.4;
      ink.beginPath(); ink.arc(0, -TREE_HEIGHT + 1, 10 + shine * 7, 0, 6.3); ink.fill();
      ink.globalAlpha = 1;
      ink.fillStyle = dark ? "#ffd65a" : "#e8b02a";
      star(ink, -TREE_HEIGHT + 1, 6.4 + shine * 1.6);
      ink.restore();

      GIFTS.slice(0, gifts).forEach(({ x: at, width, height, box, ribbon }, index) => {
        const fresh = index === gifts - 1 && received < 0.9;
        const fall = fresh ? Math.min(1, received / 0.42) : 1;
        const bounce = fresh && fall === 1 ? Math.abs(Math.sin((received - 0.42) * 13)) * 5 * (1 - (received - 0.42) / 0.48) : 0;
        const y = -(1 - fall * fall) * 90 - bounce + 2;
        ink.fillStyle = box;
        ink.beginPath(); ink.roundRect(at - width / 2, y - height, width, height, 1.2); ink.fill();
        ink.fillStyle = ribbon;
        ink.fillRect(at - 1, y - height, 2, height);
        ink.fillRect(at - width / 2, y - height * 0.62, width, 1.8);
        ink.strokeStyle = ribbon;
        ink.lineWidth = 1.2;
        ink.beginPath(); ink.ellipse(at - 2.2, y - height - 1.4, 2.2, 1.3, 0.5, 0, 6.3); ink.stroke();
        ink.beginPath(); ink.ellipse(at + 2.2, y - height - 1.4, 2.2, 1.3, -0.5, 0, 6.3); ink.stroke();
      });
      ink.restore();
    },
  };
}
