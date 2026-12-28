/* ====================================================================
   THE GREAT PIG RACE — over straw bales and through puddles at the county fair
   --------------------------------------------------------------------
   Everybody rides a pig, as far ahead as their score. On the way there are
   hurdles, puddles that splash as far as the camera, and apples that a pig
   can't pass by. The last metres are run in slow motion, and the judge (a
   rooster) takes the picture.
   How the race goes is settled before the start (`planRace`): who meets what,
   and how far the camera has come at which moment. All of it depends on the
   clock, the scores and the round alone, so every screen shows the same race.
   ==================================================================== */

import { shade, wearsHat } from "../../pixelSprites.js";
import { race } from "../../recap/arcade/race.js";
import { phaseFor, playTime } from "../../recap/recapShared.js";
import { dice, settleDown } from "../../scene/journey.js";
import { TAU, between, clamp, makeCanvas, oneOf, smooth } from "../../scene/pixelTools.js";
import {
  FAN,
  LICK,
  fairLight,
  lawnsOf,
  paintBale,
  paintBalloons,
  paintCrowd,
  paintFence,
  paintGrounds,
  paintJudge,
  paintLick,
  paintPosts,
  paintPrint,
  paintProps,
  paintPuddle,
  paintSplat,
  paintTrack,
  paintUmbrellas,
  paintWheel,
  postsOf,
} from "./fairArt.js";
import { paintLawn } from "./lawnArt.js";
import { PIG, POSES, paintPig, pigFor, strideOf } from "./pigArt.js";
import { createAir, paintSky } from "./year.js";

const FAST = 124; // art pixels per second at full gallop …
const SLOW = 40; // … and in the slow motion of the finish
const BRAKES = 0.72; // when that begins (all moments of a race are between 0 and 1)
const HIT = 0.955; // when the winner's snout touches the line
const START = 13; // where race.js puts somebody without points …
const LONG = 42; // … and how much of a lane a pig takes up
const FRAMES = 20; // pictures of one stride
const WHIRL = 0.36; // seconds for which legs whirl on the spot before a pig shoots off
const HILLS = 320; // how wide the picture of the fairground is
const LAWN = 36; // how much of the grass one row of guests takes up

/** Work out the race. */
function planRace({ W, H, cast, max, round }) {
  const n = cast.length;
  const seconds = playTime(cast) / 1000;
  const idle = cast.every((a) => a.to === a.from);
  const seed = cast.reduce((sum, a) => (sum * 7 + a.from * 3 + a.to + 500) % 9973, round * 13 + n);
  const luck = (k) => dice(seed, k);

  // the lanes share the height evenly, but the first one has to leave some for the crowd (and for a jump)
  const lane = H / n;
  const top = Math.round(clamp(lane * 0.5 + (n < 8 ? 8 : 3), 17, 42));
  const first = Math.max(lane * 0.5 + 15, top + (n < 8 ? 15 : 19));
  const last = Math.min(H - lane * 0.5 + 15, H - 4);
  const feet = cast.map((_, i) => Math.round(n > 1 ? first + ((last - first) * i) / (n - 1) : (first + last) / 2));

  // how far the camera has come: a table, because its speed is easier to say than its way
  const speedAt = (p) => {
    if (idle) return 0;
    const slower = 1 - (1 - SLOW / FAST) * smooth(BRAKES, BRAKES + 0.1, p);
    return FAST * smooth(0, 0.06, p) * slower * (1 - smooth(HIT, 1, p));
  };
  const STEPS = 280;
  const way = [0];
  for (let k = 1; k <= STEPS; k++) way.push(way[k - 1] + (speedAt((k - 0.5) / STEPS) * seconds) / STEPS);
  const ranAt = (p) => {
    const at = clamp(p, 0, 1) * STEPS;
    const k = Math.min(STEPS - 1, Math.floor(at));
    return way[k] + (way[k + 1] - way[k]) * (at - k);
  };
  const whenRan = (far) =>
    Math.max(
      0,
      way.findIndex((v) => v >= far),
    ) / STEPS;

  // where everybody is on the screen, if nothing gets in their way
  const rest = Math.round(clamp(W * 0.2, 28, 56)); // the room behind the finishing line
  const room = W - rest - LONG - START;
  const placeAt = (a, p) => {
    const got = 1 - (1 - phaseFor(p, n - 1 - a.i, n, 0.4)) ** 1.5;
    return START + clamp((a.from + (a.to - a.from) * got) / max, 0, 1) * room;
  };
  const line = placeAt(cast[0], 1) + LONG + ranAt(HIT);

  // hurdles and puddles take turns, as many as the race is long
  const hurdles = [];
  const puddles = cast.map(() => []);
  const from = W + 16;
  const parts = Math.max(1, Math.floor((line - 70 - from) / 118));
  const gap = (line - 70 - from) / parts;
  if (line - 60 > from) hurdles.push(from);
  for (let k = 1; k < parts; k++) {
    const at = from + k * gap;
    if (k % 2 === 0) hurdles.push(at);
    else
      cast.forEach((_, i) => {
        if (k > 1 && luck(k * 31 + i) > 0.72) return;
        puddles[i].push({ at: at + (luck(k * 17 + i) - 0.5) * 34, w: 28 + Math.round(luck(k * 7 + i) * 3) * 5 });
      });
  }

  // with few lanes there is grass between them: room for more of the fair, but not on the line, nor on the mole
  const mole = { lane: Math.floor(luck(9) * Math.max(1, n - 1)), at: from + gap * (parts > 3 ? 2.5 : 0.55), up: 0 };
  const lawns = lawnsOf(feet, H);
  const kinds = [0, 1, 2, 3, 4, 5].sort((i, j) => luck(i + 20) - luck(j + 20));
  const guests = [];
  for (const { lane, from: upper, to: lower } of lawns) {
    const rows = Math.floor((lower + 7 - upper) / LAWN);
    const every = 88 + luck(lane + 30) * 24;
    for (let row = 0; row < rows; row++) {
      const foot = Math.round(upper + 28 + ((lower - upper - 32) * row) / rows);
      for (let k = 0; k * every < ranAt(1) + W; k++) {
        // (rows are staggered, so that nobody blocks the view)
        const at = (k + 0.25 + (row % 2) / 2 + luck(k * 5 + row * 11 + lane * 23) * 0.2) * every;
        const taken = Math.abs(at - line - 6) < 34 || (lane === mole.lane && Math.abs(at - mole.at) < 32);
        if (idle || !taken) guests.push({ lane, at, foot, kind: kinds[(k + row * 2 + lane * 3) % 6] });
      }
    }
  }

  // what happens to whom
  const lots = cast.map((a) => a.i).sort((i, j) => luck(i + 40) - luck(j + 40));
  const drawn = (k) => (n > 1 ? lots[k % n] : -1);
  /** Somebody stops for an apple, and has to be tempted onwards. Meanwhile the others get `lost` pixels ahead. */
  const stopAt = (a, at, brake) => {
    const slip = (ranAt(at) - ranAt(at - brake)) / 2;
    const lost = clamp(placeAt(a, at) + 18, 28, W * 0.36);
    const go = whenRan(ranAt(at) + lost - slip);
    const whirl = go - WHIRL / seconds;
    return { at, brake: at - brake, slip, lost, go, whirl, tempt: whirl - 0.34 / seconds, back: go + 1.1 / seconds };
  };
  const stops = {};
  if (!idle && n > 1) {
    stops[drawn(0)] = stopAt(cast[drawn(0)], 0, 0);
    if (n > 4 && seconds > 5) stops[drawn(4)] = stopAt(cast[drawn(4)], 0.44 + luck(3) * 0.08, 0.03);
  }
  return {
    ...{ n, seconds, idle, luck, top, feet, room, rest, line, hurdles, puddles, lawns, guests, stops },
    ...{ speedAt, ranAt, placeAt, posts: postsOf(n, line) },
    crasher: drawn(1),
    slider: n > 1 ? drawn(2) : 0,
    towed: hurdles.length > 1 ? drawn(3) : -1,
    mole,
    // how things are right now
    ...{ p: 0, ran: 0, speed: 0, splat: null },
  };
}

