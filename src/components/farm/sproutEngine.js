/* ====================================================================
   SPROUT ENGINE — the full stop after the app's name has sprouted
   --------------------------------------------------------------------
   Framework-free. A seedling with two leaves, and a ladybird that walks up
   and down on them; at night it is a firefly. The leaves are springy: they
   bend under its weight, and swing when it takes off or lands. It lives
   from one little plan to the next (`days`), so no two visits are alike.
   ==================================================================== */

import { between, box, clamp, oneOf, smooth } from "../scene/pixelTools.js";
import { LAMP_AT, beetle } from "./beetleArt.js";
import { LAMP, LEAF, SOIL } from "./palette.js";
import { moonlit } from "./stencil.js";

/** Size of the picture, in art pixels. */
export const W = 32;
export const H = 30;

const X = 15; // the stalk …
const JOINT = H - 10; // … and where the leaves begin on it
const THICK = [2, 3, 4, 5, 6, 6, 6, 6, 5, 4, 3, 1]; // a leaf, from the stalk to its tip
const LONG = THICK.length - 1;
const TIP = LONG - 2; // nobody sits any farther out
const MOUND = ["  ooo  ", " oabbo ", "oabbcco"];

const byNight = (tones) => moonlit({ px: tones }).px;
const TONES = [
  { leaf: LEAF, soil: SOIL },
  { leaf: byNight(LEAF), soil: byNight(SOIL) },
];

/* ---- the leaves ---- */

/** The upper edge of a leaf that nobody sits on, `d` pixels away from the stalk. Below 0 = higher than the joint. */
const rests = (d) => -5.4 * Math.sin((d / LONG) * 1.8);
/** … and how much lower it is there when it is bent: the tip is softer than the rest. */
const hangs = (d, bend) => (bend * d * d) / LONG;

const SPRING = 170;
const DAMPING = 3.2;

/** One leaf, column by column. The light comes from the left, so the left one has more of it. */
function drawLeaf(ctx, side, bend, x, [light, bright, green, dark, line]) {
  const top = side < 0 ? light : bright;
  THICK.forEach((thick, d) => {
    const px = side < 0 ? x - d - 1 : x + d + 1;
    const y = Math.round(JOINT + rests(d) + hangs(d, bend));
    const rows = [[], [bright], [top, bright], [top, dark, green], [top, bright, dark, green]][Math.max(0, thick - 2)];
    box(ctx, px, y, 1, thick, line);
    if (d > 2) box(ctx, px, y, 1, 1, dark);
    rows.forEach((tone, i) => box(ctx, px, y + 1 + i, 1, 1, tone));
  });
}

/* ---- all of it ---- */

/**
 * The seedling and whoever lives on it.
 * @returns {{draw: (ctx: CanvasRenderingContext2D, t: number, dt: number, night: boolean) => void, shoo: () => void}}
 *   `draw` paints a picture of W x H pixels, `shoo` makes the beetle fly off.
 */
