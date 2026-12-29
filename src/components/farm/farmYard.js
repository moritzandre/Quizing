/* ====================================================================
   FARM YARD — the ground between the buildings, and what lies around on it
   --------------------------------------------------------------------
   Framework-free. Paths, pond, fences and beds are painted onto the ground
   (palette numbers, see farmBrush.js); everything smaller is a `thing` that
   is set down afterwards (farmProps.js, things.js). Every season tells its own
   little stories, they are the table STORIES: somebody has begun to paint the
   fence, a kite hangs in the tree, a snow hen wears a bonnet.

   In the middle of the yard there is nothing: that is where the hay wagon
   stands while a quiz is running (parkingOf). Things are behind it as far
   down as row 238, or in front of it from row 248 on. Its nose is at about
   r320, and what stands to the right of it is to be seen beside it.

   Places are written as on a television, 480 × 270 art pixels: `l` counts
   from the left edge, `r` from the right one, `c` from the middle, and `v`
   down to the lower edge. On other screens they move along.
   ==================================================================== */

import { clamp, seeded } from "../scene/pixelTools.js";
import { M, at, crook, dot, limb, line, outline, oval, poly, print, rect, snowOn } from "./farmBrush.js";
import { mound, pebble, picketFence, pond, trail } from "./farmLand.js";

/* ---- what lies where ---- */

/**
 * [thing, side + x (or one of the spots in `furnish`), y, more]. `front` = in front of the wagon and of the beds, `hot` =
 * it steams, `stove` = where its smoke comes out: to the right, and up.
 */
const ALWAYS = [
  ["hive", "l4", 238],
  ["hive", "l20", 240],
  ["bench", "l141", 234],
  ["rainbarrel", "l181", 234],
  ["letterbox", "l206", 259, { front: true }],
  ["well", "r340", 232],
  ["lanternHanging", "well", 0],
  ["bale", "r396", 235],
  ["churn", "r465", 236],
  ["churn", "r472", 238],
];

const STORIES = {
  blossom: [
    ["clogs", "l103", 236],
    ["crateSeedlings", "l62", 243],
    ["nestbox", "trunk", 0],
    ["quilt", "attic", 0],
    ["molehill", "c190", 230],
    ["molehill", "c199", 236],
    ["molehill", "r306", 238],
    ["paint", "l171", 256, { front: true }],
    ["brush", "l181", 256, { front: true }],
    ["tulips", "sill", 1],
    ["tulips", "sill", 10],
    ["daisy", "l46", 243],
    ["barrow", "r366", 243],
    ["can", "l185", 264, { front: true }],
    ["packets", "r404", 257, { front: true }],
    ["sack", "hoist", 0],
  ],
  sunflower: [
    ["pie", "sill", 5, { hot: true }],
    ["sandals", "l103", 236],
    ["hat", "l143", 230],
    ["deckchair", "r368", 243],
    ["milk", "r352", 243],
    ["daisy", "l46", 243],
    ["bale", "hoist", 0],
    ["can", "l185", 264, { front: true }],
    ["pinwheel", "r404", 264, { front: true }],
  ],
  harvest: [
    ["gourd", "sill", 0],
    ["gourd", "sill", 9],
    ["jack", "l98", 237],
    ["ladder", "l43", 240],
    ["basketApples", "l58", 243],
    ["kite", "crown", 0],
    ["stack", "c190", 223],
    ["stack", "c196", 229],
    ["leafheap", "l126", 240],
    ["rake", "l144", 238],
    ["cartPumpkins", "r376", 241],
    ["sack", "r394", 236],
    ["sack", "r401", 238],
    ["jack", "hoist", 0],
    ["pumpkins", "l196", 265, { front: true }],
    ["basketCorn", "r275", 266, { front: true }],
  ],
  snow: [
    ["candle", "sill", 7],
    ["sledge", "r370", 246],
    ["shovel", "l103", 236],
    ["feeder", "swing", 0],
    ["snowhen", "l58", 243],
    ["glasshouse", "r382", 240],
    ["bale", "hoist", 0],
    ["snowballs", "l195", 264, { front: true }],
    ["icelamp", "r404", 264, { front: true }],
  ],
  rain: [
    ["umbrella", "r366", 243],
    ["boots", "l103", 236],
    ["tulips", "l44", 242],
    ["tulips", "l53", 244],
    ["tulips", "l126", 238],
    ["tulips", "sill", 5],
    ["boat", "c214", 263, { front: true }],
    ["can", "l185", 264, { front: true }],
    ["basketCarrots", "r275", 266, { front: true }],
  ],
  wheat: [
    ["slices", "sill", 0],
    ["jug", "sill", 12],
    ["sandals", "l103", 236],
    ["blanket", "r364", 244],
    ["hat", "l143", 230],
    ["bale", "c194", 227],
    ["fork", "r410", 237],
    ["sack", "hoist", 0],
    ["can", "l185", 264, { front: true }],
    ["stack", "r404", 264, { front: true }],
  ],
  mist: [
    ["jars", "sill", 5],
    ["broom", "l103", 235],
    ["basketMushrooms", "l62", 243],
    ["leafheap", "l128", 240],
    ["boletus", "l40", 243],
    ["boletus", "l47", 245],
    ["cartBarrels", "r376", 241],
    ["crateGrapes", "r275", 266, { front: true }],
    ["barrel", "hoist", 0],
    ["lantern", "c199", 237],
    ["lantern", "c205", 219],
    ["lantern", "c219", 254, { front: true }],
    ["lantern", "r404", 264, { front: true }],
    ["pumpkins", "l196", 265, { front: true }],
  ],
  frost: [
    ["mug", "sill", 8, { hot: true }],
    ["skates", "l103", 236],
    ["sledge", "r370", 246],
    ["glasshouse", "r382", 240],
    ["sack", "hoist", 0],
    ["can", "l185", 264, { front: true }],
    ["mitten", "r278", 265, { front: true }],
    ["molehome", "r404", 264, { front: true, stove: [5, 17] }],
  ],
};

