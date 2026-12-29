import { callAttacks, pulse } from "@/lib/kingfisher-call";
export { callAttacks, callEvent, pulse } from "@/lib/kingfisher-call";

export const records = {
  a: {
    name: "Needle & Wing", file: "needle-and-wing", bpm: 400 / 3, seconds: 61.2,
    close: 3.15, touch: 4.95, open: 5.122, period: 1.8,
    gap: [29.7, 32.4], scratch: 52.063, lift: 55.83,
    cue: 29.25, pedals: [0.45, 55.8], motor: [0.45, 1.18], brake: [55.882, 57.386],
  },
  b: {
    name: "Borrowed Light", file: "borrowed-light", bpm: 96, seconds: 75,
    close: 5.9375, touch: 7.5, open: 7.652, period: 4 / 3,
    pedals: [1.25], motor: [2.5, 3.346], brake: [35.13, 35.625], resume: [40.625, 41.007],
  },
} as const;
export type Side = keyof typeof records;

export function ease(t: number, start: number, end: number) {
  const x = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

// The selector has a spring under its cap. Match the acceleration at
// both ends of its stroke to the drive in the film.
export function travel(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x ** 3 * (10 + x * (6 * x - 15));
}

// Shots 0 to 2 press the switch. Shots 2 to 4 show it returning
// illuminated. The pedal retraces that path when it stops the motor.
function stroke(t: number, attack: number, hold: number, release: number) {
  return 2 * (travel(1 + t / attack) + travel((t - hold) / release));
}

export function controlsAt(seconds: number) {
  const { cue, pedals: [start, stop], gap } = records.a;
  const selectorLight = 1 - travel((seconds - gap[1] - 0.566) / 0.776);
  return {
    selector: selectorLight > 0 ? stroke(seconds - cue, 0.068, 0.126, 0.122) : 0,
    selectorLight,
    pedal: seconds < stop - 0.063
      ? stroke(seconds - start, 0.064, 0.141, 0.122)
      : 4 - stroke(seconds - stop, 0.063, 0.159, 0.1),
  };
}

// The audio envelope is sampled at 24 Hz, but the arm can land between
// samples. Gate the lamps on the actual groove edges rather than rounding.
export function inGroove(side: Side, seconds: number) {
  const record = records[side];
  if (seconds < record.touch || seconds >= record.seconds) return false;
  if (side === "a") {
    const { gap, lift } = records.a;
    return seconds < gap[0] || (seconds >= gap[1] && seconds < lift);
  }
  return seconds < records.b.brake[1] || seconds >= records.b.resume[0];
}

const quiet = { attention: 0, nod: 0, wing: 0, crest: 0, blink: 0 };

/** The needle is below the bill on the left. Keep time with the audio, including seeks. */
export function recordPose(seconds: number, bpm: number) {
  if (seconds <= 0 || !Number.isFinite(seconds) || !Number.isFinite(bpm) || bpm <= 0) return { ...quiet };
  const beat = seconds * bpm / 60;
  const fadeIn = Math.min(1, beat * 2);
  const tap = Math.cos(2 * Math.PI * (beat - 0.08));
  const sway = Math.sin(Math.PI * beat);
  return {
    attention: fadeIn * (0.63 + 0.23 * Math.sin(Math.PI * beat / 2)),
    nod: fadeIn * (-0.055 * tap + 0.022 * sway),
    wing: fadeIn * (-0.058 + 0.05 * sway - 0.019 * tap),
    crest: fadeIn * (0.39 - 0.35 * tap),
    blink: pulse(beat % 8, 3.78, 3.92, 4.1),
  };
}

// The B-side catches the same spark three times. Film time drives the
// bill, the star on the jacket and the six stops of the clock drum.
export const starStart = 33.75;
// Each shortcut leaves two beats to hear the music before the gesture.
export const changeCue = records.a.cue - 120 / records.a.bpm;
export const starCue = starStart - 120 / records.b.bpm;
export const catchAt = starStart + 3.75;
export const tossAt = starStart + 5.625;
export const orbitAt = starStart + 6.875;
export const returnAt = starStart + 9.375;
export const spindleAt = starStart + 10;
export const fiveAt = 47.5;
export const midnight = fiveAt + 5;
export const burstAt = 56.875;
export const starEnd = burstAt + 0.625;
export const signatureAt = 72.5;
export const starPasses = [
  { catchAt, tossAt },
  { catchAt: 44.803, tossAt: 46.875 },
  { catchAt: 51.509, tossAt: 55.8125 },
] as const;

export function starPassAt(t: number) {
  return t < spindleAt ? starPasses[0] : t < fiveAt ? starPasses[1] : starPasses[2];
}

// The menu on B and the last phrase on A share the kingfisher's call.
// In the night film, the last spark sits on the wing for one beat.
const nightBeat = 60 / records.b.bpm;
export const answerAt = 25 * nightBeat;
export const lastCall = 130 * 60 / records.a.bpm - callAttacks[0];
export const flightAt = 99.5 * nightBeat;
export const featherAt = 102 * nightBeat;
export const flickAt = 103 * nightBeat;
export const goldAt = 104 * nightBeat;

// The shoulder bearing rotates in the plane of the portrait. The feather
// dips under the arriving light, lifts through the throw and settles back.
export function featherAngle(t: number) {
  return -0.07 - 0.21 * ease(t, featherAt - 0.56, featherAt)
    + 0.12 * pulse(t, featherAt, featherAt + 0.177, flickAt - 0.09)
    - 0.27 * pulse(t, flickAt - 0.204, flickAt + 0.115, flickAt + 0.581);
}

// Four beats at the end of side B, as in the final volley of the film.
// A separate call may light the cover, except while the star is in flight.
export const portraitAt = 106 * nightBeat;
export function sleeveTime(track: number, call: number) {
  if ((track >= starStart && track < starEnd) || (track >= flightAt && track < portraitAt)) return -1;
  if (track >= portraitAt && track < portraitAt + 2.5) return (track - portraitAt) * 0.8;
  if (call < callAttacks[0] || call >= 2) return -1;
  // Keep the attacks exact, then let the last embers finish fading before
  // the two-second drawing window closes.
  return call - callAttacks[0] * (1 - ease(call, 1.48, 2));
}

export function tossHeight(t: number) {
  const pass = starPassAt(t);
  const c = pass.catchAt, end = pass.tossAt;
  // A low catch and a short throw on the clock, then a longer climb
  // with the bird in flight through midnight.
  if (pass === starPasses[2]) {
    return 32 * ease(t, c, midnight + 0.37) + 21 * ease(t, midnight + 0.44, end - 1.32)
      - 19 * pulse(t, end - 1.32, end - 0.42, end) + 13 * ease(t, end - 0.42, end);
  }
  const height = pass === starPasses[0] ? 42 : 27;
  return height * ease(t, c, c + 0.69)
    - (height - 15) * ease(t, c + 0.86, end - 0.32)
    + 51 * ease(t, end - 0.32, end);
}

// Six photographs of the far leg going through a real step. Stretch
// the pose while the switch latches, then retrace the same arc.
export function footAt(side: Side, seconds: number) {
  for (const at of records[side].pedals) {
    // The last quarter of the step spans the spring's 64 ms attack
    // and its entire return, up to 263 ms after the downbeat.
    if (seconds < at - 0.256) break;
    if (seconds < at + 0.48) {
      return Math.max(0, Math.min(1, (seconds - at + 0.256) / 0.256, (at + 0.48 - seconds) / 0.288));
    }
  }
  return 0;
}

export type Phrase = [start: number, duration: number];

// The same scratch meets the diamond on two consecutive turns.
export function scratchAge(seconds: number) {
  const age = seconds - records.a.scratch;
  return age < records.a.period / 2 ? age : age - records.a.period;
}

// Update the label and the listening bird at the rate of the two meter
// traces. Give handling, calls and the star their own 30 fps window, with
// a little lead before each movement. Media time always supplies the pose.
export const meterRate = 24;
export function exposureDelay(side: Side, t: number, calls: readonly Phrase[] = [], singing = false) {
  const { open, seconds } = records[side];
  const handling = side === "a"
    ? (t >= records.a.cue - 0.8 && t <= records.a.gap[1] + 0.6) || t >= records.a.pedals[1] - 0.4
      || Math.abs(scratchAge(t) - 0.25) < 0.4
    : (t >= answerAt && t <= answerAt + 1.55) || (t >= starStart - 0.1 && t <= starEnd)
      || (t >= flightAt - 0.1 && t <= portraitAt + 2.5) || t >= signatureAt - 0.75;
  const gesture = handling || singing || t <= open + 1 || t >= seconds - 1
    || calls.some(([at, length]) => t >= at - 0.12 && t <= at + length + 0.04);
  return 1000 / (gesture ? 30 : meterRate);
}

export function songOpening(time: number, calls: readonly Phrase[]) {
  // Start inhaling just ahead of a note. Sustain the open shape during
  // a long whistle and close the jaw in the rest between two notes.
  for (const [at, span] of calls) {
    if (time < at - 0.045) break;
    if (time >= at + span + 0.012) continue;
    const breath = ease(time, at - 0.045, at + span * 0.12)
      - ease(time, at + span * 0.58, at + span + 0.012);
    return breath * Math.min(1, 0.64 + span);
  }
  return 0;
}

export function playAlong(side: Side, seconds: number, calls?: readonly Phrase[]) {
  const { bpm, touch, seconds: length } = records[side];
  const pose = recordPose(seconds, bpm);
  // Watch the mechanism as it winds up. Only start keeping time when the
  // stylus seats. The A-side selector and the B-side brake interrupt the band.
  const playing = ease(seconds, touch, touch + 0.53) * (side === "a"
    ? 1 - ease(seconds, records.a.cue, records.a.gap[0]) + ease(seconds, records.a.gap[1], 32.75) - ease(seconds, records.a.pedals[1], 56.24)
    : 1 - ease(seconds, ...records.b.brake) + ease(seconds, ...records.b.resume));
  const { close, open } = records[side];
  const watch = ease(seconds, 0, 0.47) * (1 - ease(seconds, open, open + 0.97));
  const ready = pulse(seconds, close - 1.51, close - 1.02, close - 0.56);
  pose.nod = pose.nod * playing + ready * 0.105;
  pose.wing = pose.wing * playing - 0.07 * ready;
  pose.attention = Math.max(pose.attention * playing, watch * (0.63 + 0.37 * ease(seconds, close - 1.62, close - 0.72)));
  pose.crest = pose.crest * playing + 0.65 * ready;
  pose.blink = Math.max(pose.blink * playing, pulse(seconds, close - 1.37, close - 1.29, close - 1.19));
  const reach = footAt(side, seconds);
  if (reach) {
    pose.attention = Math.max(pose.attention, 0.93 * reach);
    pose.nod -= 0.093 * reach;
    pose.wing -= 0.15 * reach;
    pose.crest = Math.max(pose.crest, 0.8 * reach);
  }
  const whistle = calls ? songOpening(seconds, calls) : 0;
  if (whistle > 0) {
    pose.nod += 0.092 * whistle;
    pose.wing -= 0.122 * whistle;
    pose.crest = Math.max(pose.crest, whistle);
    pose.attention *= 1 - 0.55 * whistle;
  }
  const lower = pulse(seconds, touch - 0.44, touch - 0.06, touch + 0.19);
  const release = pulse(seconds, touch, touch + 0.21, touch + 0.54);
  pose.attention += (1 - pose.attention) * lower;
  pose.nod += 0.109 * release - 0.113 * lower;
  pose.wing -= 0.09 * release;
  pose.crest = Math.max(pose.crest, release);
  let x = -0.74, y = 0.67, carry = 0;
  if (side === "a") {
    const age = seconds - records.a.cue;
    carry = ease(age, -0.74, -0.23) - ease(age, 0.18, 0.59);
    pose.nod += 0.12 * pulse(age, -0.72, -0.54, -0.27);
    pose.attention = Math.max(pose.attention, pulse(seconds, 31.39, records.a.gap[1], 32.99));
    pose.attention += (1 - pose.attention) * carry;
    // The first scrape interrupts the nod. Listen for a whole revolution.
    // The second time the bird leans in, then looks towards the return key.
    const first = seconds - records.a.scratch;
    const second = first - records.a.period;
    if (first > 0 && second < 1.74) {
      const listen = ease(first, 0.04, 0.37) - ease(second, 1.24, 1.74);
      const flinch = pulse(first, 0.066, 0.27, 0.61);
      const lean = pulse(second, 0.055, 0.264, 0.87);
      const decide = pulse(second, 0.61, 1.16, 1.72);
      pose.attention += (1 - pose.attention) * listen;
      pose.nod = pose.nod * (1 - listen) + 0.115 * flinch - 0.115 * lean + 0.058 * decide;
      pose.wing -= 0.123 * flinch + 0.07 * lean;
      pose.crest = Math.max(pose.crest, flinch, lean * 0.85);
      pose.blink = Math.max(pose.blink, pulse(second, -0.24, -0.18, -0.10));
      y += 0.18 * decide;
    } else if (seconds >= lastCall - 0.29 && seconds < lastCall + 2.10) {
      // Watch the three notes run along the printed grooves.
      const see = ease(seconds, lastCall - 0.29, lastCall + 0.15) - ease(seconds, lastCall + 1.49, lastCall + 2.10);
      pose.attention += (1 - pose.attention) * see;
      x -= 0.215 * see;
      y -= 0.54 * see;
    }
  } else {
    const beat = seconds * bpm / 60;
    const accent = pulse(beat % 8, 6.47, 7.08, 7.96);
    pose.crest = Math.max(pose.crest, 0.96 * accent);
    pose.nod += 0.063 * accent;
    if (seconds >= answerAt && seconds < answerAt + 1.91) {
      // Lead the three lights with the eye. The bill sings the printed notes.
      const watch = ease(seconds, answerAt, answerAt + 0.64) - ease(seconds, answerAt + 1.23, answerAt + 1.91);
      pose.attention += (1 - pose.attention) * watch;
      y -= 1.09 * watch;
    } else if (seconds >= starStart && seconds < starEnd) {
      const pass = starPassAt(seconds);
      carry = ease(seconds, pass.catchAt - 0.36, pass.catchAt) - ease(seconds, pass.tossAt, pass.tossAt + 0.51);
      const follow = ease(seconds, starStart, starStart + 0.68) - ease(seconds, burstAt, starEnd);
      pose.attention += (1 - pose.attention) * follow;
      pose.wing -= 0.08 * pulse(seconds, pass.tossAt - 0.25, pass.tossAt, pass.tossAt + 0.43);
      pose.crest = Math.max(pose.crest, carry * 0.89);
      // Look up with the bill, hold the gaze through the throw, then
      // lower it in time to receive the light at the tip again.
      const down = pass === starPasses[0] ? ease(seconds, returnAt - 0.26, returnAt + 0.24)
        : pass === starPasses[1] ? 0 : ease(seconds, burstAt, starEnd);
      const dial = ease(seconds, fiveAt, starPasses[2].catchAt - 0.54) * 0.18
        + ease(seconds, starPasses[2].catchAt - 0.54, starPasses[2].catchAt) * 0.82;
      const looking = pass === starPasses[2] && seconds < pass.catchAt ? 1 - dial : tossHeight(seconds) / 66;
      y -= 0.71 * looking * (1 - down);
    } else if (seconds >= flightAt && seconds < portraitAt + 2.5) {
      const cup = ease(seconds, flightAt, featherAt - 0.56) - ease(seconds, flickAt + 0.139, flickAt + 0.6);
      const send = pulse(seconds, flickAt - 0.185, flickAt + 0.09, goldAt + 0.15);
      const see = ease(seconds, flightAt, flightAt + 0.53) - ease(seconds, portraitAt + 1.72, portraitAt + 2.5);
      carry = cup;
      pose.wing += (featherAngle(seconds) - pose.wing) * cup;
      pose.nod += 0.092 * send - 0.046 * pulse(seconds, featherAt, featherAt + 0.174, flickAt);
      pose.crest = Math.max(pose.crest, 0.74 * see + 0.24 * send);
      pose.blink = Math.max(pose.blink, pulse(seconds, featherAt + 0.26, featherAt + 0.33, featherAt + 0.41));
      pose.attention += (1 - pose.attention) * see;
      // Spot the falling light on the right, dip the gaze with the wing,
      // then look ahead of the crossing towards the moon on the sleeve.
      const cross = ease(seconds, flickAt - 0.009, flickAt + 0.369);
      const above = pulse(seconds, flickAt - 0.073, flickAt + 0.192, goldAt - 0.027);
      x += see * (1.57 - 1.71 * cross);
      y -= see * (0.56 + 0.48 * (1 - ease(seconds, flightAt + 0.36, featherAt - 0.14))
        - 0.205 * cup - 0.16 * pulse(seconds, featherAt, featherAt + 0.182, flickAt) + 1.18 * above);
      const radius = Math.max(1, Math.hypot(x, y));
      x /= radius;
      y /= radius;
    } else if (seconds > signatureAt - 0.74) {
      carry = ease(seconds, signatureAt - 0.74, signatureAt - 0.23) - ease(seconds, signatureAt + 0.17, signatureAt + 0.59);
      pose.attention += (1 - pose.attention) * carry;
    }
  }
  const rest = ease(seconds, length - 0.93, length);
  if (rest > 0) {
    pose.attention *= 1 - rest;
    pose.wing *= 1 - rest;
    pose.crest *= 1 - rest;
    pose.nod = pose.nod * (1 - rest) - 0.12 * pulse(rest, 0.08, 0.52, 1);
    pose.blink = pulse(rest, 0.27, 0.53, 0.86);
  }
  return { ...pose, x, y, carry, whistle };
}
