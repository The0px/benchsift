import assert from "node:assert/strict";
import { languages, required } from "./test-fixtures.ts";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { load } from "cheerio";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MascotPlayer, TurntableProvider } from "../components/mascot-player.tsx";
import { LanguageProvider, loadTranslations } from "./i18n.tsx";
import { grooveAngle, grooveKey, rotations, turnRecord } from "./record-groove.ts";
import { duration, turntableArt } from "./turntable.ts";
import { drumOffset, lastLight, starPath } from "./record-spark.ts";
import { onRing } from "./record-sleeve.ts";
import { catchLight, grasp, keyAt, needleAt, positionArm, signRecord, tread } from "./record-pickup.ts";
import {
  answerAt, burstAt, callAttacks, catchAt, changeCue, controlsAt, exposureDelay, featherAt, fiveAt, flickAt,
  flightAt, footAt, goldAt, inGroove, lastCall, meterRate, midnight, orbitAt, playAlong,
  portraitAt, records, returnAt, signatureAt, sleeveTime, songOpening, spindleAt, starCue, starEnd,
  starPasses, starStart, tossAt,
} from "./record-motion.ts";

const sides = /** @type {const} */ (["a", "b"]);
/** @param {string} name */
const asset = name => readFileSync(new URL("../public/mascot/" + name, import.meta.url));

test("the two jackets, pickup and map are keyed to the exact web export", () => {
  for (const name of /** @type {const} */ (["turntable-a.webp", "turntable-b.webp", "turntable-lift.webp", "turntable.json"])) {
    const key = createHash("sha256").update(asset(name)).digest("hex").slice(0, 12);
    assert.equal(turntableArt(name), "/mascot/" + name + "?v=" + key);
  }
});

test("the record player exposes both sides and no audio URL before a gesture", async () => {
  for (const lang of languages) {
    const { about } = await loadTranslations(lang);
    const html = renderToStaticMarkup(createElement(LanguageProvider, {
      initialLang: lang, children: createElement(MascotPlayer),
    }));
    assert.ok(html.includes(about.hearMascot));
    assert.ok(html.includes(about.mascot));
    assert.ok(about.changeCue && !html.includes(about.changeCue));
    assert.ok(about.sleeveHint.includes("B") && !html.includes(about.sleeveHint));
    assert.ok(html.includes(about.playRecord(records.a.name).replaceAll("&", "&amp;")));
    assert.ok(html.includes(about.recordSide));
    assert.match(html, /data-record-art="true"/);
    assert.ok(html.includes(about.recordPosition) && html.includes(about.recordKeys));
    assert.match(html, /role="slider"[^>]*hidden=""/);
    assert.match(html, /preload="none"/);
    assert.ok(html.includes(turntableArt("turntable-a.webp")));
    assert.doesNotMatch(html, /\.(?:mp3|m4a)|autoPlay|turntable-(?:b|lift)\.webp/);
    assert.equal(html.match(/<button /g)?.length, 5);
    assert.ok(html.includes(about.volume));
  }
});

test("the sidebar and the large player have one silent transport and collapsed volume controls", async () => {
  for (const lang of languages) {
    const { about } = await loadTranslations(lang);
    const html = renderToStaticMarkup(createElement(LanguageProvider, {
      initialLang: lang,
      children: createElement(TurntableProvider, {
        initialSide: "b",
        children: [createElement(MascotPlayer, { key: "small", compact: true }), createElement(MascotPlayer, { key: "large" })],
      }),
    }));
    const $ = load(html);
    assert.equal($("audio").length, 1);
    assert.equal($("audio").attr("preload"), "none");
    assert.equal($("audio").attr("data-side"), "b");
    assert.equal($("figure[data-compact]").length, 1);
    assert.equal($("figure").length, 2);
    assert.equal($(`button[aria-label="${about.playRecord(records.b.name)}"]`).length, 2);
    assert.equal($(`button[aria-label^="${about.volume}"][aria-expanded="false"]`).length, 2);
    assert.equal($("audio[src], source, [role=dialog], [role=slider]:not([hidden])").length, 0);
    assert.doesNotMatch(html, /flight-path|-parts\.webp|turntable-lift|\.(?:mp3|m4a)/);
  }
});

