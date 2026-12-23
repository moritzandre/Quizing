/* ====================================================================
   WINDOW ENGINE — a picture is seen through a snowy window
   --------------------------------------------------------------------
   Framework-free; scene/PictureCanvas.jsx puts it on the page. A wooden
   frame with a fir garland, snow and a robin on top of it. The lights in
   the garland go out one by one as the points melt away, and the sign on
   the sill says how many there are. What hides the picture: frost on the
   pane, a wall of presents that tumble down, wrapping paper that is torn
   off strip by strip, a knitted version of it.
   ==================================================================== */

import { shade } from "../pixelSprites.js";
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
  valueNoise,
} from "../scene/pixelTools.js";
import { BOW, paperStrip, parcelFromAbove, scrapsOf } from "./giftArt.js";
import { GOLD, RED, outlined } from "./giftThemes.js";

const EDGE = { x: 9, top: 9, bottom: 12 };
const OVER = { x: 7, top: 14, bottom: 7 };
const ORIGIN = { x: EDGE.x + OVER.x, y: EDGE.top + OVER.top };
const RIM = 3; // the wood below the pane, above the sill
const GARLAND = 6; // how far from the picture its middle is

const WOOD = ["#e8b077", "#bd7a41", "#965629", "#6b3a1a", "#431f0d"];
const DARK = "#2a1208";
const BULBS = ["#ff5a5a", "#ffd84d", "#5cc4ff", "#ff8fdc", "#7dffa0"];

// prettier-ignore
const ROBIN = [
  [
    "  bbbb   ",
    " bbbbbb  ",
    "ObKRbbbb ",
    " RRRRbbbb",
    " RRRRbbbb",
    " WRRWbbbb",
    "  WWWbb b",
    "   y y   ",
  ],
  // looking at us
  [
    "  bbbb   ",
    " bbbbbb  ",
    " KbObKbb ",
    " RRRRRbbb",
    " RRRRRbbb",
    " WRRRWbbb",
    "  WWWbb b",
    "   y y   ",
  ],
];
const FEATHERS = { b: "#8a5a34", R: "#f0582c", W: "#fff4e2", O: "#ffc04a", K: "#1c0f08", y: "#d98a2b" };

/* ---- the frame ---- */

/** The wooden part: how it looks at a place outside of the picture, or 0 where there is none. */
function woodAt(W, H) {
  const tones = ramp(WOOD, 13);
  const dark = pack(...rgb(DARK));
  const grain = valueNoise(seeded(31), 32);
  return (x, y) => {
    const ox = x < 0 ? -x : x >= W ? x - W + 1 : 0;
    const oy = y < 0 ? -y : y >= H ? y - H + 1 : 0;
    const d = Math.max(ox, oy);
    const flat = oy >= ox; // the pieces above and below; the others stand upright
    const lit = flat ? y < 0 : x < 0;
    const thick = flat ? (y < 0 ? EDGE.top : RIM + 1) : EDGE.x;
    if (d < 1 || d > thick) return 0;
    if (d === 1 || (ox === oy && d > 1)) return dark;
    if (d === 2) return tones[lit ? 9 : 2];
    const streaks = flat ? grain(x * 0.07, y * 0.9 + 40) : grain(x * 0.9, y * 0.07);
    return pick(tones, clamp(0.12 + streaks * 0.55 + (lit ? 0 : 0.16), 0, 1), x, y);
  };
}

/** A garland of fir along the frame, painted needle by needle. */
function hangGarland(ctx, W, H) {
  const rnd = seeded(12);
  const path = lampsAround(W, H + RIM, GARLAND, 1.5);
  const needles = (tones, n, length, spread, share = 1) =>
    path.forEach(([x, y], i) => {
      if (rnd() > share) return;
      const [bx, by] = path[Math.max(0, i - 2)];
      const [nx, ny] = path[Math.min(path.length - 1, i + 2)];
      const ahead = Math.atan2(ny - by, nx - bx);
      for (let k = 0; k < n; k++) {
        const a = ahead + (rnd() - 0.5) * spread;
        const color = tones[Math.floor(rnd() * tones.length)];
        const sx = x + (rnd() - 0.5) * 3;
        const sy = y + (rnd() - 0.5) * 3;
        const l = length * (0.6 + rnd() * 0.6);
        for (let s = 0; s < l; s++) box(ctx, sx + Math.cos(a) * s, sy + Math.sin(a) * s, 1, 1, color);
      }
    });
  needles(["#0a3324", "#0d4330"], 3, 5, 3.6);
  needles(["#125238", "#186a43"], 2, 5, 2.9);
  needles(["#218a52", "#2fa863"], 1, 4, 2.4);
  needles(["#6fd694", "#d8f3e4", "#ffffff"], 1, 2, 2, 0.35);
}

