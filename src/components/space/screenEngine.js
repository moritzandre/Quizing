/* ====================================================================
   SCREEN ENGINE — a picture from far away, on the base's big screen
   --------------------------------------------------------------------
   Framework-free; scene/PictureCanvas.jsx puts it on the page. The screen
   hovers on two thrusters, and somebody has sat down on top of it to watch.
   The lamps around it go out one by one as the points melt away, and the
   display below says how many there are. What hides the picture: a scanner
   that hasn't found its focus yet, a hull whose plates drift off, shutters
   that open one after the other, a signal that is still being decoded.
   ==================================================================== */

import { createParticles } from "../scene/particles.js";
import { GRIDS, createCovers, drawGleam, goneAt, lampsAround } from "../scene/pictures.js";
import {
  TAU,
  between,
  box,
  clamp,
  makeCanvas,
  oneOf,
  pack,
  paintPixels,
  pick,
  ramp,
  rasterise,
  rgb,
  seeded,
  smooth,
  withOutline,
} from "../scene/pixelTools.js";
import { COSMIC } from "./art.js";
import { mix } from "./basePainter.js";

const EDGE = { x: 9, top: 9, bottom: 12 };
const OVER = { x: 12, top: 15, bottom: 12 };
const ORIGIN = { x: EDGE.x + OVER.x, y: EDGE.top + OVER.top };
const RIM = 3; // the hull below the screen, above the console
const GROOVE = 6; // how far from the picture the lamps are

const LINE = "#120f2e";
const METAL = ["#f4f6ff", "#c5cdf2", "#949dd4", "#636ca8", "#3d4479", "#232650"];
const NEON = ["#ff5fc4", "#b26bff", "#5f8bff", "#3fe0ff", "#4dffc3"];
/** The colour at 0..1 along the row of lamps. */
const neonAt = (f) => {
  const at = clamp(f, 0, 1) * (NEON.length - 1);
  const i = Math.min(NEON.length - 2, Math.floor(at));
  return mix(NEON[i], NEON[i + 1], at - i);
};

/** Sits on the edge and lets the legs dangle: at rest, waving, and beside themselves with joy. */
// prettier-ignore
const VISITOR = [
  [
    "   WWWWW   ",
    "  WWWWWWw  ",
    "  WKKKKKw  ",
    "  WKCKKKw  ",
    "  WKKKKKw  ",
    "  WWWWWWw  ",
    " WWWRCWWww ",
    " WWWWWWwww ",
    " MMWWWWwMM ",
    "  WWWWWww  ",
    "  WW   ww  ",
    "  WW   ww  ",
    "  MM   MM  ",
  ],
  [
    "   WWWWW MM",
    "  WWWWWWwWW",
    "  WKKKKKwWW",
    "  WKCKKKwW ",
    "  WKKKKKwW ",
    "  WWWWWWwW ",
    " WWWRCWWw  ",
    " WWWWWWw   ",
    " MMWWWWw   ",
    "  WWWWWww  ",
    "  WW   ww  ",
    "  WW   ww  ",
    "  MM   MM  ",
  ],
  [
    "MM WWWWW MM",
    "WWWWWWWWwWW",
    "WWWKKKKKwWW",
    " WWKCKKKwW ",
    " WWKKKKKwW ",
    " WWWWWWWwW ",
    "  WWRCWWw  ",
    "  WWWWWWw  ",
    "  WWWWWWw  ",
    "  WWWWWww  ",
    " WWW   www ",
    " WW     ww ",
    " MM     MM ",
  ],
];

/* ---- the screen ---- */