/** The scarecrow stands between the beds on the left, and dresses for the weather. */
const SCARECROW = {
  sunflower: "scarecrowSunflower",
  harvest: "scarecrowHarvest",
  snow: "scarecrowSnow",
  rain: "scarecrowRain",
  wheat: "scarecrowWheat",
  mist: "scarecrowMist",
  frost: "scarecrowFrost",
};

/** What hangs on the line, in the two seasons with a washing day. */
const WASHING = {
  sunflower: ["shirt", "sheet", "dress", "sock", "sock"],
  frost: ["johns", "sheet", "shirt", "sock"],
};

/** What else shines at night: how far, how strong, its glow, and where on it the light is: up, and to the right. */
const SHINING = {
  lanternHanging: [34, 0.9, 0.6, -12],
  icelamp: [26, 0.9, 0.45, 4],
  jack: [34, 0.9, 0.5, 6],
  lantern: [30, 0.9, 0.62, 5],
  candle: [16, 0.9, 0.45, 5],
  molehome: [20, 0.8, 0.34, 5, 4],
  glasshouse: [54, 0.8, 0, 12],
  scarecrowMist: [30, 0.9, 0.62, 17, 13],
};
/** The darker a night, the farther one sees by lamplight. */
const REACH = 1.35;

/** Crops that stand high: they get the back row on the right, sunflowers the one on the left as well. */
const TALL = ["sunflower", "corn", "leek", "pea", "wheat", "grape", "sprouts"];
/** How far apart the plants of a bed are, measured by their own width: the leaves of some reach into each other. */
const APART = {
  radish: 1,
  cabbage: 0.88,
  hellebore: 0.87,
  sunflower: 0.83,
  leek: 0.8,
  carrot: 0.78,
  corn: 0.74,
  sunflowerTall: 0.72,
  wheat: 0.58,
};
/** How the beds lie: [side, from, to, row], row 0 in front. */
const BEDS = [
  ["l", -6, 62, 1],
  ["l", -8, 72, 0],
  ["l", 82, 126, 1],
  ["l", 94, 176, 0],
  ["r", 386, 488, 1],
  ["r", 288, 398, 0],
  ["r", 410, 488, 0],
];
/** On a phone the wagon takes up all of the yard: there is only room in the corners in front of it. */
const SMALL_BEDS = [
  ["l", -6, 80, 1],
  ["l", -6, 92, 0],
  ["r", 412, 488, 1],
  ["r", 388, 488, 0],
];
/** In the season of the sunflowers some that are taller than a man grow in both corners: [side, from, to, y], one each. */
const CORNERS = [
  ["l", 23, 35, 238],
  ["l", 35, 47, 246],
  ["r", 452, 464, 246],
  ["r", 465, 477, 238],
];