test("opening a B-side link selects its sleeve and song without cueing playback", async () => {
  for (const lang of languages) {
    const { about } = await loadTranslations(lang);
    const html = renderToStaticMarkup(createElement(LanguageProvider, {
      initialLang: lang, children: createElement(MascotPlayer, { initialSide: "b", cueSeconds: 6.54 }),
    }));
    assert.ok(html.includes(about.playRecord(records.b.name)));
    assert.ok(html.includes(about.starCue));
    assert.match(html, /data-side="b"/);
    assert.ok(html.includes(turntableArt("turntable-b.webp")));
    assert.doesNotMatch(html, /\.(?:mp3|m4a)|autoPlay|turntable-(?:a|lift)\.webp/);
  }
});

test("the two records and the pickup share a clock with the films", () => {
  const map = JSON.parse(asset("turntable.json").toString("utf8"));
  const { base, photos, levels, grips, moves } = map;
  const atlas = asset("turntable-lift.webp");
  const width = atlas.readUIntLE(24, 3) + 1;
  const height = atlas.readUIntLE(27, 3) + 1;
  assert.equal(base + 180, height);
  const [stampX, stampY, stampSize] = map.calendar;
  // The seven clock faces and their bezel fit next to the vinyl labels.
  assert.equal(stampSize, 88);
  assert.ok(stampX >= 744 && stampX + 4 * stampSize <= width);
  assert.ok(stampY >= base && stampY + 2 * stampSize <= height);
  assert.ok(width * height * 4 <= 8 * 1024 * 1024);
  assert.equal(photos.length, grips.length + 6);
  // One exposure may be both the end of one move and the start of the next.
  const seen = new Map();
  for (const [frame, rect] of photos.entries()) {
    const [u, v, x, y, w, h] = rect;
    assert.ok(u >= 0 && v >= 0 && u + w <= width && v + h <= base);
    if (frame < grips.length) {
      assert.ok(x >= 192 && y >= 264 && x + w <= 552 && y + h <= 488);
      const [, gy, cx, cy, dx, dy] = grips[frame];
      assert.ok(gy > y && gy < y + h);
      assert.ok(cx > x && cx < x + w && cy > y && cy < y + h);
      assert.ok(dx >= x && dx < x + w && dy >= y && dy <= y + h + 1);
    } else {
      assert.ok(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 512);
    }
    const key = u + "," + v;
    if (seen.has(key)) assert.deepEqual(seen.get(key), rect);
    else {
      for (const [s, t, , , a, b] of seen.values()) {
        assert.ok(u + w <= s || v + h <= t || u >= s + a || v >= t + b);
      }
      seen.set(key, rect);
    }
  }
  // The key strips sit either side of the clock. Their resting poses
  // occupy gaps between the larger arm and foot exposures.
  for (const [name, marks] of [["selector", "tip"], ["pedal", "pad"]]) {
    const [u, v, x, y, w, h, stride, left, top] = map.controls[name];
    assert.ok(x >= 192 && y >= 264 && x + w <= 552 && y + h <= 488);
    assert.ok(u >= 0 && u + w <= width && v >= base && v + 3 * stride + h <= height && stride >= h);
    assert.ok(name === "selector" ? u >= stampX + 4 * stampSize : u + w <= stampX && v >= base + 24);
    assert.ok(left >= 0 && left + w <= width && top >= 0 && top + h <= base);
    for (const [a, b, , , sw, sh] of seen.values()) {
      assert.ok(left + w <= a || top + h <= b || left >= a + sw || top >= b + sh);
    }
    seen.set(name, [left, top, x, y, w, h]);
    assert.equal(map.controls[marks].length, 5);
    for (const [cx, cy] of map.controls[marks]) {
      assert.ok(cx > x && cx < x + w && cy > y && cy < y + h);
    }
  }
  const [bx, by, bw, bh] = map.bed;
  assert.ok(bx >= 192 && by >= 264 && bx + bw <= 552 && by + bh <= 488);
  assert.ok(bw <= 156 && bh <= 180);
  const [keyX, keyY] = map.pedal;
  assert.ok(keyX - 20 >= 192 && keyX + 20 <= 552 && keyY - 12 >= 264 && keyY + 12 <= 488);
  for (const [i, side] of sides.entries()) {
    const record = records[side];
    assert.equal(record.name, i === 0 ? "Needle & Wing" : "Borrowed Light");
    assert.ok(Math.abs(record.seconds * record.bpm / 60 - (i === 0 ? 136 : 120)) < 1e-10);
    assert.equal(levels[i].length, Math.ceil(record.seconds * meterRate));
    assert.match(levels[i], /^[A-Y]+$/);
    for (const ext of [".m4a", ".mp3"]) assert.ok(asset(record.file + ext).length < 1_000_000);
    for (const at of record.pedals) {
      assert.equal(footAt(side, at - 0.26), 0);
      assert.equal(footAt(side, at + 0.021), 1);
      assert.equal(footAt(side, at + 0.5), 0);
    }
    const [rise, sweep, drop] = moves[i];
    assert.ok(record.close < rise[0] && rise[1] < sweep[0] && sweep[1] < drop[0]);
    assert.equal(drop[1], record.touch);
    assert.ok(drop[1] < record.open);
    /** @param {number} t */
    const at = t => needleAt(map, side, t);
    assert.deepEqual(at(0), at(record.close));
    assert.ok(at(rise[1]).y < at(0).y - 7);
    assert.ok(at(sweep[1]).x < at(sweep[0]).x - 35);
    assert.ok(at(record.touch).y > at(drop[0]).y + 11);
    assert.ok(at(0).x > 430 && at(record.touch).x > 390);
    let last = at(0);
    for (let k = 1; k <= record.seconds * 60; k++) {
      const current = at(k / 60);
      assert.ok(current.frame >= 0 && current.frame < grips.length);
      assert.ok(Math.hypot(current.x - last.x, current.y - last.y) < 3);
      last = current;
    }
  }
  assert.deepEqual(needleAt(map, "a", 61.2), needleAt(map, "a", 0));
  assert.deepEqual(needleAt(map, "b", 35.625), needleAt(map, "b", 40.625));
  assert.equal(duration(records.a.seconds), "1:01");
  assert.equal(duration(records.b.seconds), "1:15");
  assert.equal(duration(-0.2), "0:00");
});

