/* ====================================================================
   FRAME COVERS — what a picture on the barn wall is hidden behind
   --------------------------------------------------------------------
   Framework-free. Sods of turf that come loose and fall, old planks whose
   nails give way; and for the effects that blur, coarsen or enlarge the
   picture itself: morning mist with dew, a picture laid out in seeds, and
   the grass in front of somebody who looks very closely. Which piece leaves
   when is up to scene/pictures.js.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { createParticles } from "../scene/particles.js";
import { GRIDS, createCovers, goneAt } from "../scene/pictures.js";
import {
  between,
  clamp,
  fractal,
  makeCanvas,
  oneOf,
  pack,
  paintPixels,
  seeded,
  smooth,
  valueNoise,
} from "../scene/pixelTools.js";
import { IRON } from "./frameArt.js";
import { develop, dot, ink, noise, outline, print, rect, sheet } from "./frameTools.js";
import { INK, SOIL, STONE, WET_SOIL } from "./palette.js";

const FALL = 430; // how fast things fall, in art pixels per second²

/** What lies on the picture is what everybody looks at: by night it only gets a little darker. */
function shown(s, night) {
  if (!night) return develop(s);
  const px = s.px.map((c) =>
    c ? pack((c & 255) * 0.82, ((c >> 8) & 255) * 0.84, ((c >> 16) & 255) * 0.92 + 6, c >>> 24) : 0,
  );
  return develop({ ...s, px });
}

/* ---- sods ---- */

/** Three meadows: a fresh one, a deep one and a sunny one. From light to dark. */
const GRASS = [
  ["#dcf383", "#aedd5c", "#86c648", "#61a43b", "#45823a", "#2c5d2c"],
  ["#c2e68c", "#86c969", "#5aab54", "#3f8c48", "#2f7040", "#1f5236"],
  ["#eef08c", "#cddb5e", "#a5c149", "#80a13c", "#607f34", "#41602b"],
].map((tones) => tones.map(ink));
const EARTH = [...SOIL, WET_SOIL[2], WET_SOIL[3]].map(ink);

// prettier-ignore
const SMALL = {
  daisy: [
    " w ",
    "wyw",
    " wG",
  ],
  buttercup: [
    "yY",
    "YoG",
  ],
  clover: [
    " a a ",
    "aabaa",
    " bgb ",
    "  g  ",
  ],
  poppy: [
    " rr  ",
    "rrRrr ",
    "rRkkRG",
    " RkRRG",
    "  RRG ",
  ],
  bell: [
    "l l",
    "Ll ",
    " L ",
    " g ",
  ],
  tuft: [
    "a   a ",
    "ab ab ",
    " babba",
    " gbbg ",
    "  gg  ",
  ],
  stone: [
    "  11  ",
    " 11223",
    "112233",
    "122334",
    " 3344G",
  ],
  pebble: [
    "12",
    "23",
  ],
  sprout: [
    "a a",
    "bab",
    " g ",
  ],
  lettuce: [
    "  aba  ",
    " babab ",
    "abaaabG",
    "babababG",
    " gbabgG",
    "  gbgG ",
  ],
  mushroom: [
    " mM  ",
    "mMMNG",
    "NvuN ",
    " vuG ",
  ],
  root: [
    "t     ",
    " tt  t",
    "   TT ",
    "    T ",
  ],
};
// prettier-ignore
const TINTS = {
  w: "#ffffff", y: "#ffd23e", Y: "#ffe45c", o: "#e0a020", G: "#2c5d2c", g: "#45823a", a: "#cdec74", b: "#8fcc4c",
  r: "#ff7050", R: "#d83a30", k: "#4a1518", l: "#b9b4ff", L: "#7f78e0", m: "#e2ab6c", M: "#b97a42", N: "#80502a",
  v: "#fff3dc", u: "#d8c39c", t: "#c79a6a", T: "#a5774a", 1: STONE[0], 2: STONE[1], 3: STONE[2], 4: STONE[3],
};