/**
 * How big everything is on a screen of W × H art pixels.
 * @returns {{u: number, wide: boolean, k: number}} `u` = its shorter side, `wide` = there is a yard between house and
 *   barn; if not, it is a phone held upright. `k` = how big things are, 1 = as on a television
 */
export function sizeOf(W, H) {
  const u = Math.min(W, H);
  const wide = W > u * 1.25;
  // on a wide screen the buildings leave the middle free, however high the window is
  return { u, wide, k: clamp(wide ? Math.min(u / 270, W / 480) : u / 270, 0.72, 1.6) };
}

/**
 * Where the hay wagon stands while a quiz is running: `x` = its middle, `y` = the row of its wheels, and how much room it
 * takes, with everybody on board (see wagonRig.js). On a phone it is wider than the screen, and stands as near as the beds
 * allow: so one still sees house and barn over the hats.
 */
export function parkingOf({ W, H, margin }) {
  const { wide, k } = sizeOf(W, H);
  return { x: Math.round(margin + W / 2), y: Math.round(wide ? H * 0.911 : H - 25 * k), w: 208, high: 74 };
}

/** Where on this screen a place of the television is. */
export function ruler({ W, H, k, margin }) {
  const x = {
    l: (n) => margin + n * k,
    r: (n) => margin + W - (480 - n) * k,
    c: (n) => margin + W / 2 + (n - 240) * k,
  };
  return { ...x, x: (place) => Math.round(x[place[0]](+place.slice(1))), v: (n) => Math.round((n / 270) * H) };
}

/** How far apart plants of a kind are here. */
export const apartOf = ({ widthOf, k }, crop) => widthOf(crop) * (APART[crop] || 0.915) * clamp(k, 0.86, 1.6);

/** @returns {object[]} `{x, y, w, tall, crop, apart}`; the crops come out of the ground at y */
function layBeds(scene) {
  const { season, wide, H, k } = scene;
  const place = ruler(scene);
  const [a, b] = season.crops;
  const high = TALL.includes(a) ? a : TALL.includes(b) ? b : null;
  const low = high === a ? b : a;
  const beds = [];
  const bed = (side, from, to, y, crop, tall) => {
    const [x0, x1] = [Math.round(place[side](from)), Math.round(place[side](to))];
    const apart = apartOf(scene, crop);
    if (x1 - x0 > apart * 0.8) beds.push({ x: x0, y: Math.round(y), w: x1 - x0, tall, crop, apart });
  };
  for (const [side, from, to, row] of wide ? BEDS : SMALL_BEDS) {
    const plain = high || side === "l" ? low : b; // two low ones: one on each side
    const isHigh = !!high && row === 1 && (side === "r" || (high === "sunflower" && from < 0));
    bed(side, from, to, H - 3 * k - row * 13 * k, isHigh ? high : plain, isHigh);
  }
  if (high === "sunflower" && wide)
    for (const [side, from, to, y] of CORNERS) bed(side, from, to, place.v(y), "sunflowerTall", true);
  return beds.sort((p, q) => p.y - q.y);
}

/* ---- what is painted onto the ground ---- */

const isGrass = (c) => c >= M.grass && c < M.grass + 5;

const DOTS = {
  c: M.cloth,
  y: M.yellow + 1,
  r: M.red + 1,
  R: M.red + 2,
  v: M.violet + 1,
  V: M.violet + 2,
  g: M.green + 2,
};
const DAISY = [" c ", "cyc", " c "];
const POPPY = ["rR", " g"];
const BELL = ["v ", "vV", " g"];
const TWO = ["y ", " y"];
/** What blooms in the meadow, and how much of it. */
const BLOOMS = {
  blossom: [90, [DAISY, ["y"], TWO, BELL, ["c"]]],
  sunflower: [80, [POPPY, POPPY, ["v"], DAISY, ["y"]]],
  harvest: [26, [["V"], ["y"]]],
  rain: [70, [["y"], ["c"], DAISY, TWO]],
  wheat: [60, [POPPY, ["v"], ["y"]]],
};