/** The hull around it: how it looks at a place outside of the picture, or 0 where there is none. */
function hullAt(W, H) {
  const tones = ramp(METAL, 17);
  const line = pack(...rgb(LINE));
  const groove = pack(...rgb("#17143a"));
  const seams = Math.max(1, Math.round(W / 34));
  return (x, y) => {
    const ox = x < 0 ? -x : x >= W ? x - W + 1 : 0;
    const oy = y < 0 ? -y : y >= H ? y - H + 1 : 0;
    const d = Math.max(ox, oy);
    const flat = oy >= ox;
    const lit = flat ? y < 0 : x < 0;
    const thick = flat ? (y < 0 ? EDGE.top : RIM + 1) : EDGE.x;
    if (d < 1 || d > thick) return 0;
    if (ox + oy > EDGE.x + EDGE.top - 3) return 0; // rounded corners
    if (d === 1 || d === thick || ox + oy === EDGE.x + EDGE.top - 3) return line;
    if (d === 2) return pack(...rgb(neonAt((x + y + 20) / (W + H + 40))));
    if (d === GROOVE - 1 || d === GROOVE || d === GROOVE + 1) return groove;
    const along = flat ? x + 1 : y + 1;
    const length = flat ? W : H;
    const seam = Math.round((along / length) * seams * (flat ? 1 : 0.7) * 100) % 100;
    if (seam < 4 && along > 6 && along < length - 6) return tones[14];
    const f = (lit ? 0.06 : 0.34) + (thick - d) * 0.045 + (seam < 9 ? -0.05 : 0);
    return pick(tones, clamp(f, 0, 1), x, y);
  };
}

/** The desk below it, a little wider than the screen. */
function paintConsole(ctx, W, H) {
  const [x, w, y, h] = [-EDGE.x - 4, W + EDGE.x * 2 + 8, H + RIM, EDGE.bottom - RIM];
  box(ctx, x + 1, y, w - 2, h, LINE);
  box(ctx, x, y + 1, w, h - 2, LINE);
  box(ctx, x + 1, y + 1, w - 2, 1, METAL[0]);
  box(ctx, x + 1, y + 2, w - 2, h - 4, METAL[3]);
  box(ctx, x + 1, y + h - 2, w - 2, 1, METAL[4]);
  for (const side of [0, 1]) {
    // caution stripes at both ends
    const from = side ? x + w - 13 : x + 1;
    for (let i = 0; i < 12; i++)
      for (let j = 2; j < h - 1; j++) box(ctx, from + i, y + j, 1, 1, (i + j) % 6 < 3 ? "#ffc23d" : "#2a2140");
    // and what it hovers on
    const nozzle = side ? x + w - 11 : x + 4;
    box(ctx, nozzle, y + h, 7, 2, LINE);
    box(ctx, nozzle + 1, y + h, 5, 1, METAL[2]);
  }
  for (let i = 0; i < 7; i++) box(ctx, x + 40 + i * 2, y + 4, 1, 3, METAL[4]); // a grille
}

const frames = new Map(); // by width: the picture is always equally high
/** Everything about the screen that stands still. */
function paintFrame(W, H) {
  if (frames.has(W)) return frames.get(W);
  const frame = makeCanvas(W + ORIGIN.x * 2, H + ORIGIN.y + EDGE.bottom + OVER.bottom);
  const ctx = frame.getContext("2d");
  const hull = hullAt(W, H);
  paintPixels(ctx, frame.width, frame.height, (px, py) => hull(px - ORIGIN.x, py - ORIGIN.y));
  ctx.translate(ORIGIN.x, ORIGIN.y);
  // plates at the upper corners, held by a bolt
  for (const side of [-1, 1]) {
    const x = side < 0 ? -EDGE.x + 1 : W + EDGE.x - 8;
    const y = -EDGE.top + 1;
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 7; i++) {
        const corner = side < 0 ? i + j : 6 - i + j;
        if (corner < 2) continue;
        box(ctx, x + i, y + j, 1, 1, corner < 4 || j === 0 ? "#ffc98a" : corner > 9 ? "#c9611c" : "#ff9a3d");
      }
    box(ctx, x + 2, y + 2, 3, 3, "#c9611c");
    box(ctx, x + 2, y + 2, 2, 2, "#ffffff");
  }
  // the screen lies a little deeper than the hull
  for (const [i, alpha] of [0.4, 0.22, 0.1].entries()) {
    ctx.fillStyle = `rgb(8 4 30 / ${alpha})`;
    ctx.fillRect(0, i, W, 1);
    ctx.fillRect(i, i + 1, 1, H - i - 1);
  }
  paintConsole(ctx, W, H);
  // an antenna, and a dish that listens
  const mast = Math.round(W * 0.2);
  box(ctx, mast, -EDGE.top - 9, 1, 9, METAL[2]);
  box(ctx, mast - 1, -EDGE.top - 3, 3, 3, METAL[3]);
  box(ctx, mast - 3, -EDGE.top - 6, 7, 1, METAL[1]);
  frames.set(W, frame);
  return frame;
}

