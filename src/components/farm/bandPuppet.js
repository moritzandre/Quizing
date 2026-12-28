/* ====================================================================
   BAND PUPPET — a figure that is painted anew for every frame
   --------------------------------------------------------------------
   Framework-free. scene/sculpt.js makes one picture of one pose; somebody
   who plays the banjo has a new pose all the time. A puppet is built of the
   same sausages and balls, but it has one sheet that is wiped and painted
   again, so nothing is made anew while the music plays.

   A pixel of that sheet isn't a colour but a material and how deep in the
   shade it lies, the way old consoles did it. So the same puppet can stand
   in the sun or by a lantern (`tints`), gets patches (`spot`) and throws a
   shadow on itself (`dim`).

   A figure consists of parts that lie in front of each other. `line` ends
   one: it gets its outline, in the dark tone of whatever it runs along.
   All places are counted from the spot the figure stands on, or, between
   `frame(…)` and `frame()`, from the middle of a head that is turned.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { TAU, clamp, makeCanvas, pack, rgb } from "../scene/pixelTools.js";

const STEP = 8; // numbers per material: its tones, then its line
const TONES = 5;
/** A material + LINE is the tone of its outline. */
export const LINE = 5;
const DARKEST = TONES - 1;
const SOFT = 0.34; // how far two tones run into each other
const SUN = [-0.44, -0.9]; // from the upper left
/** The pattern in which they do it, 4 × 4. */
const DOTS = Float32Array.from({ length: 16 }, (_, i) => (bayer(i & 3, i >> 2) - 0.5) * SOFT);
/** How far that is. Math.hypot says the same, but takes its time over it. */
export const dist = (dx, dy) => Math.sqrt(dx * dx + dy * dy);
/** So many tones brighter that there is no shade left: for whatever has only one colour, like the inside of a mouth. */
export const FLAT = -9;

/* ---- materials ---- */

const materials = [null]; // number 0 is "nothing here"
let tables = {};

/**
 * @param {string[]} tones Five tones from light to dark.
 * @param {string} line The line around it.
 * @returns {number} What its lightest tone is called; + 1 … + 4 are the darker ones, + 5 is the line.
 */
export function material(tones, line) {
  materials.push([...tones, line].map(rgb));
  tables = {};
  return (materials.length - 1) * STEP;
}

/** By a lantern: warm where the light falls, blue where it doesn't. */
const byLantern = ([r, g, b], shade) => {
  const lit = 1.02 - shade * 0.34;
  return [r * lit + 4, g * (lit - 0.09) + 3, b * (lit - 0.24 + shade * 0.16) + 6 + shade * 12];
};
/** Outside, where only the moon shines. */
const byMoon = ([r, g, b], shade) => {
  const lit = 0.64 - shade * 0.16;
  return [r * lit * 0.86 + 8, g * lit * 0.98 + 20, b * lit * 1.1 + 34];
};
const LIGHTS = {
  day: (c) => c,
  night: byLantern,
  moon: byMoon,
  /** Half of this, half of that: close to the lanterns, but in front of them. */
  dusk(c, shade) {
    const cold = byMoon(c, shade);
    return byLantern(c, shade).map((v, k) => v * 0.76 + cold[k] * 0.24);
  },
};

/** What colour every number is in that light: "day", "night" (by lantern), "dusk" or "moon". */
export function tints(light) {
  if (tables[light]) return tables[light];
  const table = new Uint32Array(materials.length * STEP);
  materials.forEach((tones, m) =>
    tones?.forEach((c, i) => {
      table[m * STEP + i] = pack(...LIGHTS[light](c, i / LINE).map((v) => clamp(Math.round(v), 0, 255)));
    }),
  );
  return (tables[light] = table);
}

/* ---- the sheet ---- */

/** @typedef {{w: number, h: number, x: number, y: number, ink: Uint16Array}} Cutout Something painted once, to be
 *   pasted into puppets or to fly around by itself; x/y is the point it is held at. */

/**
 * A sheet for a puppet, `w` × `h` art pixels.
 * @param {number} ox Where on it the figure stands (its places are counted from here) …
 * @param {number} oy … and how far down.
 */