/** Flowers all over the meadow, a few pixels each. */
function flowers(s, top, n, kinds) {
  const rnd = seeded(71);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * s.w);
    const y = Math.floor(top[x] + 3 + rnd() * (s.h - top[x] - 4));
    const form = kinds[Math.floor(rnd() * kinds.length)];
    if (isGrass(at(s, x, y)) && isGrass(at(s, x + 2, y - 2))) print(s, form, x - 1, y - 2, DOTS);
  }
}

/** Leaves or petals that have come down: most of them under the tree. */
function litter(s, { x, y, rx, ry, n, paint }) {
  const rnd = seeded(91);
  for (let i = 0; i < n; i++) {
    const [a, d] = [rnd() * 6.3, rnd() ** 0.7];
    const [px, py] = [Math.round(x + Math.cos(a) * d * rx), Math.round(y + Math.sin(a) * d * ry)];
    const c = at(s, px, py);
    if (!c || (c >= M.water && c < M.water + 6)) continue;
    const m = paint[Math.floor(rnd() * paint.length)];
    dot(s, px, py, m);
    if (rnd() < 0.6) dot(s, px + 1, py, m + 1);
  }
}

/** The fence of the pasture: thin, without a line around it. It follows the ground. */
function pastureFence(s, { from, to, yAt, high, gap, seed }) {
  const rnd = seeded(seed);
  const posts = [];
  for (let x = from; x <= to; x += gap) posts.push([Math.round(x), Math.round(yAt(x)), rnd() < 0.3 ? 1 : 0]);
  for (const up of [0.42, 0.86])
    for (let i = 0; i + 1 < posts.length; i++) {
      const [[ax, ay], [bx, by]] = [posts[i], posts[i + 1]];
      const sag = rnd() < 0.2 ? 1 : 0;
      line(s, ax, ay - high * up, bx, by - high * up + sag, M.plank + 1);
      line(s, ax, ay - high * up + 1, bx, by - high * up + 1 + sag, M.plank + 3);
    }
  for (const [x, y, more] of posts) {
    rect(s, x, y - high - more, 1, high + more + 1, M.plank);
    rect(s, x + 1, y - high - more, 1, high + more + 1, M.plank + 2);
  }
}

/** Reeds and cattails. */
function reeds(s, x, y, n, k, seed, dry) {
  const rnd = seeded(seed);
  const m = dry ? M.straw : M.green;
  for (let i = 0; i < n; i++) {
    const px = Math.round(x + (rnd() - 0.5) * n * 1.5);
    const high = Math.round((7 + rnd() * 8) * k);
    const lean = (rnd() - 0.5) * 4 * k;
    line(s, px, y + rnd() * 2, px + lean, y - high, m + 1 + Math.floor(rnd() * 3));
    if (rnd() < 0.36)
      rect(
        s,
        px + lean - 0.5,
        y - high - 2 * k,
        2,
        Math.round(4 * k),
        (qx) => M.bark + (qx <= px + lean - 0.5 ? 1 : 2),
      );
  }
}

/**
 * Moonlight or a lantern on the water: strokes one below the other, from the far bank towards us, broken by the ripples.
 * @param {number} m The tone of the light. @param {number} n How many rows of them.
 */
function mirrored(s, x, y, wide, n, m, rnd) {
  for (let j = 0; j < n; j++) {
    if (j > 1 && rnd() < 0.24) continue;
    const half = wide * (0.55 + rnd() * 0.45) * (1 - (j / n) * 0.5);
    const from = Math.round(x + (rnd() - 0.5) * wide * 0.7 - half);
    for (let i = from; i <= from + half * 2; i++) {
      const c = at(s, i, y + j);
      if (c >= M.water && c < M.water + 6) dot(s, i, y + j, m + (i === from || i > from + half * 2 - 1 ? 1 : 0));
    }
  }
}

const LILIES = [
  [0.42, 0.34, 3.4],
  [0.6, 0.02, 2.6],
  [0.24, 0.62, 2.8],
  [-0.1, -0.3, 2.2],
];
const STONES = [
  [-1.02, 0.1, 2],
  [-0.94, 0.5, 1.4],
  [0.96, 0.6, 2.2],
  [0.82, 0.86, 1.4],
  [1.06, 0.2, 1.4],
];
const CRACKS = [
  [-0.2, 0.3, 0.5, -0.4],
  [0.1, 0.04, 0.3, 0.6],
  [0.26, -0.16, 0.62, 0.1],
  [-0.2, 0.3, -0.05, 0.62],
];

