/* ====================================================================
   FARM FX — seeds, leaves, a crow and a cloud in front of the game
   --------------------------------------------------------------------
   Framework-free; played by scene/fxStage.js.
     points        golden seeds fly from the answer to whoever scored, and
                   where they land a flower opens for a moment
     lost          a crow comes to fetch some of them back
     reveal        petals fly off the answer
     correct       blossoms, vegetables and hearts jump out of it
     wrong         three little misfortunes that take turns (farmMishaps.js)
     timeup        the barn bells ring, and leaves chase around the edges
     buzz, first   leaves and hay whirl up around the thing that caused it
     sow, bloom    crumbs of soil; then the plant of a round pops open
     advance       a breath of wind takes a few petals along
     fanfare, win  swallows; petals from both corners, pennants, balloons
   What is in the air depends on the season (html[data-season]).
   ==================================================================== */

import { ANSWER, along, flyPoints, scoreOf, startFx } from "../scene/fxStage.js";
import { TAU, between, clamp, oneOf, smooth } from "../scene/pixelTools.js";
import { wantsStill } from "../scene/stage.js";
import { animal } from "./animals.js";
import { fruit } from "./crops.js";
import { mishap, robbery } from "./farmMishaps.js";
import { FALLEN, inTheAir, sides } from "./flyArt.js";
import { carry, crumb, heavy, light, toss } from "./loose.js";
import { WET_SOIL } from "./palette.js";
import { balloon, cloud, pennant, swallow } from "./skyArt.js";
import { strawman } from "./strawman.js";
import { thing } from "./things.js";

const GOLD = ["#fff3b0", "#ffd34f", "#f0a92f"];
const DEEP = ["#ffd34f", "#f0a92f", "#d98a1c"]; // shows up on a white card as well
const POLLEN = ["#fff3b0", "#ffd34f", "#ffffff"];

const CROWNED = 320; // ms until the crown has landed on the round's winner
const SOURCES = {
  reveal: [ANSWER, 14, POLLEN],
  correct: [ANSWER, 18, GOLD],
  coin: [".qn-float-up", 10, DEEP],
  levelup: [".qn-float-up", 16, DEEP],
  sparkle: [".qn-crown", 20, GOLD, CROWNED],
};

const half = (v) => Math.round(v * 2) / 2;
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const one = (names) => sides(oneOf(names));
/** Shoots over a little before it gets to 1. */
const spring = (s, speed = 15, fade = 7) => (s < 0 ? 0 : 1 - Math.exp(-fade * s) * Math.cos(speed * s));

/** A place on the outline of something, and the way out from there: the `i`th of `n`. */
function edgeOf(fx, at, i, n) {
  const a = (i / n) * TAU + between(-0.2, 0.2);
  // text can be a full-width line: don't let anything start far away from it
  const rx = Math.min(at.w / 2, fx.W * 0.22);
  return { a, x: at.x + Math.cos(a) * rx * between(0.6, 1), y: at.y + Math.sin(a) * (at.h / 2) * between(0.6, 1) };
}

/** Every score that is on this page right now. */
const allScores = () =>
  new Set([...document.querySelectorAll("[data-entity]")].map((tile) => scoreOf(tile.dataset.entity)));

/** Draws something that passes behind these signs: it stays longer than a moment, and they are there to be read. */
function behind(signs, ctx, fx, draw) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, fx.W, fx.H);
  for (const sign of signs) {
    const at = fx.find(sign);
    if (at) ctx.rect(half(at.x - at.w / 2), half(at.y - at.h / 2), half(at.w), half(at.h));
  }
  ctx.clip("evenodd");
  draw();
  ctx.restore();
}

/** Light things fly off an element to all sides. */
function scatter(fx, selector, n, names, speed = [60, 150]) {
  const at = fx.find(selector);
  if (!at) return;
  toss(
    fx,
    many(n, (i) => {
      const { a, x, y } = edgeOf(fx, at, i, n);
      return light(one(names), x, y, a, between(...speed), { life: between(1.1, 1.8) });
    }),
  );
}

/* ---- points ---- */

const TRAIL = ["#ffe07a", "#f7bd3a", "#e8a02a", "#d98a1c", "#c97f1d"];