/** What is where: a patchwork in which no two neighbours are the same. */
// prettier-ignore
const BEDS = [
  "plain", "daisy", "tuft", "furrow", "clover", "bell", "stone", "buttercup",
  "sprout", "daisy", "poppy", "roots", "plain", "lettuce", "mushroom", "tuft",
];
const bedAt = ({ c, r }) => BEDS[(c * 7 + r * 5 + ((c * r) % 3)) % BEDS.length];
const TILLED = ["furrow", "sprout", "roots", "lettuce"];
/** Somebody lives under this one. */
const hasWorm = ({ i, w }) => i % 8 === 3 && w > 7;

/** A sod, seen from above: a cushion of grass, or a piece of a bed, with rough edges on dark soil. */
function sod(cell) {
  const { i, c, r, w, h } = cell;
  const s = sheet(w, h);
  const rnd = seeded(i * 97 + 5);
  const bed = bedAt(cell);
  const tilled = TILLED.includes(bed);
  const green = GRASS[(c + r * 2 + (i % 5 === 0 ? 1 : 0)) % 3];
  rect(s, 0, 0, w, h, EARTH[5]);
  const rough = (n, k) => (noise(n * 0.8 + k * 9.3 + i * 3.1, k * 5) > 0.6 ? 1 : 0);
  const top = h - 3; // below that you see its side
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const [left, right] = [rough(y, 0), w - 2 - rough(y, 1)];
      const [upper, lower] = [rough(x, 2), h - 2 - rough(x, 3)];
      const corner = Math.min(x - left, right - x) + Math.min(y - upper, lower - y);
      if (x < left || x > right || y < upper || y > lower || corner < 2) continue;
      if (y >= top) {
        dot(s, x, y, EARTH[y === top ? 1 : 3]);
        continue;
      }
      // it bulges: light on the upper left, dark on the lower right
      const [nx, ny] = [((x + 0.5) / (w - 1)) * 2 - 1, ((y + 0.5) / top) * 2 - 1];
      const ragged = noise(x * 0.55 + i * 5.3, y * 0.4 + i) - 0.5;
      const bulge = nx * 0.6 + ny * 0.8 + ragged * 0.9;
      if (tilled) {
        const row = (y + 1 + (noise(x * 0.35 + i, 3) > 0.55 ? 1 : 0)) % 4;
        dot(s, x, y, EARTH[clamp([0, 1, 2, 4][row] + (bulge > 0.85 ? 1 : 0), 0, 4)]);
      } else dot(s, x, y, green[bulge < -0.72 ? 1 : bulge > 0.62 ? 3 : 2]);
    }
  if (!tilled) {
    // blades of grass, one here, one there, and a few that hang over the edge
    for (let y = 2; y < top - 1; y += 3)
      for (let x = 1 + ((y * 5 + i) % 3); x < w - 3; x += 4) {
        const [bx, by] = [x + Math.floor(rnd() * 2), y + Math.floor(rnd() * 2)];
        if (rnd() < 0.3) continue;
        dot(s, bx, by, green[0]);
        dot(s, bx, by + 1, green[1]);
        dot(s, bx + 1, by + 1, green[4]);
      }
    for (let x = 2; x < w - 3; x++) if (rnd() < 0.55) rect(s, x, top, 1, 1 + Math.floor(rnd() * 2), green[3 + (x % 2)]);
  }
  const put = (name, x, y) => {
    const rows = SMALL[name];
    print(s, rows, Math.round(clamp(x, 0, w - rows[0].length)), Math.round(clamp(y, 0, top - rows.length + 1)), TINTS);
  };
  const some = (name, n) => {
    for (let k = 0; k < n; k++) put(name, ((k + 0.15 + rnd() * 0.5) * w) / n, 1 + rnd() * (top - 4));
  };
  if (bed === "daisy") some("daisy", w > 9 ? 3 : 1);
  if (bed === "buttercup") some("buttercup", w > 9 ? 3 : 2);
  if (bed === "bell") some("bell", w > 9 ? 3 : 1);
  if (bed === "clover") some("clover", w > 11 ? 2 : 1);
  if (bed === "poppy") put("poppy", w / 2 - 3 + rnd() * 2, 2 + rnd() * 2);
  if (bed === "tuft") some("tuft", w > 13 ? 2 : 1);
  if (bed === "stone") put("stone", w / 2 - 3 + rnd() * 2, 2 + rnd() * 3);
  if (bed === "mushroom") some("mushroom", w > 12 ? 2 : 1);
  if (bed === "lettuce") put("lettuce", (w - 8) / 2, 2);
  if (bed === "sprout") some("sprout", w > 9 ? 3 : 1);
  if (bed === "roots") {
    put("root", w / 2 - 4, 2);
    put("pebble", w * 0.7, 6);
  }
  if (bed === "furrow") put("pebble", w * 0.25, 3);
  return s;
}

