/* ====================================================================
   BED PAINTER — the long bed of the quiz, as far as it stands still
   --------------------------------------------------------------------
   Framework-free. A slice of turf with a raised bed on it and a path in
   front of it, or with two of them where there isn't the width for one.
   Every round has a plot: harvested ones with a basket, those to come with
   less and less to be seen the farther away they are. The plant of this
   round and whoever comes to see it belong to bedEngine.js.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { box, clamp, pack, paintPixels, rgb, seeded, valueNoise } from "../scene/pixelTools.js";
import { cropOfRound, FRONT } from "./bedPlan.js";
import { crop, fruit } from "./crops.js";
import { BARN, PARCHMENT, SOIL, STONE, WET_SOIL, WOOD } from "./palette.js";
import * as art from "./plotArt.js";
import { EDGE } from "./plotPlan.js";
import { drawn, inks, lined, moonlit, pens, remember, toCanvas } from "./stencil.js";
import { thing } from "./things.js";

const once = remember();
const all = (tones, night) => tones.map((hex) => art.toned(hex, night));
const ints = (tones, night) => all(tones, night).map((hex) => pack(...rgb(hex)));

/* ---- small things ---- */

const DIGITS = ["75557", "26222", "71747", "71717", "55711", "74717", "74757", "71122", "75757", "75717"];
/** A number in letters of 3 x 5 pixels, with its middle at x. */
export function paintNumber(ctx, n, x, y, color) {
  const text = String(n);
  const left = Math.round(x - (text.length * 4 - 1) / 2);
  [...text].forEach((digit, i) =>
    [...DIGITS[digit]].forEach((bits, j) => {
      for (let k = 0; k < 3; k++) if (bits & (4 >> k)) box(ctx, left + i * 4 + k, y + j, 1, 1, color);
    }),
  );
}

const WICKER = ["hhhhhhhhhhhhm", "mdmdmrRrmdmdk", "dmdmrRQRrmdmk", "mdmdmdRdmdmdk", ".mdmdRdRmdmk.", "..dkdkdkdkk.."];
/** The front of a flat basket with a red bow; what is in it has to be drawn first. A low one leaves out two rows. */
const basket = (low, night) =>
  once(`basket ${low} ${night}`, () => {
    const straw = pens(["#f3d592", "#dba858", "#b57f3a", "#8a5c28"], "#4a2d12");
    const rows = low ? WICKER.filter((_, j) => j < 3 || j > 4) : WICKER;
    const picture = lined(drawn(rows, inks("hmdk", straw, "rRQ", pens([BARN[0], BARN[1], BARN[3]]))));
    return toCanvas(night ? moonlit(picture) : picture);
  });

/** What grows beside the bed. */
const WILD = { spring: "tulip", summer: "daisy", autumn: "mushroomRed", winter: "snowdrop" };

/* ---- the slice of turf ---- */

const PATH_TONES = ["#e6bd84", "#d3a46b", "#bd8955", "#a37145", "#845937"];

/**
 * Grass with a trodden path in front of every bed, and below it the earth it was cut out with. The origin of ctx is the
 * height of the first bed's upper edge.
 */
