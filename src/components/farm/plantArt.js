/* ====================================================================
   PLANT ART — the eight wonder plants, and the bed they grow in
   --------------------------------------------------------------------
   Framework-free. Every round has another plant: other leaves, another
   stem, another blossom. They follow the farm's calendar (seasons.js), so
   there is snow on the fourth and rain on the fifth. All parts are painted
   once by clay.js, in the pose they end up in, and moved by plantEngine.js.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { TAU, box, makeCanvas, seeded, stamp } from "../scene/pixelTools.js";
import {
  along,
  around,
  blade,
  curve,
  cut,
  disc,
  drum,
  egg,
  inked,
  joined,
  laid,
  leafLine,
  mould,
  painted,
  pointsOf,
  scratch,
  slab,
  tube,
} from "./clay.js";
import { BARN, LAMP, LEAF, SOIL, STONE, STRAW, TIN, TRIM, WATER, WET_SOIL, WOOD } from "./palette.js";
import { writeNumber } from "./plantThemes.js";

const EARTHY = ["#a48f79", "#6d5847", "#4a3728", "#33241a", "#22160e"];
const SNOW = ["#ffffff", "#f2f8fc", "#d6e6f1", "#abc7dc", "#7f9fbd"];
const MOSS = ["#d3ecb0", "#93c47d", "#5c9a62", "#3a7350", "#225240"];

/**
 * Things that are only made when somebody asks for them, and then kept. To paint a part takes a moment, so the engine
 * asks for one after the other as long as there is time.
 * @param {Record<string, () => any>} makers
 */
export function lazily(makers) {
  const things = {};
  for (const [name, make] of Object.entries(makers))
    Object.defineProperty(things, name, {
      configurable: true,
      get() {
        const value = make();
        Object.defineProperty(things, name, { value });
        return value;
      },
    });
  return things;
}

/* ---- weather on a leaf ---- */

/** Is there anything at this pixel? */
function solidity(ctx) {
  const { width, height } = ctx.canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  return (x, y) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 127;
}
/** Do something with every pixel that has nothing above it. */
function onTop(ctx, act) {
  const solid = solidity(ctx);
  const { width, height } = ctx.canvas;
  for (let x = 0; x < width; x++)
    for (let y = 1; y < height; y++) if (solid(x, y) && !solid(x, y - 1)) act(x, y, solid);
}
/** Snow lies on whatever is flat enough. */
const snowed = (ctx) =>
  onTop(ctx, (x, y, solid) => {
    if (solid(x - 1, y - 2) || solid(x + 1, y - 2)) return;
    box(ctx, x, y - 1, 1, 2, SNOW[0]);
    if (solid(x, y + 2)) box(ctx, x, y + 1, 1, 1, SNOW[(x * 7) % 5 < 2 ? 1 : 2]);
  });
/** Hoarfrost sits on the edges. */
const frosted = (ctx) =>
  onTop(ctx, (x, y, solid) => {
    if ((x * 5 + y * 3) % 7 === 0) return;
    box(ctx, x, y, 1, 1, (x + y) % 3 ? "#ffffff" : "#cfe6ea");
    if (solid(x, y + 3) && (x * 3 + y) % 4 < 2) box(ctx, x, y + 1, 1, 1, "#cfe6ea");
  });
/** Drops that the rain has left behind. */
const rained = (points) => (ctx, lay) => {
  for (const [x, y] of lay(points)) {
    box(ctx, x - 1, y - 1, 3, 3, WATER[2]);
    box(ctx, x - 1, y - 1, 2, 2, WATER[0]);
    box(ctx, x - 1, y - 1, 1, 1, "#ffffff");
  }
};

/* ---- leaves ----
   In their own terms: they begin at 0,0 and grow to the side; `lay` turns that into places in the picture. */

const rib = (ctx, lay, line, color) => scratch(ctx, lay(line), color);