/** A golden seed on its way, with a few crumbs of gold behind it. */
function drawSeed(ctx, s) {
  for (let i = TRAIL.length; i > 0; i--) {
    const late = s.age - i * 0.026;
    if (late < 0) continue;
    const { x, y } = along(s, late);
    const size = i < 3 ? 2 : 1;
    ctx.fillStyle = TRAIL[i - 1];
    ctx.fillRect(half(x) - 0.5 + (i & 1), half(y) - 0.5, size, size);
  }
  s.whirl ??= Math.floor(Math.random() * 4);
  const picture = sides("seed")[(s.whirl + Math.floor(s.age * 14)) % 4];
  ctx.drawImage(picture, half(s.x - picture.width / 2), half(s.y - picture.height / 2));
}

/** A seed leaves from anywhere along that edge of the answer that faces the score, so that the answer stays readable. */
const seedbed = (answer, to) => ({
  x: answer.x + between(-0.45, 0.45) * clamp(answer.w, 20, 130), // (a phone does not show the answer)
  y: answer.y + Math.sign(to.y - answer.y) * answer.h * 0.42,
});

const BLOOM = { opens: 0.24, wilts: 1.5, gone: 1.8 }; // seconds
const HEAD = 8; // how much of a flower's picture is its blossom

/** Where on a score it blooms: on the upper edge at its left end, away from the number. `n` = how many are there already. */
const bedOf = (tile, n = 0) => ({
  x: tile.x - tile.w / 2 + Math.min(7, tile.w * 0.3) + n * 9,
  y: Math.max(tile.y - tile.h / 2 + 1, 15), // (at the top of a phone it would be cut off otherwise)
});

const beds = new Map(); // how many flowers grow on a score right now

/** A flower shoots up on somebody's score, opens, and is gone again. */
function flower(fx, selector) {
  const n = beds.get(selector) || 0;
  if (n > 3) return;
  beds.set(selector, n + 1);
  const { blooms, petals } = inTheAir();
  const picture = thing(oneOf(blooms));
  const loose = [];
  let t = 0;
  let open = false;
  let tile = null;
  fx.add((ctx, dt) => {
    t += dt;
    tile = fx.find(selector) || tile; // (the scores change places)
    const { x, y } = bedOf(tile, n);
    const up = clamp(spring(t, 13, 8), 0, 1.15) * (1 - smooth(BLOOM.wilts, BLOOM.gone, t));
    const seen = Math.min(picture.height, Math.round(picture.height * up));
    if (!open && t > BLOOM.opens) {
      open = true;
      for (let i = 0; i < 8; i++) fx.spark(x, y - 9, -Math.PI * ((i + 0.5) / 8), between(25, 60), DEEP, { life: 0.45 });
      loose.push(...many(5, () => light(one(petals), x, y - 9, -Math.PI * Math.random(), between(30, 70), { life: between(0.7, 1.2) }))); // prettier-ignore
    }
    if (seen > 0 && t < BLOOM.gone) {
      // it grows out of the edge; its blossom sways
      const sway = t > 0.5 ? Math.round(Math.sin(t * 5 + n) * 0.8) : 0;
      const [left, top] = [half(x - picture.width / 2), half(y - seen)];
      const [stem, blossom] = [Math.max(0, seen - HEAD), Math.min(HEAD, seen)];
      if (stem) ctx.drawImage(picture, 0, HEAD, picture.width, stem, left, top + HEAD, picture.width, stem);
      ctx.drawImage(picture, 0, 0, picture.width, blossom, left + sway, top, picture.width, blossom);
    }
    const flies = carry(ctx, dt, fx.H, loose);
    if (flies || t < BLOOM.gone) return true;
    beds.set(selector, beds.get(selector) - 1);
    return false;
  });
}

/* ---- the right answer ---- */

/** A heart pops up, rises a little and is gone. */
function heart(fx, x, y, late) {
  const picture = sides("heart")[0];
  const phase = Math.random() * TAU;
  let t = -late;
  fx.add((ctx, dt) => {
    t += dt;
    if (t < 0) return true;
    const size = spring(t, 16, 8);
    const [w, h] = [picture.width * size, picture.height * size];
    if (t < 0.85 || Math.floor(t * 18) % 2)
      ctx.drawImage(picture, half(x + Math.sin(t * 5 + phase) * 3 - w / 2), half(y - 26 * (1 - Math.exp(-2.2 * t)) - h / 2), w, h); // prettier-ignore
    return t < 1.2;
  });
}