const displays = {};
/** The display for `digits` of them: dark glass in a housing. */
function displayFor(digits) {
  if (displays[digits]) return displays[digits];
  const w = Math.max(18, digits * 8 + 9);
  const display = makeCanvas(w, 13);
  const ctx = display.getContext("2d");
  box(ctx, 1, 0, w - 2, 13, METAL[2]);
  box(ctx, 0, 1, w, 11, METAL[2]);
  box(ctx, 1, 0, w - 2, 1, METAL[0]);
  box(ctx, 1, 12, w - 2, 1, METAL[4]);
  box(ctx, 2, 2, w - 4, 9, "#0a1433");
  box(ctx, 2, 2, w - 4, 1, "#050a1f");
  for (let y = 4; y < 11; y += 2) box(ctx, 2, y, w - 4, 1, "#0e1b42");
  box(ctx, w - 6, 3, 2, 1, "#33508f");
  return (displays[digits] = withOutline(display, LINE));
}

/* ---- what the picture is hidden behind ---- */

/** A plate of the hull; some of them have something on them. */
function paintPlate({ c, r, w, h }) {
  const plate = makeCanvas(w, h);
  const ctx = plate.getContext("2d");
  const luck = seeded(c * 31 + r * 97 + 5);
  luck();
  const kind = Math.floor(luck() * 13);
  const tone = 1 + Math.floor(luck() * 3); // which grey
  const [light, middle, dark] = kind === 0 ? ["#ffd0a1", "#ff9a3d", "#c9611c"] : [METAL[tone - 1], METAL[tone], METAL[tone + 1]]; // prettier-ignore
  const tones = [light, middle, middle, dark].map((hex) => pack(...rgb(hex)));
  paintPixels(ctx, w, h, (x, y) => pick(tones, clamp(0.2 + (x + y) / (w + h) / 1.6, 0, 1), x, y));
  if (kind === 1)
    // caution
    for (let y = 3; y < h - 3; y++)
      for (let x = 1; x < w - 1; x++) box(ctx, x, y, 1, 1, (x + y) % 6 < 3 ? "#ffc23d" : "#2a2140");
  if (kind === 2 || kind === 3)
    // an air vent
    for (let y = 3; y < h - 3; y += 2) {
      box(ctx, 3, y, w - 6, 1, METAL[5]);
      box(ctx, 3, y + 1, w - 6, 1, light);
    }
  if (kind === 4 || kind === 5) {
    // somebody is at home
    const [cx, cy] = [w / 2, h / 2];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - Math.min(w, h) * 0.24;
        if (d < 1.4) box(ctx, x, y, 1, 1, d > 0 ? METAL[4] : x + y < cx + cy - 2 ? "#ffffff" : kind === 4 ? "#ffd75e" : "#6fe9ff"); // prettier-ignore
      }
  }
  if (kind === 6) {
    box(ctx, 0, Math.round(h * 0.4), w, 2, "#ff5468");
    box(ctx, 0, Math.round(h * 0.4) + 2, w, 1, "#b3283f");
  }
  if (kind === 7) box(ctx, Math.round(w / 2) - 1, 2, 1, h - 4, dark);
  box(ctx, 0, 0, w, 1, light);
  box(ctx, 0, 0, 1, h, light);
  box(ctx, 0, h - 1, w, 1, METAL[4]);
  box(ctx, w - 1, 0, 1, h, METAL[4]);
  for (const [x, y] of [[1, 1], [w - 3, 1], [1, h - 3], [w - 3, h - 3]]) {
    box(ctx, x, y, 2, 2, dark);
    box(ctx, x, y, 1, 1, METAL[0]);
  } // prettier-ignore
  return plate;
}