const LEAVES = {
  /** Three hearts on a stalk, each with a pale mark. */
  clover(ctx, lay, tones) {
    mould(ctx, tube(lay("0,0,1 7,-2.4,1 14,-3,1")), tones);
    for (const [u, v, a] of pointsOf("13,-4.4,-1.75 13,-1.6,1.5 15.4,-3,-0.1")) {
      const at = (far, side, r) => [
        u + Math.cos(a) * far - Math.sin(a) * side,
        v + Math.sin(a) * far + Math.cos(a) * side,
        r,
      ];
      const heart = joined(
        blade(lay([at(0, 0, 1), at(6, 2.2, 3.6), at(9, 2.8, 2.6)]), 0.7),
        blade(lay([at(0, 0, 1), at(6, -2.2, 3.6), at(9, -2.8, 2.6)]), 0.7),
      );
      const [[x0, y0]] = lay([at(0, 0, 0)]);
      const mark = [tones[0], tones[0], tones[1], tones[1]];
      mould(ctx, heart, (x, y) => (Math.abs(Math.hypot(x - x0, y - y0) - 5.4) < 0.8 ? mark : tones), { soft: 0.5 });
      scratch(ctx, lay([at(1, 0), at(8, 0)]), tones[3]);
    }
  },

  /** One big heart. */
  heart(ctx, lay, tones) {
    const body = blade(lay("0,0,1.4 4,-0.2,6 9,0.2,8.8 15,1,7.6 21,2.2,4.6 27,4.6,0.7"), 0.62);
    const [p, q] = lay("5,-4.6,4.4 5,4.6,4.4");
    mould(ctx, joined(body, egg(...p, 4.4, 2.6), egg(...q, 4.4, 2.6)), tones, { soft: 0.5 });
    rib(ctx, lay, "0,0 9,0.2 18,1.8 25,4", tones[0]);
    for (const [u, long] of pointsOf("5,5 10,5.4 15,4"))
      for (const side of [-1, 1])
        rib(ctx, lay, `${u},${side * 0.8} ${u + long * 0.9},${side * long + 0.6}`, tones[side < 0 ? 1 : 3]);
  },

  /** Five round lobes with pale spots. */
  lobed(ctx, lay, tones) {
    mould(ctx, tube(lay("0,0,1.3 5,-0.6,1.3 11,0,1.3")), tones);
    const lobes = [-2, -1, 0, 1, 2].map((a, i) => {
      const long = [10, 12, 14, 12, 10][i];
      const at = (far, r) => [11 + Math.cos(a) * far, Math.sin(a) * far, r];
      return blade(lay([at(0, 4), at(long * 0.55, 5.6), at(long * 0.8, 4.4), at(long * 0.96, 2)]), 0.55);
    });
    const pale = [tones[0], tones[0], tones[1], tones[2]];
    const spots = (x, y) => ((Math.floor(x) * 5 + Math.floor(y) * 9) % 23 < 2 ? pale : tones);
    mould(ctx, joined(...lobes), spots, { soft: 0.5 });
    for (const a of [-2, -1, 0, 1, 2])
      rib(ctx, lay, [[11, 0], [11 + Math.cos(a) * 9, Math.sin(a) * 9]], tones[a > 0 ? 3 : 0]); // prettier-ignore
  },

  /** A bundle of long straps that fall over. */
  straps(ctx, lay, tones) {
    for (const [a, long, wide, bend] of pointsOf("-1.25,27,2.3,1.5 0.25,21,2.2,0.8 -0.5,31,2.7,1.25")) {
      const line = leafLine(0, 0, a, long, wide, bend, 0.7);
      mould(ctx, blade(lay(line), 0.8), tones, { soft: 0.4 });
      rib(ctx, lay, line.slice(1, -2), tones[1]);
    }
  },

  /** A broad blade with lines along it. */
  lance(ctx, lay, tones) {
    const line = lay(leafLine(0, 0, -0.42, 31, 5.8, 0.75, 0.8));
    mould(ctx, blade(line, 0.7), (x, y) => (Math.abs(Math.abs(along(line, x, y).side) - 2.4) < 0.5 ? tones.slice(1) : tones), { soft: 0.5 }); // prettier-ignore
    scratch(ctx, line.slice(0, -1), tones[0]);
  },

  /** Like a feather. */
  feather(ctx, lay, tones) {
    const middle = leafLine(0, 0, -0.18, 27, 1.2, 0.5, 0.5);
    for (let i = 1; i < 9; i++) {
      const [u, v] = middle[i];
      const long = [0, 7.4, 9, 9.6, 9.4, 8.6, 7.4, 6, 4.6][i];
      for (const side of [1, -1]) {
        const a = side * (0.95 - i * 0.05);
        mould(ctx, blade(lay(leafLine(u, v, a, long, 1.9, side * -0.35)), 0.7), tones, { soft: 0.4, rim: 0.3 });
      }
    }
    mould(ctx, blade(lay(leafLine(...middle[8].slice(0, 2), 0.3, 7, 1.8))), tones, { rim: 0 });
    scratch(ctx, lay(middle.slice(0, -1)), tones[0]);
  },

  /** A vine's leaf that turns red from its edges. */
  vine(ctx, lay, tones) {
    mould(ctx, tube(lay("0,0,1 5,-1.6,1 9,-1.4,1")), WOOD);
    const lobes = [-1.95, -0.9, 0.05, 1, 2.05].map((a, i) => {
      const long = [10, 14, 17.4, 14, 10][i];
      const at = (far, r) => [9.6 + Math.cos(a) * far, -1 + Math.sin(a) * far, r];
      return blade(lay([at(0, 3), at(long * 0.45, 4.8), at(long * 0.72, 3.2), at(long, 0.7)]), 0.55);
    });
    const [[cx, cy]] = lay("9.6,-1,0");
    const red = ["#f6b06a", "#e2704a", "#b83f45", "#832843", "#521b32"];
    const turning = (x, y) => (Math.hypot(x - cx, y - cy) + (bayer(x | 0, y | 0) - 0.5) * 3.4 > 10 ? red : tones);
    mould(ctx, joined(...lobes), turning, { soft: 0.5 });
    for (const a of [-1.95, -0.9, 0.05, 1, 2.05])
      rib(ctx, lay, [[9.6, -1], [9.6 + Math.cos(a) * 9, -1 + Math.sin(a) * 9]], a > 0.5 ? "#5e4a2c" : tones[0]); // prettier-ignore
  },

  /** Five oval leaflets on one stalk. */
  rose(ctx, lay, tones) {
    mould(ctx, tube(lay("0,0,1 10,-0.6,1 20,1,0.8")), tones.slice(2));
    for (const [u, v, a, long] of pointsOf(
      "9,0,1.15,10 9,-1,-1.15,10 16.6,0.6,0.85,10 16.6,-0.4,-0.85,10 19.4,0.8,0.12,11.4",
    )) {
      const line = lay(leafLine(u, v, a, long, 4.1, 0, 0.8));
      mould(ctx, blade(line, 0.7), tones, { soft: 0.5 });
      scratch(ctx, line.slice(1, -2), tones[0]);
    }
  },
};

/* ---- petals ----
   They begin in the middle of the blossom and grow outwards. */

/** From the middle of the blossom to the tip: other tones for the first `far` pixels. */
const deepInside = (lay, far, inner, outer) => {
  const [[x0, y0]] = lay("0,0,0");
  return (x, y) => (Math.hypot(x - x0, y - y0) + (bayer(x | 0, y | 0) - 0.5) * 2.4 < far ? inner : outer);
};

const PETALS = {
  /** A petal with a notch at its tip. */
  cherry(ctx, lay, tones) {
    const shape = joined(blade(lay("0,0,1.6 8,-1.8,5 14.6,-3.4,3.8")), blade(lay("0,0,1.6 8,1.8,5 14.6,3.4,3.8")));
    mould(ctx, shape, deepInside(lay, 6.5, tones.slice(2), tones), { soft: 0.6 });
    for (const v of [-1.6, 0, 1.6]) rib(ctx, lay, `3,${v * 0.6} ${v ? 9 : 11},${v}`, tones[3]);
  },
  /** Narrow and pointed. */
  ray(ctx, lay, tones) {
    mould(ctx, blade(lay("0,0,1.8 6,0,3.3 12.6,0,3.1 18.6,0,0.7"), 0.6), deepInside(lay, 6, tones.slice(1), tones));
    rib(ctx, lay, "5,0 14,0", tones[2]);
  },
  /** Wide, with a tip that curls. */
  star(ctx, lay, tones) {
    mould(ctx, blade(lay("0,0,2.4 6,0,5.8 12,0.4,5.6 17,1.2,2.8 20.4,2.8,0.7"), 0.6), tones, { soft: 0.6 });
    rib(ctx, lay, "2,0 11,0.3 17.4,1.4", "#b6a13a");
    for (const v of [-2.6, 2.6]) rib(ctx, lay, `5,${v * 0.7} 11,${v}`, tones[2]);
  },
  /** Round, with a white seam. */
  ice(ctx, lay, tones) {
    const line = lay("0,0,1.8 7,0,5.4 13,0,5.9 16,0,4.4");
    mould(ctx, blade(line, 0.6), (x, y) => {
      const { d, r } = along(line, x, y);
      return d / r > 0.74 ? tones[0] : tones;
    });
    for (const v of [-1.8, 0, 1.8]) rib(ctx, lay, `4,${v * 0.5} ${v ? 10 : 13},${v}`, tones[3]);
  },
  /** Like an egg, with a flame in it. */
  tulip(ctx, lay, tones) {
    const line = lay("0,0,2.6 6,0,6.4 12,0,6.7 17,0,3.6 20,0,0.8");
    mould(ctx, blade(line, 0.7), (x, y) => {
      const { at, side } = along(line, x, y);
      return Math.abs(side) + bayer(x | 0, y | 0) * 1.6 < 4.4 * (1 - at * 1.15) ? SNOW : tones;
    });
  },
  /** Wide and crumpled, with a dark spot. */
  poppy(ctx, lay, tones) {
    const [a, b, c, foot] = lay("9,-4.4,6 9,4.4,6 11.4,0,6.4 4,0,4");
    const shape = joined(egg(...a, 5.4, 3), egg(...b, 5.4, 3), egg(...c, 6, 3.4), egg(...foot, 4, 2));
    mould(ctx, shape, deepInside(lay, 6, EARTHY, tones), { soft: 0.8 });
    for (const [u, v] of pointsOf("14,-4.6 15.6,0.4 14,5")) rib(ctx, lay, `9,${v * 0.5} ${u},${v}`, tones[3]);
  },
  /** Slim, with a light stripe. */
  clematis(ctx, lay, tones) {
    const line = lay("0,0,1.6 6,0,4.4 11,0,5 16.6,0,2.8 20.4,0,0.6");
    mould(ctx, blade(line, 0.7), (x, y) => (Math.abs(along(line, x, y).side) < 1.3 ? tones[0] : tones));
  },
  /** Round, its lip turned over. */
  rose(ctx, lay, tones) {
    const [c, foot] = lay("9,0,7.4 3,0,4");
    const shape = joined(egg(...c, 7, 4), egg(...foot, 4, 2));
    mould(ctx, shape, (x, y) => {
      const d = Math.hypot((x - c[0]) / 7.4, (y - c[1]) / 7);
      return d > 0.72 && d < 1 ? [tones[0], tones[0], tones[1], tones[2]] : tones.slice(1);
    });
  },
};