/** Snow that lies on top of it, icicles below the sill. */
function letItSnow(ctx, W, H) {
  const rnd = seeded(77);
  for (let x = -EDGE.x - 3; x < W + EDGE.x + 3; x++) {
    const near = Math.min(x + EDGE.x + 3, W + EDGE.x + 2 - x); // rounded off at both ends
    const thick = clamp(3.4 + Math.sin(x * 0.31) * 0.9 + Math.sin(x * 0.12 + 1) * 1.3, 1.5, 1.5 + near * 0.7);
    const top = -EDGE.top - Math.round(thick * 0.8);
    const low = Math.round(thick * 0.9 + (Math.sin(x * 0.9) > 0.55 ? 1 : 0));
    box(ctx, x, top, 1, low, "#ffffff");
    box(ctx, x, top + low - 1, 1, 1, "#dbeafc");
    box(ctx, x, top + low, 1, 1, "#a9c6ea");
  }
  const sill = H + RIM;
  for (const [
    from,
    wide,
    high,
  ] of [[-EDGE.x - 3, 15, 3], [W + EDGE.x - 11, 14, 3], [W * 0.26, 11, 2], [W * 0.72, 9, 2]]) // prettier-ignore
    for (let i = 0; i < wide; i++) {
      const h = Math.round(Math.sin(((i + 0.5) / wide) * Math.PI) ** 0.6 * high);
      box(ctx, from + i, sill - h, 1, h + 1, "#ffffff");
      box(ctx, from + i, sill + 1, 1, 1, "#c4d9f4");
    }
  for (let x = -EDGE.x + 1; x < W + EDGE.x - 1; x += 3 + Math.floor(rnd() * 9)) {
    if (Math.abs(x - W / 2) < 26) continue; // (that is where the sign hangs)
    const long = 2 + Math.floor(rnd() * 4);
    box(ctx, x, H + EDGE.bottom, 2, 1, "#eaf5ff");
    box(ctx, x, H + EDGE.bottom, 1, long, "#d5eaff");
    box(ctx, x + 1, H + EDGE.bottom, 1, Math.max(1, long - 2), "#9cc4ec");
  }
}

const frames = new Map(); // by width: the picture is always equally high
/** Everything about the window that stands still. */
function paintFrame(W, H) {
  if (frames.has(W)) return frames.get(W);
  const frame = makeCanvas(W + ORIGIN.x * 2, H + ORIGIN.y + EDGE.bottom + OVER.bottom);
  const ctx = frame.getContext("2d");
  const wood = woodAt(W, H);
  const layWood = (at) => paintPixels(ctx, frame.width, frame.height, (px, py) => at(px - ORIGIN.x, py - ORIGIN.y));
  layWood(wood);
  ctx.translate(ORIGIN.x, ORIGIN.y);
  hangGarland(ctx, W, H);
  ctx.clearRect(0, 0, W, H);
  // its inner edge stays in sight
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  layWood((x, y) => (Math.max(-x, -y, x - W + 1, y - H + 1) <= 2 ? wood(x, y) : 0));
  ctx.translate(ORIGIN.x, ORIGIN.y);
  // the picture lies a little deeper than the frame
  for (const [i, alpha] of [0.42, 0.24, 0.1].entries()) {
    ctx.fillStyle = `rgb(10 6 20 / ${alpha})`;
    ctx.fillRect(0, i, W, 1);
    ctx.fillRect(i, i + 1, 1, H - i - 1);
  }
  // the sill
  const [x, w] = [-EDGE.x - 4, W + EDGE.x * 2 + 8];
  box(ctx, x, H + RIM, w, EDGE.bottom - RIM, DARK);
  for (let i = 1; i < w - 1; i++) {
    const streak = (i * 7 + Math.floor(i / 9) * 5) % 23 < 5;
    box(ctx, x + i, H + RIM, 1, 2, i % 37 ? WOOD[0] : WOOD[1]);
    box(ctx, x + i, H + RIM + 2, 1, EDGE.bottom - RIM - 3, streak ? WOOD[2] : WOOD[1]);
    box(ctx, x + i, H + EDGE.bottom - 2, 1, 1, WOOD[3]);
  }
  letItSnow(ctx, W, H);
  const bow = outlined(rasterise(BOW, { l: RED[0], m: RED[1], d: RED[2] }));
  ctx.drawImage(bow, Math.round(W / 2 - bow.width / 2), -EDGE.top - 7);
  frames.set(W, frame);
  return frame;
}