test("the diamond skips twice, one turn apart, and the bird waits for the second scrape", () => {
  const map = JSON.parse(asset("turntable.json").toString("utf8"));
  /** @param {number} t */
  const at = t => needleAt(map, "a", t);
  const { scratch, period } = records.a;
  const second = scratch + period;
  const seated = at(scratch - 0.01);
  assert.ok(Math.abs(rotations("a", second) - rotations("a", scratch) - 1) < 1e-8);
  for (const t of [scratch, second]) {
    const peak = at(t + 0.024);
    assert.deepEqual(at(t - 0.01), seated);
    assert.deepEqual(at(t + 0.08), seated);
    assert.ok(Math.abs(peak.tipX - seated.tipX) < 0.2);
    assert.ok(seated.tipY - peak.tipY > 1.6 && seated.tipY - peak.tipY < 1.62);
    // The entire stroke is shorter than three frames at the gesture rate.
    // Even the least favourable starting phase should catch the lift.
    for (let i = 0; i < 120; i++) {
      const first = t + i / (120 * 30);
      const next = first + 1 / 30;
      assert.equal(exposureDelay("a", first), 1000 / 30);
      assert.ok(seated.tipY - Math.min(at(first).tipY, at(next).tipY) > 1);
    }
  }
  assert.ok(playAlong("a", scratch + 0.27).nod > 0.09);
  assert.equal(playAlong("a", scratch + 1).attention, 1);
  assert.ok(playAlong("a", second + 0.264).nod < -0.10);
  assert.equal(at(second + period).tipY, seated.tipY);
});