/** On a phone it would lie below the hay wagon. So there is none, and nobody can swim in it. */
const NO_POND = { pond: { x: 0, y: 0, rx: 0, ry: 0 }, jetty: null };

function paintPond(s, rail, scene, place) {
  const { white, season, k } = scene;
  const { key, time } = season;
  const [cx, cy, rx, ry] = [Math.round(place.c(267)), place.v(225.5), Math.round(43 * k), Math.round(9 * k)];
  scene.pond = { x: cx, y: cy, rx, ry };
  scene.glints = pond(s, { cx, cy, rx, ry, seed: 6, frozen: white });
  const rnd = seeded(66);
  if (scene.night) {
    // the moon of autumn is so big that it colours the water
    const [stroke, shine] = key === "harvest" ? [6, M.lamp + 3] : [3.4, white ? M.water : M.lamp];
    mirrored(s, cx + rx * 0.06, Math.round(cy - ry * 0.7), stroke * k, Math.round(ry * 1.4), shine, rnd);
  }
  if (!white && time !== "autumn")
    for (const [fx, fy, r] of LILIES) {
      const [x, y] = [cx + fx * rx, cy + fy * ry];
      oval(s, x, y, r * k, r * 0.42 * k, (px, py, a, b) =>
        a > 0.1 && Math.abs(b) < 0.3 ? 0 : M.green + (a + b < 0 ? 1 : 2),
      );
      if (key === "sunflower" || r > 3) print(s, [" p ", "pyp"], x - 1, y - 2, { p: M.pink, y: M.yellow + 1 });
    }
  for (const [fx, fy, r] of STONES)
    pebble(s, Math.round(cx + fx * rx), Math.round(cy + fy * ry), Math.max(1, Math.round(r * k)));
  const dry = white || time === "autumn";
  reeds(rail, cx + rx * 0.82, cy - ry * 0.52, 12, k, 68, dry);
  reeds(rail, cx - rx * 0.5, cy - ry * 0.98, 7, k * 0.8, 69, dry);
  // the jetty: a few old boards
  const [jx, jy] = [cx - rx * 0.86, cy + ry * 0.92];
  const [ex, ey] = [cx - rx * 0.36, cy + ry * 0.12];
  for (const f of [0.55, 0.97]) rect(s, jx + (ex - jx) * f + 2 * k, jy + (ey - jy) * f, 2, 5 * k, M.wood + 4);
  const boards = [
    [jx - 5 * k, jy - k],
    [ex - 4 * k, ey - 1.6 * k],
    [ex + 5 * k, ey + 1.6 * k],
    [jx + 5 * k, jy + 3 * k],
  ];
  poly(s, boards, (x, y) => {
    const along = (x - jx) * 0.92 - (y - jy) * 0.6;
    return Math.floor(((along % 4) + 4) % 4) === 3
      ? M.plank + 4
      : M.plank + (Math.floor(along / 4) % 3 === 0 ? 1 : 0) + (white ? 0 : 1);
  });
  line(s, jx + 5 * k, jy + 3 * k + 1, ex + 5 * k, ey + 1.6 * k + 1, M.plank + 5);
  scene.jetty = [Math.round(ex), Math.round(ey)];
  if (key === "snow")
    // somebody has gone round in circles on the ice
    for (const [r, f] of [
      [0.62, 0.5],
      [0.4, 0.44],
    ])
      for (let a = 0; a < 6.3; a += 0.06)
        if (rnd() < 0.8) dot(s, cx + rx * 0.16 + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * f, M.water);
  if (key === "frost")
    for (const [x0, y0, x1, y1] of CRACKS) line(s, cx + x0 * rx, cy + y0 * ry, cx + x1 * rx, cy + y1 * ry, M.water);
}

/** Footprints in the snow, from one place to another. */
function steps(s, [x0, y0], [x1, y1], bend, k, rnd) {
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / (5 * k));
  for (let i = 0; i < n; i++) {
    const f = i / n;
    const [x, y] = [x0 + (x1 - x0) * f + rnd(), y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * bend + (i % 2 ? 2 : 0)];
    dot(s, x, y, M.snow + 3);
    dot(s, x + 1, y, M.snow + 4);
    dot(s, x, y + 1, M.snow + 2);
  }
}