const WORM = ["#ffc3b8", "#f09086", "#c46460", "#7a3438"];
/** It has been sleeping so well. `y` = the top of its head. */
function drawWorm(ctx, x, y, t) {
  const at = (k) => Math.round(x + Math.sin(t * 24 + k * 0.8) * (0.4 + k * 0.13));
  ctx.fillStyle = WORM[3];
  for (let k = 0; k < 10; k++) ctx.fillRect(at(k) - 2, y + k, 5, 1);
  ctx.fillRect(at(0) - 1, y - 1, 3, 1);
  ctx.fillRect(at(9) - 1, y + 10, 3, 1);
  for (let k = 0; k < 10; k++) {
    ctx.fillStyle = k % 3 === 2 ? WORM[2] : WORM[1];
    ctx.fillRect(at(k) - 1, y + k, 3, 1);
    ctx.fillStyle = k % 3 === 2 ? WORM[1] : WORM[0];
    ctx.fillRect(at(k) - 1, y + k, 1, 1);
  }
  // what big eyes it makes
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(at(1) - 2, y + 1, 2, 2);
  ctx.fillRect(at(1) + 1, y + 1, 2, 2);
  ctx.fillStyle = INK.day;
  ctx.fillRect(at(1) - 1, y + 2, 1, 1);
  ctx.fillRect(at(1) + 1, y + 2, 1, 1);
  ctx.fillRect(at(4), y + 4, 1, 1);
}

const CRUMBS = ["#a87245", "#8a5a35", "#6d4427", "#4f2f1a", "#7fc044"];
const HANGS = 0.16; // so long it hangs on by a corner
const STARTLED = 0.62; // so long the worm wonders where its roof is
const SODS = {
  paint: sod,
  /** What crumbles when it comes off. */
  begins({ x, y, w, h }, add, many) {
    for (let k = 0; k < (many ? 2 : 7); k++)
      add({
        x: x + Math.random() * w,
        y: y + between(0.4, 1) * h,
        vx: between(-16, 16),
        vy: between(-26, 10),
        g: 300,
        life: between(0.5, 1.1),
        size: oneOf([1, 2, 2]),
        color: oneOf(CRUMBS),
      });
  },
  /** It sags, comes off, and falls down behind the ledge. */
  leaves(ctx, piece, H) {
    const { sprite, x, w, h, luck, age } = piece;
    const side = luck < 0.5 ? -1 : 1;
    const sags = Math.min(age / HANGS, 1);
    const falling = Math.max(0, age - HANGS);
    const y = piece.y + sags * 1.5 + (FALL / 2) * falling * falling;
    const there = y < H + 8;
    if (there) {
      ctx.save();
      if (falling) ctx.translate(x + w / 2 + (luck - 0.5) * 26 * falling, y + h / 2);
      else ctx.translate(x + w / 2 + (side * w) / 2, y);
      ctx.rotate((luck - 0.5) * 6 * falling - side * sags * 0.12);
      ctx.drawImage(sprite, falling ? -w / 2 : side > 0 ? -w : 0, falling ? -h / 2 : 0);
      ctx.restore();
    }
    if (!hasWorm(piece)) return there;
    if (age < HANGS) return true;
    const drop = Math.max(0, age - STARTLED);
    const jump = Math.sin(clamp((age - HANGS) / 0.18, 0, 1) * Math.PI) * 3;
    const at = Math.round(piece.y + 2 - jump + (FALL / 2) * drop * drop);
    if (at < H + 2) drawWorm(ctx, Math.round(x + w / 2), at, age);
    return at < H + 2;
  },
};