function paintTurf(ctx, w, { build, rows, season, night }) {
  const seed = 5;
  const noise = valueNoise(seeded(seed));
  const { grass, flowers } = art.groundOf(season, night);
  const [lawn, path] = [grass, all(PATH_TONES, night)].map((tones) => tones.map((hex) => pack(...rgb(hex))));
  const earth = ints([...SOIL, WET_SOIL[2]], night);
  const [stone, shade] = ints([STONE[1], STONE[3]], night);
  const [edge, dark] = ints([SOIL[3], WET_SOIL[3]], night);
  const pitch = build.bed + build.path;
  const deep = rows * pitch;
  const R = 10;
  const round = (x) => {
    const e = Math.min(x, w - 1 - x);
    return e < R ? R - Math.sqrt(R * R - (R - e) ** 2) : 0;
  };
  paintPixels(ctx, w, deep + build.earth + 3, (x, y) => {
    const rear = 6 + round(x) * 0.8;
    const front = deep - 1 - round(x) * 0.8 + Math.round(noise(x / 1.8, 5) * 1.7);
    if (y < rear) return 0;
    if (y <= front) {
      if (y < rear + 1) return lawn[4];
      const bed = Math.min(rows - 1, Math.floor(y / pitch)) * pitch;
      const middle = bed + build.bed + build.road - 1.8 + Math.sin(x * 0.045 + seed) * 0.6;
      const off = Math.abs(y - middle) - 1.9 - noise(x / 5, 9) * 1.2;
      if (off < 0) {
        const f = 0.36 + (noise(x / 3.2, y / 1.3) - 0.5) * 0.9 + (y - middle) * 0.05;
        return path[clamp(Math.floor(f * 4 + bayer(x, y) * 0.6), 0, 3)];
      }
      if (off < 1 && y < middle) return path[4];
      if (y > front - 1) return lawn[3];
      const f = noise(x / 6 + 3, y / 2.4) * 0.8 + (noise(x / 1.6, y + 40) - 0.5) * 0.3;
      return lawn[clamp(Math.floor(f * 3.4 + bayer(x, y) * 0.6), 0, 3)];
    }
    // the cut: darker the deeper, with stones in it
    const at = y - front - 1;
    const thick = build.earth - round(x) * 0.45 + (noise(x / 3.4, 20) - 0.5) * 3.4;
    if (at > thick) return 0;
    if (at > thick - 1) return dark;
    if (at < 1) return edge;
    if (noise(x / 2.1, y / 1.7 + 60) > 0.8) return noise(x / 2.1, (y - 1) / 1.7 + 60) > 0.8 ? shade : stone;
    return earth[clamp(Math.floor(at * 0.5 + (x / w) * 1.2 + noise(x / 2, y / 2 + 30) * 1.6), 0, 4)];
  });

  // tufts at the front edge and along the paths, some of them with a flower
  const random = seeded(seed + 9);
  for (let x = 5; x < w - 6; x += 4 + Math.floor(random() * 9)) {
    const y = random() < 0.62 ? deep - 1 - Math.round(round(x) * 0.8) : (x % rows) * pitch + build.bed + 1;
    const tall = 2 + Math.floor(random() * 2);
    box(ctx, x, y - tall + 1, 1, tall, grass[2]);
    box(ctx, x + 1, y - tall, 1, tall + 1, grass[0]);
    box(ctx, x + 2, y - 1, 1, 2, grass[3]);
    if (!flowers.length || random() > 0.3) continue;
    const [petal, middle] = all(flowers[Math.floor(random() * flowers.length)], night);
    box(ctx, x, y - tall - 1, 3, 1, petal);
    box(ctx, x + 1, y - tall - 2, 1, 3, petal);
    box(ctx, x + 1, y - tall - 1, 1, 1, middle);
  }
}

/* ---- the plots ---- */

/** The board between two plots, seen from above, with its shadow on the soil, and the batten in front of it. */
function paintDivider(ctx, x, y, h, { night, snow }) {
  const wood = all(WOOD, night);
  const [lit, mid] = snow || [wood[0], wood[2]];
  box(ctx, x - 1, y, 1, h, lit);
  box(ctx, x, y, 1, h, mid);
  ctx.globalAlpha = 0.45;
  box(ctx, x + 1, y, 1, h, art.toned(WET_SOIL[3], night));
  ctx.globalAlpha = 1;
  box(ctx, x - 2, y + h, 4, FRONT + EDGE.top - 1, wood[4]);
  box(ctx, x - 1, y + h, 1, FRONT + EDGE.top - 2, wood[1]);
  box(ctx, x, y + h, 1, FRONT + EDGE.top - 2, wood[2]);
  box(ctx, x - 1, y + h, 2, 1, lit);
}

/** A picture that stands on y, at most `most` high: the rest of it is in the soil. */
function stand(ctx, picture, x, y, most) {
  const { width: w, height } = picture;
  const h = Math.min(height, most);
  ctx.drawImage(picture, 0, 0, w, h, x - Math.floor(w / 2), y - h, w, h);
}

/** The same with a bit of shadow to the right. */
function plant(ctx, picture, x, y, most, night) {
  ctx.globalAlpha = 0.45;
  box(ctx, x - Math.floor(picture.width / 2) + 2, y - 1, picture.width, 1, art.toned(WET_SOIL[3], night));
  ctx.globalAlpha = 1;
  stand(ctx, picture, x, y, most);
}