/** Where, how big, and the light it mirrors at night: the moon, or a lantern. */
const PUDDLES = [
  ["c214", 262, 17, 3.4, M.lamp],
  ["l136", 240, 10, 2.1, M.lamp + 2],
  ["c206", 243, 9, 1.9, M.lamp + 2],
  ["r428", 242, 15, 2.6, M.lamp + 2],
  ["r370", 248, 9, 1.8, M.lamp + 2],
];
/** Puddles; they glitter like the pond. */
function paintPuddles(s, place, { k, noise, night, glints }) {
  const rnd = seeded(95);
  return PUDDLES.map(([where, v, rx, ry, light]) => {
    const [x, y] = [place.x(where), place.v(v)];
    oval(s, x, y, rx * k + 1, ry * k + 1, (px, py, a, b) =>
      a * a + b * b < 0.7 + noise(px / 4, py) * 0.5 ? M.path + 3 : 0,
    );
    oval(s, x, y, rx * k, ry * k, (px, py, a, b) =>
      a * a + b * b < 0.62 + noise(px / 4, py) * 0.5
        ? M.water + (b < -0.3 ? 3 : (py + Math.floor(px / 5)) % 3 === 0 ? 0 : 1)
        : 0,
    );
    if (night) mirrored(s, x - rx * 0.4 * k, Math.round(y - ry * 0.6 * k), 3 * k, Math.round(ry * 1.5 * k), light, rnd);
    for (let i = 0; i < 3; i++)
      glints.push([
        Math.round(x + (rnd() - 0.5) * rx * k),
        Math.round(y + (rnd() - 0.3) * ry * 0.8 * k),
        2 + Math.floor(rnd() * 3),
      ]);
    return { x, y, rx: rx * k, ry: ry * k };
  });
}

/**
 * Everything that is painted onto the meadow before the buildings stand on it.
 * @param {object} s The sheet of the near layer.
 * @param {object} rail The sheet of whatever stands in front of the pasture, see paintNear in farmPainter.js.
 * @param {object} scene
 */
