/* ====================================================================
   FARM STORM — what a season gives to the wind
   --------------------------------------------------------------------
   Framework-free. When the season changes, a bank of dust rolls through the
   valley (farmGust.js). Whatever it is made of is painted together with the
   valley, long before it is needed: billowing lumps in the colours of the
   season, the light things that whirl in them, and after a winter the snow
   that is going to come down from the roofs.
   ==================================================================== */

import { makeCanvas } from "../scene/pixelTools.js";
import { flakes, turned } from "./farmBits.js";
import { LINE, M, develop, lampLight } from "./farmBrush.js";
import { dressCloud, shapeCloud } from "./farmClouds.js";
import { sides } from "./flyArt.js";
import { mix } from "./tones.js";

/**
 * The tones of a season's dust, from light to dark, and the light things in it (flyArt.js).
 * @type {Object<string, {dust: string[], things: string[]}>}
 */
const STORMS = {
  blossom: {
    dust: ["#fffdfb", "#ffecf1", "#ffd2df", "#f3adc5", "#d78fb2"],
    things: ["apple", "apple", "rose", "blossom", "tinyPink"],
  },
  sunflower: {
    dust: ["#fffbe0", "#fff0a6", "#fbd968", "#e2ad43", "#ac7a35"],
    things: ["green", "sun", "fresh", "green", "sun"],
  },
  harvest: {
    dust: ["#ffe3a6", "#ffbd62", "#ee8b3d", "#c45c2c", "#863a2a"],
    things: ["orange", "red", "gold", "orange", "yellow"],
  },
  snow: {
    dust: ["#ffffff", "#f3f8ff", "#dbe9fa", "#b8cfed", "#8fadda"],
    things: ["flake", "tinyWhite", "flake", "frost", "tinyWhite"],
  },
  rain: {
    dust: ["#f8fdfb", "#dceee9", "#b5d5d3", "#89b3b9", "#628d9b"],
    things: ["fresh", "apple", "fresh", "tinyGreen", "blossom"],
  },
  wheat: {
    dust: ["#fff0c4", "#f7d592", "#e0ad66", "#b98149", "#845a3c"],
    things: ["straw", "straw", "poppy", "corn", "sun"],
  },
  mist: {
    dust: ["#fffaf4", "#f3e6dd", "#decbc5", "#bda8a8", "#97828a"],
    things: ["brown", "orange", "red", "brown", "tinyRed"],
  },
  frost: {
    dust: ["#ffffff", "#f5f1ff", "#dedcf7", "#bcbeeb", "#9499d2"],
    things: ["frost", "flake", "tinyWhite", "frost", "flake"],
  },
};
/** At night only the edges of the dust catch some light: so much of the dark goes into each of its tones. */
const DARK = [0.5, 0.64, 0.75, 0.84, 0.91];

/** How big the lumps of dust are, and how many different ones there are of each size. */
const SIZES = [
  [58, 3],
  [47, 3],
  [37, 2],
  [28, 2],
  [20, 2],
  [13, 2],
];
const shapes = new Map(); // their shapes, for every scale: the light on them doesn't depend on the season

function* lumpsFor(k) {
  const key = Math.round(k * 20);
  if (!shapes.has(key)) {
    const list = [];
    for (const [size, n] of SIZES) {
      const same = [];
      for (let i = 0; i < n; i++)
        same.push(yield* shapeCloud(size * k, size * (0.84 + (i % 2) * 0.12) * k, "billow", 40 + size + i));
      list.push(same);
    }
    shapes.set(key, list);
  }
  return shapes.get(key);
}

/** How one of the light things looks at night. */
function dimmed(picture, tint) {
  const canvas = makeCanvas(picture.width, picture.height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(picture, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Something that tumbles through the air turns over and around: [which side of it, how many quarters around]. */
const TUMBLES = [
  [0, 0],
  [1, 0],
  [2, 1],
  [3, 1],
  [0, 2],
  [1, 2],
  [2, 3],
  [3, 3],
];
/** Snow that is too far away for crystals. */
const grains = () =>
  [1, 2].map((size) => {
    const c = makeCanvas(size, size);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    return [c];
  });

/**
 * The snow that lies on a house, as a picture of its own.
 * @param {object} scene @param {object} roof Where the house stands: `piece` (its sheet), `x`, `y`.
 * @returns {Generator<void, {picture: HTMLCanvasElement, left: number, top: number, foot: number, low: Int16Array,
 *   much: Int16Array}>} for every column: the lowest row that has snow, and how much of it there is above
 */
function* snowOf({ night, lamps, look, colours }, { piece, x, y }) {
  const { w, h, px } = piece.sheet;
  const snow = px.map((c) => (c >= M.snow && c <= M.snow + LINE ? c : 0));
  const [low, much] = [new Int16Array(w), new Int16Array(w)];
  for (let i = 0; i < snow.length; i++) {
    if (!snow[i]) continue;
    low[i % w] = Math.floor(i / w);
    much[i % w]++;
  }
  const [left, top] = [x - piece.ox, y - piece.oy];
  const glow = night ? lampLight(w, h, lamps, left, top) : undefined;
  const picture = yield* develop({ w, h, px: snow }, colours, { far: look.air.near || 0, glow });
  return { picture, left, top, foot: y, low, much };
}

/**
 * What this valley gives to the wind, when it comes and when it goes.
 * @param {object} scene From farmPainter.js.
 * @returns {Generator<void, {lumps: HTMLCanvasElement[][], near: HTMLCanvasElement[][], far: HTMLCanvasElement[][],
 *   dust: string[], roofs: object[], melting: string[]}>} `lumps` of dust, from big to small; `near` and `far` = light
 *   things as one sees them close by and from afar, each of them in all its turns; `roofs` = the snow on them, and what
 *   colours it has when it is `melting`
 */
export function* gatherStorm(scene) {
  const { season, night, look, k, white, colours } = scene;
  const { dust: byDay, things } = STORMS[season.key];
  const dust = night ? byDay.map((tone, i) => mix(tone, look.dark.tint, DARK[i])) : byDay;
  const lumps = [];
  for (const same of yield* lumpsFor(k)) {
    lumps.push(same.map((shape) => dressCloud(shape, dust, night ? 0.3 : 0.2)));
    yield;
  }
  const near = [];
  for (const name of things) {
    const all = sides(name).map((side) => turned(night ? dimmed(side, look.dark.tint) : side));
    near.push(TUMBLES.map(([side, quarter]) => all[side % all.length][quarter]));
    yield;
  }
  const roofs = [];
  for (const roof of scene.roofs || []) roofs.push(yield* snowOf(scene, roof));
  return {
    lumps,
    near,
    far: white ? grains() : flakes(scene),
    dust: dust.slice(0, 3),
    roofs,
    melting: [0, 1, 3].map((i) => `rgb(${colours.own[M.snow + i].map(Math.round).join()})`),
  };
}