/* ---- the eight plants ---- */

/**
 * @typedef {object} Look What makes a plant another one.
 * @property {string} key The season it belongs to (see SEASONS).
 * @property {string[]} grass What grows around the bed, light to dark.
 * @property {{r: number, tones: string[], wave: number, kind: string}} stem How thick, of what, how wavy, and what is on it.
 * @property {{kind: string, tones: string[], angles: [number, number], weather?: Function}} leaf `angles` of the upper
 *   and the lower pair (0 = to the side, negative = up).
 * @property {{kind: string, tones: string[], line: string, back: number[], front: number[], bud: [number, number, number]}} bloom
 *   What its petals are like, and the colour of the line around them; those behind and in front of the emblem, in
 *   degrees (0 = up); the bud's half width, its height, and how blunt its tip is.
 * @property {(ctx: CanvasRenderingContext2D) => void} seed Painted into 11 × 13 pixels.
 * @property {(ctx: CanvasRenderingContext2D) => void} mark What is nailed to the sign's corner, 9 × 9 pixels.
 */

const FAN = [-80, -53, -26, 0, 26, 53, 80];

/** @type {Look[]} */
export const LOOKS = [
  {
    key: "blossom",
    grass: ["#d9f08a", "#a3d957", "#6cb544", "#438a36", "#2a6230"],
    stem: { r: 2.3, tones: ["#e2f59a", "#a9dc5e", "#72b548", "#478a38", "#2a6230"], wave: 1.6, kind: "smooth" },
    leaf: { kind: "clover", tones: ["#d9f3a0", "#93d25c", "#55a845", "#337f38", "#1e5b30"], angles: [-0.62, -0.05] },
    bloom: {
      kind: "cherry",
      tones: ["#ffffff", "#ffe9f0", "#ffc3d4", "#f58bab", "#cc5c84"],
      line: "#8e3a5c",
      back: FAN,
      front: [-54, 0, 54],
      bud: [10.6, 24, 0.7],
    },
    seed: (ctx) => mould(ctx, egg(5.5, 7, 4, 4.6), ["#ffd9a8", "#d98a4e", "#a85c34", "#6f3822"], { gloss: "#ffffff" }),
    mark(ctx) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2;
        mould(ctx, egg(4.5 + Math.cos(a) * 2.2, 4.5 + Math.sin(a) * 2.2, 1.7), "#ffc4d5", { rim: 0.2 });
      }
      box(ctx, 4, 4, 1, 1, "#f4b02e");
    },
  },
  {
    key: "sunflower",
    grass: LEAF,
    stem: { r: 3, tones: LEAF, wave: 0.8, kind: "bristles" },
    leaf: { kind: "heart", tones: LEAF, angles: [-0.5, 0.05] },
    bloom: {
      kind: "ray",
      tones: ["#fff6c0", "#ffdf5c", "#f9b92e", "#d9881c", "#985214"],
      line: "#7a3d0f",
      back: [-92, -77, -61, -46, -31, -15, 0, 15, 31, 46, 61, 77, 92],
      front: [-72, -48, -24, 0, 24, 48, 72],
      bud: [12, 22, 0.9],
    },
    seed: (ctx) =>
      mould(ctx, blade("5.5,1.6,0.8 5.5,7.6,3.8 5.5,11.4,2", 1), (x) => ((x | 0) % 3 === 2 ? "#f2e6cc" : EARTHY)),
    mark(ctx) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        box(ctx, 4 + Math.round(Math.cos(a) * 2.6), 4 + Math.round(Math.sin(a) * 2.6), 1, 1, "#ffcf3f");
      }
      mould(ctx, egg(4.5, 4.5, 2.6), "#ffda54", { rim: 0 });
      box(ctx, 3, 3, 3, 3, "#8a4f1c");
    },
  },
  {
    key: "harvest",
    grass: ["#f0dc7c", "#cbb44c", "#99903c", "#6c6c32", "#474d28"],
    stem: { r: 2.7, tones: ["#dfe58c", "#a7bf55", "#75943c", "#4d6d30", "#324c28"], wave: 3, kind: "ribs" },
    leaf: { kind: "lobed", tones: ["#dbe98a", "#94b84a", "#5d8c3a", "#3d682f", "#274928"], angles: [-0.6, 0.02] },
    bloom: {
      kind: "star",
      tones: ["#ffe3a4", "#ffb950", "#f98f28", "#d0611a", "#8c3b13"],
      line: "#6b270d",
      back: [-84, -56, -28, 0, 28, 56, 84],
      front: [-56, 0, 56],
      bud: [10.4, 27, 0.3],
    },
    seed: (ctx) =>
      mould(ctx, blade("5.5,1.6,0.8 5.5,7,3.6 5.5,10.6,2.8", 1), ["#fffaf0", "#f6e6c0", "#dcc08a", "#a98652"]),
    mark: (ctx) => {
      mould(ctx, blade("4.5,0.6,0.5 4.5,4,2.8 4.5,7,0.8"), ["#ffb04a", "#e8722a", "#b8481f"], { rim: 0 });
      mould(ctx, joined(blade("4.5,4,1 1,2.6,0.8"), blade("4.5,4,1 8,2.6,0.8")), ["#ffb04a", "#e8722a", "#b8481f"], {
        rim: 0,
      });
      box(ctx, 4, 3, 1, 6, "#8a3517");
    },
  },
  {
    key: "snow",
    grass: SNOW,
    stem: { r: 3.4, tones: ["#f4fbf2", "#cfe8d2", "#8cc0a4", "#558c7e", "#31605f"], wave: 0.5, kind: "leek" },
    leaf: {
      kind: "straps",
      tones: ["#cbe8da", "#7fbba6", "#4b8f86", "#30696b", "#1e484f"],
      angles: [-0.55, -0.1],
      weather: snowed,
    },
    bloom: {
      kind: "ice",
      tones: ["#ffffff", "#e0efff", "#b2d3f3", "#7ba8da", "#4f77ae"],
      line: "#2f4f80",
      back: FAN,
      front: [-54, 0, 54],
      bud: [11, 24, 0.6],
    },
    seed: (ctx) => mould(ctx, egg(5.5, 7, 4, 4.4), ["#ffffff", "#dcecfa", "#a8c8e6", "#6f94bf"], { gloss: "#ffffff" }),
    mark(ctx) {
      for (const [dx, dy] of pointsOf("4,0 0,4 3,3 3,-3")) scratch(ctx, [[4.5 - dx, 4.5 - dy], [4.5 + dx, 4.5 + dy]], "#e9f6ff"); // prettier-ignore
      box(ctx, 4, 4, 1, 1, "#7fb4de");
    },
  },
  {
    key: "rain",
    grass: ["#d2ef94", "#8fd06a", "#4fa357", "#2f7849", "#1c5238"],
    stem: { r: 2.4, tones: MOSS, wave: 0.4, kind: "smooth" },
    leaf: { kind: "lance", tones: MOSS, angles: [-0.5, -0.14], weather: rained("8,-2,0 18,-5,0 25,-1.6,0") },
    bloom: {
      kind: "tulip",
      tones: ["#ffd9ee", "#ff8cc4", "#e84b9b", "#b52a77", "#751a50"],
      line: "#5e123f",
      back: [-68, -45, -22, 0, 22, 45, 68],
      front: [-46, 0, 46],
      bud: [10.8, 27, 0.35],
    },
    seed: (ctx) => {
      mould(ctx, blade("5.5,1.4,0.6 5.5,4.6,1.6 5.5,8,4.2 5.5,10,3.4", 1.1), [
        "#f6cf98",
        "#cf8f50",
        "#9c5f34",
        "#663a22",
      ]);
      scratch(ctx, "4,6.6 3.4,10", "#7d4726");
      scratch(ctx, "7.4,6.6 8,10", "#7d4726");
    },
    mark: (ctx) => mould(ctx, blade("4.5,0.6,0.4 4.5,5.4,2.9 4.5,6.4,2.4", 1), WATER, { gloss: "#ffffff" }),
  },
  {
    key: "wheat",
    grass: ["#f3e28e", "#d2c557", "#97a441", "#667435", "#42502a"],
    stem: { r: 1.8, tones: ["#dcecac", "#a5c874", "#729c55", "#4d7541", "#315333"], wave: 4, kind: "hairs" },
    leaf: { kind: "feather", tones: ["#dcecac", "#a5c874", "#729c55", "#4d7541", "#315333"], angles: [-0.42, 0.1] },
    bloom: {
      kind: "poppy",
      tones: ["#ffb59a", "#fb5f43", "#dd352c", "#a82229", "#6b1522"],
      line: "#560f1b",
      back: [-76, -42, -12, 12, 42, 76],
      front: [-52, 0, 52],
      bud: [11, 22, 0.8],
    },
    seed: (ctx) => {
      mould(ctx, blade("5.5,1.4,0.8 5.5,6.6,3.6 5.5,11,1.2", 1.1), STRAW);
      scratch(ctx, "5.5,3 5.5,10", STRAW[3]);
    },
    mark: (ctx) =>
      stamp(
        ctx,
        [
          "    X    ",
          "  X X X  ",
          "  xXXXx  ",
          "   xXx   ",
          "  X X X  ",
          "  xXXXx  ",
          "   xXx   ",
          "    o    ",
          "    o    ",
        ],
        0,
        0,
        { X: STRAW[0], x: STRAW[2], o: STRAW[3] },
      ),
  },
  {
    key: "mist",
    grass: ["#dfe0a0", "#a9b36a", "#74854e", "#50613f", "#354431"],
    stem: { r: 3, tones: ["#d9b183", "#ab7c50", "#7f5737", "#573927", "#38241b"], wave: 3.4, kind: "twisted" },
    leaf: { kind: "vine", tones: ["#d6e085", "#94ac4c", "#62803c", "#445f33", "#2d432a"], angles: [-0.5, 0.08] },
    bloom: {
      kind: "clematis",
      tones: ["#ecd9ff", "#bb92ee", "#8f5fd0", "#643a9e", "#3e2268"],
      line: "#31195a",
      back: [-90, -67, -45, -22, 0, 22, 45, 67, 90],
      front: [-66, -33, 0, 33, 66],
      bud: [10.2, 27, 0.4],
    },
    seed: (ctx) => mould(ctx, egg(5.5, 7, 4, 4.4), ["#d9c0ff", "#8c62c4", "#5d3990", "#3a2260"], { gloss: "#ffffff" }),
    mark(ctx) {
      for (const [x, y] of pointsOf("2.6,3.4 6.4,3.4 4.5,3.6 3.4,5.6 5.6,5.6 4.5,7.4"))
        mould(ctx, egg(x, y, 1.5), ["#c9a2f5", "#8656c0", "#5c368d"], { rim: 0.35 });
      box(ctx, 4, 0, 1, 2, LEAF[3]);
    },
  },
  {
    key: "frost",
    grass: ["#f4fbfb", "#d3e6e2", "#9dbfb4", "#648c80", "#41655d"],
    stem: { r: 2.3, tones: ["#d8a596", "#a5615c", "#7a3f48", "#552b38", "#381d29"], wave: 2, kind: "thorns" },
    leaf: {
      kind: "rose",
      tones: ["#a8cf9c", "#5f9a70", "#3a7257", "#275242", "#183a33"],
      angles: [-0.55, 0.04],
      weather: frosted,
    },
    bloom: {
      kind: "rose",
      tones: ["#ffffff", "#fff0e6", "#fccfc6", "#e89a9e", "#b06474"],
      line: "#7c3a4c",
      back: [-86, -64, -43, -21, 0, 21, 43, 64, 86],
      front: [-68, -34, 0, 34, 68],
      bud: [11.4, 23, 0.75],
    },
    seed: (ctx) => {
      mould(ctx, egg(5.5, 6.4, 3.8, 4.2), ["#ffb299", "#f55a41", "#c9342c", "#8e2127"], { gloss: "#ffffff" });
      box(ctx, 4, 10, 3, 2, EARTHY[2]);
    },
    mark(ctx) {
      mould(ctx, joined(blade("4.5,0.4,0.4 4.5,4.5,1.9 4.5,8.6,0.4"), blade("0.4,4.5,0.4 4.5,4.5,1.9 8.6,4.5,0.4")), ["#ffffff", "#dff1f7", "#a9d3e2"]); // prettier-ignore
    },
  },
];