/** What is to be seen in the plot of a round that is `ahead` of the one that begins now (negative = over). */
function paintPlace(ctx, { x, foot, left, width, roomy, bed }, i, { ahead, build, night, season }) {
  const { others, depth } = build;
  // in a low bed there is hardly any soil to be seen
  const low = depth < 3;
  const snow = season === "winter";
  const soil = { y: bed.y + EDGE.back, h: bed.h - EDGE.back - FRONT - EDGE.top };
  // those that have been harvested stay dry
  if (ahead >= 0)
    art.paintSoil(ctx, left, soil.y, width, soil.h, { seed: 60 + i * 13, night, snow, wet: ahead < 2, ridges: [4, 9] });
  if (left > bed.x + EDGE.side)
    paintDivider(ctx, left, soil.y, soil.h, { night, snow: snow && art.groundOf(season, night).grass });

  const key = cropOfRound(i);
  if (ahead < 0) {
    if (roomy && !low) for (const [dx, dy] of [[-10, -4], [10, -3]]) art.paintHole(ctx, x + dx, foot + dy, 3, 2, night); // prettier-ignore
    stand(ctx, fruit(key, { night }), x, foot - 3, others - 3);
    plant(ctx, basket(low, night), x, foot + 1, others, night);
  } else if (ahead > 0) {
    // the packet says what has been sown, and stands aside where something is coming up already
    const sprouting = ahead < 4;
    if (roomy || !sprouting)
      plant(ctx, art.packet(key, night), roomy && sprouting ? left + width - 8 : x, foot - 1, others - 1, night);
    if (sprouting) for (const [dx, dy] of roomy ? [[1, -depth], [-8, 0]] : [[0, 0]]) paintSprout(ctx, x + dx, foot + dy, 2 - ahead); // prettier-ignore
  }
  /** One of those that are still small: a seedling, two leaves, or just the tip of something. */
  function paintSprout(ctx, x, y, stage) {
    if (stage >= 0) return plant(ctx, crop(key, stage, { night, snow }), x, y, others, night);
    box(ctx, x, y - 2, 1, 2, art.toned("#8fcf4d", night));
    box(ctx, x + 1, y - 3, 1, 2, art.toned("#cfe978", night));
  }

  // the number is burnt into the board; that of this round is on a sign (and out of the way of what stands in front of it)
  const y = bed.y + bed.h - FRONT + (ahead || !low ? 1 : -1);
  if (ahead) return paintNumber(ctx, i + 1, x, y, art.toned(WOOD[4], night));
  const wide = String(i + 1).length * 4 + 5;
  const at = x - Math.floor(wide / 2);
  box(ctx, at - 1, y - 3, wide + 2, 11, art.toned(WOOD[4], night));
  box(ctx, at, y - 2, wide, 9, art.toned(PARCHMENT[1], night));
  box(ctx, at, y - 2, wide, 1, art.toned(PARCHMENT[0], night));
  box(ctx, at, y + 6, wide, 1, art.toned(PARCHMENT[2], night));
  paintNumber(ctx, i + 1, x, y, art.toned("#4a2814", night));
}

/**
 * Everything that stands still.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} quiz
 * @param {ReturnType<import("./bedPlan.js").planBed>} quiz.plan
 * @param {number} quiz.current The round that begins (0-based).
 * @param {string} quiz.season
 * @param {boolean} night
 * @param {boolean} front Only the beds in front of the one with this round; otherwise all the rest.
 */
export function paintBeds(ctx, { plan, current, season }, night, front) {
  const { places, rows, build, ends, W } = plan;
  if (!front) {
    ctx.save();
    ctx.translate(0, build.sky);
    paintTurf(ctx, W, { build, rows, season, night });
    // what somebody has left standing at the end, or what grows there
    const left = ends < 14 ? null : thing(ends > 23 ? "can" : WILD[season], { night, snow: season === "winter" });
    if (left) ctx.drawImage(left, ends > 23 ? 1 : ends - 11, build.bed - 2 - left.height);
    ctx.restore();
  }
  [...new Set(places.map(({ bed }) => bed))].forEach((bed, r) => {
    const inFront = bed.y > places[current].bed.y;
    if (inFront !== front) return;
    const clear = places.filter((place) => place.bed === bed).map(({ x }) => x - bed.x);
    ctx.save();
    ctx.translate(bed.x, bed.y);
    art.paintBed(ctx, bed.w, bed.h, { seed: 9 + r * 7, lawn: 0, wet: false, night, season, clear, front: FRONT });
    ctx.restore();
    places.forEach((place, i) => {
      if (place.bed === bed) paintPlace(ctx, place, i, { ahead: i - current, build, night, season });
    });
  });
}