/** How far a stop has thrown somebody back. */
function lostAt(stop, p, ranAt) {
  if (!stop || p < stop.brake || p > stop.back) return 0;
  if (p < stop.at) return stop.slip * ((p - stop.brake) / (stop.at - stop.brake)) ** 2;
  if (p < stop.go) return stop.slip + ranAt(p) - ranAt(stop.at);
  return stop.lost * (1 - (p - stop.go) / (stop.back - stop.go)) ** 2;
}

/* ---- the riders ---- */

const pigs = ({ snap, fx, cast, sound, show }) => {
  const { light: P, feet, luck, ranAt, seconds, hurdles, puddles, props } = show;
  const bale = paintBale(P);
  const posts = paintPosts(P);
  const water = puddles.map((list, i) => list.map(({ w }, k) => paintPuddle(w, P, i * 3 + k)));
  const lawn = show.guests.length ? paintLawn(P) : null;
  const herd = cast.map((a) => {
    const pig = pigFor(a.i, show.round);
    const album = {};
    return {
      stride: strideOf(pig.build),
      row: show.posts[a.i],
      scarf: [a.color, shade(a.color, -0.3), shade(a.color, 0.45)],
      tall: wearsHat("farm", a.emoji) ? 11 : 8, // from the middle of the rider's face to the top
      phase: 0,
      broke: null, // when it ran through a bale
      wet: 0, // how many puddles it has been in
      hang: 0, // for how long its rider has been hanging on to its tail
      jumped: false,
      off: false,
      /** Its picture in the k-th of `of` moments of a pose: painted when it is needed, or ahead of that. */
      shot(pose, k, of, dirt = 0) {
        const list = (album[pose] ??= []);
        return (list[k + dirt * (of + 1)] ??= paintPig(pig, a.color, POSES[pose](k / of, pig.build), dirt));
      },
    };
  });
  // while everybody waits for the start there is time to paint the pictures of the race
  const ahead = [];
  for (const dirt of [0, 1, 2]) {
    if (dirt) ahead.push(...show.later.splice(0));
    for (let k = 0; k < FRAMES; k++) for (const one of herd) ahead.push(() => one.shot("gallop", k, FRAMES, dirt));
    for (let k = 0; k <= 8; k++) for (const one of herd) ahead.push(() => one.shot("jump", k, 8, dirt));
  }
  let painted = 0;

  /** Mud, water or straw flies about. */
  const spray = (x, y, n, colors, power, back = 0) => {
    for (let k = 0; k < n; k++)
      fx.add({
        x: x + between(-4, 4),
        y: y - between(0, 2),
        vx: between(-1, 1) * power - back * between(0.4, 1),
        vy: -power * between(0.5, 1.5),
        g: 190,
        life: between(0.3, 0.65),
        size: Math.random() < 0.4 ? 2 : 1,
        color: oneOf(colors),
      });
  };
  /** A cloud of dust stays behind. */
  const puff = (x, y) =>
    fx.add({
      x,
      y,
      vx: between(-40, -10),
      vy: between(-14, -3),
      drag: 2,
      life: between(0.4, 0.8),
      size: 3,
      grow: 9,
      alpha: 0.5,
      color: P.mud[1],
    });
  const mud = P.snowy ? [...P.grass.slice(0, 3), ...P.mud.slice(1, 3)] : P.mud.slice(1, 5);
  const wet = [...P.water.slice(0, 3), P.mud[2], P.mud[3]];
  /** On a cold day everybody's breath can be seen. */
  const breathe = (x, y, back) =>
    fx.add({
      x,
      y,
      vx: between(4, 14) - back,
      vy: between(-9, -3),
      drag: 1.5,
      life: between(0.5, 0.9),
      size: 2,
      grow: 5,
      alpha: 0.62,
      color: P.dim("#ffffff"),
    });

  /** What lies in a lane. */
  const layLane = (ctx, i, foot, ran, one) => {
    puddles[i].forEach(({ at, w }, k) => {
      const x = at - ran;
      if (x < show.wide && x > -w) ctx.drawImage(water[i][k], snap(x), foot - 5);
    });
    hurdles.forEach((at, k) => {
      const x = at - ran;
      if (x > show.wide + 8 || x < -16) return;
      if (k > 0 || one.broke == null) ctx.drawImage(bale, snap(x - 7), foot - 13);
      else
        for (let j = 0; j < 9; j++) {
          ctx.fillStyle = show.straw[j % 3];
          ctx.fillRect(snap(x - 12 + j * 4 + dice(j, 3) * 3), foot - 5 + Math.floor(dice(j, 4) * 7), 3, 1);
        }
    });
  };

  /** Who spends the day on the grass below a lane. They cheer for whoever is passing by. */
  const drawLawn = (ctx, lane, ran, x, t, p) => {
    for (const { at, foot, kind, ...guest } of show.guests) {
      if (guest.lane !== lane) continue;
      const [calm, wild] = lawn[kind];
      const left = at - ran - calm.width / 2;
      if (left > show.wide || left < -calm.width) continue;
      const joy = !show.idle && (p >= HIT || (p > 0 && Math.abs(at - ran - x - 22) < 48));
      const up = joy && Math.sin(t * 13 + at) > 0;
      ctx.drawImage(up ? wild : calm, snap(left), foot - calm.height);
    }
  };
  /** Glow-worms in the grass at nightfall. */
  const drawGlow = (ctx, lane, ran, t) => {
    const { wide } = show;
    for (const { lane: i, from, to } of P.lamp ? show.lawns : []) {
      if (i !== lane) continue;
      for (let k = 0; k < (to - from) / 6; k++) {
        const glow = Math.sin(t * 1.4 + k * 2.3);
        if (glow < 0.1) continue;
        const far = k * 47.3 + dice(k, lane) * 40 + Math.sin(t * 0.8 + k) * 7 - ran;
        const at = (((far % (wide + 30)) + wide + 30) % (wide + 30)) - 15;
        const y = from + 4 + dice(k, lane + 7) * (to - from - 10) + Math.sin(t * 1.1 + k * 1.7) * 4;
        ctx.fillStyle = P.lamp[glow > 0.6 ? 0 : 1];
        ctx.fillRect(snap(at), snap(y), 1, 1);
        if (glow < 0.8) continue;
        ctx.fillStyle = P.lamp[2];
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillRect(snap(at) + dx, snap(y) + dy, 1, 1); // prettier-ignore
      }
    }
  };

  /** Nobody has scored: they take it easy. */
  const resting = (one, i, t, x, foot) => {
    const mood = ["munch", "lie", "sit", "stand"][(i + Math.floor(luck(5) * 4)) % 4];
    if (mood === "lie" && t > (one.snore ?? 0.4 + i * 0.2)) {
      one.snore = t + 0.75;
      fx.add({ x: x + 40, y: foot - 14, vx: 5, vy: -11, life: 1.6, draw: drawZ });
    }
    return one.shot(mood, Math.floor(t * (mood === "munch" ? 5 : 2) + i) % 4, 4);
  };
  const drawZ = (ctx, x, y) => {
    ctx.fillStyle = P.chalk;
    ctx.fillRect(x, y, 4, 1);
    for (let k = 0; k < 3; k++) ctx.fillRect(x + 2 - k, y + 1 + k, 1, 1);
    ctx.fillRect(x, y + 4, 4, 1);
  };
  /** The race is over: joy, a bath in the mud, or no breath left. */
  const arrived = (one, a, t) => {
    if (a.to === cast[0].to) return one.shot("rear", Math.floor(t * 9) % 4, 4, 2);
    if (a.to < a.from) return one.shot("lie", Math.floor(t * 3) % 4, 4, 2);
    const mood = ["wallow", "sit", "stand"][Math.floor(luck(a.i + 90) * 3)];
    return one.shot(mood, Math.floor(t * (mood === "stand" ? 12 : 6)) % 4, 4, 2);
  };

  /** The mole wants to see it all, and ducks when they come. */
  const drawMole = (ctx, foot, x, t) => {
    const { mole, ran, n, wide } = show;
    const mx = mole.at - ran;
    if (mx < -30 || mx > wide + 30 || show.idle) return;
    const y = foot + (n > 1 ? 7 : 3);
    const near = Math.abs(mx - (x + 24)) < 40;
    mole.up = clamp(mole.up + (near || mx > wide * 0.86 ? -0.16 : 0.08), 0, 1);
    const high = Math.round(mole.up * 14);
    const picture = props.mole[Math.floor(t * 2.2) % 5 === 0 ? 1 : 0];
    if (high > 1) ctx.drawImage(picture, 0, 0, 15, high, snap(mx - 7), y - 3 - high, 15, high);
    ctx.drawImage(props.hill, snap(mx - 11), y - 7);
  };

  return {
    w: LONG,
    h: 0,
    above: 0,
    pace: FAST,
    sway: 0,
    draw(ctx, a, placed, _y, { t }) {
      const { p, ran, speed } = show;
      const { i } = a;
      const one = herd[i];
      const foot = feet[i];
      const { row } = one;
      if (i === 0)
        for (const until = performance.now() + 2; painted < ahead.length && performance.now() < until; )
          ahead[painted++]();

      // everybody has better and worse moments, but at the finish only the score counts
      const calm = smooth(0.04, 0.2, p) * (1 - smooth(0.78, 0.93, p));
      const swing = Math.sin((p * seconds * (0.4 + luck(i + 60) * 0.25) + luck(i + 70)) * TAU) * show.room * 0.075;
      const stop = show.stops[i];
      const crash = one.broke == null ? 0 : Math.sin(clamp((p - one.broke) * seconds * 1.3, 0, 1) * Math.PI) * 12;
      const x = Math.max(-30, placed + swing * calm - lostAt(stop, p, ranAt) - crash);
      const px = x - (PIG.nose - LONG);
      layLane(ctx, i, foot, ran, one);

      // what is in its way?
      const running = !show.idle && speed > 9;
      const held = stop && p >= stop.brake && p < stop.go;
      let air = -1; // 0 … 1 over a hurdle
      hurdles.forEach((at, k) => {
        const d = ran + x + 30 - at;
        if (k === 1 && i === show.towed) one.hang = d - 4;
        if (k > 0 || i !== show.crasher) {
          if (Math.abs(d) < 27) air = (d + 27) / 54;
        } else if (one.broke == null && d > -9 && running) {
          const missed = d > 40; // this screen was asleep, or has another size now
          one.broke = missed ? -1 : p;
          if (missed) return;
          spray(x + 34, foot - 6, 26, show.straw, 62, -40);
          sound("thud");
        }
      });
      let dirt = 0;
      let sliding = false;
      let inWater = null; // the puddle it is in
      puddles[i].forEach((puddle, k) => {
        const { at, w } = puddle;
        const front = ran + x + 36 - at;
        if (front <= 0) return;
        if (front > 8) dirt = Math.min(2, dirt + 1);
        if (front < w + 28) inWater = puddle;
        if (one.wet <= k) {
          one.wet = k + 1;
          if (front < 40) spray(x + 36, foot - 2, 24, wet, 66, -20);
          if (front < 40 && i < 2) sound("thud");
        }
        if (k > 0 || i !== show.slider || front > w + 62) return;
        sliding = true;
        if (show.splat || front < w * 0.5) return;
        show.splat = { t, moo: false };
        sound("thud");
      });

      let shot;
      let hop = 0; // of the rider
      const phase = held && p > stop.whirl ? (t * 6) % 1 : ((ran + x) / one.stride + i * 0.37) % 1;
      if (show.idle) shot = resting(one, i, t, x, foot);
      else if (held && p < stop.at) shot = one.shot("brake", 0, 2, dirt);
      else if (held && p < stop.tempt) shot = one.shot("munch", Math.floor(t * 7) % 4, 4, dirt);
      else if (held && p < stop.whirl) shot = one.shot("brake", Math.floor(t * 12) % 2, 2, dirt);
      else if (!running && p < 0.5) {
        const paw = Math.sin(t * 1.3 + i * 1.7) > 0 ? Math.round(Math.max(0, Math.sin(t * 5 + i * 2.1)) * 3) : 0;
        shot = paw ? one.shot("paw", paw, 3) : one.shot("stand", Math.floor(t * 4 + i) % 4, 4);
      } else if (!running) {
        shot = arrived(one, a, t);
        if (a.to > a.from) hop = Math.abs(Math.sin(t * 8 + i)) * 3;
      } else if (sliding) {
        shot = one.shot("slide", Math.floor(t * 9) % 4, 4, dirt);
        if (Math.random() < 0.7) spray(x + 44, foot - 1, 2, mud, 46, -30);
      } else if (a.busy && a.to < a.from && a.way > 0.05 && a.way < 0.6) {
        // points lost: on its behind
        shot = one.shot("sit", Math.floor(t * 10) % 4, 4, Math.max(1, dirt));
        if (Math.random() < 0.6) spray(x + 12, foot - 1, 2, mud, 40, 60);
      } else if (air >= 0) {
        shot = one.shot("jump", Math.round(air * 8), 8, dirt);
        hop = air > 0.5 ? (air - 0.5) * 7 : 0;
      } else {
        shot = one.shot("gallop", Math.floor(phase * FRAMES) % FRAMES, FRAMES, dirt);
        hop = Math.max(0, Math.cos((phase - 0.34) * TAU)) ** 2 * 1.8;
      }
      // whoever jumps ducks, and nobody jumps out of the picture (above the first lane there is little room)
      const rise = air < 0 ? 0 : Math.sin(air * Math.PI);
      const duck = 3 * rise;
      const sits = foot - PIG.foot + shot.seat[1] - 4.5; // the middle of the rider's face
      const up = rise * Math.min(15, sits + duck - one.tall);
      const py = foot - PIG.foot - up;

      if (inWater && !P.cold) {
        // no shadow on the water, but rings
        ctx.fillStyle = P.water[0];
        for (let k = 0; k < 4; k++) {
          const wide = ((t * 2.2 + k / 3) % 1) * 9 + 3;
          const mid = clamp(x + 8 + k * 9, inWater.at - ran + 7, inWater.at - ran + inWater.w - 7);
          ctx.fillRect(snap(mid - wide / 2), foot - 3 + (k % 3), wide, 0.5);
        }
      } else {
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = P.mud[6];
        ctx.fillRect(snap(x + 4 + up * 0.3), foot - 1, 34 - up * 0.6, 2);
        ctx.fillRect(snap(x + 8 + up * 0.3), foot - 2, 26 - up * 0.6, 4);
        ctx.globalAlpha = 1;
      }
      if (held && p < stop.tempt) ctx.drawImage(props.apple, snap(px + PIG.nose - 1), foot - 10);
      else if (held && p < stop.whirl) ctx.drawImage(props.core, snap(px + PIG.nose - 1), foot - 7);

      // the rider: on the pig, or for a while behind it, holding on to its tail
      let rx = px + shot.seat[0];
      let ry = sits - up + duck - hop;
      if (one.hang > 0 && one.hang < 150 && running) {
        const off = settleDown(one.hang / 26) * (1 - smooth(118, 150, one.hang));
        const bump = Math.abs(Math.sin(one.hang * 0.11)) * 7;
        rx += (x - 9 - rx) * off;
        ry += (foot - 8 - bump - ry) * off - Math.sin(off * Math.PI) * 9;
        if (off > 0.9 && Math.random() < 0.4) spray(rx, foot, 1, mud, 34, 40);
      }
      flyScarf(ctx, one.scarf, rx - 5, ry + 3, t, running ? speed : 0, snap, i);
      a.face(ctx, snap(Math.round(rx) + 0.5), snap(Math.round(ry * 2) / 2), t);
      ctx.drawImage(shot.picture, snap(px), snap(py));
      if (one.broke != null && running) {
        // straw in its hair, which the wind takes away bit by bit
        const left = 9 - (p - one.broke) * seconds * 4;
        for (let k = 0; k < left; k++) {
          ctx.fillStyle = show.straw[k % 3];
          const onHat = k % 2;
          const at = snap(onHat ? rx - 8 + dice(k, 1) * 13 : px + PIG.nose - 16 + dice(k, 1) * 10);
          const y = snap(onHat ? ry - one.tall + dice(k, 2) * 4 : py + shot.seat[1] - 3 + dice(k, 2) * 5);
          if (k % 3) ctx.fillRect(at, y, 4, 1);
          else for (let j = 0; j < 3; j++) ctx.fillRect(at + j, y - j, 1, 1);
        }
      }

      if (stop && p > stop.tempt && p < stop.back) {
        // a carrot on a stick
        const tipX = px + PIG.nose + 11;
        const tipY = py + shot.seat[1] - 9;
        drawStick(ctx, rx + 6, ry + 5, tipX, tipY + 1, show.stick[1], snap);
        drawStick(ctx, rx + 6, ry + 4, tipX, tipY, show.stick[0], snap);
        ctx.fillStyle = P.chalk;
        ctx.fillRect(snap(tipX), snap(tipY), 1, 4);
        ctx.drawImage(props.carrot, snap(tipX - 4 + Math.sin(t * 9) * 1.5), snap(tipY + 3));
        if (p < stop.whirl + 0.02) drawShout(ctx, snap(rx + 11), snap(ry - 13 - Math.abs(Math.sin(t * 14)) * 2), P);
        else if (Math.random() < 0.7) {
          spray(x + 10, foot, 2, mud, 38, 70);
          puff(x + between(0, 12), foot - 3);
        }
        if (p > stop.whirl && !one.off) {
          one.off = true;
          sound("zap");
        }
      }
      if (running && !held && air < 0 && !sliding)
        for (const down of [0.02, 0.33, 0.76])
          if (one.phase < down && phase >= down && phase - down < 0.3)
            spray(
              x + (down > 0.5 ? 12 : 32),
              foot,
              inWater ? 6 : 2,
              inWater ? wet : mud,
              inWater ? 44 : 26,
              speed * 0.5,
            );
      if (air < 0 && one.jumped) spray(x + 26, foot, 8, mud, 40); // it has landed
      if (P.cold && (running ? one.phase > phase : t > (one.breath ?? i * 0.23))) {
        one.breath = t + 1.4;
        breathe(px + PIG.nose + 1, py + shot.seat[1] + 5, speed * 0.4);
      }
      one.jumped = air >= 0;
      one.phase = phase;
      if (row) {
        const { every } = row;
        for (let k = Math.floor((ran - row.x) / every); row.x + k * every - ran < show.wide + 8; k++) {
          const post = posts[(i + k * 2 + 90) % posts.length][Math.floor(t * 5 + k + i) & 1];
          ctx.drawImage(post, snap(row.x + k * every - ran - post.width / 2), foot + 5 - post.height);
        }
      }
      drawLawn(ctx, i, ran, x, t, p);
      if (i === show.mole.lane) drawMole(ctx, foot, x, t);
      drawGlow(ctx, i, ran, t);
    },
  };
};