/** The look of a round's plant; n is 1-based. */
export const lookOf = (n) => LOOKS[(((n - 1) % LOOKS.length) + LOOKS.length) % LOOKS.length];

/* ---- by night ---- */

/** Moonlight on a finished picture: everything gets bluer and darker. */
function moonlit(picture, strength) {
  const ctx = picture.getContext("2d");
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = `rgb(18 42 70 / ${strength})`;
  ctx.fillRect(0, 0, picture.width, picture.height);
  return picture;
}
/** Paint, draw the line around it (in a colour of its own, if there is a `line`), and dim it at night. */
function finished(w, h, { night, dim = 0.3, line }, draw) {
  const picture = inked(painted(w, h, draw), night, line);
  return night ? moonlit(picture, dim) : picture;
}

/* ---- the parts of a plant ---- */

/** A part with the point it is held at. */
const part = (picture, x, y, more) => ({ picture, x, y, ...more });

const SPAN = 48; // leaves and petals are painted on squares of this size
/**
 * A leaf in the pose it ends up in.
 * @param {Look} look
 * @param {-1|1} side Left or right.
 * @param {number} pair 0 = the upper one, 1 = the lower one.
 * @param {boolean} night
 */
function paintLeaf({ leaf }, side, pair, night) {
  const [x, y] = [side < 0 ? SPAN - 7 : 7, 27];
  const angle = leaf.angles[pair] + (side < 0 ? 0 : 0.07);
  const lay = (line) => laid(line, x, y, angle, side);
  const picture = finished(SPAN, SPAN, { night }, (ctx) => {
    LEAVES[leaf.kind](ctx, lay, leaf.tones);
    leaf.weather?.(ctx, lay);
  });
  const [[tx, ty]] = lay("22,3,0");
  return part(picture, x, y, { tip: [tx - x, ty - y], side });
}