export function createPuppet(w, h, ox, oy) {
  let canvas = null; // only what is shown needs one
  let ctx;
  let img;
  let out;
  const ink = new Uint16Array(w * h);
  const part = new Uint8Array(w * h); // which part a pixel belongs to
  let now = 1;
  // the pixels of the last shape, and how deep in the shade each of them lies (in tones, the pattern included)
  const found = new Uint32Array(w * h);
  const deep = new Float32Array(w * h);
  let n = 0;
  // the rows that the part which is being painted covers, and from where to where it goes in each of them
  const from = new Int16Array(h).fill(w);
  const to = new Int16Array(h).fill(-1);
  let top = h;
  let bottom = -1;
  let up = 0; // how high the figure has jumped
  // the frame: where its middle is, and its angle
  let fx = ox;
  let fy = oy;
  let fa = 0;
  let c = 1;
  let s = 0;
  const X = (u, v) => fx + u * c - v * s;
  const Y = (u, v) => fy + u * s + v * c;

  /** Something of this part has been painted in row `y`, from a to b. */
  const grow = (y, a, b) => {
    if (y < top) top = y;
    if (y > bottom) bottom = y;
    if (a < from[y]) from[y] = a;
    if (b > to[y]) to[y] = b;
  };
  const begin = () => {
    for (let y = top; y <= bottom; y++) {
      from[y] = w;
      to[y] = -1;
    }
    top = h;
    bottom = -1;
  };
  const put = (x, y, v) => {
    const i = y * w + x;
    ink[i] = v;
    part[i] = now;
    grow(y, x, x);
  };

  /** Find the pixels of a flattened ball. `solid` = they are going to be part of what is being painted. */
  const ball = (cu, cv, rx, ry, turn, solid) => {
    const cx = X(cu, cv);
    const cy = Y(cu, cv);
    const co = Math.cos(turn + fa);
    const si = Math.sin(turn + fa);
    const wide = dist(rx * co, ry * si);
    const high = dist(rx * si, ry * co);
    const x0 = Math.max(0, Math.floor(cx - wide));
    const x1 = Math.min(w - 1, Math.ceil(cx + wide));
    const y0 = Math.max(0, Math.floor(cy - high));
    const y1 = Math.min(h - 1, Math.ceil(cy + high));
    // the pattern belongs to the thing, so it doesn't swim when that moves
    const gx = Math.round(cx);
    const gy = Math.round(cy);
    n = 0;
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5 - cy;
      const row = ((y - gy) & 3) * 4;
      const first = n;
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - cx;
        const u = (px * co + py * si) / rx;
        const v = (py * co - px * si) / ry;
        if (u * u + v * v > 1) continue;
        const light = (u * co - v * si) * SUN[0] + (u * si + v * co) * SUN[1];
        found[n] = y * w + x;
        deep[n++] = (0.5 - light * 0.5) * TONES + DOTS[row + ((x - gx) & 3)];
      }
      if (solid && n > first) grow(y, found[first] - y * w, found[n - 1] - y * w);
    }
  };

  /** The same for a sausage from one point to another, `ar` and `br` thick. */
  const sausage = (au, av, ar, bu, bv, br, solid) => {
    const ax = X(au, av);
    const ay = Y(au, av);
    const bx = X(bu, bv);
    const by = Y(bu, bv);
    const dx = bx - ax;
    const dy = by - ay;
    const long = dx * dx + dy * dy || 1;
    const reach = Math.max(ar, br);
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - reach));
    const x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + reach));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - reach));
    const y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + reach));
    const gx = Math.round(ax);
    const gy = Math.round(ay);
    n = 0;
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5 - ay;
      const row = ((y - gy) & 3) * 4;
      const first = n;
      // most limbs lie across their box: in a row only what is close to this stretch of them can belong to them
      const f0 = dy ? clamp((py - reach) / dy, 0, 1) : 0;
      const f1 = dy ? clamp((py + reach) / dy, 0, 1) : 1;
      const end = Math.min(x1, Math.ceil(ax + Math.max(f0 * dx, f1 * dx) + reach));
      for (let x = Math.max(x0, Math.floor(ax + Math.min(f0 * dx, f1 * dx) - reach)); x <= end; x++) {
        const px = x + 0.5 - ax;
        let f = (px * dx + py * dy) / long;
        f = f < 0 ? 0 : f > 1 ? 1 : f;
        const r = ar + (br - ar) * f;
        const qx = px - dx * f;
        const qy = py - dy * f;
        if (qx * qx + qy * qy > r * r) continue;
        const light = (qx * SUN[0] + qy * SUN[1]) / (r > 1 ? r : 1);
        found[n] = y * w + x;
        deep[n++] = (0.5 - light * 0.5) * TONES + DOTS[row + ((x - gx) & 3)];
      }
      if (solid && n > first) grow(y, found[first] - y * w, found[n - 1] - y * w);
    }
  };

  /** What has been found is made of this, `more` tones darker than usual. */
  const fill = (m, more) => {
    for (let k = 0; k < n; k++) {
      const tone = (deep[k] + more) | 0;
      const i = found[k];
      ink[i] = m + (tone < 0 ? 0 : tone > DARKEST ? DARKEST : tone);
      part[i] = now;
    }
  };
  /** … or its material changes, where it belongs to the part that is being painted; light and shade stay. */
  const swap = (m) => {
    for (let k = 0; k < n; k++) if (part[found[k]] === now) ink[found[k]] = m + (ink[found[k]] % STEP);
  };
  const paste = (cut, gx, gy, lean) => {
    for (let j = 0; j < cut.h; j++) {
      const y = gy + j;
      if (y < 0 || y >= h) continue;
      const at = gx + Math.round((lean * (cut.y - j)) / cut.h);
      const here = y * w + at;
      const there = j * cut.w;
      const end = Math.min(cut.w, w - at);
      let a = -1;
      let b = -1;
      for (let i = Math.max(0, -at); i < end; i++) {
        const v = cut.ink[there + i];
        if (!v) continue;
        ink[here + i] = v;
        part[here + i] = now;
        if (a < 0) a = i;
        b = i;
      }
      if (b >= 0) grow(y, at + a, at + b);
    }
  };

  return {
    wipe() {
      ink.fill(0);
      part.fill(0);
      now = 1;
      begin();
      this.jump(0);
    },
    /** From now on everything is painted so much higher: somebody has jumped, and what stands on the floor hasn't. */
    jump(high) {
      up = Math.round(high);
      this.frame();
    },
    /** From now on places are counted from here, turned by `a`; without anything: from where it stands. */
    frame(u = 0, v = 0, a = 0) {
      fx = ox + Math.round(u);
      fy = oy - up + Math.round(v);
      fa = a;
      c = Math.cos(a);
      s = Math.sin(a);
    },
    /** Where a place in this frame is, counted from the figure's feet. */
    x: (u, v) => X(u, v) - ox,
    y: (u, v) => Y(u, v) - oy + up,
    /** A sausage from one point to another, `more` tones darker than usual. */
    limb(m, au, av, ar, bu, bv, br, more = 0) {
      sausage(au, av, ar, bu, bv, br, true);
      fill(m, more);
    },
    /** A flattened ball; `a` turns it. */
    oval(m, u, v, rx, ry, a = 0, more = 0) {
      ball(u, v, rx, ry, a, true);
      fill(m, more);
    },
    /** Something round that stands upright (a tin, the crown of a hat), with its upper left corner here. */
    tube(m, u, v, wide, high, more = 0) {
      const gx = Math.round(X(u, v));
      const gy = Math.round(Y(u, v));
      for (let j = Math.max(0, gy); j < Math.min(h, gy + high); j++)
        for (let i = Math.max(0, gx); i < Math.min(w, gx + wide); i++) {
          const dark = Math.abs((i - gx + 0.5) / wide - 0.26) * 1.3 * TONES;
          put(i, j, m + clamp(Math.floor(dark + DOTS[((j - gy) & 3) * 4 + ((i - gx) & 3)] + more), 0, DARKEST));
        }
    },
    /** A patch on the part that is being painted: another material in the same light. */
    spot(m, u, v, rx, ry, a = 0) {
      ball(u, v, rx, ry, a, false);
      swap(m);
    },
    /** The same along a limb. */
    stripe(m, au, av, ar, bu, bv, br) {
      sausage(au, av, ar, bu, bv, br, false);
      swap(m);
    },
    /** A shadow (or with a negative `more` some light) on everything that is there. */
    dim(more, u, v, rx, ry, a = 0) {
      ball(u, v, rx, ry, a, false);
      for (let k = 0; k < n; k++) {
        const i = found[k];
        const tone = ink[i] % STEP;
        if (ink[i] && tone < LINE) ink[i] += clamp(tone + more, 0, DARKEST) - tone;
      }
    },
    /** Some pixels in exactly this tone; they always lie straight. */
    dot(v, u, w0, wide = 1, high = 1) {
      const gx = Math.round(X(u, w0));
      const gy = Math.round(Y(u, w0));
      for (let j = Math.max(0, gy); j < Math.min(h, gy + high); j++)
        for (let i = Math.max(0, gx); i < Math.min(w, gx + wide); i++) put(i, j, v);
    },
    /** A line one pixel wide. */
    stroke(v, au, av, bu, bv) {
      const ax = X(au, av);
      const ay = Y(au, av);
      const dx = X(bu, bv) - ax;
      const dy = Y(bu, bv) - ay;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
      for (let i = 0; i <= steps; i++) {
        const x = Math.round(ax + (dx * i) / steps);
        const y = Math.round(ay + (dy * i) / steps);
        if (x >= 0 && x < w && y >= 0 && y < h) put(x, y, v);
      }
    },
    /** A small drawing out of letters, with its upper left corner here; `key` says what number a letter is. */
    stamp(rows, u, v, key) {
      const gx = Math.round(X(u, v));
      const gy = Math.round(Y(u, v));
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const k = key[row[i]];
          if (k !== undefined && gx + i >= 0 && gx + i < w && gy + j >= 0 && gy + j < h) put(gx + i, gy + j, k);
        }
      });
    },
    /** A cutout, held here. That point stays where it is when the thing `lean`s so far to the side. */
    paste(cut, u, v, lean = 0) {
      paste(cut, Math.round(X(u, v)) - cut.x, Math.round(Y(u, v)) - cut.y, lean);
    },
    /** One that can be turned (`turned`), at an angle of its own on top of the frame's. */
    place(cuts, u, v, a = 0) {
      const cut = cuts.at(Math.round(((a + fa) / TAU) * cuts.length + cuts.length * 8) % cuts.length);
      paste(cut, Math.round(X(u, v)) - cut.x, Math.round(Y(u, v)) - cut.y, 0);
    },
    /** This part is finished: a line around it, and the next one lies in front. */
    line() {
      for (let y = Math.max(0, top - 1); y <= Math.min(h - 1, bottom + 1); y++) {
        // left and right of the part, or above and below it
        const a = Math.min(from[y] - 1, y ? from[y - 1] : w, y < h - 1 ? from[y + 1] : w);
        const b = Math.max(to[y] + 1, y ? to[y - 1] : -1, y < h - 1 ? to[y + 1] : -1);
        for (let x = Math.max(0, a); x <= Math.min(w - 1, b); x++) {
          const i = y * w + x;
          if (part[i] === now) continue;
          let next = -1;
          if (x > 0 && part[i - 1] === now) next = i - 1;
          else if (y > 0 && part[i - w] === now) next = i - w;
          else if (x < w - 1 && part[i + 1] === now) next = i + 1;
          else if (y < h - 1 && part[i + w] === now) next = i + w;
          if (next < 0) continue;
          ink[i] = ink[next] - (ink[next] % STEP) + LINE;
          part[i] = 0;
        }
      }
      now += 1;
      begin();
    },
    /** The same without a line: only what comes next lies in front. */
    next() {
      now += 1;
      begin();
    },
    /** What has been painted so far. @returns {Cutout} */
    cut: () => ({ w, h, x: ox, y: oy, ink: ink.slice() }),
    /** Put the figure into a picture, standing at x/y. `colors` = what `tints` returned; without: as it was last time. */
    show(target, x, y, colors) {
      if (!canvas) {
        canvas = makeCanvas(w, h);
        ctx = canvas.getContext("2d");
        img = ctx.createImageData(w, h);
        out = new Uint32Array(img.data.buffer);
      }
      if (colors) {
        for (let i = 0; i < ink.length; i++) out[i] = colors[ink[i]];
        ctx.putImageData(img, 0, 0);
      }
      target.drawImage(canvas, x - ox, y - oy);
    },
  };
}