/* ---- planks ---- */

/** Old timber of all kinds, from light to dark; the last tone is the gap below it. */
const LUMBER = {
  raw: ["#f0cb90", "#d3a062", "#b57f49", "#8f5f33", "#40260f"],
  grey: ["#d9cebb", "#b5aa97", "#948978", "#74695b", "#352d26"],
  red: ["#e28a6c", "#c65640", "#a93d2d", "#872c21", "#3a130e"],
  green: ["#c3e2d0", "#8fbfae", "#6c9e90", "#51796f", "#20403b"],
  white: ["#fffaf0", "#f1e6cf", "#dccdb0", "#b8a789", "#4c4133"],
  oak: ["#c79158", "#9d653b", "#7c4a28", "#5f361c", "#28150a"],
};
// prettier-ignore
const PILE = [
  "raw", "red", "grey", "oak", "white", "raw", "green", "oak", "grey", "red", "raw", "white", "oak", "green",
];
const NAILS = 5; // how far from the ends they are

function plank({ r, w, h }) {
  const s = sheet(w, h);
  const kind = PILE[r % PILE.length];
  const tones = LUMBER[kind].map(ink);
  const bare = LUMBER.raw.map(ink);
  const painted = kind === "red" || kind === "green" || kind === "white";
  const rnd = seeded(r * 71 + 9);
  const place = r * 11.7; // where in the noise it is
  const many = Math.max(1, Math.round(w / 60));
  const knots = Array.from({ length: many }, (_, k) => ({
    x: ((k + 0.2 + rnd() * 0.6) * w) / many,
    y: 2 + rnd() * (h - 5),
    r: 1.1 + rnd() * 0.7,
  }));
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w; x++) {
      let bent = y;
      let knot = -1;
      for (const k of knots) {
        const [dx, dy] = [(x - k.x) / 1.8, y - k.y];
        const d = Math.hypot(dx, dy);
        if (d < k.r + 1) knot = d < k.r * 0.6 ? 4 : d < k.r + 0.3 ? 3 : 1;
        bent -= Math.sign(dy) * 1.3 * Math.exp(-(dx * dx) / (k.r * 3)) * Math.max(0, 1 - Math.abs(dy) / 5);
      }
      const worn = painted && noise(x * 0.06, y * 0.45 + place) > 0.74 - (y === 0 || y === h - 2 ? 0.12 : 0);
      const streak = noise(x * 0.045, bent * 1.3 + place) - 0.5;
      const fine = noise(x * 0.3, bent * 2.1 + place) - 0.5;
      const f = y === 0 ? 0 : y === h - 2 ? 0.75 : 0.42 + streak * (painted ? 0.7 : 1) + fine * 0.3;
      const tone = knot >= 0 && !painted ? knot : clamp(Math.floor(f * 4 + (bayer(x, y) - 0.5) * 0.4), 0, 3);
      dot(s, x, y, (worn ? bare : tones)[tone]);
    }
  rect(s, 0, h - 1, w, 1, tones[4]);
  // a crack from one end
  const long = 4 + rnd() * Math.min(16, w * 0.15);
  const from = rnd() < 0.5;
  for (let k = 0; k < long; k++) dot(s, from ? k : w - 1 - k, 2 + (r % 3), tones[4]);
  for (const x of [NAILS, w - NAILS - 2]) {
    const y = (h >> 1) - 1;
    rect(s, x, y + 1, 3, 2, tones[3]); // its shadow
    rect(s, x, y, 2, 2, ink(IRON[2]));
    dot(s, x, y, ink(IRON[0]));
    dot(s, x + 1, y + 1, ink(IRON[3]));
  }
  return s;
}