/** A rider's scarf, streaming behind; at rest it hangs down. */
function flyScarf(ctx, [color, dark, pale], x, y, t, speed, snap, i) {
  const wind = clamp(speed / 100, 0, 1);
  for (let k = 0; k < 10; k++) {
    const flap = Math.sin(t * (5 + wind * 11) - k * 0.75 + i) * k * 0.22 * (0.3 + wind);
    ctx.fillStyle = k > 6 && k < 9 ? pale : k % 5 === 4 ? dark : color;
    ctx.fillRect(snap(x - k * (0.25 + wind * 0.75)), snap(y + k * (1 - wind) * 0.8 + flap), 1.5, 3);
  }
}

/** A thin stick from one point to another. */
function drawStick(ctx, x0, y0, x1, y1, color, snap) {
  ctx.fillStyle = color;
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let k = 0; k <= n; k++) ctx.fillRect(snap(x0 + ((x1 - x0) * k) / n), snap(y0 + ((y1 - y0) * k) / n), 1, 1);
}

/** An exclamation mark: somebody has noticed something. */
function drawShout(ctx, x, y, P) {
  ctx.fillStyle = P.mud[6];
  ctx.fillRect(x - 1, y - 1, 5, 10);
  ctx.fillStyle = "#ffd84d";
  ctx.fillRect(x, y, 3, 5);
  ctx.fillRect(x, y + 6, 3, 2);
}