const FLAPS = [0, 1, 2, 1];
/** A butterfly flutters off and out of the picture. */
function flutter(fx, x, y, dir, late = 0) {
  const coat = Math.floor(Math.random() * 4);
  const [up, phase] = [between(16, 34), Math.random() * TAU];
  let t = -late;
  fx.add((ctx, dt) => {
    t += dt;
    if (t < 0) return true;
    const px = x + dir * (26 * t + 22 * t * t) + Math.sin(t * 5 + phase) * 5;
    const py = y - up * t + Math.sin(t * 9 + phase) * 5;
    const picture = animal("butterfly", "fly", FLAPS[Math.floor(t * 17) % 4], { coat });
    ctx.drawImage(picture, half(px - picture.width / 2), half(py - picture.height / 2));
    return px > -8 && px < fx.W + 8 && py > -8;
  });
}

function harvest(fx) {
  const at = fx.find(ANSWER) || { x: fx.W / 2, y: fx.H * 0.45, w: fx.W * 0.3, h: 12 };
  const { crops, petals } = inTheAir();
  const small = fx.W < 240;
  const rx = Math.min(at.w / 2, fx.W * 0.2);
  const wide = clamp(fx.W / 480, 0.6, 1.2);
  const [n, m, k] = small ? [12, 5, 5] : [18, 9, 8];
  toss(fx, [
    ...many(n, (i) => {
      const { a, x, y } = edgeOf(fx, at, i, n);
      return light(one(petals), x, y, a, between(70, 190) * wide);
    }),
    ...many(m, (i) => {
      const { a, x, y } = edgeOf(fx, at, i, m);
      return light(sides("blossom"), x, y, a, between(60, 150) * wide, { beat: 3, fall: 40 });
    }),
    ...many(k, (i) => {
      const side = i % 2 ? 1 : -1;
      return heavy(fruit(crops[i % crops.length]), at.x + side * rx * between(0.3, 1), at.y, side * between(26, 165) * wide, -between(120, 205), { age: -i * 0.025 }); // prettier-ignore
    }),
  ]);
  // the hearts stay beside the answer, or they would rise through the question
  const [dx, y] = [Math.min(at.w / 2, fx.W * 0.4) + 7, at.y - at.h * 0.2];
  heart(fx, at.x - dx, y, 0.08);
  heart(fx, at.x + dx, y - 3, 0.2);
  if (!small) heart(fx, at.x + dx + 14, y + 6, 0.34);
  flutter(fx, at.x, at.y - at.h / 2, oneOf([-1, 1]), 0.15);
}

/* ---- somebody was quick ---- */

const LASTS = 0.85; // seconds until the wind lets go of a leaf

/** Leaves and hay go round and round an element, higher and higher, until they fly apart. */
function whirl(fx, selector) {
  let at = fx.find(selector);
  if (!at) return;
  const { leaves, petals } = inTheAir();
  const flat = at.w > at.h * 2; // that is a line of text, and nothing goes in front of it
  const flying = many(flat ? Math.round(at.w * 0.14) : 44, (i) => ({
    ...light(one([["straw"], leaves, petals, leaves][i % 4]), 0, 0, 0, 0),
    from: Math.random() * TAU,
    spin: between(8.5, 11.5),
    wide: between(0.5, 0.68),
    low: between(0.24, 0.52),
    late: between(0, 0.13),
  }));
  const loose = [];
  let t = 0;
  fx.add((ctx, dt) => {
    t += dt;
    at = fx.find(selector) || at; // (it is still popping up)
    let left = 0;
    for (const o of flying) {
      const s = t - o.late;
      const f = s / LASTS;
      const a = o.from + s * o.spin;
      const r = Math.min(at.w * o.wide * (0.72 + f * 0.5), fx.W / 2 - 3);
      const [x, y] = [at.x + Math.cos(a) * r, at.y + at.h * (o.low - f * 1.05) + Math.sin(a) * r * 0.22];
      const hides = flat ? 0.5 : 0.44;
      const covered = Math.abs(x - at.x) < at.w * hides && Math.abs(y - at.y) < at.h * hides;
      const behind = covered && (flat || Math.sin(a) < 0);
      if (f >= 1) {
        // out it goes, the way it was going (what is hidden stays away, or it would suddenly be in front)
        if (!behind) loose.push(Object.assign(o, { x, y, vx: -Math.sin(a) * r * 5, vy: -between(20, 60), age: 0, life: between(0.7, 1.3) })); // prettier-ignore
        continue;
      }
      flying[left++] = o;
      if (s < 0 || behind) continue;
      const picture = o.sides[Math.floor(a * 1.7) % o.sides.length];
      ctx.drawImage(picture, half(x - picture.width / 2), half(y - picture.height / 2));
    }
    flying.length = left;
    return carry(ctx, dt, fx.H, loose) || left > 0;
  });
}

