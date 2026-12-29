/* ====================================================================
   PLOT PAINTER — a plot of the board: planted, harvested, just pulled up
   --------------------------------------------------------------------
   Framework-free. Puts the parts of plotArt.js together, following the plan
   of plotPlan.js. What moves (the plants in a gust, the sign that tips over)
   gets a picture of its own; PlotTile.jsx turns them into data URIs once,
   and from then on the stylesheet does all the moving.
   ==================================================================== */

import { box, clamp, seeded } from "../scene/pixelTools.js";
import { animal } from "./animals.js";
import { crop } from "./crops.js";
import { SOIL, WET_SOIL } from "./palette.js";
import * as art from "./plotArt.js";
import { COLUMNS, EDGE, floorOf, growth, planPlot, PRIZE, TOWER } from "./plotPlan.js";

/**
 * @typedef {object} Plot
 * @property {number} w In art pixels.
 * @property {number} h
 * @property {number} ci Column.
 * @property {number} qi Row.
 * @property {number} rows How many rows there are.
 * @property {number} number Height of the number on the sign.
 * @property {number} digits
 * @property {number} gap How far it is to the next plot.
 * @property {boolean} night
 * @property {string} season
 *
 * @typedef {{picture: HTMLCanvasElement, x: number, y: number}} Part x/y = upper left corner, seen from that of the plot.
 */

/** How far the plants lean in the pictures of a gust, side by side on one strip. */
export const LEANS = [0, 1, 2, -1];
/** What the pictures of the plants have around the plot itself. */
export const AROUND = { side: 4, over: 10 };

const sizeOf = ({ width: w, height: h }) => ({ w, h });
const seedOf = ({ ci, qi }) => ci * 31 + qi * 7 + 3;

/** What grows here, and where: `paint(night, plant)` gives the picture of one of the plants in the plan. */
function cropOf(plot) {
  const key = COLUMNS[plot.ci % COLUMNS.length];
  const level = growth(plot.qi, plot.rows);
  const stage = Math.min(4, level + 1);
  const snow = plot.season === "winter";
  const paint = (night, { prize, y } = {}) =>
    prize ? art.giant(key, { night, snow, most: y + TOWER }) : crop(key, stage, { night, snow });
  const prize = level === PRIZE ? sizeOf(paint(false, { prize: true, y: floorOf(plot.h) })) : null;
  const plan = planPlot({ ...plot, level, seed: seedOf(plot), plant: sizeOf(paint(false)), prize });
  return { key, level, paint, plan };
}

/** A plant with its foot at x/y, its top pushed to the side by the wind. */
function leaning(ctx, picture, x, y, lean) {
  const { width: w, height: h } = picture;
  const [left, top] = [x - Math.floor(w / 2), y - h];
  const push = (j) => Math.round(lean * ((h - j) / h) ** 1.3 * Math.min(1, h / 18));
  for (let j = 0, from = 0; j <= h; j++) {
    if (j < h && push(j) === push(from)) continue;
    ctx.drawImage(picture, 0, from, w, j - from, left + push(from), top + from, w, j - from);
    from = j;
  }
}

/** Every other plot has a lantern. */
const hasLamp = (ci, qi) => (ci + qi) % 2 === 0;

/** The lantern of this plot and those of the plots around it, whose light falls over the edge: no seams. */
function lampsOf({ w, h, gap, ci, qi }, { lamp }) {
  const r = Math.max(52, w * 0.92);
  const lamps = [0, -1, 1].flatMap((i) =>
    [0, -1, 1]
      .filter((j) => hasLamp(ci + i, qi + j))
      .map((j) => ({ x: lamp.x + i * (w + gap), y: lamp.y + j * (h + gap), r })),
  );
  return (dx, dy) => lamps.map(({ x, y }) => ({ x: x + dx, y: y + dy, r }));
}

/** The grass that a plot paints around itself reaches a little farther than the middle of the gap. */
const lawnOf = (gap) => Math.ceil(gap / 2) + 2;

