/* ====================================================================
   FIRST ENGINE — first prize for the fastest finger
   --------------------------------------------------------------------
   Framework-free. A rosette as at a county fair: two rings of pleated
   ribbon, a big 1 on the button and two tails. The prize rooster flutters
   up from behind it, lands on top (which makes it nod and its tails swing)
   and crows. Later on he looks around, and every now and then he can't
   help crowing again. Where everything is depends on the clock alone.
   ==================================================================== */

import { PRIZE } from "../../lib/farmSounds.js";
import { bayer } from "../pixelArt.js";
import { lazily } from "../scene/journey.js";
import { playCanvas } from "../scene/playCanvas.js";
import { TAU, clamp, makeCanvas, pack, paintPixels, rasterise, rgb, stamp, withOutline } from "../scene/pixelTools.js";
import { ROOSTER, roosterPoses } from "./prizeRooster.js";

export const W = 80;
export const H = 104;
/** So much of it, from the top, is only needed while he flies: phones are small, so it takes up no room on the page. */
export const AIR = 17;

// The rosette
const [CX, CY] = [40, 67];
const R = 21; // of the outer ribbon
const BUTTON = 11.6;
const TOP = CY - R + 2; // where he stands
const SUN = [-0.62, -0.78];
const PAGES = 9; // how many pictures there are of something that turns or swings

const inks = (tones) => tones.map((hex) => pack(...rgb(hex)));
const BLUE = ["#a9c8f7", "#6f9deb", "#4574cf", "#2f55a3", "#1f3b78", "#16294f"];
const CREAM = ["#ffffff", "#fff6e2", "#f6e4bd", "#e2c48c", "#bd9458"];
const RIBBON = {
  outer: { rim: R, depth: 1.5, folds: 18, turn: 0, inks: inks(BLUE) },
  middle: { rim: 15.6, depth: 1.2, folds: 15, turn: 0.15, inks: inks(CREAM) },
};
const GOLD = inks(["#fff3b8", "#ffd95e", "#eda92f", "#b87420", "#7a4715"]);
const PAPER = inks(["#ffffff", "#fff9ec", "#f8ebcd", "#e6cd9b"]);

const ONE = [
  "    caab ",
  "   caaab ",
  "  caaaab ",
  " caaaaab ",
  " caaaaab ",
  " bbbaaab ",
  "    aaab ",
  "    aaab ",
  "    aaab ",
  "    aaab ",
  "    aaab ",
  " ccaaaacb",
  " aaaaaaab",
  " bbbbbbbb",
];
const RED = { a: "#cf4433", b: "#8a2720", c: "#ee7a58" };
const SHADE = { a: "#e2c48c", b: "#e2c48c", c: "#e2c48c" };

/** Which tone it is, dithered a little. `dark` runs from 0 to 1. */
const tone = (list, dark, x, y, soft = 0.3) =>
  list[clamp(Math.floor(dark * (list.length - 1) + (bayer(x, y) - 0.5) * soft + 0.5), 0, list.length - 1)];

/** Whether a ring of ribbon reaches that far out there: its edge is scalloped, a bow for each fold. */
function reaches({ rim, depth, folds, turn }, dx, dy, spin) {
  const p = ((Math.atan2(dy, dx) + turn + spin) / TAU) * folds;
  return Math.hypot(dx, dy) <= rim - depth * (2 * (p - Math.floor(p)) - 1) ** 2;
}

/** The rosette, turned a little. */
function paintRosette(spin) {
  const size = R * 2 + 2;
  const c = size / 2;
  const picture = makeCanvas(size, size);
  const ctx = picture.getContext("2d");
  paintPixels(ctx, size, size, (x, y) => {
    const [dx, dy] = [x + 0.5 - c, y + 0.5 - c];
    const r = Math.hypot(dx, dy) || 1;
    const sunny = (dx * SUN[0] + dy * SUN[1]) / r; // 1 = on the side the light comes from
    if (r <= BUTTON - 2)
      return tone(PAPER, 0.3 - (sunny * r) / 40 + (r > BUTTON - 3.2 && sunny > 0 ? 0.4 : 0), x, y, 0);
    // the golden rim is round: its outer half looks at the light where the inner one looks away
    if (r <= BUTTON) return tone(GOLD, 0.42 - (r > BUTTON - 1 ? sunny : -sunny * 0.7) * 0.42, x, y);
    for (const ring of [RIBBON.middle, RIBBON.outer]) {
      if (!reaches(ring, dx, dy, spin)) continue;
      const a = Math.atan2(dy, dx);
      const p = ((a + ring.turn + spin) / TAU) * ring.folds;
      const across = (p - Math.floor(p)) * 2 - 1; // −1 … 1 over a fold: down in the crease, up on its back, down again
      const lit = Math.sign(across) * (Math.cos(a) * SUN[1] - Math.sin(a) * SUN[0]) * 0.55 + sunny * 0.25;
      // what lies on it throws a shadow, away from the light
      const [sx, sy] = [dx - 1.1, dy - 1.5];
      const under = ring === RIBBON.outer ? reaches(RIBBON.middle, sx, sy, spin) : Math.hypot(sx, sy) < BUTTON;
      return tone(ring.inks, 0.32 - lit * 0.66 + across * across * 0.26 + (under ? 0.22 : 0), x, y);
    }
    return 0;
  });
  const [left, top] = [c - 5, c - 7];
  stamp(ctx, ONE, left + 1, top + 1, SHADE);
  stamp(ctx, ONE, left, top, RED);
  return withOutline(picture, BLUE[5]);
}

