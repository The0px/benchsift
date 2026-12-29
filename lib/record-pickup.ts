import { ease, starPassAt, pulse, records, scratchAge, travel, signatureAt, tossHeight, type Phrase, type playAlong, type Side } from "@/lib/record-motion";

type Move = [start: number, end: number, first: number, last: number, uniform?: 1];
type Handle = [x: number, y: number, capX: number, capY: number, tipX: number, tipY: number];

export interface PickupMap {
  grips: Handle[];
  moves: [Move[], Move[]];
  pivot: [number, number];
}

// The film lifts the arm through 18.3% of 0.0465 rad. The web return
// adds 0.0265 rad of clearance, so use only part of its first interval.
function skipLift(seconds: number) {
  const age = scratchAge(seconds);
  if (age <= -0.002 || age >= 0.077) return 0;
  const hop = travel((age + 0.002) / 0.026) * travel((0.077 - age) / 0.053);
  return hop * (0.183 * 0.0465 / (0.0465 + 0.0265));
}

/** Locations on the print, projected from the same collet as the pickup.
 * Only the last few millimetres of travel need sub-frame interpolation. */
export function needleAt(map: PickupMap, side: Side, seconds: number) {
  let index = 0;
  let seated: number | undefined;
  for (const [start, end, first, last, uniform] of map.moves[side === "a" ? 0 : 1]) {
    if (seconds < start) {
      const hop = side === "a" && start === records.a.lift ? skipLift(seconds) : 0;
      if (hop) {
        // Keep the reflection on one photo for the entire 79 ms.
        seated = first;
        index = first + (last - first) * hop;
      }
      break;
    }
    if (seconds >= end) {
      index = last;
      continue;
    }
    const t = (seconds - start) / (end - start);
    const u = uniform ? t : travel(t);
    index = first + (last - first) * Math.min(1, u);
    break;
  }
  const frame = seated ?? Math.round(index);
  const [x, y, capX, capY, tipX, tipY] = map.grips[frame];
  const distance = index - frame;
  const [nextX, nextY] = map.grips[frame + Math.sign(distance)];
  const dx = (nextX - x) * Math.abs(distance);
  const dy = (nextY - y) * Math.abs(distance);
  // The tube runs from the gimbal down to the lift. The rigid cartridge
  // below the lift travels with it. Letting the shear continue past the
  // lift makes the diamond jump when the nearest exposure changes.
  return {
    frame, x: x + dx, y: y + dy, capX: capX + dx, capY: capY + dy,
    tipX: tipX + dx, tipY: tipY + dy, joint: y, axis: map.pivot[1], dx, dy,
  };
}

export type Pickup = ReturnType<typeof needleAt>;

// The portrait is 512 square, printed at 404 px on the 800 × 600 cover.
// The fifth open jaw has an unobstructed 13-pixel channel at x = 42.
// Sit the rubber sleeve here, away from the head, wires and diamond.
const toPortrait = 512 / 404;
const left = 800 * 0.4622, top = 600 * 0.0957;
const neckX = 245, neckY = 235;
const seatX = 42.3, seatY = 200.95;

export function onCover(x: number, y: number): [number, number] {
  return [left + x / toPortrait, top + y / toPortrait];
}

export function coverCoordinates(ctx: CanvasRenderingContext2D) {
  ctx.scale(toPortrait, toPortrait);
  ctx.translate(-left, -top);
}

function support(point: { x: number; y: number }, biteX = seatX, biteY = seatY) {
  const x = (point.x - left) * toPortrait;
  const y = (point.y - top) * toPortrait;
  const u = neckX - biteX, v = neckY - biteY;
  const angle = Math.atan2(neckY - y, neckX - x) - Math.atan2(v, u);
  const c = Math.cos(angle), s = Math.sin(angle);
  return { angle, x: x + u * c - v * s, y: y + u * s + v * c };
}

// As in the night film, the glint contracts to a round bead just small
// enough to sit in the same gap as the rubber sleeve.
export function lightInBill(time: number): [number, number] {
  const rise = tossHeight(time);
  return [396 + 12 * (rise / 66) ** 2, 247 - rise];
}

export function catchLight(time: number) {
  const { catchAt, tossAt } = starPassAt(time);
  const bend = ease(time, catchAt - 0.39, catchAt - 0.065) - ease(time, tossAt + 0.083, tossAt + 0.51);
  if (!bend) return;
  const [x, y] = lightInBill(time);
  const pinch = ease(time, catchAt - 0.077, catchAt) - ease(time, tossAt, tossAt + 0.084);
  const open = ease(time, catchAt - 0.31, catchAt - 0.135) - ease(time, tossAt + 0.156, tossAt + 0.33);
  return {
    ...support({ x, y }), bend, jaw: open * (8 - 3 * pinch),
    wing: -0.07 - 0.126 * pulse(time, tossAt - 0.32, tossAt, tossAt + 0.43),
    crest: 0.89, blink: pulse(time, catchAt + 0.126, catchAt + 0.196, catchAt + 0.301),
  };
}

// The last four exposures of each key fit beside the clock drum. The
// first is already on the jacket. Follow the moving top of the cap in
// between photographs so the closed tip never has to jump a few pixels.
export function keyAt(points: readonly [number, number][], phase: number) {
  const shot = Math.round(phase);
  const [x, y] = points[shot];
  const d = phase - shot;
  const [u, v] = points[shot + Math.sign(d)];
  const dx = (u - x) * Math.abs(d), dy = (v - y) * Math.abs(d);
  return { shot, dx, dy, point: [x + dx, y + dy] as [number, number] };
}