/* ---- the time is up ---- */

const STROKES = [0, 0.27, 0.54, 0.81]; // when the bell is struck (seconds)
const RUNG = 2.1;

/** The way around the edges of the screen, clockwise: where one is after `s` pixels, `d` pixels inside of it. */
function rimOf(W, H) {
  const r = Math.min(W, H) * 0.16;
  const [w, h, arc] = [W - 2 * r, H - 2 * r, (Math.PI * r) / 2];
  const long = 2 * (w + h) + 4 * arc;
  const legs = [
    [w, r, 0, 1, 0],
    [arc, W - r, r, -TAU / 4],
    [h, W, r, 0, 1],
    [arc, W - r, H - r, 0],
    [w, W - r, H, -1, 0],
    [arc, r, H - r, TAU / 4],
    [h, 0, H - r, 0, -1],
    [arc, r, r, TAU / 2],
  ];
  const at = (s, d) => {
    s = ((s % long) + long) % long;
    for (const [size, x, y, dx, dy] of legs) {
      if (s > size) {
        s -= size;
        continue;
      }
      if (dy !== undefined) return [x + dx * s - dy * d, y + dy * s + dx * d];
      const a = dx + s / r;
      return [x + Math.cos(a) * (r - d), y + Math.sin(a) * (r - d)];
    }
    return [0, 0];
  };
  return { long, at };
}

function lastBell(fx, pace) {
  fx.wake();
  const { W, H } = fx;
  const { long, at } = rimOf(W, H);
  const { petals } = inTheAir();
  const deep = Math.min(W, H) * 0.11;
  const n = Math.round(clamp(long / 6.5, 110, 240));
  // whatever the season, it is the leaves of last autumn that the wind has found
  const chase = many(n, (i) => ({
    sides: one(i % 5 ? FALLEN : petals),
    s: (i / n) * long,
    v: between(210, 420),
    d: deep * Math.random() ** 1.7,
    phase: Math.random() * TAU,
    beat: between(7, 13),
    late: between(0, 0.4),
    until: between(1.7, 2.4),
  }));
  // the scores at the lower edge, and at the TV's upper one the clock, which says what has happened
  const signs = [...allScores(), ".qn-beat"];
  let t = 0;
  fx.add((ctx, dt) => {
    dt *= pace();
    t += dt;
    behind(signs, ctx, fx, () => {
      for (const o of chase) {
        // it comes in over the edge, and is blown out over it again
        const inside = smooth(o.late, o.late + 0.35, t) - smooth(o.until, o.until + 0.35, t);
        if (inside <= 0) continue;
        o.s += o.v * (1.25 - 0.35 * t) * dt;
        o.phase += o.beat * dt;
        const [x, y] = at(o.s, (o.d + 3) * inside - 9 * (1 - inside) + Math.sin(o.phase * 0.7) * 3);
        const picture = o.sides[Math.floor(o.phase) % o.sides.length];
        ctx.drawImage(picture, half(x - picture.width / 2), half(y - picture.height / 2));
      }
    });
    return t < 2.8;
  });
  for (const side of W < 240 ? [1] : [-1, 1]) ring(fx, W / 2 + side * W * 0.42, side, pace);
}