/** A petal that leans by `degrees` (0 = up); `short` ones stand in front. */
function paintPetal({ bloom }, degrees, short, night) {
  const [x, y] = [SPAN / 2, SPAN / 2];
  const side = degrees < 0 ? -1 : 1;
  const angle = (Math.abs(degrees) / 180) * Math.PI - Math.PI / 2;
  const lay = (line) => laid(line, x, y, angle, side);
  // seen from the front, a petal that comes towards us is short
  const near = (line) => lay(pointsOf(line).map(([u, v, r]) => [u * 0.46, v * 1.1, r * 0.94]));
  const draw = (ctx) => PETALS[bloom.kind](ctx, short ? near : lay, bloom.tones);
  const picture = finished(SPAN, SPAN, { night, dim: 0.12, line: bloom.line }, draw);
  return part(picture, x, y, { lean: (degrees / 180) * Math.PI });
}

/** What holds a blossom is green, even where the stem is wood. */
const greens = ({ stem, leaf }) => (stem.kind === "twisted" || stem.kind === "thorns" ? leaf.tones : stem.tones);

/** The bud, `size` from 0 (small and green) to 2 (about to burst). */
function paintBud(look, size, night) {
  const { bloom } = look;
  const [wide, high, blunt] = bloom.bud;
  const f = [0.36, 0.66, 1][size];
  const [w, h] = [36, 38];
  const [x, foot] = [w / 2, h - 3];
  const r = wide * f;
  const top = foot - high * f;
  const body = tube([[x, foot - r * 0.62, r * 0.62], [x, foot - high * f * 0.45, r], [x, top + r * blunt, Math.max(0.8, r * blunt)]]); // prettier-ignore
  // the petals are wound around each other
  const seam = (px, py) => {
    const lon = around(px, py, x, foot - high * f * 0.45, r * 1.04, high * f * 0.62);
    return Math.abs(Math.sin(lon * 1.6 + (py - foot) * 0.09 + 0.5)) < 0.12;
  };
  const sepals = [-1.05, 1.05, 0].map((lean) => {
    const long = high * f * [1.02, 0.66, 0.44][size];
    return blade(leafLine(x + lean * r * 0.4, foot - 0.6, -Math.PI / 2 + lean * 0.62, long, r * [0.9, 0.6, 0.42][size], -lean * 0.85), 0.8); // prettier-ignore
  });
  const paint = (skin, green) =>
    finished(w, h, { night, dim: 0.22 }, (ctx) => {
      mould(ctx, body, skin, { gloss: green && bloom.tones[0] });
      if (green) for (const sepal of sepals) mould(ctx, sepal, greens(look), { soft: 0.4 });
    });
  const picture = paint((px, py) => (seam(px, py) ? bloom.tones[3] : bloom.tones), true);
  if (size < 2) return part(picture, x, foot);
  // light comes out between the petals
  const light = makeCanvas(w, h);
  mould(light.getContext("2d"), body, (px, py) => (seam(px, py) && py < foot - 5 ? LAMP[0] : null), { rim: 0 });
  return part(picture, x, foot, { light });
}

/** Little green leaves that hold the open blossom from below. */
function paintCalyx(look, night) {
  const tones = greens(look);
  return part(
    finished(26, 14, { night, dim: 0.22 }, (ctx) => {
      for (const [a, long] of pointsOf("2.75,9.6 0.4,9.6 2.15,7.6 1,7.6 1.57,6"))
        mould(ctx, blade(leafLine(13, 3.6, a, long, 2.7, Math.cos(a) * -0.5), 0.8), tones, { soft: 0.4 });
      mould(ctx, egg(13, 4, 4.4, 2.6), tones);
    }),
    13,
    4,
  );
}

/** How much of a stem is painted: more than ever shows, so that it can shoot up beyond its height. */
const STEM = 44;
/** Patterns on a stem; a kind that isn't here is plain. */
const STEM_SKINS = {
  ribs: (tones) => (x) => ((x | 0) % 3 === 1 ? tones.slice(1) : tones),
  leek: (tones) => (x, y) => (y % 7 < 1.2 ? tones[2] : y > 14 ? tones.slice(0, 3) : tones),
  twisted: (tones) => (x, y) => (Math.sin(y * 0.85 + x * 0.9) > 0.55 ? tones.slice(1) : tones),
};
function paintStem({ stem }, night) {
  const { r, tones, kind } = stem;
  const [w, x] = [17, 8.5];
  return part(
    finished(w, STEM, { night }, (ctx) => {
      if (kind === "thorns")
        for (let y = 6; y < STEM; y += 7) {
          const side = y % 2 ? 1 : -1;
          mould(ctx, blade([[x + side * r * 0.6, y, 1.8], [x + side * (r + 4), y - 2.4, 0.4]], 1), ["#f6d2b0", "#cf8a72", "#8d4a4a"]); // prettier-ignore
        }
      mould(ctx, tube(`${x},-4,${r} ${x},${STEM + 4},${r}`), STEM_SKINS[kind]?.(tones) || tones, { rim: 0 });
      if (kind === "bristles" || kind === "hairs")
        for (let y = 2; y < STEM; y += kind === "hairs" ? 2 : 3) {
          const side = (y >> 1) % 2 ? 1 : -1;
          box(ctx, side < 0 ? x - r - 1.4 : x + r - 0.1, y, kind === "hairs" ? 2 : 1, 1, tones[side < 0 ? 0 : 1]);
        }
    }),
    x,
    0,
  );
}