test("the kingfisher taps Next with the closed bill and leaves the pedal alone", () => {
  const { controls } = JSON.parse(asset("turntable.json").toString("utf8"));
  const { cue, pedals: [start, stop], gap } = records.a;
  assert.equal(controlsAt(start).pedal, 2);
  assert.equal(controlsAt(start + 1).pedal, 4);
  assert.equal(controlsAt(stop).pedal, 2);
  assert.equal(controlsAt(stop + 1).pedal, 0);
  assert.equal(controlsAt(cue - 0.1).selector, 0);
  assert.equal(controlsAt(cue).selector, 2);
  assert.equal(controlsAt(gap[1]).selector, 4);
  assert.equal(controlsAt(gap[1] + 1.4).selectorLight, 0);
  const { tip, pad } = controls;
  assert.ok(tip[0][0] < pad[0][0] - 30);
  assert.equal(keyAt(tip, 2).point[1], tip[2][1]);
  assert.ok(tip[2][1] > tip[0][1] + 4);
  for (let i = -16; i <= 36; i++) {
    const t = cue + i / 240;
    assert.equal(footAt("a", t), 0);
    assert.equal(exposureDelay("a", t), 1000 / 30);
    const { selector, pedal } = controlsAt(t);
    assert.equal(pedal, 4);
    const { point } = keyAt(tip, selector);
    const press = required(signRecord(t, point, cue));
    assert.equal(press.bend, 1);
    assert.equal(press.jaw, 0);
    // Closed tip in the 512 px portrait, transformed to jacket coordinates.
    const c = Math.cos(press.angle), s = Math.sin(press.angle);
    const x = press.x - 223.5 * c + 39.5 * s;
    const y = press.y - 223.5 * s - 39.5 * c;
    assert.ok(Math.abs(369.76 + x * 404 / 512 - point[0]) < 0.001);
    assert.ok(Math.abs(57.42 + y * 404 / 512 - point[1]) < 0.001);
  }
  assert.equal(signRecord(cue + 0.5, tip[4], cue), undefined);
});

test("the coil holds the toe on the moving cap until both motor strokes return", () => {
  const { controls: { pad } } = JSON.parse(asset("turntable.json").toString("utf8"));
  const [start, stop] = records.a.pedals;
  for (const at of [start, stop]) {
    const shots = new Set();
    for (let n = -63; n <= 263; n++) {
      const t = at + n / 1000;
      const cap = keyAt(pad, controlsAt(t).pedal).point[1];
      const { shot, dy } = tread(footAt("a", t), cap);
      shots.add(shot);
      // The middle toe of each photographed pose, projected onto the jacket.
      const toe = (shot === 5 ? 405.79 : 410.85) + dy * 404 / 512;
      assert.ok(Math.abs((toe - cap) - (410.85 - pad[2][1])) < 0.001);
      assert.ok(Math.abs(dy) < 3.21);
    }
    assert.deepEqual([...shots], [5, 6]);
  }
  assert.equal(tread(0, pad[0][1]).shot, 0);
  assert.equal(tread(footAt("b", 1.25)).shot, 6);
  assert.equal((records.a.cue - changeCue).toFixed(2), "0.90");
});

test("the quiet groove follows the meters and every physical gesture gets the faster cadence", () => {
  const map = JSON.parse(asset("turntable.json").toString("utf8"));
  const fast = 1000 / 30;
  assert.equal(meterRate, 24);
  for (const [i, side] of sides.entries()) {
    const { pedals, close, touch, open, seconds } = records[side];
    /** @param {number} t */
    const delay = t => exposureDelay(side, t, map.calls[i]);
    assert.equal(delay(22), 1000 / meterRate);
    assert.equal(exposureDelay(side, 22, map.calls[i], true), fast);
    for (const t of [...pedals, close, touch, open, seconds - 0.1]) assert.equal(delay(t), fast);
    for (const [time, length] of map.calls[i]) {
      assert.equal(delay(time - 0.08), fast);
      assert.equal(delay(time + length), fast);
    }
    for (const [start, end, , , inTrack] of map.moves[i]) {
      if (!inTrack) assert.equal(delay((start + end) / 2), fast);
    }
    if (side === "b") for (const at of [answerAt + 1.4, starStart, catchAt, tossAt, orbitAt,
      returnAt, spindleAt, fiveAt, midnight, burstAt, flightAt, featherAt, flickAt, goldAt, portraitAt, signatureAt]) assert.equal(delay(at), fast);
  }
});