// The last two steps differ by 5.06 pixels at the middle toe. Lock that
// point to the spring, including the return while the foot is still down.
// The offset from the projected centre of the key comes from perspective.
export function tread(press: number, capY?: number) {
  const shot = Math.round(6 * press);
  if (shot < 5) return { shot, dy: 0 };
  // On B the round brass pad lights on touch without a moving cap.
  const sole = capY === undefined ? 405.79 + 5.06 * ease(press, 5 / 6, 1) : capY + 1.434;
  const high = sole < (405.79 + 410.85) / 2;
  return { shot: high ? 5 : 6, dy: (sole - (high ? 405.79 : 410.85)) * toPortrait };
}

export function followPedal(ctx: CanvasRenderingContext2D, image: HTMLImageElement,
  [u, v, x, y, w, h]: number[], dy: number) {
  // Overlap the opaque edge of the breast by three portrait pixels.
  // On a fractionally sized canvas an exact cut leaves a hairline.
  ctx.clearRect(x, y + 3, w, h - 3);
  ctx.drawImage(image, u, v, w, h, x, y, w, h);
  if (Math.abs(dy) < 0.001) return;
  // Cut between the two feet. Only the coil moves between the ankle
  // and the knee. Leave the breast and the supporting leg untouched.
  const pixel = 512 / ctx.canvas.width;
  const ankle = Math.round(221 / pixel) * pixel;
  const joint = Math.round(258 / pixel) * pixel;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, 393);
  ctx.lineTo(joint, 393);
  ctx.lineTo(joint, 445);
  ctx.lineTo(208, 453);
  ctx.lineTo(x, 455);
  ctx.closePath();
  ctx.clip();
  ctx.clearRect(x, y, w, h);
  const a = ankle - x, k = dy / (ankle - joint);
  ctx.drawImage(image, u, v, a, h, x, y + dy, a, h);
  ctx.transform(1, k, 0, 1, 0, -joint * k);
  ctx.drawImage(image, u + a, v, w - a, h, ankle, y, w - a, h);
  ctx.restore();
}

// Push the selector on A or sign the nameplate on the last bar of B.
// The leading pixel on the closed tip is (21.5, 195.5) on the portrait.
export function signRecord(time: number, [x, y]: [number, number], at: typeof records.a.cue | typeof signatureAt = signatureAt) {
  const age = time - at;
  if (age <= -0.61 || age >= 0.49) return;
  const bend = at === records.a.cue
    ? 0.32 * pulse(age, -0.61, -0.44, -0.21) + ease(age, -0.305, -0.068) - ease(age, 0.151, 0.428)
    : ease(age, -0.5, -0.017) - ease(age, 0.023, 0.49);
  if (!bend) return;
  const target = support({ x, y }, 21.5, 195.5);
  if (at === records.a.cue) {
    // Draw the head back as the bill swings down beside the lift.
    // The correction disappears at contact and at the top of the arc.
    const arc = (1 - bend) * ease(age, -0.37, -0.28);
    target.x += 68 * arc;
    target.y -= 27 * arc;
  }
  return {
    ...target, bend, jaw: 0,
    wing: -0.184 + 0.061 * pulse(age, -0.15, 0.024, 0.27),
    crest: 0.77, blink: pulse(age, -0.058, 0.008, 0.077),
  };
}

export function grasp(side: Side, time: number, point: { x: number; y: number }) {
  const { close, touch, open } = records[side];
  const bend = ease(time, close - 1.01, close - 0.43) - ease(time, open + 0.23, open + 0.91);
  if (!bend) return;
  const clamp = ease(time, close - 0.14, close) - ease(time, touch + 0.045, open);
  const back = 1 - ease(time, close - 0.42, close - 0.15) + ease(time, open, open + 0.225);
  const part = ease(time, close - 0.86, close - 0.5) - ease(time, open + 0.235, open + 0.53);
  // Slide along the bill with both jaws open before closing. On release,
  // clear the front rim with the lower tip before lifting the head away.
  const biteX = seatX - 32 * back;
  const biteY = seatY + 4.5 * Math.min(1, (1 - clamp) * 1.2) ** 2 + 10 * back;
  const effort = pulse(time, close - 0.16, close + 0.3, touch - 0.1);
  return {
    ...support(point, biteX, biteY), bend, jaw: part * (8 - 3 * clamp),
    wing: -0.07 - 0.16 * effort, crest: 0.56 + 0.44 * effort,
    blink: pulse(time, close + 0.35, close + 0.41, close + 0.5),
  };
}

export interface RecordFrame {
  time: number;
  side: Side;
  running: boolean;
  clocked: boolean;
  calls: readonly Phrase[];
  action?: Readonly<ReturnType<typeof playAlong>>;
  reply?: number;
  grip?: ReturnType<typeof grasp>;
  step?: (ctx: CanvasRenderingContext2D) => void;
  feather?: (ctx: CanvasRenderingContext2D) => void;
  foreground?: (ctx: CanvasRenderingContext2D) => void;
}

/** Return whether the portrait is ready. A cold portrait can ask the
 * transport for one shared repaint as soon as its parts have decoded. */
export type FollowRecord = (frame: RecordFrame | null, delta: number, ready?: () => void) => boolean | undefined;

export function positionArm(ctx: Pick<CanvasRenderingContext2D, "transform">, arm: Pickup) {
  const length = arm.joint - arm.axis;
  const x = arm.dx / length, y = arm.dy / length;
  ctx.transform(1, 0, x, 1 + y, -arm.axis * x, -arm.axis * y);
}

/** The projecting end stop is in front of both jaws. Reuse 16 pixels
 * from the same exposure, in portrait coordinates, for that last layer. */
export function frontRim(ctx: CanvasRenderingContext2D, arm: Pickup) {
  coverCoordinates(ctx);
  ctx.beginPath();
  ctx.arc(arm.capX, arm.capY, 6.7, 0, Math.PI * 2);
  ctx.clip();
}