export function* paintGround(s, rail, scene) {
  const { H, w, h, k, white, wide, season, noise, meadowTop: top } = scene;
  const { key, time } = season;
  const place = ruler(scene);
  const p = (list) => list.map(([x, y, r]) => [place.x(x), (y / 270) * H, r * k]);
  if (BLOOMS[key]) flowers(s, top, BLOOMS[key][0] * ((w * (H - top[0])) / 32000), BLOOMS[key][1]);

  /* the paths: one into the valley, one to each door */
  const wayIn = p([
    ["c234", 280, 34],
    ["c230", 264, 25],
    ["c225", 250, 17],
    ["c221", 239, 10.5],
    ["c220", 230, 7],
    ["c216", 222, 4.8],
    ["c211", 215, 3.4],
    ["c207", 208, 2.4],
  ]);
  const toHouse = p(
    wide
      ? [
          ["c226", 249, 9],
          ["c206", 243, 7],
          ["l172", 239, 6],
          ["l140", 235, 7],
          ["l118", 233, 10],
        ]
      : [
          ["c226", 249, 9],
          ["l110", 238, 7],
          ["l86", 233, 10],
        ],
  );
  const toBarn = p([
    ["c234", 252, 11],
    ["c262", 248, 8],
    ["r330", 246, 7],
    ["r362", 243, 8],
    ["r421", 237, 16],
  ]);
  // where the wagon comes in and where it leaves
  const wheels = p([
    ["l128", 246, 5],
    ["c224", 247, 8],
    ["r330", 246, 7],
    ["r372", 245, 6],
    ["r440", 244, 7],
    ["r500", 244, 7],
  ]);
  for (const way of [toHouse, wheels, toBarn, wayIn]) trail(s, way, { noise, squash: 0.31 });
  scene.path = wayIn.map(([x, y]) => [x, y]);
  yield;

  /* the pasture: the far end of the meadow, behind its fence. On a phone the houses hide it, so the yard has to do */
  if (wide) {
    const yAt = (x) => top[clamp(Math.round(x), 0, w - 1)] + 11 * k;
    const gate = place.c(213);
    const [from, to] = [place.l(170), place.r(354)];
    const rails = { yAt, high: 9 * k, gap: 13 * k };
    pastureFence(rail, { ...rails, from, to: gate - 7 * k, seed: 81 });
    pastureFence(rail, { ...rails, from: gate + 7 * k, to, seed: 82 });
    scene.fence = { x: Math.round(from), y: Math.round(yAt(gate)), w: Math.round(to - from), high: Math.round(9 * k) };
    scene.gate = [Math.round(gate), Math.round(yAt(gate))];
    scene.pasture = { x: scene.fence.x, y: Math.round(yAt(gate) - 3 * k), w: scene.fence.w, deep: Math.round(7 * k) };
  } else {
    const [from, to] = [place.c(262), place.r(476)];
    scene.pasture = { x: Math.round(from), y: place.v(252), w: Math.round(to - from), deep: Math.round(9 * k) };
  }
  if (wide) paintPond(s, rail, scene, place);
  else Object.assign(scene, NO_POND, { glints: [] }); // (puddles add theirs to it)
  yield;

  /* what has fallen from the tree, been trodden into the snow, or been left by the rain */
  const under = { x: place.l(wide ? 32 : 10), y: place.v(243), ry: 14 * k };
  if (key === "blossom") litter(s, { ...under, rx: 74 * k, n: 130, paint: [M.leaf, M.leaf + 1, M.leaf + 2] });
  if (key === "harvest")
    litter(s, { ...under, rx: 110 * k, n: 210, paint: [M.leaf, M.leaf + 1, M.leaf + 2, M.leaf + 3, M.bloom + 2] });
  if (key === "mist")
    litter(s, { ...under, rx: 120 * k, n: 260, paint: [M.leaf, M.leaf + 1, M.leaf + 2, M.leaf + 3, M.bloom + 1] });
  if (time === "winter") {
    const rnd = seeded(94);
    const door = [place.l(wide ? 125 : 90), place.v(236)];
    steps(s, door, [place.r(wide ? 408 : 420), place.v(237)], 11 * k, k, rnd);
    steps(s, door, [place.c(246), place.v(234)], 4 * k, k, rnd);
  }
  scene.puddles = key === "rain" ? paintPuddles(s, place, scene) : [];
  if (key === "mist")
    // where the elves have been dancing
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.28;
      const cap = i % 3 ? ["rR", "Rr", " a"] : ["rRr", "RrR", " a "];
      print(s, cap, place.l(190) + Math.cos(a) * 15 * k, place.v(230) + Math.sin(a) * 4 * k - 2, {
        r: M.red + 1,
        R: M.red + 2,
        a: M.plaster + 1,
      });
    }
  yield;

  /* the beds, and straw in front of the barn */
  const rnd = seeded(75);
  scene.beds = layBeds(scene);
  for (const bed of scene.beds) {
    mound(s, bed, k, { rnd, white, wet: key === "rain" });
    yield;
  }
  for (let i = 0; i < 40 * k; i++) {
    const [x, y] = [place.r(421) + (rnd() - 0.5) * 60 * k, place.v(236) + (rnd() - 0.4) * 8 * k];
    if (y < h) line(s, x, y, x + 1 + rnd() * 2, y - rnd(), M.straw + (rnd() < 0.5 ? 1 : 2));
  }
}

/** The white fence in front of the house. In spring somebody has only got half way with the paint. */
export function yardFence({ k, white, season }) {
  const n = 12;
  const painted = season.key === "blossom" ? 5 : n;
  const { sheet, heads, x, y } = picketFence(n, Math.round(10 * k), {
    paintOf: (i) => (i < painted ? M.trim : M.plank),
  });
  const bent = crook(
    sheet,
    () => 0,
    (px) => Math.sin(px * 0.21) * 0.9,
  );
  if (white) snowOn(bent.sheet, 2);
  return { sheet: outline(bent.sheet), x, y, heads };
}

/** The pole for the washing line, whose other end is tied to the house. @returns {Array | null} from, to, what hangs there */
export function washingDay(rail, scene) {
  const { season, k, z, house, wide } = scene;
  if (!WASHING[season.key] || !wide) return null;
  const place = ruler(scene);
  const [x, y] = [place.x("l228"), place.v(236)];
  const top = y - z(28);
  limb(
    rail,
    [
      [x, y, 1.1 * k],
      [x + 1, top, 0.9 * k],
    ],
    (px, py, side) => M.wood + (side < 0 ? 1 : 3),
  );
  rect(rail, x - z(3), top + z(2), z(7), 1, M.wood + 1);
  rect(rail, x - z(3), top + z(2) + 1, z(7), 1, M.wood + 3);
  return [house.post, [x - 1, top + z(2)], WASHING[season.key]];
}