const SPLINTERS = ["#f0cb90", "#d3a062", "#8f5f33", "#d9cebb"];
/** A nail jumps out of the wood, towards the middle. */
function popNail(add, x, y, away) {
  add({ x, y, vx: away * between(16, 40), vy: between(-70, -44), g: 260, life: 1.4, size: 2, color: IRON[0] });
  for (let k = 0; k < 6; k++)
    add({
      x: x + between(-3, 3),
      y,
      vx: between(-22, 22),
      vy: between(-34, 6),
      g: 240,
      life: between(0.4, 0.8),
      size: oneOf([1, 1, 2]),
      color: oneOf(SPLINTERS),
    });
}
const HOLDS = 0.46; // so long the second nail holds
const PLANKS = {
  paint: plank,
  begins({ w, h, y, luck }, add) {
    const right = luck >= 0.5;
    popNail(add, right ? w - NAILS : NAILS, y + h / 2, right ? -1 : 1);
  },
  /** One nail has popped out: it swings down around the other one, until that gives way, too. */
  leaves(ctx, piece, H, add) {
    const { sprite, w, h, y, luck, age } = piece;
    const side = luck < 0.5 ? 1 : -1; // where it still holds
    const pull = Math.min(5, 640 / w); // short ones swing faster
    const t = Math.min(age, HOLDS);
    const free = Math.max(0, age - HOLDS);
    const turned = Math.min(1.15, (pull * t * t) / 2) + pull * HOLDS * 0.8 * free;
    const fallen = (FALL / 2) * free * free;
    const pin = side * (w / 2 - NAILS - 1);
    if (y + fallen > H + w * 0.2 + 12) return false;
    if (free && !piece.free) {
      piece.free = true;
      popNail(add, w / 2 + pin, y + h / 2, -side);
    }
    ctx.save();
    ctx.translate(w / 2 + pin, y + h / 2 + fallen);
    ctx.rotate(-side * turned);
    ctx.drawImage(sprite, -w / 2 - pin, -h / 2);
    ctx.restore();
    return true;
  },
};

/* ---- mist, seeds, grass ---- */

/** Morning mist in front of a blurred picture, which lifts; and dew that runs down. */
function createMist(W, H) {
  const size = W > 210 ? 16 : 8;
  const scale = size / W;
  const layer = (seed, tall, speed) => {
    const sky = valueNoise(seeded(seed), size); // it has to go on where it comes around again
    const clouds = new Float32Array(W * H); // it is painted again and again while it lifts, so these are kept
    for (let y = 0, i = 0; y < H; y++)
      for (let x = 0; x < W; x++, i++) clouds[i] = (fractal(sky, x * scale, y * scale * 1.8, 3) - 0.5) * 1.9;
    return { clouds, tall, speed, canvas: makeCanvas(W, H) };
  };
  const layers = [layer(5, 1, 2.6), layer(8, 0.66, -4.2)];
  let painted = "";
  const paint = (reach, night) => {
    const color = night ? [150, 178, 206] : [240, 247, 250];
    const tones = [0, 66, 118, 168].map((a) => pack(...color, a));
    for (const { clouds, tall, canvas } of layers) {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, W, H);
      const [low, high] = [reach * tall, reach * tall * 0.42];
      paintPixels(ctx, W, H, (x, y) => {
        const f = Math.max(1 - (H - 1 - y) / low, 1 - y / high);
        if (f < -0.6) return 0;
        return tones[clamp(Math.floor((f + clouds[y * W + x]) * 2.6 + 0.2 + bayer(x, y) * 0.34), 0, 3)];
      });
    }
  };
  const drops = Array.from({ length: clamp(Math.round(W / 11), 4, 22) }, (_, i) => ({
    luck: (i * 0.618) % 1,
    wait: 7 + ((i * 5) % 9),
  }));
  return (ctx, t, clear, night) => {
    const reach = Math.round((1 - smooth(0, 0.92, clear)) * 40);
    if (`${reach} ${night}` !== painted) {
      paint(reach, night);
      painted = `${reach} ${night}`;
    }
    for (const { canvas, tall, speed } of reach > 0 ? layers : []) {
      const x = (((t * speed) % W) + W) % W;
      const drift = (y, h) => {
        ctx.drawImage(canvas, 0, y, W, h, x, y, W, h);
        ctx.drawImage(canvas, 0, y, W, h, x - W, y, W, h);
      };
      // there is nothing between the bank below and the one above
      const low = Math.min(H, Math.ceil(reach * tall * 1.6) + 1);
      drift(H - low, low);
      drift(0, Math.min(H - low, Math.ceil(reach * tall * 0.68) + 1));
    }
    drops.forEach(({ luck, wait }, i) => {
      if (clear > 0.35 + luck * 0.6) return;
      const time = t / wait + luck;
      const round = Math.floor(time);
      const age = (time - round) * wait;
      const x = Math.round((((i * 0.7549 + round * 0.4656) % 1) * 0.94 + 0.03) * W);
      const run = Math.max(0, age - (wait - 1.6));
      const y = Math.round((((i * 0.5698 + round * 0.3247) % 1) * 0.7 + 0.08) * H + run * run * 38);
      const r = age < 0.5 ? 1 : 2;
      ctx.fillStyle = "rgb(18 38 54 / 0.34)";
      ctx.fillRect(x - r, y, r * 2 + 1, r);
      ctx.fillRect(x - r + 1, y + r, r * 2 - 1, 1);
      ctx.fillStyle = "rgb(255 255 255 / 0.4)";
      ctx.fillRect(x - r + 1, y - r + 1, r * 2 - 1, r + 1);
      if (run > 0) ctx.fillRect(x, y - 3 - Math.round(run * 9), 1, 2 + Math.round(run * 9));
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x - r + 1, y - r + 1, 1, 1);
    });
  };
}