test("both mandibles carry the grip, with the cap in front and the gimbal fixed", () => {
  const map = JSON.parse(asset("turntable.json").toString("utf8"));
  for (const side of sides) {
    const { close, touch, open } = records[side];
    /** @param {number} t */
    const pose = t => grasp(side, t, needleAt(map, side, t));
    assert.equal(pose(0), undefined);
    assert.equal(required(pose(close - 0.2)).jaw, 8);
    assert.equal(required(pose(open + 0.11)).jaw, 8);
    assert.equal(pose(open + 1), undefined);
    for (let i = 0; i <= 480; i++) {
      const t = close + (touch - close) * i / 480;
      const arm = needleAt(map, side, t);
      const head = required(pose(t));
      assert.equal(head.bend, 1);
      assert.equal(head.jaw, 5);
      // The centre of the gap was measured on the fifth mandible plate.
      const a = Math.cos(head.angle), b = Math.sin(head.angle);
      const x = 369.76 + 404 / 512 * (head.x - 202.7 * a + 34.05 * b);
      const y = 57.42 + 404 / 512 * (head.y - 202.7 * b - 34.05 * a);
      const [u, v, , cy, tx] = map.grips[arm.frame];
      assert.ok(Math.hypot(arm.capX - x, arm.capY - y) < 1.65);
      assert.ok(Math.hypot(arm.tipX - x, arm.tipY - y) > 48);
      assert.ok(Math.abs(arm.tipX - tx - arm.dx) < 1e-10);
      assert.ok(Math.abs(arm.capY - cy - arm.dy) < 1e-10);
      positionArm({
        transform(r, s, q, p, left, top) {
          /** @param {number} m @param {number} n @param {number} x @param {number} y */
          const error = (m, n, x, y) => Math.hypot(r * m + q * n + left - x, s * m + p * n + top - y);
          assert.ok(error(u, v, x, y) < 0.001);
          const [px, py] = map.pivot;
          assert.ok(error(px, py, px, py) < 0.001);
        },
      }, arm);
    }
  }
});

test("the motor starts from rest and stops without losing phase", () => {
  for (const side of sides) {
    const { motor, brake, period, touch } = records[side];
    assert.equal(rotations(side, motor[0]), 0);
    assert.ok(Math.abs(rotations(side, touch + period) - rotations(side, touch) - 1) < 1e-10);
    assert.ok(Math.abs(rotations(side, brake[1] + 1) - rotations(side, brake[1])) < 1e-10);
  }
  assert.ok(Math.abs(rotations("b", 40.625) - rotations("b", 35.625)) < 1e-10);
  assert.ok(rotations("b", 41.007) > rotations("b", 40.625));
  assert.equal(starCue * records.b.bpm / 60 % 4, 0);
  assert.equal((starStart - starCue) * records.b.bpm / 60, 2);
  assert.equal(catchAt, 37.5);
  assert.equal(tossAt, 39.375);
  assert.equal(orbitAt, records.b.resume[0]);
});

test("the meters stay dark until the first contact sample, including after a break", () => {
  for (const [side, first, pause, reprise, end] of /** @type {const} */ ([
    ["a", 4.95, 29.7, 32.4, 55.83], ["b", 7.5, 35.625, 40.625, 75],
  ])) {
    for (const [edge, live] of /** @type {const} */ ([[first, true], [pause, false], [reprise, true], [end, false]])) {
      assert.equal(inGroove(side, edge - 1 / 48000), !live);
      assert.equal(inGroove(side, edge), live);
    }
  }
});

test("each recorded call moves the jaw and the meters come from two separate channels", () => {
  const { calls, levels, right } = JSON.parse(asset("turntable.json").toString("utf8"));
  assert.equal(calls[0].length, 7);
  assert.equal(calls[1].length, 11);
  for (const [index, side] of sides.entries()) {
    const { touch, open } = records[side];
    const phrases = calls[index];
    let last = open;
    for (const [at, duration] of phrases) {
      assert.ok(at - 0.045 > last);
      assert.equal(songOpening(at - 0.045, phrases), 0);
      assert.ok(songOpening(at + duration / 3, phrases) > 0.68);
      assert.equal(songOpening(at + duration + 0.012, phrases), 0);
      last = at + duration + 0.012;
    }
    assert.equal(right[index].length, levels[index].length);
    assert.notEqual(right[index], levels[index]);
    for (const channel of [levels[index], right[index]]) {
      assert.match(channel, /^[A-Y]+$/);
      assert.equal(channel.slice(0, Math.floor(touch * 24)), "A".repeat(Math.floor(touch * 24)));
      assert.notEqual(channel[Math.floor(touch * 24) + 1], "A");
      const [start, end] = side === "a" ? [29.7, 32.4] : [35.625, 40.625];
      assert.match(channel.slice(Math.ceil(start * 24), Math.floor(end * 24)), /^A+$/);
    }
  }
  assert.ok(playAlong("a", 30.9, calls[0]).whistle > 0.8);
});