/**
 * A cutout at `length` angles, once around, so that it can be turned in whole pixels. An angle is worked out when it is
 * needed for the first time: most of them only come up when a hat flies through the air.
 * @returns {{length: number, at: (k: number) => Cutout}}
 */
export function turned(cut, length) {
  const reach = Math.ceil(dist(Math.max(cut.x, cut.w - cut.x), Math.max(cut.y, cut.h - cut.y)));
  const size = reach * 2 + 1;
  const made = [];
  const turn = (a) => {
    const co = Math.cos(a);
    const si = Math.sin(a);
    const ink = new Uint16Array(size * size);
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const x = Math.round((i - reach) * co + (j - reach) * si + cut.x);
        const y = Math.round((j - reach) * co - (i - reach) * si + cut.y);
        if (x >= 0 && x < cut.w && y >= 0 && y < cut.h) ink[j * size + i] = cut.ink[y * cut.w + x];
      }
    return { w: size, h: size, x: reach, y: reach, ink };
  };
  return { length, at: (k) => (made[k] ??= turn((k / length) * TAU)) };
}

/** A cutout as a picture of its own. */
export function picture(cut, colors) {
  const canvas = makeCanvas(cut.w, cut.h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(cut.w, cut.h);
  const out = new Uint32Array(img.data.buffer);
  for (let i = 0; i < cut.ink.length; i++) out[i] = colors[cut.ink[i]];
  ctx.putImageData(img, 0, 0);
  return canvas;
}