/** A curly tendril that some of them hold on with. */
function paintTendril({ stem }, side, night) {
  const line = "0,0,0.7 5,-3,0.7 10,-3.4,0.7 14,-0.6,0.7 12.6,3,0.7 9.4,2.4,0.7 10,-0.4,0.7";
  const [x, y] = [side < 0 ? 20 : 4, 10];
  const tones = stem.kind === "twisted" ? ["#d6e085", "#94ac4c", "#62803c"] : stem.tones;
  return part(
    finished(24, 20, { night }, (ctx) => mould(ctx, tube(laid(curve(line, 5), x, y, -0.5, side)), tones)),
    x,
    y,
  );
}

const grown = {}; // round's look + time of day → its parts
/**
 * The parts of a round's plant, painted when somebody asks for them. Each is `{picture, x, y}`, held at the point x/y.
 * @param {number} n The round's number (1-based).
 * @param {boolean} night
 */
export function plantOf(n, night) {
  const look = lookOf(n);
  const { bloom, stem } = look;
  // of the petals at the back the outer ones are nearer to us, at the front it is the one in the middle
  const outwards = (a, b) => Math.abs(a) - Math.abs(b);
  const climbs = stem.kind === "ribs" || stem.kind === "twisted";
  return (grown[`${look.key} ${night}`] ??= lazily({
    stem: () => paintStem(look, night),
    bud0: () => paintBud(look, 0, night),
    bud1: () => paintBud(look, 1, night),
    bud2: () => paintBud(look, 2, night),
    upper: () => [-1, 1].map((side) => paintLeaf(look, side, 0, night)),
    lower: () => [-1, 1].map((side) => paintLeaf(look, side, 1, night)),
    calyx: () => paintCalyx(look, night),
    back: () => [...bloom.back].sort(outwards).map((a) => paintPetal(look, a, false, night)),
    front: () => [...bloom.front].sort(outwards).reverse().map((a) => paintPetal(look, a, true, night)), // prettier-ignore
    tendrils: () => (climbs ? [-1, 1].map((side) => paintTendril(look, side, night)) : []),
  }));
}

/** The seed that this round's plant comes from. */
export const seedOf = (n, night) => finished(11, 13, { night }, lookOf(n).seed);

/* ---- the bed ---- */

/** The bed is as wide as the whole picture; `meadow` is the row in which the edge of the grass is. */
export const BED = { w: 128, h: 36, meadow: 23 };
const MIDDLE = BED.w / 2;

/** What lies around in the grass, per season. */
const AROUND = {
  blossom(ctx) {
    for (const [x, y] of pointsOf("20,21 44,27 88,25 101,22 109,20 77,28")) box(ctx, x, y, 2, 1, "#ffcfdc");
    for (const [x, y] of pointsOf("36,25 97,26")) daisy(ctx, x, y);
  },
  sunflower(ctx) {
    for (const [x, y] of pointsOf("33,25 41,27 92,26 106,22 18,21")) daisy(ctx, x, y);
    mould(ctx, egg(85, 26, 2.2, 1.7), BARN, { rim: 0.3 });
    box(ctx, 83, 26, 1, 1, EARTHY[4]);
  },
  harvest(ctx) {
    for (const [x, y, k] of pointsOf("18,20,0 34,26,1 45,28,2 83,27,0 94,25,2 107,21,1"))
      stamp(ctx, [" X ", "XXx", " xX"], x, y, { X: ["#f0893a", "#d2502f", "#f2be45"][k], x: ["#b8541f", "#93301f", "#c98a24"][k] }); // prettier-ignore
  },
  snow(ctx) {
    for (const [x, y] of pointsOf("30,24 36,26 91,26 97,24 103,22")) box(ctx, x, y, 2, 1, SNOW[3]);
  },
  rain(ctx) {
    mould(ctx, egg(94, 25, 9, 2), (x, y) => (y < 24.6 && x < 96 ? WATER[0] : x > 99 ? WATER[2] : WATER[1]), {
      rim: 0.4,
    });
    for (const [x, y] of pointsOf("32,24 42,27")) daisy(ctx, x, y, "#ffd2e6");
  },
  wheat(ctx) {
    for (const [x, y] of pointsOf("33,25 104,22")) daisy(ctx, x, y, "#6fa0ee", "#dfeaff");
    for (const [x, y] of pointsOf("20,21 43,27 88,26 97,24")) box(ctx, x, y, 4, 1, STRAW[1]);
  },
  mist(ctx) {
    for (const [x, y, r] of pointsOf("95,23,4 102,23,2.8")) {
      mould(ctx, tube(`${x},${y - 1},${r * 0.4} ${x},${y + 2},${r * 0.42}`), ["#fffaf0", "#eeddc0", "#cbb08a"]);
      mould(ctx, cut(egg(x, y - 1, r, r), (_, py) => py < y - 0.6), ["#f6c79a", "#d28350", "#a4553a", "#6f3630"], { gloss: "#fff3dc" });
    } // prettier-ignore
  },
  frost(ctx) {
    for (let i = 0; i < 26; i++)
      box(ctx, 16 + ((i * 37) % 96), 19 + ((i * 11) % 9), 1, 1, i % 3 ? "#ffffff" : "#bfe0ea");
  },
};
/** A daisy in the grass. */
function daisy(ctx, x, y, color = "#ffffff", middle = "#ffcf3f") {
  stamp(ctx, [" X ", "XoX", " X "], x, y, { X: color, o: middle });
}