test("the jacket has all four inks and lights up on the call or the final four beats", () => {
  /** @type {{ sparks: string[] }} */
  const { sparks } = JSON.parse(asset("turntable.json").toString("utf8"));
  assert.equal(sparks.length, 4);
  const bytes = sparks.map(plate => atob(plate).length);
  assert.ok(bytes.every(n => n > 0 && n % 2 === 0));
  assert.equal(bytes.reduce((a, b) => a + b) / 2, 1202);
  assert.equal(portraitAt, 66.25);
  assert.equal(sleeveTime(-1, -1), -1);
  assert.equal(sleeveTime(-1, 0.105), 0);
  assert.equal(sleeveTime(-1, 2.001), -1);
  assert.equal(sleeveTime(catchAt, 0.75), -1);
  assert.equal(sleeveTime(orbitAt, 0.75), -1);
  assert.equal(sleeveTime(portraitAt, 1.5), 0);
  assert.equal(sleeveTime(portraitAt + 1.25, -1), 1);
  assert.equal(sleeveTime(portraitAt + 2.5, -1), -1);
});

test("the last three notes on A and the menu on B match the recorded call", () => {
  /** @type {{ calls: import("./record-motion.ts").Phrase[][] }} */
  const { calls } = JSON.parse(asset("turntable.json").toString("utf8"));
  for (const [notes, at] of /** @type {const} */ ([[calls[0].slice(-3), lastCall], [calls[1].slice(0, 3), answerAt]])) {
    notes.forEach(([time], i) => assert.ok(Math.abs(time - at - callAttacks[i]) < 0.0001));
  }
  assert.ok(sleeveTime(-1, 1.999) > 1.998);
});

test("the call button leaves room for the falling light on narrow record players", async () => {
  await loadTranslations("en");
  const html = renderToStaticMarkup(createElement(LanguageProvider, {
    initialLang: "en", children: createElement(MascotPlayer, { initialSide: "b" }),
  }));
  const [, badge] = required(html.match(/<span class="([^"]*group-hover\/bird[^"]+)"/));
  const [, top, sign, right] = required(badge.match(/top-\[([\d.]+)%\] (-?)right-\[([\d.]+)%\]/));
  const path = lastLight(JSON.parse(asset("turntable.json").toString("utf8")));
  const small = Number(required(badge.match(/\bsize-(\d+)/))[1]) * 4;
  const large = Number(required(badge.match(/xl:size-(\d+)/))[1]) * 4;
  for (const [width, size] of [[256, small], [288, small], [336, small], [300, large], [375, large]]) {
    const radius = size / 2;
    const portrait = width * 404 / 800;
    const cx = portrait * (1 - Number(sign + right) / 100) - radius;
    const cy = portrait * Number(top) / 100 + radius;
    assert.ok(cx + radius <= (800 - 369.76) * width / 800);
    for (let n = 0; n <= (goldAt - flightAt) * 240; n++) {
      const t = flightAt + n / 240;
      const [x, y] = path(t);
      const gap = Math.hypot((x - 369.76) * width / 800 - cx, (y - 57.42) * width / 800 - cy) - radius;
      assert.ok(gap > 3, "Light behind speaker at " + t.toFixed(3) + " s, width " + width);
    }
  }
});

test("a spark sits on the primary for one beat and clears the crest on its way to the ring", () => {
  const map = JSON.parse(asset("turntable.json").toString("utf8"));
  const { shoulder: [u, v] } = JSON.parse(asset("kingfisher-poses.json").toString("utf8")).perched;
  const path = lastLight(map);
  assert.equal(featherAt, 63.75);
  assert.equal(flickAt - featherAt, 60 / records.b.bpm);
  assert.deepEqual(path(goldAt), starPath(map)(orbitAt));
  let previous;
  for (let n = 0; n < (portraitAt - flightAt) * 240; n++) {
    const t = flightAt + n / 240;
    const [x, y] = path(t);
    const pose = playAlong("b", t, map.calls[1]);
    assert.ok(Math.hypot(pose.x, pose.y) <= 1.00001);
    assert.equal(sleeveTime(t, 0.76), -1);
    // Keep the entire moving light inside whichever canvas carries it.
    if (x > 490) assert.ok(x < 773.76 - 18 && y > 57.42 + 18 && y < 461.42 - 18);
    else assert.ok(x > 88 + 18 && y > 88 + 18 && y < 488 - 18);
    if (previous) assert.ok(Math.hypot(x - previous[0], y - previous[1]) < 6);
    previous = [x, y];
    if (t < featherAt || t > flickAt) continue;
    assert.equal(pose.carry, 1);
    assert.equal(pose.attention, 1);
    const c = Math.cos(pose.wing), s = Math.sin(pose.wing);
    const dx = (x - 369.76) * 512 / 404 - u;
    const dy = (y - 57.42) * 512 / 404 - v;
    assert.ok(Math.abs(u + c * dx + s * dy - 451.5) < 0.001);
    assert.ok(Math.abs(v + c * dy - s * dx - 240.8) < 0.001);
  }
  assert.ok(playAlong("b", featherAt).x > 0.8);
  assert.ok(playAlong("b", 64.59).y < -0.85);
  assert.ok(playAlong("b", goldAt).x < -0.8);
});