const TAIL = { w: 34, h: 34, x: 17, half: 5 }; // `x` = where it is fixed

/** One of the two tails. `side` = −1 left, 1 right; `bend` = where its end swings to, −1 to 1. */
function paintTail(side, bend) {
  const picture = makeCanvas(TAIL.w, TAIL.h);
  const cream = RIBBON.middle.inks;
  const blue = RIBBON.outer.inks;
  paintPixels(picture.getContext("2d"), TAIL.w, TAIL.h, (x, y) => {
    const f = y / TAIL.h;
    const mid = TAIL.x + side * (2 + y * 0.24) + bend * f * f * 5;
    const u = (x + 0.5 - mid) / (TAIL.half + f * 0.8);
    if (Math.abs(u) > 1 || y > TAIL.h - 1 - 5 * (1 - Math.abs(u))) return 0;
    const wave = Math.sin(y * 0.42 + side * 0.8 + bend * 1.3); // it is a soft ribbon, not a board
    const dark = 0.45 - wave * 0.2 + u * 0.14;
    return Math.abs(u) < 0.36 ? tone(cream, dark - 0.05, x, y) : tone(blue, dark, x, y);
  });
  return withOutline(picture, BLUE[5]);
}

/** Pictures of something that turns or swings, from one side (−1) to the other (1): `name0`, `name1`, … */
const flipBook = (name, paint) =>
  Object.fromEntries(Array.from({ length: PAGES }, (_, i) => [name + i, () => paint((i / (PAGES - 1)) * 2 - 1)]));
/** Which of them shows it the way it is right now. */
const page = (name, at) => name + clamp(Math.round(((at + 1) / 2) * (PAGES - 1)), 0, PAGES - 1);

// prettier-ignore
const NOTE = [
  "   n  ",
  "   nn ",
  "   nnn",
  "   n n",
  "   n  ",
  " nnn  ",
  "nnnn  ",
  " nn   ",
];
/** A feather rocks like a boat on its way down. Tilted: at the right end of a swing; at the left one it is mirrored. */
const TILTED = [
  "   FFFF ", //
  "  FFhhFf",
  " FFhFFff",
  " FhFFf  ",
  " FhFf   ",
  "  hf    ",
  "  h     ",
  " h      ",
];
const LEVEL = [
  " FF      h", //
  "FFhhF  hh ",
  " fFFhhhF  ",
  "  ffFFf   ",
];
/** `gold0`: tilted to the left, `gold1`: level, `gold2`: tilted to the right; the same in green. */
const FEATHERS = Object.fromEntries(
  [
    ["gold", { f: "#c8752a", F: "#f3b65c", h: "#ffe0a0" }, "#5c3414"],
    ["green", { f: "#23755f", F: "#4fbf94", h: "#a5eccb" }, "#0f2f30"],
  ].flatMap(([name, palette, line]) =>
    [TILTED.map((row) => [...row].reverse().join("")), LEVEL, TILTED].map((rows, i) => [
      name + i,
      () => withOutline(rasterise(rows, palette), line),
    ]),
  ),
);

// What happens when (he is to be heard as well: see `first` in lib/farmSounds.js)
const RISE = PRIZE.flies; // he comes up behind the rosette …
const LAND = PRIZE.lands; // … and stands on it
const APEX = LAND - 0.16; // before that he is above it
const CROW = PRIZE.crows;
const CROWS = 1.15; // that long
const IDLE = 3; // from here on it goes round and round
const ROUND = 6.5;
const HOP = 3.6; // seconds into such a round
const AGAIN = 4.6;
const BEAT = 1 / 19; // seconds per picture of a wing beat
const WINGS = [0, 1, 2, 3, 2, 1];

/** The feathers that this costs him: when, from where to where (across), from how high above the rosette, how fast. */
const LOST = [
  { paint: "gold", from: APEX, x: -10, to: -26, high: 20, sinks: 14, rock: 0 },
  { paint: "green", from: LAND - 0.02, x: 0, to: 25, high: 9, sinks: 9, rock: 2 },
  { paint: "green", from: LAND + 0.06, x: -8, to: -21, high: 26, sinks: 12, rock: 4.4 },
  { paint: "gold", from: LAND + 0.16, x: 0, to: 20, high: 8, sinks: 17, rock: 0.8 },
];

/** Swings to and fro and calms down. */
const settle = (s, speed, fade) => (s < 0 ? 0 : Math.exp(-fade * s) * Math.sin(speed * s));

