import {
  answerAt, controlsAt, ease, flightAt, footAt, inGroove, lastCall, meterRate, portraitAt,
  playAlong, pulse, records, scratchAge, signatureAt, sleeveTime, starEnd, starStart, type Phrase, type Side,
} from "@/lib/record-motion";
import { rotations } from "@/lib/record-groove";
import {
  catchLight, followPedal, frontRim, grasp, keyAt, needleAt, positionArm, signRecord, tread,
  type Pickup, type PickupMap, type RecordFrame,
} from "@/lib/record-pickup";
import { jacketFirework, jacketFoil } from "@/lib/record-sleeve";
import { starPainter, type NightPrint } from "@/lib/record-spark";

type Point = [number, number];
type KeyStrip = [u: number, v: number, x: number, y: number, width: number, height: number, stride: number, idleU: number, idleV: number];
type Print = PickupMap & NightPrint & {
  photos: [u: number, v: number, x: number, y: number, width: number, height: number][];
  bed: [number, number, number, number];
  base: number;
  dial: [Point, Point, Point, Point, Point];
  pedal: Point;
  controls?: { selector: KeyStrip; pedal: KeyStrip; tip: Point[]; pad: Point[] };
  vu: [Point, Point][];
  levels: [string, string];
  right: [string, string];
  calls: [Phrase[], Phrase[]];
  sparks?: string[];
};