export function createSprout() {
  // where it is on the leaves (below 0 = on the left one), which way it looks, which picture that is, and where in the air
  const bug = { at: 6, dir: 1, pose: "walk", i: 0, air: null };
  const leaves = [-1, 1].map((side) => ({ side, bend: 0, v: 0 }));
  const leafAt = (at) => leaves[at < 0 ? 0 : 1];
  const height = (at) => rests(Math.abs(at)) + hangs(Math.abs(at), leafAt(at).bend);
  let startled = false;

  function* rest(seconds) {
    for (let s = 0; s < seconds && !startled; ) s += yield;
  }
  function* walk(to) {
    bug.dir = Math.sign(to - bug.at) || 1;
    for (let way = 0; (to - bug.at) * bug.dir > 0.1 && !startled; ) {
      const step = 4.4 * (yield);
      way += step;
      bug.at += step * bug.dir;
      bug.i = Math.floor(way * 1.2) & 1;
    }
  }
  function* spread(seconds) {
    bug.pose = "open";
    for (let s = 0; s < seconds; ) s += yield;
    bug.pose = "walk";
  }
  function* fly(to) {
    yield* spread(0.35);
    const from = { x: X + bug.at, y: JOINT + height(bug.at) };
    const goal = { x: X + to, y: JOINT + rests(Math.abs(to)) };
    const high = between(8, 13);
    const wide = oneOf([-1, 1]) * between(5, 8);
    const takes = between(2, 2.7);
    leafAt(bug.at).v += 3; // it pushes itself off
    let before = from.x;
    for (let s = 0, u = 0; u < 1; u = s / takes) {
      const x = from.x + (goal.x - from.x) * smooth(0, 1, u) + Math.sin(u * Math.PI * 2) * wide;
      const y = from.y + (goal.y - from.y) * u - Math.sin(u * Math.PI) ** 0.8 * high - Math.sin(u * Math.PI * 5) * 1.2;
      bug.air = { x: clamp(x, 6, W - 6), y: Math.max(8, y) };
      if (Math.abs(x - before) > 0.05) bug.dir = Math.sign(x - before);
      before = x;
      bug.i = Math.floor(s * 16) & 1;
      s += yield;
    }
    bug.air = null;
    bug.at = to;
    bug.i = 0;
    startled = false;
    leafAt(to).v += 5;
    yield* spread(0.25);
  }
  function* days() {
    for (;;) {
      const side = oneOf([-1, 1]);
      yield* rest(between(0.6, 1.8));
      yield* walk(side * between(4, TIP));
      yield* rest(between(0.5, 1.4));
      if (!startled && Math.random() < 0.4) continue;
      yield* walk(side * TIP); // a beetle climbs as far as it gets before it takes off
      yield* rest(0.5);
      yield* fly(-side * between(3, 8));
    }
  }
  const life = days();
  life.next();

  function drawBug(ctx, t, lean, night) {
    const { at, dir, air } = bug;
    const uphill = (height(at - dir * 2) - height(at + dir * 2)) / 4;
    const pose = air ? "fly" : bug.pose === "open" ? "open" : uphill > 0.3 ? "climb" : uphill < -0.3 ? "dive" : "walk";
    const sub = ctx.getTransform().a;
    const x = Math.round((air ? air.x : X + at + 0.5 + lean) * sub) / sub;
    const y = air
      ? Math.round(air.y * sub) / sub
      : Math.round(JOINT + height(at)) + (pose === "walk" || pose === "open" ? 1 : 2);
    const glow = Math.sin(t * 1.6);
    const lamp = night ? (glow > 0.2 ? 2 : glow > -0.3 ? 1 : 0) : -1;
    if (lamp > 0) shine(ctx, Math.round(x + dir * LAMP_AT[pose][0]), Math.round(y + LAMP_AT[pose][1]), lamp);
    const picture = beetle(pose, pose === "open" ? 0 : bug.i, lamp);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.drawImage(picture, -5, -picture.height);
    ctx.restore();
  }

  return {
    shoo() {
      startled = !bug.air;
    },
    draw(ctx, t, dt, night) {
      const { leaf, soil } = TONES[night ? 1 : 0];
      if (dt) life.next(dt);
      const weight = bug.air ? 0 : (0.42 * Math.abs(bug.at)) / LONG;
      const wind = Math.sin(t * 1.1) * 0.05 + Math.sin(t * 2.7) * 0.03;
      for (const o of leaves) {
        const load = o === leafAt(bug.at) ? weight : 0;
        if (!dt) o.bend = load;
        o.v += (SPRING * (load + wind * o.side - o.bend) - DAMPING * o.v) * dt;
        o.bend += o.v * dt;
      }

      // the stalk gives way a little to whoever sits on one side of it
      const lean = Math.round((leaves[1].bend - leaves[0].bend) * 1.8);
      for (let y = JOINT + 1; y < H - 2; y++) {
        const x = X + (y < JOINT + 4 ? lean : 0);
        box(ctx, x - 1, y, 3, 1, leaf[4]);
        box(ctx, x, y, 1, 1, leaf[1]);
      }
      const earth = { o: soil[3], a: soil[0], b: soil[1], c: soil[2] };
      MOUND.forEach((row, j) => [...row].forEach((c, i) => earth[c] && box(ctx, X - 3 + i, H - 3 + j, 1, 1, earth[c])));
      for (const o of leaves) drawLeaf(ctx, o.side, o.bend, X + lean, leaf);
      box(ctx, X + lean, JOINT, 1, 2, leaf[2]);
      drawBug(ctx, t, lean, night);
    },
  };
}

/** What a firefly's lamp does to the leaves and to the air around it. */
function shine(ctx, x, y, lamp) {
  ctx.fillStyle = LAMP[2];
  for (const [r, alpha] of [
    [6, 0.13],
    [4, 0.2],
    [2, 0.3],
  ].slice(2 - lamp)) {
    // prettier-ignore
    ctx.globalAlpha = alpha;
    for (let j = -r; j <= r; j++) {
      const w = Math.round(Math.sqrt(r * r + r * 0.7 - j * j));
      ctx.fillRect(x - w, y + j, w * 2 + 1, 1);
    }
  }
  ctx.globalAlpha = 1;
}