function paintBed(look, night) {
  const { grass, key } = look;
  const white = grass === SNOW;
  const random = seeded(11);
  return finished(BED.w, BED.h, { night }, (ctx) => {
    const y0 = BED.meadow - 2;
    // a clod of earth, with everything that is in there
    const lumps = [
      [20, 3.6, 8, 4.8],
      [31, 5.4, 9, 6.2],
      [44, 6.2, 10, 6.6],
      [58, 6.6, 11, 6.4],
      [73, 6.4, 10, 6.6],
      [87, 6.2, 9.6, 6.2],
      [99, 5.4, 9, 5.6],
      [109, 3.6, 7, 4.4],
    ];
    mould(ctx, joined(...lumps.map(([x, y, rx, ry]) => egg(x, y0 + y, rx, ry, 5))), SOIL.concat("#38200f"), {
      shade: 0.1,
    });
    for (const [x, y, r] of pointsOf("37,10.4,2.4 69,11.4,2.6 95,9.8,2"))
      mould(ctx, egg(x, y0 + y, r, r * 0.8), STONE, { rim: 0.4 });
    for (const [x, y] of pointsOf("27,9 50,12 58,10 82,11 104,8")) box(ctx, x, y0 + y, 1, 1, SOIL[0]);
    for (const line of ["25,29 23,31 23.6,33", "54,32 53,34", "90,30 92,32 91,34", "106,27 108,29"])
      scratch(ctx, line, WOOD[1]);
    // the meadow on it
    mould(ctx, disc(MIDDLE, y0, 54, 6, 2.4), grass, { soft: 0.9, shade: -0.08 });
    for (let i = 0; i < 190; i++) {
      const a = random() * TAU;
      const d = Math.sqrt(random());
      const [x, y] = [MIDDLE + Math.cos(a) * d * 51, y0 + Math.sin(a) * d * 4.6];
      box(ctx, x, y, white ? 2 : 1, white ? 1 : 1 + random() * 1.6, grass[random() < 0.5 ? 1 : white ? 1 : 2]);
    }
    // and its edge hangs down over the earth
    for (let x = MIDDLE - 53; x < MIDDLE + 53; x++) {
      const rim = y0 + 5.8 * Math.sqrt(1 - ((x + 0.5 - MIDDLE) / 54) ** 2);
      const long = white ? 2 + Math.sin(x * 0.42) * 1.2 + Math.sin(x * 0.9) * 0.8 : 0.6 + random() ** 1.5 * 3.4;
      box(ctx, x, rim - 1, 1, long + 1, white ? grass[1] : grass[random() < 0.35 ? 1 : 2]);
      box(ctx, x, rim + long - 0.4, 1, 1, grass[3]);
    }
    if (white) return;
    // blades that stand up, most of them at the sides
    for (let i = 0; i < 34; i++) {
      const side = i % 2 ? 1 : -1;
      const x = MIDDLE + side * (53 - random() ** 1.6 * 34);
      const long = 3 + random() * 4;
      const y = y0 + 1 + random() * 3;
      scratch(
        ctx,
        [
          [x, y],
          [x + side * random() * 2.4, y - long],
        ],
        grass[1 + Math.floor(random() * 3)],
      );
    }
    if (key === "wheat")
      for (const [x, h] of pointsOf("18,15 23,18 107,17 112,13")) {
        const lean = x < MIDDLE ? -1 : 1;
        scratch(ctx, `${x},${y0} ${x + lean},${y0 - h + 6}`, STRAW[2]);
        for (let i = 0; i < 4; i++)
          for (const s of [1, -1])
            mould(ctx, egg(x + lean + s * 1.5, y0 - h + 5.6 - i * 2.4 - (s < 0 ? 1 : 0), 1.5, 1.9), STRAW, {
              rim: 0.4,
            });
      }
  });
}
/** Flowers, leaves and puddles are painted last, without a line around them. */
function paintAround(look, night) {
  const picture = makeCanvas(BED.w, BED.h);
  AROUND[look.key](picture.getContext("2d"));
  return night ? moonlit(picture, 0.3) : picture;
}

/** The heap in the middle of the bed. */
export const HEAP = { w: 76, h: 20 };
/** Clods of earth all over it, those in front last. */
const CLODS = (() => {
  const random = seeded(23);
  return Array.from({ length: 38 }, () => {
    const a = random() * Math.PI;
    const d = Math.sqrt(random()) * 0.93;
    return [HEAP.w / 2 - Math.cos(a) * 33 * d, 16.4 - Math.sin(a) * 9 * d, 1.5 + random() * 1.8, random()];
  }).sort((a, b) => a[1] - b[1]);
})();
function paintHeap(tones, white, night) {
  const [x, foot] = [HEAP.w / 2, HEAP.h - 2];
  const onGround = (px, y) => y < foot - ((px - x) / 36) ** 2 * 4; // it lies on a round meadow
  return finished(HEAP.w, HEAP.h, { night }, (ctx) => {
    const body = joined(egg(x, foot, 22, 11, 9), egg(x - 15, foot, 19, 6.4, 6), egg(x + 15, foot, 19, 6.8, 6));
    mould(ctx, cut(body, onGround), tones, { soft: 0.9 });
    for (const [cx, cy, r, kind] of CLODS)
      mould(ctx, cut(egg(cx, cy, r * 1.2, r), onGround), tones, { shade: kind < 0.4 ? 0.12 : -0.05, rim: 0.3 });
    if (white)
      for (const [cx, cy, r] of [
        [8, foot - 3, 5],
        [15, foot - 1.6, 4],
        [67, foot - 3, 5.4],
        [59, foot - 1.6, 4],
        [30, 8, 3],
        [35, 7, 2.4],
      ])
        mould(ctx, egg(cx, cy, r, r * 0.6), SNOW, { rim: 0.3 });
  });
}

const LAST = 5; // the heap gets wet in so many steps
/** The heap's pictures from `dry` to wet: the water runs down from the top. */
function paintHeaps(dry, look, night) {
  const wet = paintHeap(WET_SOIL, look.grass === SNOW, night);
  const { w, h } = HEAP;
  const pixels = (heap) =>
    painted(w, h, (ctx) => ctx.drawImage(heap, 0, 0))
      .getContext("2d")
      .getImageData(0, 0, w, h).data;
  const [before, after] = [pixels(dry), pixels(wet)];
  return Array.from({ length: LAST + 1 }, (_, step) => {
    if (!step) return dry;
    const picture = makeCanvas(w, h);
    const ctx = picture.getContext("2d");
    const img = ctx.createImageData(w, h);
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        const far = Math.hypot((x - w / 2) / (w * 0.6), y / (h * 1.3)) + (bayer(x, y) - 0.5) * 0.3;
        const from = far < (step / LAST) * 1.25 ? after : before;
        for (let k = 0; k < 4; k++) img.data[i + k] = from[i + k];
      }
    ctx.putImageData(img, 0, 0);
    return picture;
  });
}
/** Crumbs that lie around the hole where the stem comes out, in front of it. */
const paintCrumbs = (night) =>
  finished(20, 9, { night }, (ctx) => {
    for (const [x, y, r] of pointsOf("4,5.4,2.6 15.4,5.6,2.6 8,6,2.4 11.8,6.2,2.4"))
      mould(ctx, egg(x, y, r, r * 0.8), WET_SOIL, { rim: 0.35 });
  });

const beds = {};
/**
 * The bed of a round, by day or by night, painted when somebody asks for it: `bed` (with the meadow), `around` (what
 * lies in the grass), `heap` (still dry), `heaps` (from dry to wet), `crumbs` (they lie in front of the stem).
 */
export function bedOf(n, night) {
  const look = lookOf(n);
  const ground = (beds[`${look.key} ${night}`] ??= lazily({
    bed: () => paintBed(look, night),
    around: () => paintAround(look, night),
    heap: () => paintHeap(SOIL, look.grass === SNOW, night),
    heaps: () => paintHeaps(ground.heap, look, night),
    crumbs: () => paintCrumbs(night),
  }));
  return ground;
}

/* ---- the sign, the lantern, the watering can ---- */

