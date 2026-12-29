/* ====================================================================
   FARM FEAST — the harvest festival when somebody has won
   --------------------------------------------------------------------
   Framework-free. Garlands with paper lanterns are pulled up between tree,
   house and barn, and out of the beds comes the best of all eight seasons
   (plantFeast in farmCrops.js), in a wave from the middle outwards.

   `layFeast` paints all of it in small portions, `openFeast` begins. From
   then on it is in `valley.feast`: farmLife.js draws the garlands, farmCrops.js
   what stands in the beds, and farmScene.js knows when it is over.
   ==================================================================== */

import { clamp, makeCanvas } from "../scene/pixelTools.js";
import { bends, halo } from "./farmBits.js";
import { M, outline, print, print2canvas, sheet } from "./farmBrush.js";
import { newGarden, plantFeast, sow } from "./farmCrops.js";
import { gustOf, isSeen } from "./farmWind.js";

const PENNANT = ["abbbbbc", "abbbbbc", " abbbc ", " abbbc ", "  bbc  ", "  bbc  ", "   c   "];
const LANTERN = [
  "  kkk  ",
  " abbbc ",
  "rrrrrrR",
  "aabbbbc",
  "rrrrrrR",
  "aabbbbc",
  "rrrrrrR",
  " abbbc ",
  "  kkk  ",
  "   t   ",
  "   t   ",
];
/** Their colours, one after the other. */
const PENNANTS = [M.red, M.yellow, M.blue, M.cloth, M.green, M.orange, M.violet];
const LANTERNS = [M.yellow, M.red, M.orange, M.pink];
/** Every so many pennants there is a lantern instead, and that is how far apart they hang. */
const EVERY = 5;
const APART = 9;
/** How long it takes to pull a garland up (seconds). */
const HOIST = 0.9;

/** What hangs on a garland, with its pictures in the wind: it hangs from its upper end. */
function hanging(rows, key, colours, light) {
  const s = sheet(rows[0].length + 2, rows.length + 2);
  print(s, rows, 1, 1, key);
  outline(s);
  return bends(print2canvas(s, colours, { glow: new Float32Array(s.px.length).fill(light) }), [-1.2, 0, 1.2, 3], false);
}
const pennant = (m, { colours, night }) => hanging(PENNANT, { a: m, b: m + 1, c: m + 2 }, colours, night ? 0.35 : 0); // the next lantern isn't far
const lantern = (m, { colours, night }) =>
  hanging(
    LANTERN,
    { a: m, b: m + 1, c: m + 2, r: m + 2, R: m + 3, k: M.wood + 3, t: M.red + 1 },
    colours,
    night ? 1 : 0,
  );

/** Where the garlands are tied: from, to, how far they sag, and when they are pulled up. */
function strings({ wide, house, barn, tree, k }) {
  const { x, y } = barn.door;
  const beam = { from: [x - 15 * k, y - 41 * k], to: [x + 58 * k, y - 41 * k], sag: 8 * k, late: 0.5 };
  const [chimney, , , ridge] = [house.chimneys[0], ...house.roof.slice(1)];
  const { crown } = tree;
  // on a phone the yard is so narrow that there is only room for one above it
  if (!wide) return [{ from: [chimney[0] + 4 * k, chimney[1] + 9 * k], to: barn.perches[0], sag: 9, late: 0 }, beam];
  return [
    { from: ridge, to: barn.perches[2], sag: 13 * k, late: 0 },
    beam,
    // right across the tree
    {
      from: [crown.x - crown.rx * 0.9, crown.y + crown.ry * 0.02],
      to: [chimney[0] - 4 * k, chimney[1] + 6 * k],
      sag: 11 * k,
      late: 0.3,
    },
  ];
}