/* ---- the fair ---- */

const fair = ({ H, sub, snap, fx, cast, sound, show }) => {
  const { wide: W, top, feet, light: P, round, line, luck, rest, props } = show;
  const sky = paintSky(W, top, P);
  const far = paintGrounds(HILLS, Math.min(60, top + 18), P);
  const wheel = paintWheel(clamp(Math.round(top * 0.5), 12, 20), P);
  const crowd = paintCrowd(P);
  const balloons = paintBalloons(P);
  const umbrellas = P.air === "rain" ? paintUmbrellas(P) : null;
  const air = createAir(P, { W, H, snap });
  const fence = paintFence(P);
  const track = paintTrack(256, H, top, feet, show.posts, P);
  const judge = paintJudge(P);
  const size = clamp(Math.round(Math.min(W * 0.17, H * 0.27)), 24, 44);
  const splats = [];
  const lick = [];
  const splash = (k) =>
    (splats[k] ??= k ? paintSplat(size, 4 + Math.floor(luck(2) * 5), P) : paintSplat(Math.round(size * 0.6), 8, P));
  const cow = (f) => (lick[f] ??= paintLick(f / (LICK.frames - 1), P));
  show.later.push(
    () => splash(0),
    () => splash(1),
  );
  for (let f = 0; f < LICK.frames; f++) show.later.push(() => cow(f));
  // the print is as big as the room behind the line allows; for a small one (on a phone) the camera stands farther
  // away, so that there is always room for everything from a hat to the hoofs
  const inside = { w: clamp(rest - 11, 24, 44) };
  inside.h = clamp(Math.round(inside.w * 0.95), 23, 35);
  const away = sub === 3 && inside.w < 34 ? 1.5 : 1; // (two of a pixel's three rows are left of it then)
  const print = paintPrint(inside.w, inside.h, P);
  const photos = []; // of everybody who has won
  let shotAt = null;

  /** Something that goes on for ever, seen from x on. */
  const strip = (ctx, picture, x, y) => {
    const w = picture.width;
    for (let at = -(((x % w) + w) % w); at < W; at += w) ctx.drawImage(picture, snap(at), y);
  };

  /** A balloon on a string that is held at x/y. */
  const drawBalloon = (ctx, balloon, x, y, long, t, k) => {
    const sway = Math.sin(t * 1.7 + k) * 2;
    ctx.fillStyle = P.chalk;
    for (let j = 0; j < long; j++) ctx.fillRect(snap(x + (sway * j) / long), snap(y - j), 0.5, 1);
    ctx.drawImage(balloon, snap(x - 4 + sway), snap(y - long - 10));
  };

  /** Who watches: they hop when the first ones come by, and all of them at the finish. */
  const drawCrowd = (ctx, ran, t, p) => {
    const spot = show.placeAt(cast[0], p) + 20;
    for (let k = Math.floor((ran - 20) / 17); k * 17 - ran < W + 6; k++) {
      const kind = Math.floor(dice(k, round + 3) * crowd.length);
      const x = k * 17 + dice(k, 9) * 6 - ran;
      const beat = t * (4.6 + dice(k, 4) * 1.6) + k * 1.9;
      const joy = shotAt ? 1 : show.idle ? 0 : 0.3 + 0.7 * Math.exp(-(((x - spot) / 46) ** 2)) * smooth(0, 0.1, p);
      const wild = kind !== FAN.cow && dice(Math.floor(beat / TAU), k) < joy;
      const picture = crowd[kind][kind === FAN.cow ? Math.floor(t * 2.4 + k) & 1 : wild ? 1 : 0]; // (a cow just chews)
      const up = wild ? Math.abs(Math.sin(beat)) * (shotAt ? 5 : 3) : 0;
      const y = top - 1 - picture.height - (kind === FAN.hen || kind === FAN.chicks ? 3 : 0) - up;
      const long = Math.min(13, y - 8); // the string of a balloon
      const color = Math.floor(dice(k, 22) * balloons.length);
      if (!umbrellas && long > 3 && dice(k, 21) < 0.2) drawBalloon(ctx, balloons[color], x + 9, y + 3, long, t, k);
      ctx.drawImage(picture, snap(x), snap(y));
      if (!umbrellas || dice(k, 21) > 0.5) continue;
      const mid = x + picture.width / 2 + 3;
      ctx.fillStyle = P.mud[6];
      ctx.fillRect(snap(mid), snap(y) - 1, 1, picture.height - 3);
      ctx.drawImage(umbrellas[color], snap(mid - 9), snap(y) - 7);
    }
  };

  /** It rains: drops burst on the ground, which moves on below them. */
  const drawDrops = (ctx, t) => {
    ctx.fillStyle = P.water[0];
    for (let k = 0; k < 34; k++) {
      const beat = t * 3 + k * 0.37;
      const nth = Math.floor(beat);
      const age = beat - nth;
      if (age > 0.55) continue;
      const x = dice(k, nth) * (W + 20) - (show.speed * age) / 3;
      const y = top + 4 + dice(nth, k + 40) * (H - top - 6);
      const r = 1 + age * 5;
      for (const side of [-r, r]) ctx.fillRect(snap(x + side), snap(y), 1, 1);
      if (age < 0.25) ctx.fillRect(snap(x), snap(y - 1 - age * 9), 1, 1);
    }
  };

  /** A cow leans in and licks the mud off the glass, from below to above. */
  const cleanGlass = (ctx, t) => {
    const since = t - show.splat.t;
    if (since > 2.1) return;
    const splat = splash(since < 0.05 ? 0 : 1);
    const cx = W - 74; // as far as the tongue of a cow reaches that stands beside the picture
    const cy = clamp(show.n < 3 ? H * 0.43 : H * 0.7, top + 26, H - 34) + Math.max(0, since - 0.1) * 3;
    const low = cy + splat.height * 0.64;
    const high = Math.round(cy - splat.height * 0.36);
    const tongue = smooth(0.78, 1.32, since);
    const rows = Math.round((low - high) * (1 - tongue));
    if (rows > 1)
      ctx.drawImage(splat, 0, 0, splat.width, rows, Math.round(cx - splat.width / 2), high, splat.width, rows);
    if (since < 0.45) return;
    const lean = smooth(0.45, 0.75, since) * (1 - smooth(1.45, 1.95, since));
    ctx.drawImage(
      cow(Math.round(tongue * (LICK.frames - 1))),
      snap(W + 4 - (LICK.w - 1) * lean),
      Math.round((low + high) / 2 - LICK.mid),
    );
    if (since > 0.8 && !show.splat.moo) {
      show.splat.moo = true;
      sound("moo");
    }
  };

  return {
    behind(ctx, { t, p }) {
      show.p = p;
      show.ran = show.ranAt(p);
      show.speed = show.speedAt(p);
      const { ran } = show;
      ctx.drawImage(sky, 0, 0);
      const rolled = ran * 0.16 + 40;
      strip(ctx, far.canvas, rolled, top - far.canvas.height);
      const spot = wheel[0].width;
      for (let at = far.wheel - (rolled % HILLS); at < W + spot; at += HILLS)
        ctx.drawImage(wheel[Math.floor(t * 3) % wheel.length], snap(at - spot / 2), top - spot - 1);
      if (top > 27) {
        // somebody's balloon has carried a chick off
        const f = (p * show.seconds + t * 0.15) * 7;
        const x = W * (0.5 + luck(12) * 0.4) - f;
        const y = top - 2 - f * 0.5;
        drawBalloon(ctx, balloons[Math.floor(luck(13) * 5)], x + 3, y, 7, t, 1);
        ctx.drawImage(props.chick, snap(x), snap(y - 1));
      }
      drawCrowd(ctx, ran, t, p);
      strip(ctx, track, ran, 0);
      strip(ctx, fence, ran, top - 10);
      if (!show.idle) return;
      // the only one who gets ahead today
      ctx.drawImage(props.snail, snap(W * 0.42 + t * 7), feet[Math.floor(show.n / 2)] - 6);
      const y = feet[0] - 12 - Math.abs(Math.sin(t * 5)) * 9;
      ctx.drawImage(props.straw[Math.floor(t * 9) % 4], snap(W * 1.05 - t * 58), snap(y));
    },

    finish(ctx, _x, t) {
      const { ran, p } = show;
      const x = line - ran;
      if (show.idle || x > W + 6) return;
      for (let y = top + 2, row = 0; y < H; y += 4, row++)
        for (let c = 0; c < 3; c++) {
          ctx.fillStyle = (row + c) % 2 ? P.mud[6] : P.chalk;
          ctx.fillRect(snap(x + c * 4), y, 4, 4);
        }
      ctx.drawImage(judge.flags[Math.floor(t * 9) % 8], snap(x + 1), top - 21);
      const ready = p > HIT - 0.09 && !(shotAt && t - shotAt > 0.5);
      const hop = shotAt && !ready ? Math.abs(Math.sin(t * 9)) * 4 : 0;
      ctx.drawImage(judge.rooster[ready ? 1 : 0], snap(x + 11 + Math.min(20, rest - 20)), snap(feet[0] - 21 - hop));
      ctx.drawImage(judge.camera, snap(x + 13), feet[0] - 14);
      // it has been on its way since yesterday
      if (show.n > 2) ctx.drawImage(props.snail, snap(x - 22 + smooth(0.8, 1, p) * 14 + t * 0.4), feet[show.n - 2] - 5);
    },

    front(ctx, { t, p }) {
      if (umbrellas) drawDrops(ctx, t);
      air(ctx, t, show.ran);
      if (show.splat) cleanGlass(ctx, t);
      if (show.idle || p < HIT) return;
      const midX = line - show.ran + 14;
      const midY = feet[0] - 12;
      if (!shotAt) {
        // what the camera sees is what is on the screen right now
        shotAt = t;
        const left = Math.max(0, Math.round((line - show.ran - inside.w * away * 0.84) * sub));
        for (const a of cast) {
          if (a.to < cast[0].to) break;
          const photo = makeCanvas(inside.w * sub, inside.h * sub);
          const { width: w, height: h } = photo;
          const above = Math.max(0, Math.round((feet[a.i] - inside.h * away + 1) * sub));
          const pc = photo.getContext("2d");
          pc.imageSmoothingEnabled = false;
          pc.drawImage(ctx.canvas, left, above, w * away, h * away, 0, 0, w, h);
          photos.push(photo);
        }
        sound("sparkle");
        for (let k = 0; k < 16; k++)
          fx.add({
            x: midX,
            y: midY,
            vx: between(-90, 90),
            vy: between(-90, 60),
            drag: 3,
            life: between(0.2, 0.5),
            size: 2,
            color: "#fffbe6",
            twinkle: true,
          });
      }
      const since = t - shotAt;
      if (since < 0.36) {
        ctx.globalAlpha = 0.94 * (1 - since / 0.36) ** 1.6;
        ctx.fillStyle = "#fffdf4";
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      // the prints fly to the lanes of those they show; many of them make a pile
      const lowest = H - print.height - 3;
      const y0 = Math.min(lowest, feet[0] + 12);
      const apart = Math.min((lowest - y0) / Math.max(1, photos.length - 1), H / show.n);
      const pause = Math.min(0.14, 0.5 / photos.length);
      photos.forEach((photo, k) => {
        const f = settleDown((since - 0.3 - k * pause) / 0.45);
        if (f <= 0) return;
        const x = snap(midX + (W - print.width - 2 - (k % 2) * 3 - midX) * f);
        const y = snap(midY + (y0 + k * apart - midY) * f - Math.sin(f * Math.PI) * 10);
        ctx.drawImage(print, x, y);
        ctx.drawImage(photo, x + 3, y + 3, inside.w, inside.h);
      });
    },
  };
};

const derby = race({ lane: 26, mount: pigs, course: fair });

export const pigrace = {
  ...derby,
  // with few pigs in the race there is room for more of the fair
  needs: (n) => ({ w: 150, h: Math.max(130, n * 26 + (n < 8 ? 22 : 4)) }),
  start(stage) {
    const light = fairLight(stage.round, document.documentElement.classList.contains("dark"));
    const show = Object.assign(planRace(stage), {
      light,
      wide: stage.W,
      round: stage.round,
      props: paintProps(light),
      straw: ["#ffe9a3", "#f7cb55", "#df9f2f"].map(light.dim),
      later: [], // pictures that aren't needed at the start
      stick: ["#e3b06c", "#6b4120"].map(light.dim),
    });
    // (the race goes as far as the finishing line, and the ground on behind it)
    return derby.start({ ...stage, W: stage.W - show.rest + 14, show });
  },
};