/** A bell comes down on a rope and rings, stroke by stroke. */
function ring(fx, x, side, pace) {
  let t = 0;
  let struck = 0;
  fx.add((ctx, dt) => {
    t += dt * pace();
    const down = spring(t + 0.06, 14, 8) - smooth(RUNG, RUNG + 0.35, t);
    const y = 13 * down - 20 * (1 - down);
    const calm = Math.exp(-2.4 * Math.max(0, t - STROKES.at(-1)));
    const swing = Math.sin((t / STROKES[1]) * Math.PI + (side > 0 ? 0 : Math.PI)) * calm;
    const picture = thing(swing > 0.35 ? "bellRight" : swing < -0.35 ? "bellLeft" : "bell");
    ctx.fillStyle = "#7f552a";
    ctx.fillRect(half(x) - 1, 0, 2, Math.max(0, y + 2));
    ctx.fillStyle = "#d8a95d";
    for (let k = 0; k < y; k += 3) ctx.fillRect(half(x) - 1, k, 1, 1);
    ctx.drawImage(picture, half(x - picture.width / 2), half(y));
    if (t >= STROKES[struck]) {
      struck++;
      for (let i = 0; i < 6; i++) fx.spark(x, y + 12, Math.PI * between(-0.1, 1.1), between(40, 110), GOLD, { life: between(0.3, 0.6), g: 120 }); // prettier-ignore
    }
    return t < RUNG + 0.4;
  });
}

/* ---- a round's plant ---- */

function crumbs(fx, late, n) {
  fx.later(late, () => {
    const at = fx.find(".qn-plant");
    if (!at) return;
    for (let i = 0; i < n; i++)
      fx.spark(at.x + between(-0.05, 0.05) * at.w, at.y + at.h * 0.3, -Math.PI * between(0.12, 0.88), between(60, 150), WET_SOIL, { look: crumb, g: 330, drag: 0.5, life: between(0.5, 0.9) }); // prettier-ignore
  });
}

/** Where the bud is when it pops. */
function budOf(fx) {
  const at = fx.find(".qn-plant");
  return at && { x: at.x, y: at.y - at.h * 0.04 };
}

/** The bud pops: petals and pollen fly far beyond the plant, and then the wind of the new season takes them. */
function pop(fx) {
  const bud = budOf(fx);
  if (!bud) return;
  const { x, y } = bud;
  const { petals, leaves } = inTheAir();
  const reach = fx.H * 0.9;
  const throws = (names, n, speed, more) =>
    many(n, () => light(one(names), x + between(-6, 6), y, -TAU / 4 + between(-1.7, 1.7), reach * between(...speed), { drag: 2.8, life: between(1.7, 3.1), ...more })); // prettier-ignore
  toss(
    fx,
    [
      ...throws(petals, 30, [0.5, 2.3]),
      ...throws(leaves, 8, [0.4, 1.5]),
      ...throws(["blossom"], 7, [0.5, 1.6], { fall: 44, beat: 3 }),
    ],
    (age) => fx.W * 0.42 * smooth(0.25, 0.5, age) * (1 - smooth(0.8, 1.6, age)),
  );
  for (let i = 0; i < 26; i++)
    fx.spark(x, y, Math.random() * TAU, fx.H * between(0.15, 0.8), POLLEN, {
      life: between(0.4, 1.1),
      g: 40,
      drag: 2.6,
    });
  for (const dir of [-1, 1]) flutter(fx, x, y, dir, 0.12);
}

/** It pops like corn in a pan, and that is what jumps out with it. */
function popcorn(fx) {
  const bud = budOf(fx);
  if (!bud) return;
  toss(
    fx,
    many(16, (i) => heavy(oneOf(sides("popcorn")), bud.x, bud.y, (i % 2 ? 1 : -1) * between(20, 170), -between(110, 260), { age: -i * 0.03, spin: between(-9, 9) })), // prettier-ignore
  );
}

/* ---- the big moments ---- */

/** Handfuls of petals, blossoms and straw, thrown up from both lower corners. */
function handfuls(fx, n, late = 0) {
  fx.wake();
  const { W, H } = fx;
  const { petals, leaves } = inTheAir();
  toss(
    fx,
    many(Math.round(n * clamp(W / 480, 0.55, 1)), (i) => {
      const left = i % 2 === 0;
      const angle = left ? between(-1.42, -0.72) : Math.PI - between(-1.42, -0.72);
      const names = [["straw"], ["blossom"], leaves, petals, petals][i % 5];
      return light(one(names), left ? -2 : W + 2, H * 0.94, angle, H * between(0.9, 2.1), {
        age: -late - between(0, 0.3),
        drag: 1.7,
        fall: between(26, 46),
        life: between(2.4, 3.8),
      });
    }),
  );
}