/** One garland: its rope as a picture, and where on it something hangs. */
function garland({ from, to, sag, late }, pennants, lanterns, color) {
  const [x0, y0] = from.map(Math.round);
  const [wide, down] = [Math.round(to[0]) - x0, Math.round(to[1]) - y0];
  const drop = (f) => down * f + sag * 4 * f * (1 - f);
  const top = Math.min(0, down);
  const rope = makeCanvas(wide + 1, Math.ceil(Math.abs(down) + sag) + 2);
  const ctx = rope.getContext("2d");
  ctx.fillStyle = color;
  for (let x = 0; x <= wide; x++) ctx.fillRect(x, Math.round(drop(x / wide) - top), 1, 1);
  const n = Math.max(1, Math.floor(wide / APART));
  const hangs = Array.from({ length: n }, (_, i) => {
    const f = (i + 0.5) / n;
    const shines = i % EVERY === (n < EVERY ? n >> 1 : 2);
    const kinds = shines ? lanterns : pennants;
    return {
      f,
      x: Math.round(x0 + f * wide),
      y: Math.round(y0 + drop(f)),
      sway: kinds[(shines ? Math.floor(i / EVERY) : i) % kinds.length],
      shines,
    };
  });
  return { rope, left: x0, top: y0 + top, hangs, late };
}

/**
 * Get everything ready.
 * @param {object} v The finished valley (farmPainter.js).
 * @param {object} feast An empty object: everything goes in there.
 * @yields after every few pictures
 */
export function* layFeast(v, feast) {
  const { colours, night, k, margin } = v;
  const pennants = [];
  for (const m of PENNANTS) {
    pennants.push(pennant(m, v));
    yield;
  }
  const lanterns = [];
  for (const m of LANTERNS) {
    lanterns.push(lantern(m, v));
    yield;
  }
  const rope = `rgb(${colours.own[M.wood + 4].map(Math.round).join()})`;
  feast.garlands = strings(v).map((one) => garland(one, pennants, lanterns, rope));
  feast.glow = night ? halo(Math.round(21 * k)) : null;
  yield;
  Object.assign(feast, { margin, crates: [] }, yield* plantFeast(v));
}

/**
 * The feast begins.
 * @param {object} v The valley. @param {object} feast From layFeast(). @param {import("./farmLife.js").Now} now
 * @param {boolean} [before] It has begun long ago: nothing has to be pulled up or to come out of the ground any more.
 */
export function openFeast(v, feast, now, before = false) {
  const { W } = v;
  const { t } = now;
  v.feast = feast;
  feast.since = before ? -Infinity : t;
  const outAt = (x) => t + 0.3 + (Math.abs(x - W / 2) / W) * 2.2;
  sow(feast, newGarden("home", t, before ? undefined : outAt), now);
}

/** The garlands, as far as they have been pulled up. */
export function drawGarlands(ctx, v, now, ox, oy) {
  const { t } = now;
  const { garlands, glow, since } = v.feast;
  for (const { rope, left, top, hangs, late } of garlands) {
    const { width, height } = rope;
    const up = clamp((t - since - late) / HOIST, 0, 1);
    const wide = Math.round(width * up);
    if (!wide || !isSeen(now, left + ox, width)) continue;
    ctx.drawImage(rope, 0, 0, wide, height, left + ox, top + oy, wide, height);
    for (const { f, x, y, sway, shines } of hangs) {
      if (f > up) break;
      const wind = Math.sin(t * (shines ? 1.4 : 2.3) - x * 0.07) * 1.1 + gustOf(now, x - v.margin) * 2;
      const picture = sway[clamp(Math.round(wind) + 1, 0, sway.length - 1)];
      ctx.drawImage(picture, x - (picture.width >> 1) + ox, y + oy);
      if (!shines || !glow) continue;
      ctx.globalAlpha = 0.86 + 0.14 * Math.sin(t * 3.1 + x) * Math.sin(t * 1.7 + x * 2);
      ctx.drawImage(glow, x - (glow.width >> 1) + ox, y + 6 - (glow.height >> 1) + oy);
      ctx.globalAlpha = 1;
    }
  }
}
