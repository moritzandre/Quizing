/* ====================================================================
   EASEL — how the big pictures of the hay wagon are painted
   --------------------------------------------------------------------
   Framework-free. Something as large as a tractor isn't written down in
   letters any more: it is painted pixel by pixel onto a sheet whose origin
   lies wherever that is handy (on the ground below an axle, say; y runs
   downwards, so what is above the ground is negative). Everything is
   painted by daylight. The dark line around it and the night, with the moon
   in the upper left and the lamps close by, come at the end.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, makeCanvas, pack, rgb } from "../scene/pixelTools.js";
import { INK } from "./palette.js";
import { mix, remember } from "./stencil.js";

const hex = (channels) =>
  `#${channels
    .map((v) =>
      Math.round(clamp(v, 0, 255))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** Where the light comes from. */
export const SUN = [-0.55, -0.835];
/** What is black on a vehicle. */
export const IRON = ["#b3a89e", "#857a72", "#5f5650", "#443c39", "#322b2a"];
/** The tones of something on the far side of a vehicle, in its shadow. */
export const farSide = (tones) => tones.map((color) => mix(color, "#2f2530", 0.5));

/** A picture that is made on its first use and kept: once(key, make). */
export const once = remember();
/** Which of `n` pictures it is, for a number that counts on and on. */
export const turnOf = (step, n) => ((Math.floor(step) % n) + n) % n;

/** One of the tones, f = 0 (lightest) … 1 (darkest), with a dithered step between two of them. */
export const tone = (tones, f, x, y, soft = 0.7) =>
  tones[clamp(Math.floor(f * tones.length + (bayer(x, y) - 0.5) * soft), 0, tones.length - 1)];

/** What has been worked out once is remembered. */
const remembered = (make) => {
  const known = new Map();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = make(key)));
    return value;
  };
};
const lineOf = remembered((color) => mix(color, INK.day, 0.7));
const seamOf = remembered((color) => mix(color, INK.day, 0.42));

const DARK = rgb("#16324a");
const MOONBEAM = "#cfe6f7";
/**
 * A tone by night. The dark takes the colour from hills and meadows (`atNight` in palette.js), but whatever stands
 * right in front of us keeps most of it, as the animals do.
 */
export const byNight = remembered((color) => {
  const tones = rgb(color);
  const grey = tones[0] * 0.3 + tones[1] * 0.59 + tones[2] * 0.11;
  return hex(tones.map((v, i) => Math.max(0, (grey + (v - grey) * 1.3) * 0.64) + DARK[i] * 0.3));
});
const [sideRim, topRim] = [0.14, 0.28].map((f) => remembered((color) => mix(byNight(color), MOONBEAM, f)));
/** In the light of a lantern everything is warm. */
const warmOf = remembered((color) => {
  const [r, g, b] = rgb(color);
  return hex([r * 1.02 + 10, g * 0.86 + 4, b * 0.58]);
});
const byLamp = [0.3, 0.58, 0.82].map((f) => remembered((color) => mix(byNight(color), warmOf(color), f)));

/**
 * An empty sheet.
 * @param {number} w
 * @param {number} h
 * @param {number} [ox] Where on it the origin lies.
 * @param {number} [oy]
 */