const signs = {};
/** What the points are written on, wide enough for `digits` of them. */
function signFor(digits) {
  if (signs[digits]) return signs[digits];
  const w = Math.max(18, digits * 8 + 9);
  const sign = makeCanvas(w, 13);
  const ctx = sign.getContext("2d");
  box(ctx, 1, 0, w - 2, 13, GOLD[2]);
  box(ctx, 0, 1, w, 11, GOLD[2]);
  box(ctx, 1, 1, w - 2, 10, GOLD[1]);
  box(ctx, 1, 0, w - 2, 1, GOLD[0]);
  box(ctx, 2, 2, w - 4, 9, "#7a1026");
  box(ctx, 2, 2, w - 4, 8, "#a81a33");
  box(ctx, 2, 2, w - 4, 1, "#c93a4c");
  return (signs[digits] = outlined(sign, DARK));
}

/* ---- what the picture is hidden behind ---- */

/** Fern-like frost that grows in from the edges: for every pixel, how far it has to have come. */
function growFrost(W, H) {
  const when = new Float32Array(W * H).fill(Infinity);
  const tone = new Uint8Array(W * H);
  const rnd = seeded(W + 5);
  const put = (x, y, far, shine) => {
    const i = Math.round(y) * W + Math.round(x);
    if (x < 0 || y < 0 || Math.round(x) >= W || Math.round(y) >= H || when[i] <= far) return;
    when[i] = far;
    tone[i] = shine;
  };
  const grow = (x, y, a, long, far, shine) => {
    const bend = (rnd() - 0.5) * 0.03;
    for (let s = 0; s < long; s++) {
      const px = x + Math.cos(a) * s;
      const py = y + Math.sin(a) * s;
      put(px, py, far + s, shine);
      a += bend;
      if (shine > 1 && s % 3 === 2)
        for (const side of [-1, 1]) grow(px, py, a + side * 1.02, (long - s) * 0.42, far + s, shine - 1);
    }
  };
  const around = (W + H) * 2;
  for (let at = 0; at < around; at += 9 + rnd() * 9) {
    const [x, y, a] =
      at < W
        ? [at, 0, Math.PI / 2]
        : at < W + H
          ? [W - 1, at - W, Math.PI]
          : at < W * 2 + H
            ? [at - W - H, H - 1, -Math.PI / 2]
            : [0, at - W * 2 - H, 0];
    grow(x, y, a + (rnd() - 0.5) * 1.1, 12 + rnd() * 24, 0, 3);
  }
  return { when, tone };
}

/** The pane at a moment: `reach` = how far the frost gets, in pixels. */
function paintFrost(pane, { when, tone }, W, H, reach) {
  const ctx = pane.getContext("2d");
  const colors = [0, pack(178, 214, 246, 110), pack(214, 236, 255, 170), pack(255, 255, 255, 235)];
  const haze = [pack(226, 240, 255, 118), pack(214, 232, 252, 62)];
  ctx.clearRect(0, 0, W, H);
  paintPixels(ctx, W, H, (x, y) => {
    const i = y * W + x;
    if (when[i] < reach) return colors[tone[i]];
    const rim = Math.min(x, y, W - 1 - x, H - 1 - y) + ((x * 5 + y * 3) % 7) * 0.35;
    return rim < reach * 0.16 ? haze[0] : rim < reach * 0.3 ? haze[1] : 0;
  });
}

/** The loops of a knitted picture, dark where the wool goes down. */
function knit(W, H) {
  const wool = makeCanvas(W, H);
  const [low, seam, high] = [pack(20, 8, 30, 92), pack(20, 8, 30, 52), pack(255, 255, 255, 44)];
  paintPixels(wool.getContext("2d"), W, H, (x, y) => {
    const i = x % 6;
    if (i === 0) return low;
    if (i === 3) return seam;
    const slant = i < 3 ? y + i : y + 6 - i;
    return slant % 4 === 0 ? low : slant % 4 === 2 ? high : 0;
  });
  return wool;
}