const plates = {
  paint: paintPlate,
  /** It comes loose and drifts towards us, weightless. */
  leave: (W, H) => (ctx, piece) => {
    const { sprite, w, h, luck, age } = piece;
    if (age > 1.05) return false;
    const [dx, dy] = [piece.x + w / 2 - W / 2, piece.y + h / 2 - H / 2];
    const far = Math.hypot(dx, dy) || 1;
    const way = 6 * age + 38 * age * age;
    ctx.save();
    ctx.globalAlpha = 1 - smooth(0.42, 1.05, age);
    ctx.translate(piece.x + w / 2 + (dx / far) * way, piece.y + h / 2 + (dy / far) * way);
    ctx.rotate((luck - 0.5) * 2.6 * age);
    const size = 1 + 0.6 * age;
    ctx.scale(size, size);
    ctx.drawImage(sprite, -w / 2, -h / 2);
    if (age < 0.09) box(ctx, -w / 2, -h / 2, w, h, "#ffffff");
    ctx.restore();
    return true;
  },
};

/** One slat of the shutters, with a lamp on it that says whether it is locked. */
function paintSlat({ w, h }) {
  const slat = makeCanvas(w, h);
  const ctx = slat.getContext("2d");
  const tones = ramp([METAL[1], METAL[2], METAL[3], METAL[3], METAL[4]], 9);
  paintPixels(ctx, w, h, (x, y) => pick(tones, clamp((y + 0.5) / h, 0, 1), x, y));
  box(ctx, 0, 0, w, 1, METAL[0]);
  box(ctx, 0, h - 1, w, 1, METAL[5]);
  for (const from of [0, w - 13])
    for (let i = 0; i < 13; i++)
      for (let j = 1; j < h - 1; j++) box(ctx, from + i, j, 1, 1, (i + j) % 6 < 3 ? "#ffc23d" : "#2a2140");
  for (let x = 24; x < w - 20; x += 17) box(ctx, x, Math.floor(h / 2), 2, 1, METAL[5]);
  const lamp = Math.round(w / 2) - 3;
  box(ctx, lamp - 1, 2, 8, h - 4, METAL[5]);
  box(ctx, lamp, 3, 6, h - 6, "#ff5468");
  return slat;
}

const shutters = {
  paint: paintSlat,
  /** The lamp turns green, and it slides into the frame. */
  leave:
    (W) =>
    (ctx, { sprite, y, h, luck, age }) => {
      const f = clamp((age - 0.14) / 0.5, 0, 1) ** 1.9;
      if (f >= 1) return false;
      const x = (luck < 0.5 ? -1 : 1) * f * (W + 2);
      ctx.drawImage(sprite, x, y);
      const lamp = Math.round(W / 2) - 3;
      box(ctx, x + lamp, y + 3, 6, h - 6, "#4dffc3");
      return true;
    },
};

/** The lines of an old monitor. */
function paintLines(W, H) {
  const lines = makeCanvas(W, H);
  const ctx = lines.getContext("2d");
  ctx.fillStyle = "rgb(10 10 50 / 0.3)";
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = "rgb(160 230 255 / 0.09)";
  for (let y = 1; y < H; y += 3) ctx.fillRect(0, y, W, 1);
  return lines;
}