test("the moving light clears the far edge of the printed planet at every exposure", () => {
  const map = JSON.parse(asset("turntable.json").toString("utf8"));
  const starAt = starPath(map);
  const [w, h] = map.orbit[3];
  const rim = Array.from({ length: 192 }, (_, i) => {
    const theta = i * Math.PI / 96;
    return onRing(map, w * Math.cos(theta), h * Math.sin(theta));
  });
  const far = (orbitAt + returnAt) / 2;
  let minimum = Infinity;
  for (let n = 0; n <= (returnAt - far) * 240; n++) {
    const [x, y] = starAt(far + n / 240);
    for (const [px, py] of rim) minimum = Math.min(minimum, Math.hypot(x - px, y - py));
  }
  // The bright core is smaller than five artwork pixels.
  assert.ok(minimum > 5, "Light clipped against the planet at " + minimum + " px");
});

test("the spark stays inside the sprite window and meets the bill before entering the sleeve", () => {
  const map = JSON.parse(asset("turntable.json").toString("utf8"));
  const starAt = starPath(map);
  assert.deepEqual(starAt(starStart), map.spindle);
  assert.deepEqual(starAt(spindleAt), map.spindle);
  for (const t of [fiveAt, burstAt]) assert.deepEqual(starAt(t), map.orbit[0]);
  for (const [at, x, y] of [[orbitAt, 331.428, 173.288], [orbitAt + 1.25, 140.269, 261.658]]) {
    const [px, py] = starAt(at);
    assert.ok(Math.hypot(x - px, y - py) < 0.003);
  }
  for (const t of [orbitAt, returnAt, spindleAt, fiveAt, burstAt]) {
    const d = 0.00001;
    const left = starAt(t - d), through = starAt(t), right = starAt(t + d);
    for (const i of [0, 1]) assert.ok(Math.abs((right[i] + left[i] - 2 * through[i]) / d) < 0.03);
  }
  assert.equal(orbitAt, 40.625);
  assert.equal(returnAt, 43.125);
  let prev;
  for (let f = 0; f <= (starEnd - starStart) * 120; f++) {
    const t = starStart + f / 120;
    const [x, y] = starAt(t);
    assert.ok(x >= 88 + 28 && x <= 552 - 28 && y >= 88 + 28 && y <= 488 - 28);
    if (prev) assert.ok(Math.hypot(x - prev[0], y - prev[1]) < 4);
    prev = [x, y];
    if (!starPasses.some(p => t >= p.catchAt && t <= p.tossAt)) continue;
    const pose = playAlong("b", t);
    assert.equal(pose.carry, 1);
    assert.equal(pose.attention, 1);
    const hold = required(catchLight(t));
    assert.equal(hold.bend, 1);
    assert.equal(hold.jaw, 5);
    // Compare the independently projected contact to the actual light path.
    const c = Math.cos(hold.angle), s = Math.sin(hold.angle);
    const midX = 0.4622 * 800 + 404 / 512 * (hold.x - 202.7 * c + 34.05 * s);
    const midY = 0.0957 * 600 + 404 / 512 * (hold.y - 202.7 * s - 34.05 * c);
    assert.ok(Math.hypot(midX - x, midY - y) < 0.001);
  }
  // The bead clears the end of the upper bill before climbing.
  for (const { catchAt, tossAt } of starPasses) {
    const [sendX, sendY] = starAt(tossAt);
    const [freeX, freeY] = starAt(tossAt + 0.08);
    assert.ok(sendX - freeX > 21 && freeY >= sendY);
    assert.ok(required(catchLight(tossAt + 0.08)).jaw > 7.9);
    assert.equal(catchLight(tossAt + 0.54), undefined);
    assert.equal(sleeveTime(catchAt, 0.75), -1);
  }
  for (const side of sides) {
    const end = playAlong(side, records[side].seconds);
    for (const key of /** @type {const} */ (["nod", "wing", "crest", "blink", "attention", "carry"])) assert.ok(end[key] === 0);
  }
});