const SEEDS = ["#ffd84e", "#e0a13e", "#8a5a35", "#fff0c4"];
/** A picture laid out in seeds, as they do it for the harvest festival; they trickle away one by one. */
function createSeeds(W, H, add) {
  // no stronger than what the other editions lay on it, or this picture would be the harder one
  const [gap, low] = [84, 32].map((a) => pack(30, 16, 8, a));
  const [high, shine] = [36, 92].map((a) => pack(255, 248, 226, a));
  const all = makeCanvas(W, H);
  paintPixels(all.getContext("2d"), W, H, (x, y) => {
    const r = Math.floor(y / 3);
    const [i, j] = [(x + (r % 2) * 2) % 4, y % 3];
    if ((i === 0 || i === 3) && j !== 1) return gap;
    if (j === 0) return i === 1 ? shine : high;
    if (j === 2) return low;
    return i === 0 ? high : i === 3 ? low : noise(x * 0.7 + 9, r * 5.7) > 0.6 ? high : 0;
  });
  const seeds = [];
  for (let r = 0; r * 3 < H; r++)
    for (let c = 0; c * 4 < W + 2; c++)
      seeds.push({ x: c * 4 - (r % 2) * 2, y: r * 3, when: 0.35 + 0.5 * noise(c * 7.31, r * 3.77) });
  seeds.sort((a, b) => a.when - b.when);
  const left = makeCanvas(W, H); // those that are still there
  const own = left.getContext("2d");
  let gone = Infinity;
  return (ctx, t, clear) => {
    const anew = gone > seeds.length || (gone > 0 && seeds[gone - 1].when > clear);
    if (anew) {
      own.clearRect(0, 0, W, H);
      own.drawImage(all, 0, 0);
      gone = 0;
    }
    for (; gone < seeds.length && seeds[gone].when <= clear; gone++) {
      const { x, y } = seeds[gone];
      own.clearRect(x, y, 4, 3);
      if (anew || gone % 12) continue; // you see one in a dozen fall
      const color = oneOf(SEEDS);
      add({ x: x + 1, y, vx: between(-5, 5), vy: between(-12, 0), g: 190, life: 2, size: 2, color });
    }
    if (gone < seeds.length) ctx.drawImage(left, 0, 0);
  };
}