/** Which paper a piece is wrapped in: no two neighbours the same. */
const paperAt = ({ c, r }) => 1 + ((c * 3 + r * 5 + ((c * r) % 3)) % 8);

const parcels = {
  paint: (cell) => parcelFromAbove(paperAt(cell), cell.w, cell.h),
  /** It hops up and falls down behind the sill. */
  leave: (H) => (ctx, piece) => {
    const { sprite, w, h, luck, age } = piece;
    const y = piece.y - (24 + luck * 20) * age + 200 * age * age;
    if (y > H + 6) return false;
    const size = 1 + 0.24 * Math.min(1, age * 9);
    ctx.save();
    ctx.translate(piece.x + w / 2 + (luck - 0.5) * 44 * age, y + h / 2);
    ctx.rotate((luck - 0.5) * 7 * age);
    ctx.scale(size, size);
    ctx.drawImage(sprite, -w / 2, -h / 2);
    ctx.restore();
    return true;
  },
};

const strips = {
  paint: (cell) => paperStrip(paperAt({ c: cell.r, r: 2 }), cell.w, cell.h),
  /** It is torn off from one end to the other, and what is off rolls up. */
  leave:
    () =>
    (ctx, { sprite, y, w, h, luck, age }) => {
      const f = Math.min(1, age / 0.55) ** 1.5;
      if (f >= 1) return false;
      const thick = 4 + f * 6;
      const at = f * (w + thick * 2) - thick;
      const back = luck < 0.5; // from right to left
      const rest = clamp(w - at, 0, w);
      if (rest > 0) ctx.drawImage(sprite, back ? 0 : w - rest, 0, rest, h, back ? 0 : w - rest, y, rest, h);
      const x = back ? w - at - thick / 2 : at - thick / 2;
      const up = 1 + f * 3;
      const roll = ["#cdb99c", "#ffffff", "#fffaf0", "#eadcc4", "#b79f80"];
      roll.forEach((color, i) => box(ctx, x + (i * thick) / 5, y - up, Math.ceil(thick / 5), h + 1, color));
      return true;
    },
};