/**
 * A plot that nobody has harvested yet.
 * @param {Plot} plot
 * @returns {{plan: object, ground: Part, back: Part|null, front: Part|null, sign: Part, lamp: Part|null, prize: Part|null}}
 */
export function paintPlot(plot) {
  const { w, h, gap, night, season } = plot;
  const { key, level, paint, plan } = cropOf(plot);
  const { sign } = plan;
  const lamps = lampsOf(plot, plan);
  const seed = seedOf(plot);
  const m = lawnOf(gap);

  const ground = art.lamplit(w + m * 2, h + m * 2, night, lamps(m, m), (ctx, dark) => {
    ctx.translate(m, m);
    art.paintBed(ctx, w, h, { seed, lawn: m, wet: true, night: dark, season, ridges: plan.rows.map((y) => y + 1) });
    // everybody's shadow, a little to the right
    ctx.globalAlpha = 0.5;
    const shade = art.toned(WET_SOIL[3], dark);
    for (const plant of [...plan.back, ...plan.front]) {
      const { x, y } = plant;
      const wide = paint(false, plant).width;
      box(ctx, x - wide / 2 + 1, y - 1, wide + 1, 1, shade);
      box(ctx, x - wide / 2 + 2, y, wide - 1, 1, shade);
    }
    box(ctx, sign.x + sign.w, sign.y + 2, 1, sign.h - 1, shade);
    box(ctx, sign.x + 2, sign.y + sign.h, sign.w - 1, 1, shade);
  });

  const [pw, ph] = [w + AROUND.side * 2, h + AROUND.over];
  const row = (plants, ...others) => {
    if (!plants.length && !others.some(Boolean)) return null;
    const strip = art.paper(pw * LEANS.length, ph);
    LEANS.forEach((lean, i) => {
      const picture = art.lamplit(pw, ph, night, lamps(AROUND.side, AROUND.over), (ctx, dark) => {
        ctx.translate(AROUND.side, AROUND.over);
        for (const plant of plants) leaning(ctx, paint(dark, plant), plant.x, plant.y, lean);
        for (const other of others) other?.(ctx, dark, lean);
      });
      strip.getContext("2d").drawImage(picture, i * pw, 0);
    });
    return { picture: strip, x: -AROUND.side, y: -AROUND.over };
  };
  const shining = night && hasLamp(plot.ci, plot.qi);
  const light = art.lantern(night);
  const label = (ctx, dark) => {
    const p = art.packet(key, dark);
    const x = Math.min(w - EDGE.side - 1, shining ? plan.lamp.x - 5 : w) - p.width;
    // beside the sign, or right behind it if there is no room
    const foot = sign.x + sign.w > x + 5 ? sign.y + 3 : plan.rows[0] + 1;
    ctx.drawImage(p, x, foot - p.height);
  };

  return {
    plan,
    ground: { picture: ground, x: -m, y: -m },
    back: row(plan.back),
    front: row(plan.front, level ? null : label, guestOf(plot, plan, paint(false).height)),
    sign: {
      picture: art.lamplit(sign.w, sign.h + art.STAKE, night, null, (ctx, dark) =>
        art.paintSign(ctx, sign.w, sign.h, { night: dark, snow: season === "winter" }),
      ),
      x: sign.x,
      y: sign.y,
    },
    lamp: shining ? { picture: light, x: plan.lamp.x - 4, y: plan.lamp.y + 4 - light.height } : null,
    prize: level === PRIZE ? { picture: art.rosette(false), x: sign.x - 4, y: sign.y - 9 } : null,
  };
}

/** An animal on the ground at x/y. */
function stamp(ctx, kind, pose, i, x, y, night) {
  const picture = animal(kind, pose, i, { night });
  ctx.drawImage(picture, Math.round(x - picture.width / 2), Math.round(y) - picture.height);
}

/** Who has come to see how things are growing, by column and row, and who looks for what has been left behind. */
const GUESTS = { "0-2": "snail", "4-1": "snail", "6-3": "snail", "2-3": "butterfly", "5-2": "butterfly", "7-3": "butterfly" }; // prettier-ignore
const GLEANERS = { "1-2": "worm", "3-1": "worm", "5-2": "worm", "1-4": "mouse", "4-3": "mouse", "7-1": "mouse" };