/** The sign with the round's number; its post stands in the grass at the middle of the lower edge. */
export function signOf(n, night) {
  const look = lookOf(n);
  const wide = String(n).length * 9 + 10;
  const [w, h] = [wide + 10, 36];
  return finished(w, h, { night, dim: 0.26 }, (ctx) => {
    const x = w / 2;
    mould(ctx, slab(x - 2.4, 14, 5, 21, 1, 1.6), WOOD, { shade: 0.12 });
    mould(ctx, slab(x - wide / 2, 5, wide, 17, 1.6, 1.8), (px, py) => {
      const grain = Math.sin(px * 0.35 + Math.sin(py * 0.9) * 1.6 + py * 1.3);
      return grain > 0.86 ? WOOD.slice(1) : WOOD;
    });
    for (const px of [x - wide / 2 + 2, x + wide / 2 - 3]) box(ctx, px, 13, 1, 1, WOOD[4]);
    writeNumber(ctx, n, x - wide / 2 + 6, 9, WOOD[4]);
    writeNumber(ctx, n, x - wide / 2 + 5, 8, TRIM);
    if (look.grass === SNOW) snowed(ctx);
    if (look.key === "frost") frosted(ctx);
    // what is nailed to its corner says which time of the year it is
    const mark = makeCanvas(9, 9);
    look.mark(mark.getContext("2d"));
    ctx.drawImage(inked(framed(mark)), x + wide / 2 - 7, 0);
  });
}
/** The same picture with room for a line around it. */
function framed(picture) {
  const out = makeCanvas(picture.width + 2, picture.height + 2);
  out.getContext("2d").drawImage(picture, 1, 1);
  return out;
}

/** The lantern on the sign; it is lit at night. Held at its ring, 4/1. */
export const lanternOf = (night) => {
  const picture = makeCanvas(9, 13);
  const ctx = picture.getContext("2d");
  box(ctx, 4, 1, 1, 2, TIN[2]);
  mould(ctx, slab(2, 3, 5, 2, 0.6, 0.8), TIN);
  box(ctx, 2, 5, 5, 5, night ? LAMP[2] : "#8fb0b4");
  box(ctx, 3, 5, 2, 4, night ? LAMP[0] : "#c9dedd");
  if (!night) box(ctx, 4, 7, 1, 3, "#fff3dc");
  box(ctx, 2, 10, 5, 1, TIN[2]);
  box(ctx, 1, 11, 7, 1, TIN[3]);
  return inked(picture, night);
};

// Light from its edge to its middle: a tone, and how strong it is. In the air it turns from orange to yellow. On things
// it has a dim tone, because it is laid over them with "color-dodge": they get brighter and warmer, and only what is
// dark stays dark.
const LIGHT = {
  air: [
    ["#e8812c", 0.16],
    ["#f5a03c", 0.28],
    [LAMP[2], 0.4],
    [LAMP[1], 0.52],
  ],
  things: [0.16, 0.34, 0.56, 0.8].map((strong) => ["#94703a", strong]),
};
/**
 * The light of a lamp, weaker and weaker in fat dithered steps.
 * @param {number} r How far it reaches.
 * @param {"air"|"things"} on What it falls on.
 */
export function glowOf(r, on) {
  const picture = makeCanvas(r * 2, r * 2);
  const ctx = picture.getContext("2d");
  for (let y = 0; y < r * 2; y++)
    for (let x = 0; x < r * 2; x++) {
      const step = Math.floor((1 - Math.hypot(x + 0.5 - r, y + 0.5 - r) / r) * 4.4 + bayer(x, y) * 0.9 - 0.2);
      if (step < 1) continue;
      const [tone, strong] = LIGHT[on][Math.min(3, step - 1)];
      ctx.globalAlpha = strong;
      box(ctx, x, y, 1, 1, tone);
    }
  return picture;
}

/** The watering can; its water comes out at 3/9, and it stands on its lower edge. */
export const canOf = (night) =>
  finished(40, 32, { night }, (ctx) => {
    mould(ctx, tube(curve("31,14,1.2 36.4,15,1.3 37,21,1.3 31.6,26,1.2")), TIN);
    mould(ctx, tube(curve("16,11,1.1 19,3.6,1.1 27.6,3.6,1.1 31,11,1.1")), TIN);
    mould(ctx, tube("15,26,2.5 9.4,18.4,2 5,11.4,1.8"), TIN);
    mould(ctx, egg(4.4, 9.4, 3.6, 3), TIN);
    for (const [x, y] of pointsOf("2,8 4,7 3,10 5,9")) box(ctx, x, y, 1, 1, "#3b4c57");
    mould(ctx, joined(drum(23.4, 12, 30, 8.6), egg(23.4, 29, 8.6, 1.8, 6)), (_, y) => (y > 18 && y < 24 ? BARN : TIN));
    box(ctx, 16, 18, 15, 1, TRIM);
    box(ctx, 16, 24, 15, 1, "#e2c9a0");
    mould(ctx, egg(23.4, 12, 8.6, 2.6), TIN, { shade: -0.1 });
    mould(ctx, egg(23.4, 12.4, 6.6, 1.6), ["#6f8791", "#4d616b", "#364650"], { rim: 0 });
  });

/* ---- visitors ---- */

/** The bee, with its wings up and down. */
export const beeOf = (night) =>
  [0, 1].map((down) =>
    finished(13, 12, { night, dim: 0.2 }, (ctx) => {
      mould(ctx, egg(6.4, down ? 5 : 3.4, 1.9, down ? 1.4 : 2.4), "#ffffff", { rim: 0 });
      mould(ctx, egg(9, down ? 5.2 : 3.8, 1.7, down ? 1.2 : 2.2), "#d9eef4", { rim: 0.2 });
      mould(ctx, egg(6.6, 7.6, 4.4, 3), (x) =>
        [5, 8].includes(x | 0) ? EARTHY[3] : ["#ffe98a", "#ffc93c", "#e39a24"],
      );
      mould(ctx, egg(3, 7.2, 2, 2), EARTHY[3], { rim: 0 });
      box(ctx, 2, 6, 1, 1, "#ffffff");
    }),
  );
/** The robin that comes in winter: it sits, it pecks, it flies (twice). */
export const robinOf = (night) =>
  ["sit", "peck", "up", "down"].map((pose) =>
    finished(16, 15, { night, dim: 0.2 }, (ctx) => {
      const low = pose === "peck" ? 2 : 0;
      const back = ["#c7a686", "#94735a", "#6d5243", "#4a3830"];
      mould(ctx, tube("10,8.6,1.6 14,9.6,1"), back);
      mould(ctx, egg(8, 8, 4.4, 3.9), back);
      mould(ctx, egg(6.4, 9, 3.4, 3), ["#ffc27a", "#f2743a", "#cf4a2a", "#9c3224"], { rim: 0 });
      mould(ctx, egg(6 - low, 5 + low, 3), back, { rim: 0.2 });
      mould(ctx, egg(4.9 - low, 5.8 + low, 2), ["#ffc27a", "#f2743a", "#cf4a2a"], { rim: 0 });
      box(ctx, 5 - low, 4 + low, 1, 1, EARTHY[4]);
      box(ctx, 1.6 - low * 0.6, 5 + low * 1.4, 2, 1, STRAW[2]);
      if (pose === "up") mould(ctx, blade("8,7,2 12,1.6,1.2"), back, { rim: 0.4 });
      else if (pose === "down") mould(ctx, blade("8,7,2 12.4,12,1.2"), back, { rim: 0.4 });
      else for (const x of [7, 9]) box(ctx, x, 12, 1, 2, "#8a5a3c");
    }),
  );