const HEAD = 7; // room for the bow and the robin, so that they don't sit in the line above
export const WINDOW = {
  margin: { ...EDGE, top: EDGE.top + HEAD },
  over: { ...OVER, top: OVER.top - HEAD },
  sign: { y: 8, className: "text-[#fff3d0] [text-shadow:0_0.125em_0_#3d0b1a]" },
  build({ W, H, effect }) {
    const frame = paintFrame(W, H);
    const lamps = lampsAround(W, H, GARLAND, 11).slice(1, -1);
    const robin = ROBIN.map((rows) => outlined(rasterise(rows, FEATHERS), "#2b160b"));
    const sparks = createParticles(["#ffe9a3", "#ffd84d", "#ffffff"]);
    const kind = effect === "tiles" ? parcels : effect === "slices" ? strips : null;
    const pieces = kind ? GRIDS[effect][0] * GRIDS[effect][1] : 0;
    const covers = kind && createCovers(W, H, GRIDS[effect], kind.paint, kind.leave(H));
    const wool = effect === "pixelate" && knit(W, H);
    const frost = (effect === "blur" || effect === "zoom") && growFrost(W, H);
    const pane = frost && makeCanvas(W, H);
    let reached = -1; // where the frost on the pane is painted for
    let clear = null; // how clear the picture is, without hops
    let lit = null; // how many lamps are on
    let party = 0; // how many of the little fireworks of the finale have gone off

    const glitter = (x, y, n, power, colors) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = between(0.3, 1) * power;
        sparks.add({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - power * 0.3,
          g: power * 1.6,
          drag: 1.2,
          life: between(0.45, 0.95),
          size: oneOf([1, 1, 2]),
          color: oneOf(colors),
          twinkle: true,
        });
      }
    };

    const drawLamps = (ctx, t, s) => {
      const on = Math.ceil(clamp(s.left, 0, 1) * lamps.length);
      if (lit != null && on < lit && !s.revealed)
        for (const [x, y] of lamps.slice(on, lit)) glitter(x, y, 5, 14, ["#ffd84d", "#ffb347", "#9a8a80"]);
      lit = on;
      const cheer = s.since >= 0 && s.since < 4;
      lamps.forEach(([x, y], i) => {
        const color = BULBS[i % BULBS.length];
        const bright = cheer
          ? (i + Math.floor(t * 11)) % 4 < 2
          : (s.revealed || i < on) && Math.sin(t * (s.running ? 5 : 1.6) + i * 2.4) > -0.86;
        if (bright) {
          ctx.globalAlpha = 0.32;
          box(ctx, x - 3, y - 1, 7, 3, color);
          box(ctx, x - 1, y - 3, 3, 7, color);
          ctx.globalAlpha = 1;
        }
        box(ctx, x - 1, y - 1, 3, 3, bright ? color : shade(color, -0.62));
        box(ctx, x - 1, y - 1, bright ? 2 : 1, 1, bright ? "#ffffff" : shade(color, -0.4));
      });
    };

    /** It hops from one place to another now and then, and for joy. */
    const drawRobin = (ctx, t, s) => {
      const turn = t % 11;
      const way = smooth(4, 5, turn) - smooth(9.5, 10.5, turn);
      const going = (turn > 4 && turn < 5) || (turn > 9.5 && turn < 10.5);
      const joy = s.since >= 0 && s.since < 3.5;
      const hop = joy ? Math.abs(Math.sin(t * 9)) * 4 : going ? Math.abs(Math.sin(turn * TAU)) * 3 : 0;
      const picture = robin[!going && !joy && Math.sin(t * 0.9) > 0.35 ? 1 : 0];
      const x = Math.round(W * 0.76) + way * 15;
      ctx.save();
      ctx.translate(x, -EDGE.top - 2 - hop);
      if (turn > 4 && turn < 9.5) ctx.scale(-1, 1);
      ctx.drawImage(picture, -picture.width / 2, -picture.height);
      ctx.restore();
    };

    return (ctx, t, dt, s) => {
      const done = s.revealed || s.progress >= 1;
      const goal = done ? 1 : s.progress;
      clear = clear == null ? goal : clear + (goal - clear) * Math.min(1, dt * 5);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.clip();
      if (covers) {
        const off = covers(ctx, dt, done ? pieces : goneAt(pieces, s.progress), { t, running: s.running, burst: done });
        for (const p of off) {
          const middle = p.y + p.h / 2;
          if (kind === strips) glitter(between(0.2, 0.8) * W, middle, 7, 34, scrapsOf(paperAt({ c: p.r, r: 2 })));
          else glitter(p.x + p.w / 2, middle, 4, 30, ["#ffffff", "#ffe27a", "#ffd84d"]);
        }
      }
      if (wool) {
        ctx.globalAlpha = 1 - smooth(0.45, 0.85, clear);
        if (ctx.globalAlpha > 0) ctx.drawImage(wool, 0, 0);
        ctx.globalAlpha = 1;
      }
      if (frost) {
        const reach = Math.round((1 - smooth(0, 0.92, clear)) * (effect === "blur" ? 36 : 15));
        if (reach !== reached) {
          paintFrost(pane, frost, W, H, reach);
          reached = reach;
        }
        if (reach > 0) ctx.drawImage(pane, 0, 0);
      }
      drawGleam(ctx, W, H, s.since / 0.8, "#fff6d8");
      ctx.restore();

      ctx.drawImage(frame, -ORIGIN.x, -ORIGIN.y);
      drawLamps(ctx, t, s);
      if (s.value != null) {
        const sign = signFor(String(s.value).length);
        ctx.drawImage(sign, Math.round(W / 2 - sign.width / 2), H + 8 - Math.round(sign.height / 2));
      }
      drawRobin(ctx, t, s);
      if (s.since < 0) party = 0;
      while (s.since < 3 && s.since >= party * 0.22 && party < 7) {
        const x = between(0.06, 0.94) * W;
        glitter(x, between(0.05, 0.3) * H, 20, 52, ["#ffffff", "#ffe9a3", "#ffd84d", oneOf(BULBS)]);
        // and snow comes down from the top
        for (let i = 0; i < 5; i++)
          sparks.add({
            x: x + between(-9, 9),
            y: -EDGE.top + 1,
            vx: between(-5, 5),
            vy: between(0, 14),
            g: 120,
            life: 1.4,
            size: oneOf([2, 2, 3]),
            color: oneOf(["#ffffff", "#eaf4ff"]),
          });
        party += 1;
      }
      sparks.step(dt, { H: H + 14, u: 60 });
      sparks.draw(ctx, Math.round);
    };
  },
};