/** Paints the guest of a plot, if it has one: `tall` = how high its plants are. */
function guestOf({ ci, qi, night, season }, { sign, front, back }, tall) {
  const who = season === "winter" ? null : GUESTS[`${ci}-${qi}`];
  // it is on its way over the sign, and draws in its head as long as the wind blows
  if (who === "snail")
    return (ctx, dark, lean) =>
      stamp(ctx, who, lean === 2 ? "hide" : "crawl", 0, sign.x + sign.w - 9, sign.y + 1, dark);
  // it warms its wings on the highest plant, until the wind comes
  const perch = [...back, ...front].find(({ prize }) => !prize);
  if (who === "butterfly" && perch && !night)
    return (ctx, dark, lean) => {
      const up = Math.max(0, lean);
      stamp(ctx, who, "fly", up % 2, perch.x + 1 + up * 2, perch.y - tall + 4 - up * 3, dark);
    };
  return null;
}
/** Every seventh plot or so has a mole. */
const hasMole = ({ ci, qi }) => (ci * 5 + qi * 3) % 7 === 2;

/** Up to three of the places where something has grown, not too close to each other, the biggest one first. */
function holesOf({ front, back }, random) {
  const found = [];
  const places = [...front, ...back].map((plant) => ({ ...plant, turn: plant.prize ? -1 : random() }));
  for (const place of places.sort((a, b) => a.turn - b.turn))
    if (found.length < 3 && found.every(({ x, y }) => Math.hypot(place.x - x, (place.y - y) * 1.6) > 13))
      found.push(place);
  return found;
}

/**
 * The same plot after the harvest: dry and flat, holes where the plants have been, a few steps, a leaf.
 * @param {Plot} plot
 * @returns {{ground: Part, mole: Part|null}}
 */
export function paintHarvested(plot) {
  const { w, h, ci, qi, gap, night, season } = plot;
  const { plan, level } = cropOf(plot);
  const random = seeded(seedOf(plot) * 17);
  const m = lawnOf(gap);
  const picture = art.paper(w + m * 2, h + m * 2);
  const ctx = picture.getContext("2d");
  ctx.translate(m, m);
  art.paintBed(ctx, w, h, { seed: seedOf(plot), lawn: m, wet: false, night, season });

  const [left, right, top, floor] = [EDGE.side + 2, w - EDGE.side - 2, EDGE.back + 5, plan.rows[0] - 2];
  const holes = holesOf(plan, random).map(({ x, y, prize }) => {
    const wide = prize ? 11 : 4 + Math.min(level, 2);
    return {
      x: Math.round(clamp(x, left + wide + 1, right - wide - 1)),
      y: Math.round(Math.min(y, floor - (prize ? 2 : 0)) - 1),
      rx: wide,
      ry: prize ? 4 : Math.max(2, wide * 0.45),
    };
  });
  const [first = { x: w / 2, y: floor }] = holes;
  // somebody came from the side where the sign has been, up to the first hole
  const from = { x: Math.max(left + 1, first.x - 50), y: floor - 5 - random() * 4 };
  const to = { x: Math.max(from.x + 14, first.x - 12), y: Math.max(top + 6, first.y - 7 - random() * 6) };
  art.paintSteps(ctx, ["boot", "hen", "paw"][(ci + qi * 2) % 3], from, to, night);

  const mole = hasMole(plot);
  const who = GLEANERS[`${ci}-${qi}`];
  const gleaner = mole || (season === "winter" && who === "worm") ? null : who;
  for (const { x, y, rx, ry } of mole ? holes.slice(1) : holes) art.paintHole(ctx, x, y, rx, ry, night);
  const hill = { x: Math.round(Math.min(first.x, right - 9)), y: Math.max(first.y + 1, top + 14) };
  if (mole) art.paintMolehill(ctx, hill.x, hill.y, 17, night);
  // it has come out of the first hole and is off to the next one
  if (gleaner === "worm") stamp(ctx, "worm", "wriggle", 1, clamp(first.x + 9, left + 8, right - 8), first.y - 3, night);
  if (gleaner === "mouse") {
    // in the corner where there is most room
    const far = ({ x, y }) => Math.min(...holes.map((hole) => Math.hypot(hole.x - x, (hole.y - y) * 1.6)));
    const corners = [left + 8, right - 8].flatMap((x) => [top + 9, floor].map((y) => ({ x, y })));
    const { x, y } = corners.sort((a, b) => far(b) - far(a))[0];
    stamp(ctx, "mouse", "nibble", 0, x, y, night);
  }
  const forgotten = (ci * 3 + qi * 5) % 7;
  if (forgotten < 3 && gleaner !== "mouse") {
    const x = left + (right - left - 8) * random();
    ctx.drawImage(art.leaf(forgotten, night), Math.round(x), Math.round(top - 2 + random() * 4));
  }
  return {
    ground: { picture, x: -m, y: -m },
    mole: mole ? moleStrip(hill.x, hill.y - 6, night) : null,
  };
}