export async function makePainter(canvas: HTMLCanvasElement, response: Response, signal: AbortSignal) {
  if (!response.ok) throw new Error("Missing turntable map");
  const map: Print = await response.json();
  // A stale cover can outlive a deployment in the HTTP cache. Keep
  // the still and working audio if the atlas belongs to another edition.
  if (signal.aborted || !map.grips?.length || map.moves?.length !== 2 ||
      map.calls?.length !== 2 || map.right?.length !== 2 || map.photos?.length !== map.grips.length + 6 || !map.pedal || !map.bed || map.orbit?.length !== 4) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // Most frames only repaint a 360 × 224 window around the arm and meters.
  canvas.width = 464;
  canvas.height = 400;
  ctx.translate(-88, -88);
  let drawStar: ReturnType<typeof starPainter> | undefined;
  let foil: ReturnType<typeof jacketFoil> | undefined;
  let firework: ReturnType<typeof jacketFirework> | undefined;
  let onCover = false;
  const [[cx, cy], r, b, l, t] = map.dial;
  const [sx, sy] = map.spindle;
  const spindle = ctx.createRadialGradient(sx - 3, sy - 4, 0.75, sx, sy + 1, 9);
  spindle.addColorStop(0, "#fffada");
  spindle.addColorStop(0.28, "#daa974");
  spindle.addColorStop(0.59, "#80442e");
  spindle.addColorStop(1, "#0e1e2d");
  // A pin of reflected light on contact. At the two skips the glint
  // stays on the lacquer as the diamond springs clear of it.
  const gleam = ctx.createRadialGradient(0, 0, 0.25, 0, 0, 12);
  gleam.addColorStop(0, "#ffffff");
  gleam.addColorStop(0.135, "#fffde6");
  gleam.addColorStop(0.23, "#ffdeabc7");
  gleam.addColorStop(0.61, "#ffab5736");
  gleam.addColorStop(1, "#ff992600");
  const { base } = map;
  const exposure = (target: CanvasRenderingContext2D, image: HTMLImageElement, arm: Pickup, rim = false) => {
    const [u, v, x, y, w, h] = map.photos[arm.frame];
    target.save();
    if (rim) {
      frontRim(target, arm);
      target.drawImage(image, u, v, w, h, x + arm.dx, y + arm.dy, w, h);
    } else {
      const split = arm.joint - y;
      // The gimbal stays fixed. Below the lift the cartridge travels
      // rigidly, with one pixel of overlap to keep the seam opaque.
      const print = () => {
        target.save();
        positionArm(target, arm);
        target.drawImage(image, u, v, w, split + 0.6, x, y, w, split + 0.6);
        target.restore();
        target.drawImage(image, u, v + split - 0.6, w, h - split + 0.6,
          x + arm.dx, y + split - 0.6 + arm.dy, w, h - split + 0.6);
      };
      target.save();
      target.translate(1, 6);
      target.globalAlpha = 0.19;
      print();
      target.restore();
      print();
    }
    target.restore();
  };
  const pedalLit = map.controls && keyAt(map.controls.pad, 4);
  const switchKey = (image: HTMLImageElement, [column, v, x, y, w, h, stride, idleU, idleV]: KeyStrip,
    key: ReturnType<typeof keyAt>, lamp = 1) => {
    const { shot, dx, dy } = key;
    if (!shot && !dy) return;
    const u = shot ? column : idleU;
    const row = shot ? v + stride * (shot - 1) : idleV;
    ctx.globalAlpha = lamp;
    if (dy) {
      // The collar below the cap takes up the last pixel of travel.
      // Keep its foot fixed on the wood, even at fractional plate sizes.
      const cut = Math.ceil(key.point[1] - dy - y) + 6;
      ctx.drawImage(image, u, row, w, cut, x + dx, y + dy, w, cut);
      ctx.drawImage(image, u, row + cut - 1, w, h - cut + 1, x, y + dy + cut - 1, w, h - cut + 1 - dy);
    } else {
      ctx.drawImage(image, u, row, w, h, x, y, w, h);
    }
    ctx.globalAlpha = 1;
  };
  const mechanism = (image: HTMLImageElement, side: Side, seconds: number, running: boolean, clocked: boolean, offset: number): RecordFrame => {
    const arm = needleAt(map, side, seconds);
    const grip = grasp(side, seconds, arm);
    const index = side === "a" ? 0 : 1;
    const frame: RecordFrame = { side, time: seconds, running, clocked, grip, calls: map.calls[index] };
    // Resolve the performance once for both layers. The portrait can
    // reuse it on a pause, even as its eye follows the pointer.
    if (running || (seconds > 0 && seconds < records[side].seconds)) {
      frame.action = playAlong(side, seconds, frame.calls);
    }
    if (side === "b" && seconds >= answerAt && seconds < answerAt + 1.55) frame.reply = seconds - answerAt;
    if (side === "b" && seconds >= starStart) {
      frame.grip = seconds < starEnd ? catchLight(seconds) : signRecord(seconds, map.pedal);
    }
    if (grip) frame.foreground = target => exposure(target, image, arm, true);
    const press = footAt(side, seconds);
    // Only the parked arm's soft footprint changes. This leaves the rest
    // of the deck on the original poster, even on a fractionally sized canvas.
    const [bx, by, bw, bh] = map.bed;
    ctx.drawImage(image, 370 + 160 * index, base, bw, bh, bx, by, bw, bh);
    ctx.save();
    // Recover the two projected radii before applying the motor position.
    ctx.transform((r[0] - l[0]) / 2, (r[1] - l[1]) / 2, (b[0] - t[0]) / 2, (b[1] - t[1]) / 2, cx, cy);
    ctx.rotate(2 * Math.PI * (rotations(side, seconds) + offset));
    ctx.drawImage(image, index * 180, base, 180, 180, -1.035, -1.035, 2.07, 2.07);
    ctx.restore();
    ctx.fillStyle = spindle;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, 8, 6, 0, 0, 2 * Math.PI);
    ctx.fill();
    const keys = side === "a" ? map.controls : undefined;
    let footCap: number | undefined;
    if (keys) {
      const { selector, selectorLight, pedal } = controlsAt(seconds);
      if (pedal) {
        const top = pedal === 4 && pedalLit ? pedalLit : keyAt(keys.pad, pedal);
        switchKey(image, keys.pedal, top);
        footCap = top.point[1];
      } else footCap = keys.pad[0][1];
      const cap = selector ? keyAt(keys.tip, selector) : undefined;
      if (cap) switchKey(image, keys.selector, cap, selectorLight);
      frame.grip ??= signRecord(seconds, cap?.point ?? keys.tip[0], records.a.cue);
    }
    if (press) {
      const { shot, dy } = tread(press, footCap);
      if (shot) {
        const plate = map.photos[map.grips.length + shot - 1];
        frame.step = target => followPedal(target, image, plate, dy);
      }
    }
    const age = side === "a" ? scratchAge(seconds) : -1;
    const skip = pulse(age, -0.011, 0.02, 0.122);
    const landing = pulse(seconds - records[side].touch, 0, 0.035, 0.28)
      + (side === "a" ? pulse(seconds - records.a.gap[1], 0, 0.035, 0.28) : 0);
    if (skip || landing) {
      ctx.save();
      ctx.translate(arm.tipX - (skip ? arm.dx : 0), arm.tipY - (skip ? arm.dy : 0));
      ctx.rotate(0.073);
      ctx.scale(1.37, 0.78);
      ctx.globalAlpha = landing + skip * 0.86;
      ctx.fillStyle = gleam;
      ctx.fillRect(-12, -12, 24, 24);
      ctx.restore();
    }
    exposure(ctx, image, arm);
    const light = side === "b" ? pulse(seconds, signatureAt - 0.017, signatureAt + 0.03, signatureAt + 0.36) : 0;
    if (!keys && (press > 0.88 || light)) {
      const [keyX, keyY] = map.pedal;
      ctx.globalAlpha = Math.max(light, ease(press, 0.88, 1));
      ctx.drawImage(image, 704, base, 40, 24, keyX - 20, keyY - 12, 40, 24);
      ctx.globalAlpha = 1;
    }
    if (!running || !inGroove(side, seconds)) return frame;
    // The amplitude track was measured from these exact instrumentals.
    // Avoid a live audio analyser or a second media clock.
    const tick = Math.min(map.levels[index].length - 1, Math.floor(seconds * meterRate));
    for (let channel = 0; channel < map.vu.length; channel++) {
      const [a, z] = map.vu[channel];
      const levels = channel ? map.right[index] : map.levels[index];
      const level = levels.charCodeAt(tick) - 65;
      for (let i = 0; i < level; i++) {
        const p = (i + 0.5) / 24;
        ctx.fillStyle = i < 16 ? "#7fe6ff" : i < 20 ? "#ffcd76" : "#fc6629";
        ctx.fillRect(z[0] + p * (a[0] - z[0]) - 2, z[1] + p * (a[1] - z[1]) - 1.8, 3.6, 3.7);
      }
    }
    return frame;
  };

  return (side: Side, seconds: number, running: boolean, voice: number, offset: number, lift?: HTMLImageElement) => {
    // The label strip is the last 180 rows. If an intermediary returned
    // a sheet from a different layout, leave the original still in place.
    if (lift?.complete && lift.naturalWidth && lift.naturalHeight !== base + 180) return null;
    if (onCover) ctx.clearRect(88, 88, 464, 400);
    else ctx.clearRect(192, 264, 360, 224);
    const starVisible = side === "b" && ((seconds >= starStart && seconds < starEnd)
      || (seconds >= flightAt && seconds < portraitAt));
    const portrait = side === "b" ? sleeveTime(seconds, voice) : -1;
    const echo = side === "a" ? (seconds >= lastCall && seconds < lastCall + 2 ? seconds - lastCall : voice) : -1;
    const daylight = echo >= 0 && echo < 2;
    onCover = starVisible || portrait >= 0 || daylight;
    const frame = lift?.complete && lift.naturalWidth ? mechanism(lift, side, seconds, running, running || voice >= 0, offset) : null;
    // Prepare each jacket effect only the first time it will be seen.
    if (daylight) (foil ??= jacketFoil(ctx, map))(echo);
    else if (starVisible) (drawStar ??= starPainter(ctx, map))(seconds, lift, frame);
    else if (portrait >= 0 && map.sparks) (firework ??= jacketFirework(ctx, map.sparks))(portrait);
    return frame;
  };
}