test("a full hand turn advances one revolution at the selected speed", () => {
  for (const side of sides) {
    const { period, seconds } = records[side];
    for (const dir of [-1, 1]) {
      /** @param {number} n */
      const angle = n => grooveAngle(Math.cos(n * Math.PI / 8), dir * Math.sin(n * Math.PI / 8));
      let time = 7.6;
      for (let i = 0; i < 16; i++) time = turnRecord(time, angle(i), angle(i + 1), side);
      assert.ok(Math.abs(time - 7.6 - dir * period) < 1e-10);
    }
    assert.equal(grooveAngle(0.08, 0), null);
    assert.equal(turnRecord(17, 0, grooveAngle(0, 0), side), 17);
    assert.equal(turnRecord(17, null, 2, side), 17);
    assert.equal(turnRecord(0.04, 0, -Math.PI / 2, side), 0);
    assert.equal(turnRecord(seconds - 0.04, 0, Math.PI / 2, side), seconds);
  }
});

test("arrow keys move a beat, page keys move one bar, boundaries stay on the selected side", () => {
  for (const side of sides) {
    const { seconds, bpm } = records[side];
    for (const [key, steps] of /** @type {const} */ ([["ArrowRight", 1], ["ArrowLeft", -1], ["ArrowUp", 1], ["ArrowDown", -1], ["PageUp", 4], ["PageDown", -4]])) {
      assert.equal(grooveKey(side, 10, key), 10 + steps * 60 / bpm);
    }
    assert.equal(grooveKey(side, 0, "ArrowDown"), 0);
    assert.equal(grooveKey(side, seconds - 0.1, "ArrowUp"), seconds);
    assert.equal(grooveKey(side, 21, "Home"), 0);
    assert.equal(grooveKey(side, 21, "End"), seconds);
    assert.equal(grooveKey(side, 21, "Tab"), undefined);
  }
});

test("the sleeve clock rolls into the light, then yields the last note to the closed bill", () => {
  const { pedal } = JSON.parse(asset("turntable.json").toString("utf8"));
  assert.deepEqual(starPasses.map(p => [p.catchAt, p.tossAt]),
    [[37.5, 39.375], [44.803, 46.875], [51.509, 55.8125]]);
  assert.equal(fiveAt, 47.5);
  assert.equal(midnight, 52.5);
  for (let n = 0; n <= 5; n++) {
    // All six stops have a short recoil and settle before the next change.
    const at = fiveAt + n;
    assert.equal(drumOffset(at - 0.23), n);
    assert.ok(Math.abs(drumOffset(at) - n - 1) < 0.06);
    assert.ok(drumOffset(at + 0.06) > n + 1);
    assert.equal(drumOffset(at + 0.16), n + 1);
    assert.equal(sleeveTime(at, 0.75), -1);
  }
  assert.equal(starEnd, 57.5);
  assert.ok(sleeveTime(starEnd, 0.75) > 0);
  assert.equal(signatureAt, 72.5);
  assert.equal(footAt("b", signatureAt), 0);
  const strike = required(signRecord(signatureAt, pedal));
  assert.equal(strike.bend, 1);
  assert.equal(strike.jaw, 0);
  const c = Math.cos(strike.angle), s = Math.sin(strike.angle);
  const x = 0.4622 * 800 + 404 / 512 * (strike.x - 223.5 * c + 39.5 * s);
  const y = 0.0957 * 600 + 404 / 512 * (strike.y - 223.5 * s - 39.5 * c);
  assert.ok(Math.hypot(pedal[0] - x, pedal[1] - y) < 0.001);
  assert.equal(signRecord(signatureAt + 0.55, pedal), undefined);
  assert.equal(playAlong("b", signatureAt).carry, 1);
});