/** A swallow with its middle at x/y; `i` = which one, so that they don't all beat their wings at once. */
function drawSwallow(ctx, t, x, y, left, i = 0) {
  const glides = Math.sin(t * 2.1 + i * 2) > 0.45;
  const picture = swallow(glides ? 1 : Math.floor(t * 16 + i));
  ctx.save();
  ctx.translate(half(x), half(y));
  if (left) ctx.scale(-1, 1);
  ctx.drawImage(picture, -picture.width / 2, -picture.height / 2);
  ctx.restore();
}

/** Three swallows swoop up from below, all across the picture. */
function swoop(fx) {
  fx.wake();
  const { W, H } = fx;
  const dir = oneOf([-1, 1]);
  let t = 0;
  fx.add((ctx, dt) => {
    t += dt;
    for (let i = 0; i < 3; i++) {
      const f = (t - i * 0.13) / 1.5;
      if (f < 0 || f > 1) continue;
      const x = W / 2 + dir * W * (f - 0.5) * 1.15;
      const y = H * (0.95 - Math.sin(f * Math.PI * 0.62) * 0.86) + i * 9;
      drawSwallow(ctx, t, x, y, dir < 0, i);
    }
    return t < 1.9;
  });
  handfuls(fx, 16);
}

/** Two swallows carry a string of pennants across the sky. */
function parade(fx) {
  const { W, H } = fx;
  const long = clamp(W * 0.46, 110, 260);
  const flags = Math.floor(long / 13);
  const lasts = (W + long + 60) / Math.max(130, W * 0.36);
  let t = 0;
  fx.add((ctx, dt) => {
    t += dt;
    const head = -20 + (t / lasts) * (W + long + 60);
    const wave = (x) => Math.sin(t * 4.4 - x * 0.055) * 3 + Math.sin(t * 1.7 - x * 0.02) * 3;
    const at = (f) => [head - long * (1 - f), H * 0.13 + wave(head - long * (1 - f)) + 88 * f * (1 - f)];
    ctx.fillStyle = "#7a4311";
    for (let i = 0; i <= long; i++) {
      const [x, y] = at(i / long);
      ctx.fillRect(half(x), half(y), 1, 1);
    }
    for (let i = 0; i < flags; i++) {
      const [x, y] = at((i + 0.7) / (flags + 0.4));
      ctx.drawImage(pennant(i), half(x - 4.5), half(y));
    }
    for (let i = 0; i < 2; i++) {
      const [x, y] = at(i);
      drawSwallow(ctx, t, x + 6, y, false, i);
    }
    return t < lasts;
  });
}

/** A balloon rises beside the podium, with somebody in the basket. */
function rise(fx, i, late) {
  const { W, H } = fx;
  const side = i % 2 ? 1 : -1;
  const x = W / 2 + side * (W / 2 - 29); // close to the edge, or it would hide the podium
  let t = -late;
  let scores = null; // of those who stand in the list beside it
  fx.add((ctx, dt) => {
    t += dt;
    if (t < 0) return true;
    const picture = balloon(i);
    const y = H + 4 - 42 * t - 4 * t * t;
    scores ??= allScores();
    behind(scores, ctx, fx, () => {
      ctx.drawImage(picture, half(x - picture.width / 2 + Math.sin(t * 0.9 + i) * 5), half(y));
    });
    return y > -picture.height;
  });
}

function festival(fx) {
  handfuls(fx, 60);
  handfuls(fx, 44, 0.75);
  fx.later(500, () => parade(fx));
  rise(fx, 0, 1);
  if (fx.W > 240) rise(fx, 1, 2.2);
}

/** A breath of wind takes a few petals across while the question changes. */
function breeze(fx) {
  fx.wake();
  const { W, H } = fx;
  const { petals } = inTheAir();
  toss(
    fx,
    many(7, () => light(one(petals), between(-0.1, 0.15) * W, between(0.12, 0.85) * H, between(-0.3, 0.1), W * 0.9, { drag: 0.7, fall: 14, beat: 9, life: between(0.9, 1.3) })), // prettier-ignore
  );
}

/* ---- on a phone: points, a better place ---- */

function coin(fx) {
  const at = fx.find(".qn-float-up");
  if (!at) return;
  const high = clamp(at.y - 6, 10, 34); // it is at the very top of the page
  toss(
    fx,
    many(7, (i) => heavy(oneOf(sides("seed")), at.x, at.y, (i - 3) * 19 + between(-6, 6), -Math.sqrt(2 * 400 * high * between(0.5, 1)), { g: 400, life: 1.2 })), // prettier-ignore
  );
}