export function easel(w, h, ox = 0, oy = 0) {
  let px = new Array(w * h).fill(null);
  const on = (list, x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : list[y * w + x]);
  const dot = (x, y, color) => {
    const i = Math.round(x) + ox;
    const j = Math.round(y) + oy;
    if (color !== undefined && i >= 0 && j >= 0 && i < w && j < h) px[j * w + i] = color;
  };
  const get = (x, y) => on(px, Math.round(x) + ox, Math.round(y) + oy);

  return {
    /** What is painted at a place (null = nothing). */
    get,
    /** One pixel; null rubs it out. */
    dot,
    /** A rectangle. */
    bar(x, y, wide, high, color) {
      for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) dot(x + i, y + j, color);
    },
    /** Every pixel from x0/y0 to x1/y1 (both included) for which `colorAt(x, y, before)` has a colour. */
    fill(x0, y0, x1, y1, colorAt) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) dot(x, y, colorAt(x, y, get(x, y)) ?? undefined);
    },
    /** A line, one pixel thick; `color` may be a list from its beginning to its end. */
    stroke(x0, y0, x1, y1, color) {
      const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let i = 0; i <= n; i++) {
        const own = Array.isArray(color)
          ? color[Math.min(color.length - 1, Math.floor((i / n) * color.length))]
          : color;
        dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, own);
      }
    },
    /** Rows of letters, their upper left corner at x/y. */
    rows(art, x, y, inks) {
      art.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) dot(x + i, y + j, inks[row[i]]);
      });
    },
    /**
     * Another picture on top, its upper left corner at x/y. With a `seam`, whatever lies behind gets darker
     * along its edge: that is how a sleeve stands out against a shirt of the same colour.
     */
    lay(picture, x, y, seam = false) {
      const { width, height } = picture;
      const { data } = picture.getContext("2d").getImageData(0, 0, width, height);
      const full = (i, j) => i >= 0 && j >= 0 && i < width && j < height && data[(j * width + i) * 4 + 3] > 127;
      if (seam)
        for (let j = -1; j <= height; j++)
          for (let i = -1; i <= width; i++) {
            if (full(i, j) || !(full(i + 1, j) || full(i - 1, j) || full(i, j + 1) || full(i, j - 1))) continue;
            const behind = get(x + i, y + j);
            if (behind) dot(x + i, y + j, seamOf(behind));
          }
      for (let k = 0; k < width * height; k++)
        if (data[k * 4 + 3] > 127)
          dot(x + (k % width), y + Math.floor(k / width), hex([...data.slice(k * 4, k * 4 + 3)]));
    },
    /** A line around everything that is there by now, in a dark tone of whatever it runs along. */
    outline() {
      const before = px;
      px = before.slice();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (on(before, x, y)) continue;
          const next = on(before, x, y + 1) || on(before, x + 1, y) || on(before, x - 1, y) || on(before, x, y - 1);
          if (next) px[y * w + x] = lineOf(next);
        }
    },
    /**
     * The finished picture.
     * @param {object} [how]
     * @param {boolean} [how.night]
     * @param {(x: number, y: number) => number} [how.lamp] How much lamplight falls on a place by night, 0 … 1.
     * @param {Set<string>} [how.shining] Tones that shine by themselves.
     * @returns {HTMLCanvasElement}
     */
    canvas({ night = false, lamp, shining } = {}) {
      const canvas = makeCanvas(w, h);
      const ctx = canvas.getContext("2d");
      const img = ctx.createImageData(w, h);
      const buf = new Uint32Array(img.data.buffer);
      for (let y = 0, i = 0; y < h; y++)
        for (let x = 0; x < w; x++, i++) {
          let color = px[i];
          if (!color) continue;
          if (night && !shining?.has(color)) {
            const warm = lamp ? Math.floor(clamp(lamp(x - ox, y - oy), 0, 0.99) * 4 + (bayer(x, y) - 0.5) * 0.9) : 0;
            if (warm > 0) color = byLamp[Math.min(2, warm - 1)](color);
            else if (!on(px, x, y - 1)) color = topRim(color);
            else if (!on(px, x - 1, y)) color = sideRim(color);
            else color = byNight(color);
          }
          buf[i] = pack(...rgb(color));
        }
      ctx.putImageData(img, 0, 0);
      tops.set(
        canvas,
        topsOf(w, h, (x, y) => px[y * w + x]),
      );
      return canvas;
    },
  };
}

/* ---- snow ---- */

/** How far down something begins in every column of a picture; a single stalk that sticks out doesn't count. */
function topsOf(w, h, full) {
  const first = Array.from({ length: w }, (_, x) => {
    let y = 0;
    while (y < h && !full(x, y)) y++;
    return y;
  });
  return first.map((y, x) => {
    const [a, b] = [first[x - 1] ?? h, first[x + 1] ?? h];
    return Math.max(Math.min(a, b), Math.min(Math.max(a, b), y));
  });
}
const tops = new WeakMap();
const lookAt = (picture) => {
  const { width, height } = picture;
  const { data } = picture.getContext("2d").getImageData(0, 0, width, height);
  return topsOf(width, height, (x, y) => data[(y * width + x) * 4 + 3] > 127);
};

/** The tones of snow: the line around it, lit, and in its own shadow. By night it is as blue as on the roofs. */
const SNOW = { day: ["#8aa3c4", "#ffffff", "#c3d5e8"], night: ["#4a66a0", "#bcd0f4", "#8ea9dc"] };
const snows = new WeakMap();
/** How far the picture of the snow reaches up above what it lies on. */
export const SNOW_UP = 4;
/**
 * The snow on a picture: it lies on whatever points upwards. Drawn on top of it, SNOW_UP pixels higher.
 * @param {HTMLCanvasElement} picture
 * @param {number} much 1 (a few flakes) … 4 (it is high)
 * @param {boolean} night
 * @returns {HTMLCanvasElement}
 */
export function snowOn(picture, much, night) {
  let made = snows.get(picture);
  if (!made) snows.set(picture, (made = []));
  return (made[much] ??= paintSnow(picture, much, night ? SNOW.night : SNOW.day));
}

function paintSnow(picture, much, [line, white, shade]) {
  const { width, height } = picture;
  if (!tops.has(picture)) tops.set(picture, lookAt(picture));
  const top = tops.get(picture);
  const canvas = makeCanvas(width, height + SNOW_UP);
  const ctx = canvas.getContext("2d");
  const bar = (x, y, high, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y + SNOW_UP, 1, high);
  };
  top.forEach((y, x) => {
    if (y >= height) return;
    // it evens out whatever is below, and nothing stays on a steep place
    const near = [-3, -2, -1, 0, 1, 2, 3].map((i) => top[x + i] ?? height).filter((v) => v < height);
    const level = near.reduce((sum, v) => sum + v, 0) / near.length;
    const steep = Math.abs((top[x + 2] ?? y) - (top[x - 2] ?? y));
    const high = much * (0.62 + Math.sin(x * 0.31 + width) * 0.24 + Math.sin(x * 0.83 + height) * 0.1) - steep * 0.22;
    if (high < 0.5) return;
    const from = clamp(Math.round(level - high + 1), y - SNOW_UP + 1, y);
    bar(x, from, y - from + 1, white);
    bar(x, y + 1, 1, shade);
    if (high > 1.4) bar(x, from - 1, 1, line);
  });
  return canvas;
}