/** Whoever looks as closely as that lies in the grass. It sinks as the picture gets smaller. */
function createGrass(W, H) {
  const HIGH = 27;
  /** One row of blades: `apart` pixels from each other, `tall` at the most. */
  const row = (seed, tones, tall, apart) => {
    const s = sheet(W + 12, HIGH, 6, 0);
    const rnd = seeded(seed);
    const colors = tones.map(ink);
    for (let x = -4; x < W + 4; x += apart * (0.55 + rnd() * 0.9)) {
      const high = tall * (0.5 + rnd() * 0.5);
      const lean = (rnd() < 0.5 ? -1 : 1) * (2 + rnd() * 5);
      for (let k = 0; k < high; k++) {
        const f = k / high;
        const [i, j] = [x + lean * f * f, HIGH - 1 - k];
        dot(s, i, j, colors[f > 0.8 ? 0 : 1]);
        if (f < 0.75) dot(s, i + 1, j, colors[2]);
        if (f < 0.35) dot(s, i + 2, j, colors[2]);
      }
    }
    return { s: outline(s), tall };
  };
  const rows = [
    row(21, ["#4f9142", "#3b7738", "#2b5c31"], 26, 5),
    row(27, ["#8fcb4c", "#63a53c", "#437f38"], 20, 7),
    row(33, ["#e4f590", "#a9dc58", "#71b340"], 14, 9),
  ];
  let painted = null;
  let pictures = [];
  return (ctx, t, clear, night) => {
    if (painted !== night) {
      painted = night;
      pictures = rows.map(({ s }) => shown(s, night));
    }
    const up = 1 - smooth(0.05, 0.92, clear);
    if (up <= 0) return;
    rows.forEach(({ tall }, n) => {
      const y = Math.round(H - up * tall) - (HIGH - tall);
      // the tips give way to the wind, the roots don't
      for (let j = 0; j < HIGH && y + j < H; j += 3) {
        const bend = (1 - j / HIGH) ** 2;
        const x = Math.round(bend * (Math.sin(t * 1.5 + n * 1.3) * 2.2 + Math.sin(t * 0.6 + n) * 1.6));
        ctx.drawImage(pictures[n], 0, j, W + 12, 3, x - 6, y + j, W + 12, 3);
      }
    });
  };
}

/* ---- all of them ---- */

/**
 * What a picture is hidden behind.
 * @param {string|null} effect One of MORPH_EFFECTS; without one there is nothing to hide.
 * @param {number} W Size of the picture.
 * @param {number} H
 * @returns {((ctx: CanvasRenderingContext2D, t: number, dt: number, night: boolean, state: {progress: number,
 *   running: boolean, revealed: boolean}) => void)|null} Draws it, and only on the picture.
 */
export function createCover(effect, W, H) {
  const falling = createParticles([]);
  const { add } = falling;
  const pieces = { tiles: SODS, slices: PLANKS }[effect];
  const veil = { blur: createMist, pixelate: createSeeds, zoom: createGrass }[effect]?.(W, H, add);
  if (!pieces && !veil) return null;
  let covers = null;
  let painted = null; // by day or by night
  let clear = null; // how clear the picture is, without hops
  return (ctx, t, dt, night, { progress, running, revealed }) => {
    const done = revealed || progress >= 1;
    const goal = done ? 1 : progress;
    if (clear == null || dt === 0 || goal < clear) clear = goal;
    else clear += (goal - clear) * Math.min(1, dt * 5);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    if (veil) veil(ctx, t, clear, night);
    else {
      const grid = GRIDS[effect];
      if (painted !== night) {
        painted = night;
        const paint = (cell) => shown(pieces.paint(cell), night);
        covers = createCovers(W, H, grid, paint, (c, piece) => pieces.leaves(c, piece, H, add));
      }
      const gone = goneAt(grid[0] * grid[1], goal);
      for (const piece of covers(ctx, dt, gone, { t, running, burst: done })) pieces.begins(piece, add, done);
    }
    falling.step(dt, { H: H + 4, u: 1 });
    falling.draw(ctx, Math.round);
    ctx.restore();
  };
}