/* ---- what is set down ---- */

/**
 * Everything that stands or lies around: `{name, x, y, front?, hot?, spot?, hangs?}`, already on this screen, from back
 * to front. It stands on y, or it `hangs` from there; `spot` = it doesn't stand on the ground, but behind whatever does
 * so in front of the row `depth`.
 */
export function furnish(scene) {
  const place = ruler(scene);
  const { house, barn, tree, k, wide, season } = scene;
  const spots = {
    sill: (n) => [house.sill.x + (4 + n) * k, house.sill.y - 1],
    attic: () => [house.windows[1].x + house.windows[1].w / 2, house.windows[1].y + house.windows[1].h + 13],
    trunk: () => [tree.hole[0] + 1, tree.hole[1] - 6 * k],
    crown: () => [tree.crown.x + 26 * k, tree.crown.y - 14 * k],
    swing: () => tree.swing,
    hoist: () => barn.hoist,
    well: () => [place.x("r326"), place.v(211)],
  };
  const list = [];
  const scarecrow = [SCARECROW[season.key] || "scarecrow", "l83", 263, { front: true, scarecrow: true }];
  for (const [name, where, y, more = {}] of [...ALWAYS, ...STORIES[season.key], scarecrow]) {
    if (!wide && (where === "attic" || where === "well")) continue;
    if (spots[where]) {
      const [px, py] = spots[where](y);
      const hangs = where === "hoist" || where === "well";
      const depth = hangs ? place.v(234) : py; // the well itself is behind its lantern
      list.push({ name, x: Math.round(px), y: Math.round(py), spot: where, hangs, depth, ...more });
      continue;
    }
    let [side, x] = [where[0], +where.slice(1)];
    if (!wide) {
      // on a phone house and tree stand closer to the edge, and there is nothing in between
      if (side === "l") x -= 32;
      if (side === "c" || (side === "l" && (x < 14 || x > 96)) || (side === "r" && x < 360) || more.front) continue;
    }
    // where the house is smaller, the scarecrow stands deeper in the beds: it is always the same size
    const deeper = more.scarecrow ? Math.max(0, 1 - k) * 28 : 0;
    list.push({ name, x: Math.round(place[side](x)), y: Math.round(place.v(y) + deeper), ...more });
  }
  return list.sort((a, b) => (a.depth ?? a.y) - (b.depth ?? b.y));
}

/**
 * Where light comes from at night: `{x, y, r, power, flat?, halo?}`, see lampLight in farmBrush.js; `halo` = how much one
 * sees it glow in the air.
 */
export function lampsOf({ house, barn, yard, k }, things, hang) {
  const lamps = [];
  const lamp = (x, y, r, power, halo = 0) => lamps.push({ x, y, r: r * REACH * k, power, halo });
  const pool = (x, y, r, power) => lamps.push({ x, y, r: r * REACH * k, flat: 0.3, power });
  for (const p of [...house.windows, ...barn.windows])
    lamp(p.x + p.w / 2, p.y + p.h / 2, p.small ? 9 : (p.w / k) * 1.2 + 13, 0.62);
  const big = house.windows[2];
  pool(big.x + big.w / 2, yard + 5 * k, 46, 0.7);
  for (const [x, y] of house.lanterns) {
    lamp(x, y, 38, 0.9, 0.62);
    pool(x - 4 * k, yard + 2 * k, 48, 0.8);
  }
  const { x, y, w } = barn.door;
  lamp(x + w / 2, y - 14 * k, 46, 0.75);
  pool(x + w / 2, y + 8 * k, 62, 0.9);
  for (const [lx, ly] of barn.lanterns) lamp(lx, ly, 14, 0.4, 0.6);
  for (const t of things) {
    if (!SHINING[t.name]) continue;
    const [r, power, glow, up, right = 0] = SHINING[t.name];
    lamp(t.x + right, t.y - up, r, power, glow);
    if (!t.spot) pool(t.x + right, t.y, r * 1.3, power * 0.9);
    if (t.spot === "well") pool(t.x, yard + 4 * k, r * 1.3, power * 0.9);
  }
  if (hang?.lamp) {
    lamp(hang.x, hang.y + hang.long + 6 * k, 40, 0.9, 0.7);
    pool(hang.x, yard + 8 * k, 46, 0.7);
  }
  return lamps;
}