/** The mole comes up, looks around and is gone again: the pictures of the strip, the first one is empty. */
export const MOLE = [null, ["rise", 0], ["rise", 1], ["rise", 2], ["look", 0], ["look", 1], ["duck", 0]];
/** He stands at x/y. */
function moleStrip(x, y, night) {
  const pictures = MOLE.map((step) => step && animal("mole", ...step, { night }));
  const [w, h] = ["width", "height"].map((side) => Math.max(...pictures.map((p) => p?.[side] ?? 0)));
  const picture = art.paper(w * pictures.length, h);
  const ctx = picture.getContext("2d");
  pictures.forEach((p, i) => p && ctx.drawImage(p, i * w + Math.floor((w - p.width) / 2), h - p.height));
  return { picture, x: x - Math.floor(w / 2), y: y - h };
}

/**
 * All plants of a plot by themselves, pulled out of the soil with their roots, in the order in which they jump.
 * @param {Plot} plot
 * @returns {Part[]}
 */
export function paintPulled(plot) {
  const { plan, paint } = cropOf(plot);
  return [...plan.front, ...[...plan.back].reverse()].map((plant) => {
    const { width: w, height: h } = paint(false, plant);
    const deep = 8;
    // whoever leaves gets all the light the lantern has
    const picture = art.lamplit(w, h + deep, plot.night, null, (ctx, dark) => {
      const below = art.roots(Math.min(w, plant.prize ? 22 : 13), dark);
      ctx.drawImage(below, Math.floor((w - below.width) / 2), h - 1);
      ctx.drawImage(paint(dark, plant), 0, 0);
    });
    return { picture, x: plant.x - Math.floor(w / 2), y: plant.y - h };
  });
}

/**
 * Crumbs that fly up when something is pulled out: `steps` pictures on a strip, the first and the last one are empty.
 * The foot of the plant is `foot` above the lower edge.
 */
export const BURST = { w: 48, h: 40, foot: 6, steps: 10 };
export function paintBurst(night) {
  const random = seeded(77);
  const tones = ["#c9965f", SOIL[0], SOIL[0], SOIL[1], SOIL[2]].map((hex) => art.toned(hex, night));
  const crumbs = Array.from({ length: 30 }, () => ({
    x: (random() - 0.5) * 12,
    vx: (random() - 0.5) * 46,
    vy: -46 - random() * 84,
    size: random() < 0.5 ? 2 : 1,
    tone: tones[Math.floor(random() * tones.length)],
  }));
  const strip = art.paper(BURST.w * BURST.steps, BURST.h);
  const ctx = strip.getContext("2d");
  for (let i = 1; i < BURST.steps - 1; i++) {
    const t = i * 0.075;
    for (const { x, vx, vy, size, tone } of crumbs) {
      const y = BURST.h - BURST.foot + vy * t + 185 * t * t;
      if (y < BURST.h - 1) box(ctx, i * BURST.w + BURST.w / 2 + x + vx * t, y, size, size, tone);
    }
  }
  return strip;
}