/** Where he is and what he does: `y` = his feet, `pose` = the picture, `behind` = the rosette is in front of him. */
function roosterAt(t) {
  if (t < RISE) return null;
  if (t < LAND) {
    const up = clamp((t - RISE) / (APEX - RISE), 0, 1);
    const down = clamp((t - APEX) / (LAND - APEX), 0, 1);
    const y = CY + 15 + (TOP - 10 - CY - 15) * (1 - (1 - up) ** 2) + 10 * down * down;
    return { y, pose: `wings${WINGS[Math.floor((t - RISE) / BEAT) % 6]}`, behind: t < APEX };
  }
  if (t < LAND + BEAT * 4) return { y: TOP, pose: `wings${[0, 0, 1, 2][Math.floor((t - LAND) / BEAT)]}` };
  const crowing = (s) => {
    if (s < 0 || s > CROWS) return null;
    return { y: TOP + (Math.floor(s * 26) % 2 ? 1 / 3 : 0), pose: s < 0.16 || s > CROWS - 0.12 ? "stretch" : "crow" };
  };
  if (t < IDLE) return crowing(t - CROW) || { y: TOP, pose: "stand" };
  const s = (t - IDLE) % ROUND;
  const hop = (s - HOP) / (BEAT * 12);
  if (hop >= 0 && hop < 1)
    return { y: TOP - 3 * Math.abs(Math.sin(hop * TAU)), pose: `wings${WINGS[Math.floor(hop * 12) % 6]}` };
  const blinks = (s % 2.3) - 1.1;
  const face = blinks > 0 && blinks < 0.13 ? "blink" : Math.sin(s * 2.1) > 0.35 ? "look" : "stand";
  return crowing(s - AGAIN) || { y: TOP, pose: face };
}

/** When he last began to crow, seconds ago (or a negative number: not yet). */
const sinceCrow = (t) => (t < IDLE + AGAIN ? t - CROW : (t - IDLE - AGAIN) % ROUND);

/**
 * Give somebody the first prize.
 * @param {HTMLCanvasElement} canvas
 * @returns {() => void} stop
 */
export function playFirst(canvas) {
  // It has to be there at once, on any phone: so everything is painted while it is already to be seen.
  const pictures = lazily({
    ...roosterPoses(),
    ...FEATHERS,
    note: () => withOutline(rasterise(NOTE, { n: "#fff1c4" }), "#7a4715"),
    ...flipBook("rosette", (at) => paintRosette(at * 0.17)),
    ...flipBook("left", (bend) => paintTail(-1, bend)),
    ...flipBook("right", (bend) => paintTail(1, bend)),
  });

  return playCanvas(
    canvas,
    W,
    H,
    (ctx, t, dt) => {
      const put = (name, x, y) => ctx.drawImage(pictures.get(name), x, y);
      const landed = t - LAND;
      const nod = 2.6 * settle(landed, 13, 4.5) + 1.2 * settle(((t - IDLE) % ROUND) - HOP - BEAT * 12, 13, 5);
      const turn = 0.9 * Math.exp(-4 * t) * Math.cos(9 * t) + 0.8 * settle(landed, 8, 2.6);
      const swing = (i) =>
        0.22 * Math.sin(t * 1.7 + i * 1.1) + // a little wind
        0.8 * Math.exp(-3 * t) * Math.cos(8 * t + i) +
        1.1 * settle(landed + 0.02, 7.5 + i, 1.5);
      const him = roosterAt(t);
      const drawHim = () => put(him.pose, CX - ROOSTER.x, him.y + nod - ROOSTER.y);

      if (him?.behind) drawHim();
      ["left", "right"].forEach((side, i) => put(page(side, swing(i)), CX - TAIL.x - 1, CY - 1 + nod));
      put(page("rosette", turn), CX - R - 2, CY - R - 2 + nod);
      for (let i = 0; i < 3; i++) {
        const s = sinceCrow(t) - 0.17 - i * 0.39;
        if (s < 0 || s > 0.9) continue;
        ctx.globalAlpha = clamp((0.9 - s) * 4, 0, 1);
        put("note", CX + 11 + s * 21, TOP - 33 + Math.sin(s * 6 + i * 2.4) * 2.5);
      }
      for (const { paint, from, x, to, high, sinks, rock } of LOST) {
        const s = t - from;
        if (s < 0 || s > 3) continue;
        ctx.globalAlpha = clamp((3 - s) * 2, 0, 1);
        const flung = 1 - Math.exp(-3.5 * s);
        const at = Math.sin(s * 3.6 + rock);
        const feather = paint + (at < -0.4 ? 0 : at > 0.4 ? 2 : 1);
        put(feather, CX - 5 + x + (to - x) * flung + at * 5 * flung, TOP - 5 - high + s * sinks - at * at * 2.5);
      }
      ctx.globalAlpha = 1;
      if (him && !him.behind) drawHim();
      if (dt) pictures.work();
    },
    { sub: 3, still: CROW + 0.7 },
  );
}