function levelUp(fx) {
  scatter(fx, ".qn-float-up", 14, ["blossom", ...inTheAir().petals], [50, 115]);
  const at = fx.find(".qn-float-up");
  if (at) for (const dir of [-1, 1]) flutter(fx, at.x, at.y, dir);
}

/** Three of the smallest leaves there are jump out from under a finger. */
function tap(x, y, fx) {
  const leaf = sides(inTheAir().tiny);
  toss(
    fx,
    many(3, (i) => light(leaf, x, y, -TAU / 4 + (i - 1) * 0.85 + between(-0.2, 0.2), between(75, 110), { fall: 90, drag: 4, beat: 10, life: between(0.42, 0.6) })), // prettier-ignore
  );
}

/** The big pictures take some milliseconds each. They are painted before anybody needs them, one at a time. */
function paintAhead() {
  const jobs = [
    ...["sulks", "squeezes", "smiles"].map((mood) => () => cloud(mood)),
    ...["hangs", "left", "right", "winks"].map((pose) => () => strawman(pose)),
    ...[0, 1].map((i) => () => balloon(i)),
  ];
  let timer = setTimeout(function next() {
    jobs.shift()();
    if (jobs.length) timer = setTimeout(next, 150);
  }, 2500);
  return () => clearTimeout(timer);
}

/** Play the farm's effects into a canvas that covers the screen; returns the stop. */
export function startFarmFx(canvas) {
  // Only one big thing at a time: as soon as the next one begins, the last one hurries to come to an end.
  let act = 0;
  const pace = () => {
    const mine = ++act;
    return () => (mine === act ? 1 : 3);
  };
  let reaped = -Infinity; // when the last harvest was brought in
  let missed = 0; // when somebody was wrong
  let scorers = 0; // how many have scored just now
  const effects = {
    points({ id, delta }, fx) {
      scorers++;
      fx.later(900, () => scorers--);
      flyPoints({ id, delta }, fx, GOLD, {
        aim: bedOf,
        leave: seedbed,
        count: (n) => Math.min(n, Math.ceil(64 / scorers)), // the more people, the fewer seeds for each
        look: drawSeed,
        land: () => flower(fx, scoreOf(id)),
      });
    },
    lost({ id }, fx) {
      missed = 0;
      fx.later(60, () => robbery(fx, scoreOf(id)));
    },
    reveal: (_, fx) => fx.later(90, () => scatter(fx, ANSWER, 26, inTheAir().petals)),
    correct(_, fx) {
      // (when the host rewards several players by hand, one after the other, that is still one harvest)
      if (performance.now() - reaped < 1400) return;
      reaped = performance.now();
      pace();
      fx.later(90, () => harvest(fx));
    },
    wrong(_, fx) {
      const at = (missed = performance.now());
      // (points that are lost come right after it, and then the crow has something else to do)
      fx.later(110, () => missed === at && mishap(fx, pace()));
    },
    timeup: (_, fx) => lastBell(fx, pace()),
    buzz(_, fx) {
      fx.later(20, () => whirl(fx, ".qn-radish"));
      fx.later(60, () => whirl(fx, ".qn-first")); // host and TV have no buzzer: there a name comes up
    },
    first: (_, fx) => fx.later(90, () => whirl(fx, ".qn-rosette")),
    sow(_, fx) {
      crumbs(fx, 0, 8); // the seed has landed …
      crumbs(fx, 700, 16); // … and here comes the plant
    },
    bloom(_, fx) {
      pop(fx);
      popcorn(fx);
    },
    advance: (_, fx) => breeze(fx),
    fanfare: (_, fx) => swoop(fx),
    win: (_, fx) => festival(fx),
    sparkle: (_, fx) => fx.later(CROWNED, () => scatter(fx, ".qn-crown", 14, inTheAir().petals)),
    coin: (_, fx) => fx.later(90, () => coin(fx)),
    levelup: (_, fx) => fx.later(90, () => levelUp(fx)),
  };
  const stop = startFx(canvas, {
    sources: SOURCES,
    tap,
    react: (kind, detail, fx) => effects[kind]?.(detail, fx),
  });
  const forget = wantsStill() ? null : paintAhead();
  return () => {
    stop();
    forget?.();
  };
}