const HEAD = 9; // room for the visitor, who shouldn't sit in the line above
export const BIG_SCREEN = {
  margin: { ...EDGE, top: EDGE.top + HEAD },
  over: { ...OVER, top: OVER.top - HEAD },
  sign: { y: 8, className: "text-[#7df3ff] [text-shadow:0_0_0.5em_#2fc4ff]" },
  build({ W, H, effect }) {
    const frame = paintFrame(W, H);
    const lamps = lampsAround(W, H, GROOVE, 8).slice(1, -1);
    const visitor = VISITOR.map((rows) => withOutline(rasterise(rows, COSMIC), LINE));
    const sparks = createParticles(NEON);
    const kind = effect === "tiles" ? plates : effect === "slices" ? shutters : null;
    const pieces = kind ? GRIDS[effect][0] * GRIDS[effect][1] : 0;
    const covers = kind && createCovers(W, H, GRIDS[effect], kind.paint, kind.leave(W, H));
    const lines = effect && !kind ? paintLines(W, H) : null;
    let clear = null; // how clear the picture is, without hops
    let lit = null; // how many lamps are on
    let party = 0; // how much of the finale has gone off
    let noise = []; // rows that are disturbed right now
    let nextNoise = 0;

    const glitter = (x, y, n, power, colors) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = between(0.3, 1) * power;
        sparks.add({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          drag: 1.6,
          life: between(0.45, 1),
          size: oneOf([1, 1, 2]),
          color: oneOf(colors),
          twinkle: true,
        });
      }
    };
    /** Gas that escapes where something comes loose. */
    const puff = (x, y) => {
      for (let i = 0; i < 4; i++)
        sparks.add({
          x,
          y,
          vx: between(-16, 16),
          vy: between(-16, 16),
          drag: 2.4,
          life: between(0.35, 0.6),
          size: 2,
          grow: 7,
          alpha: 0.4,
          color: "#dfe6ff",
        });
    };

    const drawLamps = (ctx, t, s) => {
      const on = Math.ceil(clamp(s.left, 0, 1) * lamps.length);
      if (lit != null && on < lit && !s.revealed)
        for (const [x, y] of lamps.slice(on, lit)) glitter(x, y, 4, 16, ["#ffffff", "#7df3ff"]);
      lit = on;
      const cheer = s.since >= 0 && s.since < 4;
      lamps.forEach(([x, y], i) => {
        const color = neonAt(i / (lamps.length - 1));
        const chase = Math.floor(t * 16) - i;
        const bright = cheer ? ((chase % 9) + 9) % 9 < 4 : s.revealed || i < on;
        const upright = x < 0 || x >= W;
        const [w, h] = upright ? [3, 5] : [5, 3];
        if (bright) {
          // the last ones pulse: hurry up
          const hurry = !s.revealed && s.running && s.left < 0.3 ? 0.55 + 0.45 * Math.sin(t * 12) : 1;
          ctx.globalAlpha = 0.3 * hurry;
          box(ctx, x - (w + 3) / 2, y - (h + 3) / 2, w + 4, h + 4, color);
          ctx.globalAlpha = 1;
        }
        box(ctx, x - (w - 1) / 2, y - (h - 1) / 2, w, h, bright ? color : "#2f2c5e");
        if (bright) box(ctx, x - (upright ? 0 : 1), y - (upright ? 1 : 0), upright ? 1 : 3, upright ? 3 : 1, "#ffffff");
      });
    };

    const drawVisitor = (ctx, t, s) => {
      const joy = s.since >= 0 && s.since < 4;
      const wave = !joy && t % 9 > 7;
      const picture = visitor[joy ? 2 : wave && Math.sin(t * 13) > -0.2 ? 1 : 0];
      const lift = joy ? 3 + Math.sin(t * 7) * 2 : 0;
      // the legs dangle over the edge
      ctx.drawImage(picture, Math.round(W * 0.76) - 6, -EDGE.top - 11 - lift);
    };

    /** What the desk is busy with. */
    const drawDesk = (ctx, t, s) => {
      const y = H + RIM + 3;
      const from = -EDGE.x + 12;
      ["#ff5468", "#ffd75e", "#4dffc3"].forEach((color, i) => {
        const on = s.revealed ? i === 2 : s.running ? Math.sin(t * (6 + i * 2.3) + i * 2) > 0 : i === 0;
        box(ctx, from + i * 5, y, 4, 4, LINE);
        box(ctx, from + i * 5 + 1, y + 1, 2, 2, on ? color : METAL[4]);
      });
      if (effect !== "zoom") {
        // the signal
        const [x, w] = [W + EDGE.x - 42, 28];
        box(ctx, x - 1, y - 1, w + 2, 6, LINE);
        const loud = s.revealed ? 1 : s.running ? 0.35 + 0.65 * (1 - clear) : 0.12;
        for (let i = 0; i < w; i++) {
          const v = Math.sin(i * 0.5 + t * 9) * Math.sin(i * 0.17 - t * 3) * loud;
          box(ctx, x + i, y + 1.5 + v * 2.2, 1, 1, s.revealed ? "#4dffc3" : "#7df3ff");
        }
      }
      // flames under the desk; when there is something to celebrate, long ones
      for (const x of [-EDGE.x + 1, W + EDGE.x - 6]) {
        const long = 2.5 + Math.sin(t * 31 + x) + (s.since >= 0 && s.since < 1.2 ? 3 : 0);
        box(ctx, x, H + EDGE.bottom + 2, 5, long * 0.5, "#ffffff");
        box(ctx, x + 1, H + EDGE.bottom + 2, 3, long, "#7df3ff");
        box(ctx, x + 2, H + EDGE.bottom + 2, 1, long + 1.5, "#5f8bff");
      }
      // the antenna's lamp
      const bright = s.revealed || Math.sin(t * 4) > 0.2;
      const mast = Math.round(W * 0.2);
      box(ctx, mast - 1, -EDGE.top - 11, 3, 3, s.revealed ? "#4dffc3" : bright ? "#ff5468" : "#7a2440");
      if (bright) {
        ctx.globalAlpha = 0.35;
        box(ctx, mast - 2, -EDGE.top - 12, 5, 5, s.revealed ? "#4dffc3" : "#ff5468");
        ctx.globalAlpha = 1;
      }
    };

    /** Looking for the focus: brackets that close in, and a beam. */
    const drawScanner = (ctx, t, dt, s) => {
      const seen = 1 - smooth(0.7, 1, clear);
      if (seen <= 0) return;
      ctx.globalAlpha = seen;
      ctx.drawImage(lines, 0, 0);
      const color = "#7df3ff";
      if (effect === "pixelate") {
        // the signal is disturbed now and then
        if (s.running && t > nextNoise) {
          noise = Array.from({ length: 1 + Math.floor(Math.random() * 3) }, () => ({
            y: Math.floor(Math.random() * H),
            h: oneOf([1, 1, 2, 3]),
            x: Math.random() * W * 0.7,
            w: between(0.2, 0.9) * W,
            color: oneOf(["#ff5fc4", "#7df3ff", "#ffffff"]),
            until: t + between(0.05, 0.14),
          }));
          nextNoise = t + between(0.12, 0.7);
        }
        noise = noise.filter((n) => n.until > t);
        ctx.globalAlpha = seen * 0.4;
        for (const n of noise) box(ctx, n.x, n.y, n.w, n.h, n.color);
      } else {
        const breathe = s.running ? Math.sin(t * 2.2) * 2.5 : 0;
        const inset = 7 + breathe + (1 - clear) * 7;
        ctx.globalAlpha = seen * 0.9;
        for (const sx of [0, 1])
          for (const sy of [0, 1]) {
            const x = sx ? W - inset : inset;
            const y = sy ? H - inset : inset;
            box(ctx, sx ? x - 11 : x, y - sy, 12, 1, color);
            box(ctx, x - sx, sy ? y - 11 : y, 1, 12, color);
          }
        box(ctx, W / 2 - 4, H / 2, 3, 1, color);
        box(ctx, W / 2 + 2, H / 2, 3, 1, color);
        box(ctx, W / 2, H / 2 - 4, 1, 3, color);
        box(ctx, W / 2, H / 2 + 2, 1, 3, color);
        // a scale that follows the magnification
        if (effect === "zoom")
          for (let i = 0; i < 40; i++) {
            const y = ((i * 7 + clear * 260) % (40 * 7)) - 20;
            if (y > 4 && y < H - 4) box(ctx, 0, y, i % 5 ? 3 : 6, 1, color);
          }
      }
      if (s.running) {
        const y = ((t * 46) % (H + 34)) - 4;
        for (let i = 0; i < 16; i++) {
          ctx.globalAlpha = seen * 0.24 * (1 - i / 16);
          box(ctx, 0, y - i, W, 1, color);
        }
        ctx.globalAlpha = seen * 0.75;
        box(ctx, 0, y, W, 1, "#dffbff");
      }
      ctx.globalAlpha = 1;
    };

    /** A wave that runs over the screen from its middle. */
    const drawWave = (ctx, since) => {
      const f = since / 0.75;
      if (f <= 0 || f >= 1) return;
      const reach = f * Math.hypot(W, H) * 0.56;
      ctx.lineWidth = 3;
      for (const [behind, color, alpha] of [[0, "#ffffff", 0.9], [5, "#7df3ff", 0.6], [10, "#b26bff", 0.4]]) {
        if (reach <= behind) continue;
        ctx.globalAlpha = alpha * (1 - f);
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, reach - behind, 0, TAU);
        ctx.stroke();
      } // prettier-ignore
      ctx.globalAlpha = 1;
    };

    return (ctx, t, dt, s) => {
      const done = s.revealed || s.progress >= 1;
      const goal = done ? 1 : s.progress;
      clear = clear == null ? goal : clear + (goal - clear) * Math.min(1, dt * 5);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.clip();
      const lay = () => {
        const off = covers(ctx, dt, done ? pieces : goneAt(pieces, s.progress), { t, running: s.running, burst: done });
        for (const p of off)
          if (kind === shutters) glitter(p.luck < 0.5 ? 2 : W - 2, p.y + p.h / 2, 6, 30, ["#ffd75e", "#ffffff"]);
          else puff(p.x + p.w / 2, p.y + p.h / 2);
      };
      if (kind === shutters) lay();
      if (lines) drawScanner(ctx, t, dt, s);
      drawWave(ctx, s.since);
      drawGleam(ctx, W, H, (s.since - 0.15) / 0.8, "#dffbff");
      ctx.restore();

      ctx.drawImage(frame, -ORIGIN.x, -ORIGIN.y);
      drawLamps(ctx, t, s);
      drawDesk(ctx, t, s);
      if (s.value != null) {
        const display = displayFor(String(s.value).length);
        ctx.drawImage(display, Math.round(W / 2 - display.width / 2), H + 8 - Math.round(display.height / 2));
      }
      drawVisitor(ctx, t, s);
      if (kind === plates) lay(); // (they float in front of everything)
      if (s.since < 0) party = 0;
      while (s.since < 3 && s.since >= party * 0.22 && party < 7) {
        glitter(between(0.06, 0.94) * W, between(0.05, 0.5) * H, 22, 56, ["#ffffff", ...NEON]);
        party += 1;
      }
      sparks.step(dt, { H: H + 16, u: 60 });
      sparks.draw(ctx, Math.round);
    };
  },
};
