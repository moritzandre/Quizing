/* ====================================================================
   MEADOW PAINTER — what the little meadow is made of
   --------------------------------------------------------------------
   Framework-free; meadowEngine.js brings it to life. The slice of a tree
   trunk, the bale of hay, the apple tree and all the small things are
   pictures that are painted once. The hill is more than that: a landscape
   only a hand wide, with a height for every spot of it. So it can be turned,
   what is in front hides what is behind, and a wave can run through the
   grass like through the skin of a drum.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { shade } from "../pixelSprites.js";
import {
  TAU,
  clamp,
  fractal,
  makeCanvas,
  pack,
  paintPixels,
  ramp,
  rgb,
  seeded,
  smooth,
  valueNoise,
} from "../scene/pixelTools.js";
import { LAMP, LEAF, STRAW, TRIM, WATER, WOOD } from "./palette.js";
import { inks, lined, mix, moonlit, pens, remember, sketch, toCanvas } from "./stencil.js";
import { thing } from "./things.js";

export const MEADOW_W = 84; // in art pixels, like its neighbours in the other editions
export const MEADOW_H = 102;

/** The hill: where its middle is, how wide it is (radius), how high. */
export const HILL = { x: 42, y: 68.5, r: 34, high: 16 };
/** We look down on it a little: so much of what lies flat is to be seen, and of what stands upright. */
export const FLAT = 0.32;
export const UPRIGHT = 0.947;

const TRUNK = { x: 42, y: 71, rx: 40.5, ry: 13 }; // the cut face
const FOOT = { y: 94.5, ry: 6.5 }; // the lower edge of the bark: it stands on the lower edge of the picture …
export const SHADE = 5; // … and its shadow lies below

const packed = (hex) => pack(...rgb(hex));
const once = remember();

/* ---- by night ---- */

/** A tone by night: it changes the way everything on the farm does. */
const dusk = (hex) => moonlit({ px: [hex] }).px[0];
/** What a winner wears keeps more of its colour, right beside an avatar that knows no night at all. */
const festive = (hex) => mix(dusk(hex), hex, 0.35);
/** The light of the lantern: a tone, and so much of it lies on everything that is near. */
const [LAMPLIGHT, STRONG] = [LAMP[3], 0.24];
const warmed = (hex) => mix(hex, LAMPLIGHT, STRONG);
/** A small picture in other tones. */
const toned = (picture, change) => ({ ...picture, px: picture.px.map((color) => color && change(color)) });

/** Pictures that are made from others, and kept for as long as those are. */
function derived(change) {
  const made = new WeakMap();
  return (picture) => {
    if (!made.has(picture)) {
      const canvas = makeCanvas(picture.width, picture.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(picture, 0, 0);
      change(ctx, picture);
      made.set(picture, canvas);
    }
    return made.get(picture);
  };
}

/** Somebody in the light of the lantern, made from the picture by day. */
export const lamplit = derived((ctx, { width, height }) => {
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = STRONG;
  ctx.fillStyle = LAMPLIGHT;
  ctx.fillRect(0, 0, width, height);
});

/** The same picture, only that everything white on it has turned pink. */
export const blushing = derived((ctx, picture) => {
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "#ffa9cf";
  ctx.fillRect(0, 0, picture.width, picture.height);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(picture, 0, 0);
});

/* The light around the lantern, from where it ends to the flame: redder and thinner the farther out, or it would turn
   grey in front of a blue night. */
const SHINE = [["#e8641e", 0.2], ["#f4782a", 0.32], ["#ff8f36", 0.44], ["#ffab4a", 0.56], ["#ffcf6b", 0.7], ["#ffe9ad", 0.85]]; // prettier-ignore
/** How far it reaches. */
export const HALO = 13;
export const halo = () =>
  once("halo", () => {
    const canvas = makeCanvas(HALO * 2 + 1, HALO * 2 + 1);
    paintPixels(canvas.getContext("2d"), canvas.width, canvas.height, (x, y) => {
      const near = Math.max(0, 1 - Math.hypot(x - HALO, y - HALO) / HALO);
      const strong = Math.min(SHINE.length, Math.floor(near * SHINE.length + bayer(x, y) - 0.1));
      if (strong < 1) return 0;
      const [tone, alpha] = SHINE[strong - 1];
      return pack(...rgb(tone), Math.round(alpha * 255));
    });
    return canvas;
  });

/* ---- the trunk ---- */

const CUT = ["#fbe6b4", "#f0cd8e", "#dfb06a", "#bf8a4c", "#8f5d2d"];
const BARK = ["#c79d6e", "#a0744a", "#7d5433", "#5c3b21", "#412816", "#2b180e"];
const MOSS = ["#c3dd62", "#93bd46", "#679a38", "#467a30", "#2f5a2a", "#22431f"];

const FUNGUS = [" aaabb ", "aabbbcc", "abbbccc", " ddeee "];
// prettier-ignore
const CARVED = [" 000 000 ", "00mm0mm11", "0mmmmmmm1", "0mmmmmmm1", "00mmmmm11", " 00mmm11 ", "  00m11  ", "   011   ", "    1    "];

/**
 * The slice of a trunk everything stands on, with moss, a few mushrooms, and its shadow.
 * @param {string} light "day", "night", or "lamp": as if the lantern shone on all of it, see `createGlow`.
 * @param {boolean} carved With a heart in its bark, where otherwise a name would be.
 */
export const trunk = (light, carved) =>
  once(`trunk${light}${carved}`, () => {
    const canvas = makeCanvas(MEADOW_W, MEADOW_H + SHADE);
    const ctx = canvas.getContext("2d");
    const noise = valueNoise(seeded(11));
    const look = { day: (c) => c, night: dusk, lamp: warmed }[light];
    const [cut, bark, moss] = [CUT, BARK, MOSS].map((tones) => tones.map((c) => packed(look(c))));
    const below = light !== "lamp" && rgb(light === "day" ? "#2b180e" : "#050d14");

    paintPixels(ctx, canvas.width, canvas.height, (px, py) => {
      const x = px + 0.5 - TRUNK.x;
      const y = py + 0.5 - TRUNK.y;
      const far = Math.hypot(x / TRUNK.rx, y / TRUNK.ry);
      const around = Math.atan2(y / TRUNK.ry, x / TRUNK.rx);
      if (far < 0.945 + (noise(around * 5 + 20, 3) - 0.5) * 0.03) {
        // year rings, a little out of round, a crack, and the shade that the hill throws
        const ring = (far + (noise(around * 1.5 + 9, 7) - 0.5) * 0.04) * 17;
        const crack = Math.abs(around - 1.02 + (far - 0.9) * 0.5) < 0.022 ? 2 : 0;
        const hill = Math.hypot((x - 2.5) / (HILL.r + 2), (y + 1.2) / ((HILL.r + 2) * FLAT)) < 1 ? 1.4 : 0;
        return cut[
          clamp(Math.floor((ring % 1 < 0.36 ? 1.9 : 0.4) + crack + hill + x / 70 + bayer(px, py) * 0.6), 0, 4)
        ];
      }
      const wide = TRUNK.rx + 0.4 + smooth(87, 100, py) * 1.1 + (noise(py * 0.22, 40) - 0.5) * 1.4;
      const low = FOOT.y + FOOT.ry * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2));
      if (Math.abs(x) < wide && (far < 1 || (y > 0 && py + 0.5 < low))) {
        const turn = Math.asin(clamp(x / wide, -1, 1)); // where on the round of the trunk this is
        const lit = 1.35 + turn * 1.35 - smooth(1.15, 1.5, turn) * 0.9; // from the left, and a gleam at the far edge
        // moss hangs down from the upper edge, and climbs up from below
        const depth = py + 0.5 - TRUNK.y - TRUNK.ry * Math.sqrt(Math.max(0, 1 - (x / TRUNK.rx) ** 2));
        const hangs = noise(turn * 3.1 + 71, 9) * 19 - 9 - depth;
        const climbs = noise(turn * 2.2 + 24, 33) * 15 - 9 - (low - py);
        if (hangs > 0 || climbs > 0)
          return moss[clamp(Math.floor(lit + (Math.max(hangs, climbs) < 1.4 ? 1.3 : -0.3) + bayer(px, py)), 0, 5)];
        if (far < 1) return bark[clamp(Math.floor(lit - 0.5 + bayer(px, py)), 0, 5)];
        // ridges that run down it, and here and there one splits
        const wander = (noise(turn * 5 + 30, py * 0.13) - 0.5) * 1.1;
        const ridge = (((turn * 6.2 + wander) % 1) + 1) % 1;
        const groove = ridge < 0.17 ? 1.9 : ridge < 0.36 ? -0.8 : ridge > 0.84 ? 0.7 : 0;
        const split = noise(turn * 7 + 3, py * 0.42 + 60) > 0.74 ? 1 : 0;
        return bark[clamp(Math.floor(lit + groove + split + smooth(93, 102, py) + bayer(px, py) * 0.5), 0, 5)];
      }
      const under = Math.hypot(x / 44, (py + 0.5 - 100.6) / 5.6);
      return below && under < 1 && y > 24 ? pack(...below, Math.round(96 * smooth(1, 0.5, under))) : 0;
    });

    const small = (picture, x, y) => ctx.drawImage(toCanvas(toned(picture, look)), x, y);
    const shelf = inks("abcde", pens(["#fff0cf", "#eecb8c", "#c98f50", "#94602f", "#7a4a26"], "#3a2012"));
    const fungus = lined(sketch(shelf, FUNGUS), false);
    small(fungus, 68, 85);
    small(fungus, 73, 91);
    // fresh wood where the bark is gone: the upper edge throws a shadow into it, the lower one catches the light
    if (carved) small(bareOf(sketch(inks("0", pens([BARK[4]]), "m1", pens([CUT[1], CUT[0]])), CARVED)), 37, 87);
    return canvas;
  });

/** How far the light of the lantern reaches on it, to the sides and up and down. */
const GLOW = { x: 19, y: 17 };
/** How strongly the trunk is lit around the foot of the lantern: in four steps that merge grain by grain. */
const glow = () =>
  once("glow", () => {
    const canvas = makeCanvas(GLOW.x * 4 + 1, GLOW.y * 4 + 1);
    paintPixels(canvas.getContext("2d"), canvas.width, canvas.height, (x, y) => {
      const near = 4.8 * Math.exp(-((x / GLOW.x - 2) ** 2) - (y / GLOW.y - 2) ** 2);
      return pack(255, 255, 255, Math.round((Math.min(4, Math.floor(near + bayer(x, y))) / 4) * 255));
    });
    return canvas;
  });

/**
 * The light of the lantern on the trunk, a layer above it: when the hill is turned, it goes with the lantern.
 * @param {boolean} carved See `trunk`.
 */
export function createGlow(carved) {
  const canvas = makeCanvas(MEADOW_W, MEADOW_H + SHADE);
  const ctx = canvas.getContext("2d");
  return {
    canvas,
    /** The lantern hangs above x/y now. */
    paint(x, y) {
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(glow(), Math.round(x) - GLOW.x * 2, Math.round(y) - GLOW.y * 2);
      ctx.globalCompositeOperation = "source-in";
      ctx.drawImage(trunk("lamp", carved), 0, 0);
    },
  };
}

/* ---- the hill ---- */

const GRASS = {
  day: ["#e9f79a", "#c9e86b", "#a0d650", "#78bf43", "#54a23a", "#3b8434", "#28662e"],
  moon: ["#b4dcc0", "#82bd97", "#569878", "#3a7963", "#285d50", "#1b4640", "#133434"],
  lamp: ["#fbe78c", "#e6cd60", "#c3bd4c", "#94a03d", "#677f36", "#46632f", "#2f4c2a"],
};
const EARTH = ["#f6dca6", "#e3bd7f", "#c89a5e", "#a27544", "#7f5833"];
const LAKE = ["#ffffff", ...WATER, "#1f5784"];
const SHORE = ["#7fb648", "#4d8a3a", "#33692f"];
const [GRASSY, EARTHY, SHORED, WET] = [0, 1, 2, 3]; // what the ground is

const FINE = 2; // spots of the landscape per art pixel
const REACH = HILL.r + 4; // a little beyond the edge: the dog runs there
const SPOTS = 2 * REACH * FINE;
const spotAt = (x, z) => Math.floor((z + REACH) * FINE) * SPOTS + Math.floor((x + REACH) * FINE);
const LIGHT = [-0.52, 0.76, 0.39]; // from the upper left, and a little from the front

/** How high the hill is, `f` = how far out (1 = its edge). */
const dome = (f) => (f >= 1 ? 0 : HILL.high * (1 - f ** 2.6) ** 0.72);

/**
 * @typedef {object} Plan What a hill is like. Places are [angle in radians, how far out, radius].
 * @property {number[][]} level Where the ground is level, so that somebody can stand there.
 * @property {number[]} [pond]
 * @property {number} way In which direction the path goes (radians).
 * @property {number[]} lamp Where it is light by night.
 */

/** The landscape itself: how high it is, how steep, what grows there. @param {Plan} plan */
function survey({ level, pond, way, lamp }) {
  const noise = valueNoise(seeded(5));
  const n = SPOTS * SPOTS;
  const land = {
    high: new Float32Array(n),
    east: new Float32Array(n), // how steep, to the right …
    south: new Float32Array(n), // … and to the front
    kind: new Uint8Array(n),
    patch: new Float32Array(n), // lighter and darker grass; for water its colour
    warm: new Float32Array(n), // how much of the lamp's light arrives
  };
  const place = ([a, f, r]) => ({ x: Math.cos(a) * f * HILL.r, z: Math.sin(a) * f * HILL.r, r, high: dome(f), a });
  const places = level.map(place);
  const lake = pond && place(pond);
  const light = place(lamp);
  for (let j = 0, i = 0; j < SPOTS; j++)
    for (let k = 0; k < SPOTS; k++, i++) {
      const x = (k + 0.5) / FINE - REACH;
      const z = (j + 0.5) / FINE - REACH;
      const far = Math.hypot(x, z) / HILL.r;
      let h = dome(far) + (fractal(noise, x * 0.12 + 40, z * 0.12 + 40, 2) - 0.5) * 2.2 * (1 - far ** 4);
      for (const p of places) h += (p.high - h) * smooth(p.r, p.r * 0.5, Math.hypot(x - p.x, z - p.z));
      land.patch[i] = (fractal(noise, x * 0.11, z * 0.11, 3) - 0.5) * 0.4;
      if (lake) {
        // it leans outwards like the hill does: that way one sees more of it, and nobody minds
        const from = Math.hypot(x - lake.x, z - lake.z) + (noise(x * 0.35 + 9, z * 0.35) - 0.5) * 1.6;
        const out = (x - lake.x) * Math.cos(lake.a) + (z - lake.z) * Math.sin(lake.a);
        h += (lake.high - 0.9 - out * 0.36 - h) * smooth(lake.r + 2.4, lake.r + 0.4, from);
        if (from < lake.r) {
          // shallow along the shore, deep blue in the middle, the shade of the bank behind, and glints
          const deep = smooth(0.4, lake.r * 0.75, lake.r - from);
          const glint = noise(x * 0.42 + 3, z * 0.95 + 8) > 0.69 && from < lake.r - 1.2;
          land.kind[i] = WET;
          land.patch[i] = glint ? 0.05 : 0.36 + deep * 0.3 + smooth(-lake.r * 0.5, -lake.r, out) * 0.3;
        } else if (from < lake.r + 1.2) land.kind[i] = SHORED;
      }
      // the way up to the bale: it winds a little and gets narrower
      const beside = Math.atan2(z, x) - way + Math.sin(far * 5) * 0.16;
      if (far > 0.3 && Math.abs(beside) * far * HILL.r < 0.9 + far * 1.4 + (noise(x, z) - 0.5) * 1.5)
        land.kind[i] ||= EARTHY;
      land.high[i] = far < 1 ? Math.max(0, h) : 0;
      land.warm[i] = Math.exp(-((x - light.x) ** 2 + (z - light.z) ** 2) / (2 * light.r ** 2));
    }
  for (let i = SPOTS; i < n - SPOTS; i++) {
    land.east[i] = (land.high[i + 1] - land.high[i - 1]) * FINE * 0.5;
    land.south[i] = (land.high[i + SPOTS] - land.high[i - SPOTS]) * FINE * 0.5;
  }
  return land;
}

const TONES = 12;
const LIGHTS = 4; // steps from moonlight to lamplight
/** Colours by light, by ground, by tone. */
const looksOf = (night) => {
  const lit = (moon, lamp) =>
    Array.from({ length: night ? LIGHTS : 1 }, (_, i) =>
      ramp(
        moon.map((c, k) => mix(c, lamp[k], i / (LIGHTS - 1))),
        TONES,
      ),
    );
  const kinds = [GRASS.day, EARTH, SHORE, LAKE].map((day, i) => {
    if (!night) return lit(day, day);
    return i ? lit(day.map(dusk), day.map(warmed)) : lit(GRASS.moon, GRASS.lamp);
  });
  return Array.from({ length: night ? LIGHTS : 1 }, (_, i) => kinds.map((kind) => kind[i]));
};

/* A wave in the grass: `after` = how far (in pixels) its front has already gone on. First the ground gives way,
   then it swings back up. As a table, because every spot asks for it. */
const WAVE = Float32Array.from({ length: 160 }, (_, i) => {
  const after = i / 2;
  return -Math.sin((after * TAU) / 19) * Math.exp(-after / 15) * smooth(80, 60, after);
});
/** How fast it runs (pixels per second), and how long it is to be seen (seconds). */
export const WAVE_SPEED = 105;
export const WAVE_LIFE = 1.05;
/** How far behind the front somebody is thrown into the air. */
export const WAVE_CREST = 11;
const swell = (after) => (after > 0 && after < 79 ? WAVE[Math.floor(after * 2)] : 0);
/** It gets lower on its way, and the edge of the hill stands still. */
const fades = (far, from) => (1 - far ** 6) / (1 + from / 34);

/**
 * A hill that can be turned.
 * @param {Plan} plan
 * @param {string} key Hills with the same key share one landscape.
 * @param {boolean} night
 */
export function createHill(plan, key, night) {
  const land = once(`land${key}`, () => survey(plan));
  const looks = once(`looks${night}`, () => looksOf(night));
  const { high, east, south, kind, patch, warm } = land;

  // the picture: per column all the spots one can see, from the front to the back
  const W = HILL.r * 2;
  const MID = Math.ceil(HILL.high * UPRIGHT + HILL.r * FLAT) + 7; // the row of its middle, if it were flat
  const H = Math.ceil(MID + HILL.r * FLAT) + 5;
  const xs = [];
  const zs = [];
  const starts = [0];
  for (let i = 0; i < W; i++) {
    const x = i + 0.5 - HILL.r;
    const deep = Math.sqrt(HILL.r ** 2 - x * x) - 0.01;
    for (let z = deep; z > -deep; z -= 0.75) {
      xs.push(x);
      zs.push(z);
    }
    starts.push(xs.length);
  }
  const edge = Float32Array.from(xs, (x, n) => Math.hypot(x, zs[n]) / HILL.r);
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(W, H);
  const buf = new Uint32Array(img.data.buffer);
  const random = seeded(8);
  const blades = Array.from({ length: 160 }, () => Math.floor(random() * 3.2));
  const crest = new Float32Array(W); // per column how far back one can see

  return {
    canvas,
    /** Where the picture belongs. */
    x: HILL.x - HILL.r,
    y: HILL.y - MID,
    /** How high the ground is at a spot of the hill. */
    highAt: (x, z) => high[spotAt(x, z)] || 0,
    warmAt: (x, z) => warm[spotAt(x, z)] || 0,
    /** Whether a spot (as it lies in front of us right now) is behind the top of the hill. */
    hidden: (x, z) => z < 0 && z < (crest[clamp(Math.round(x + HILL.r - 0.5), 0, W - 1)] ?? 0) - 0.5,
    /** How far a spot is lifted by the waves that run through the hill at time t. */
    lift(waves, t, x, z) {
      let up = 0;
      for (const w of waves) {
        const from = Math.hypot(x - w.x, z - w.z);
        up += swell((t - w.at) * WAVE_SPEED - from) * w.power * fades(Math.min(1, Math.hypot(x, z) / HILL.r), from);
      }
      return up;
    },
    /** What a wave needs to know about every spot; it starts at x/z. */
    wave(x, z, at, power) {
      const from = Float32Array.from(xs, (v, n) => Math.hypot(v - x, zs[n] - z));
      const fade = from.map((d, n) => fades(edge[n], d) * power);
      const glint = from.map((d, n) => ((xs[n] - x) * LIGHT[0] + (zs[n] - z) * LIGHT[2]) / Math.max(1, d));
      return { x, z, at, power, from, fade, glint };
    },
    /**
     * @param {number} turn How far it is turned (radians).
     * @param {object[]} waves From `wave`.
     * @param {number} t The time.
     */
    paint(turn, waves, t) {
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const lx = LIGHT[0] * c + LIGHT[2] * s;
      const lz = LIGHT[2] * c - LIGHT[0] * s;
      buf.fill(0);
      for (let i = 0; i < W; i++) {
        const first = starts[i];
        let free = Math.round(MID + zs[first] * FLAT); // everything below this row is painted
        const around = Math.floor(((Math.atan2(zs[first], xs[first]) - turn) / TAU + 8) * 160) % 160;
        // blades of grass that hang over the edge
        const grass = looks[0][GRASSY];
        for (let k = 0; k <= blades[around]; k++) buf[(free + k) * W + i] = grass[TONES - (k < blades[around] ? 3 : 1)];
        for (let n = first; n < starts[i + 1]; n++) {
          const x = xs[n];
          const z = zs[n];
          const m = spotAt(x * c + z * s, z * c - x * s);
          let up = high[m];
          let glint = 0;
          for (let k = 0; k < waves.length; k++) {
            const w = waves[k];
            const after = (t - w.at) * WAVE_SPEED - w.from[n];
            if (after <= 0 || after >= 78) continue;
            const now = Math.floor(after * 2);
            up += WAVE[now] * w.fade[n];
            glint += (WAVE[now + 1] - WAVE[now]) * w.fade[n] * w.glint[n];
          }
          const row = Math.max(0, Math.round(MID + z * FLAT - up * UPRIGHT));
          if (row >= free) continue;
          const ex = east[m];
          const so = south[m];
          const lit = (LIGHT[1] - ex * lx - so * lz) / Math.sqrt(1 + ex * ex + so * so) + glint * 2.3;
          const what = kind[m];
          const near = night ? warm[m] : 0; // the lantern: it is on the side that the moon doesn't reach
          const dark = (what === WET ? patch[m] - (lit - 0.85) * 0.4 : 1 - lit * 0.86 + patch[m] - near * 0.42) * (TONES - 1); // prettier-ignore
          const light = Math.floor(near * (LIGHTS - 1) + bayer(i + 1, row));
          const look = looks[Math.min(looks.length - 1, light)][what];
          while (free > row) {
            free--;
            buf[free * W + i] = look[clamp(Math.floor(dark + bayer(i, free)), 0, TONES - 1)];
          }
          crest[i] = z;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
  };
}

/* ---- what stands on it ---- */

const LEAFAGE = ["#e0f28c", "#afdd5b", "#7cc146", "#4f9c3b", "#327633", "#21582c"];
const CLUMPS = [
  [6.5, 13, 5.6],
  [19.5, 13, 5.4],
  [12.5, 7.5, 6.6],
  [8.5, 16.5, 5],
  [17.5, 16.5, 5],
  [13, 13, 6.8],
]; // of leaves: x, y, radius; those behind first
/** Where the apples hang in the tree, from the middle of its foot: the lower right corner of each. */
export const APPLES = [
  [-7, -14],
  [4, -22],
  [8, -13],
  [0, -12],
  [-4, -21],
  [9, -19],
];

/** The apple tree, without its apples. */
export const tree = (night) =>
  once(`tree${night}`, () => {
    const canvas = makeCanvas(27, 31);
    const noise = valueNoise(seeded(23));
    const tones = (list) => list.map((c) => packed(night ? dusk(c) : c));
    const leaf = tones(LEAFAGE);
    const wood = tones(WOOD.slice(1));
    const [line] = tones(["#173f20"]);
    const inside = (x, y) =>
      CLUMPS.findLast(([cx, cy, r]) => {
        const a = Math.atan2(y - cy, x - cx);
        return Math.hypot(x - cx, y - cy) < r + (noise(a * 2.4 + cx, cy) - 0.5) * 1.8;
      });
    paintPixels(canvas.getContext("2d"), 27, 31, (x, y) => {
      const clump = inside(x, y);
      if (clump) {
        const [cx, cy, r] = clump;
        const ball = 0.42 + ((x - cx) * 0.4 + (y - cy) * 0.62) / (r * 1.7);
        const whole = 0.36 + ((x - 12) * 0.32 + (y - 11) * 0.55) / 20;
        const leafy = (noise(x * 0.8, y * 0.8 + 50) - 0.5) * 0.34;
        return leaf[clamp(Math.floor((ball * 0.62 + whole * 0.38 + leafy) * 5.4 + bayer(x, y) * 0.5), 0, 5)];
      }
      const half = 1.9 + smooth(27, 31, y) * 1.8;
      const at = (x + 0.5 - 13) / half;
      if (y > 18 && Math.abs(at) < 1)
        return wood[clamp(Math.floor(at * 1.3 + 1.2 + (y < 24 ? 1 : 0) + bayer(x, y) * 0.7), 0, 3)];
      if (y === 21 && x > 13 && x < 25) return wood[2]; // the branch the lantern hangs from
      if (y === 20 && x > 20 && x < 25) return wood[1];
      return inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1) ? line : 0;
    });
    return canvas;
  });

/** The throne: the bale of hay everybody on the farm knows, a little longer, with a checked cloth over it. */
export function throne(color, night) {
  const block = thing("block", { night });
  const canvas = makeCanvas(30, 13);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(block, 0, 0, 15, 13, 0, 0, 15, 13);
  ctx.drawImage(block, 8, 0, 15, 13, 15, 0, 15, 13);
  // it lies across the top and hangs down in front, with fringes, and it is woven of cream and the player's colour:
  // so it can be told from the hay, whatever that colour is
  const woven = [TRIM, mix(TRIM, color, 0.55), color];
  for (let y = 1; y < 11; y++)
    for (let x = 9; x < 23; x++) {
      const top = y < 4;
      const at = x - 9 - (top ? 4 - y : 0); // the top runs back to the right, like that of the bale
      if (at < 0 || at > 10 || (y === 10 && (at % 2 || at === 10))) continue;
      const thread = woven[(at % 4 < 2 ? 1 : 0) + ((y + 4) % 4 < 2 ? 1 : 0)];
      const tone = shade(thread, y === 4 ? 0.25 : top ? 0.1 : at === 9 || y > 8 ? -0.22 : 0);
      ctx.fillStyle = at === 10 ? "#4a240f66" : night ? festive(tone) : tone; // beside it lies its shadow
      ctx.fillRect(x, y, 1, 1);
    }
  // where somebody sits
  ctx.fillStyle = night ? "#07141b66" : "#4a240f59";
  ctx.fillRect(6, 1, 19, 1);
  ctx.fillRect(8, 2, 15, 1);
  return canvas;
}

/* ---- small things ---- */

const GREEN = pens(LEAF, "#14381d");
const HEARTY = pens(["#ffe3e8", "#ff9fb4", "#fb5f83", "#d23a63"], "#6d1637");
const RED = pens(["#ffb597", "#f8583e", "#d62f2a", "#a11f28"], "#4d0e1d");
const GOLD = pens(["#fffbe0", "#ffe98f", "#fbc53a", "#d48f1c", "#96590f"], "#4b2a08");
const FEATHER = pens(["#ffffff", "#efe9dd", "#c9bfae"], "#6e6052");
const BROWN = pens(["#8a5a35", "#53301a"], "#2b180e");
const PLAIN = pens(["#ffffff", "#ffd84e", "#e8c45a"]);
const TWIGS = pens(["#dcab68", "#b07a3e", "#7f4d26", "#4a2a14"], "#2b180e");

/** Flowers as big as a thumbnail: petals from light to dark. */
export const PETALS = [
  ["#ffffff", "#f1ece2", "#cfc6d6"],
  ["#ff9c86", "#f4523f", "#b62428"],
  ["#c9d5ff", "#7f97f2", "#4c61cc"],
  ["#ffe3f0", "#ff9ecb", "#d8629d"],
  ["#fff2a0", "#ffd23f", "#e39a1c"],
];
const BLOSSOM = ["ab ab", "aabbc", " bYb ", "abbcc", " b c "];

// prettier-ignore
const ART = {
  heart: { ink: inks("wabc", HEARTY), rows: [" wa bb ", "waabbbc", "aabbbbc", " bbbbc ", "  bbc  ", "   c   "] },
  love: { ink: inks("wabc", HEARTY), rows: [" w b ", "wabbc", " bbc ", "  c  "] },
  apple: { ink: inks("abcd", RED), rows: [" ab ", "abbc", "bbcd", " cd "] },
  crown: { ink: inks("abcd", GOLD.slice(1)), rows: ["a b c", "abbcc", "bbccd"] },
  egg: { ink: inks("wabcd", GOLD), rows: ["   ab   ", "  aabb  ", " awaabb ", " wwaabb ", "awwaabbc", "aaaabbbc", "aaabbbcc", "abbbbccd", " bbbccd ", "  bccd  "] },
  wingUp: { ink: inks("abc", FEATHER), rows: ["aa      ", "aaab    ", "baaabb  ", " baaabb ", "  aaaabc", " baaabbc", "  babbc ", "    bc  "] },
  wingDown: { ink: inks("abc", FEATHER), rows: ["    ab  ", "  aaabb ", " aaaabbc", "baaabbbc", " aabbbc ", "babbcc  ", " cbc    "] },
  star: { ink: inks("abc", PLAIN), rows: [" b ", "bab", " b "], bare: true },
  tuft: { ink: inks("12345", GREEN), rows: ["1  2 ", "12 23", " 2233"], bare: true },
  reed: { ink: inks("12345", GREEN, "nN", BROWN), rows: [" n   ", " n  n", " N  n", " 2 1N", " 2 1 ", " 3123", " 3233"], bare: true },
  lily: { ink: inks("123", GREEN, "ab", pens(["#ffe3f0", "#ff9ecb"])), rows: ["  a  ", "1bab2", " 223 "], bare: true },
  nest: { ink: inks("abcd", TWIGS), rows: ["  babcabab  ", " bcddddddcb ", "acddddddddba", "bcabcbacbabc", " cbacbcabcc ", "  dccdcdcc  "] },
  knob: { ink: inks("abcd", GOLD.slice(1)), rows: ["ab", "bc"] },
  lantern: { ink: inks("BCD", RED.slice(1), "k", BROWN.slice(1), "yYf", pens(["#fff3c4", "#f0c869", "#ffe08e"])), lit: inks("yYf", pens(LAMP.slice(1))), rows: ["  k  ", " BBC ", "BCCCD", "kyfYk", "kyfYk", "kyyYk", "BCCCD"] },
};
ART.fruit = { ...ART.apple, bare: true };

const bareOf = ({ w, h, px }) => ({ w, h, px: px.map((pen) => pen?.color || "") });

/** One of the small things: a key of ART. */
export const bit = (name, night = false) =>
  once(`${name}${night}`, () => {
    const { ink, lit, rows, bare } = ART[name];
    const flat = sketch({ ...ink, ...(night && lit) }, rows);
    const picture = bare ? bareOf(flat) : lined(flat, name === "wingUp");
    return toCanvas(night ? moonlit(picture, lit && LAMP) : picture);
  });

const petalInk = (i) =>
  inks("abc", pens(PETALS[i]), "Y", pens([i === 4 ? "#d9731c" : "#ffcf3f"]), "34", GREEN.slice(2));

/** A blossom that flies through the air; `i` counts through the colours. */
export const blossom = (i, night = false) =>
  once(`blossom${i % PETALS.length}${night}`, () => {
    const picture = bareOf(sketch(petalInk(i % PETALS.length), BLOSSOM));
    return toCanvas(night ? moonlit(picture) : picture);
  });

/** A flower that stands in the grass, no higher than a hen's knee. */
export const flower = (i, night = false) =>
  once(`flower${i % PETALS.length}${night}`, () => {
    const picture = bareOf(sketch(petalInk(i % PETALS.length), [" a ", "aYb", " c ", " 3 ", "34 "]));
    return toCanvas(night ? moonlit(picture) : picture);
  });

/** A butterfly as small as it would be next to a hen: 0 and 1 = its wings up and down, 2 = folded, for a rest. */
export const butterfly = (n) =>
  once(`butterfly${n}`, () => {
    const ink = inks("abc", pens(["#fff6c9", "#ffc93c", "#e8862a"]), "k", pens(["#53301a"]));
    const rows = [
      ["a   a", "ab bb", " bkc ", "  k  "],
      ["     ", "aakbb", "abkbc", " b c "],
      ["  b  ", " ab  ", " abk ", "  bk "],
    ];
    return toCanvas(bareOf(sketch(ink, rows[n])));
  });

/** What somebody's feet stand in: a soft dark spot so many pixels wide. */
export const shadow = (wide, night = false) =>
  once(`shadow${wide}${night}`, () => {
    const high = Math.max(2, Math.round(wide * FLAT * 0.62));
    const canvas = makeCanvas(wide, high);
    const dark = rgb(night ? "#06141a" : "#17401f");
    paintPixels(canvas.getContext("2d"), wide, high, (x, y) => {
      const far = Math.hypot((x + 0.5) / wide - 0.5, (y + 0.5) / high - 0.5) * 2;
      return far < 1.02 ? pack(...dark, far < 0.7 ? 118 : 74) : 0;
    });
    return canvas;
  });

/** A chick that isn't one: broader in the beak, and it can swim. `pose` = stand, walk or swim. */
export const duckling = (pose, i, night = false) => {
  const n = pose === "stand" ? 0 : Math.floor(i) % 2;
  return once(`duckling${pose}${n}${night}`, () => {
    const down = pens(["#fff0a0", "#ffd84e", "#eeb02e", "#c17f1c"], "#8f5a16");
    const beak = pens(["#ffa64a", "#d96f1e"], "#8a4212");
    const ink = inks("1234", down, "m", pens(["#b0803a"], "#6d421e"), "K", pens(["#2b180e"], "#8f5a16"), "yY", beak);
    const legs = { stand: ["  Y Y  "], walk: [["  Y  Y "], ["   YY  "]][n], swim: [] }[pose];
    const head = ["  mm   ", " 1mm1  ", " 11K1yy", " 1111yY"];
    const body = pose === "swim" ? ["3 111  ", "1112223"] : ["3 111  ", "1112223", " 12233 "];
    const picture = lined(sketch(ink, [...head, ...body, ...legs]), true);
    return toCanvas(night ? moonlit(picture) : picture);
  });
};

/** The wood of the fence: by day, by night, a little and a lot of the lantern's light on it. */
const FENCING = [WOOD, ...[0, 0.5, 1].map((lamp) => WOOD.map((c) => mix(dusk(c), warmed(c), lamp)))];
/** Two rails between two posts, and the posts, pixel by pixel. */
function buildFence(ctx, from, to, tones) {
  const n = Math.max(1, Math.round(Math.abs(to.x - from.x)));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(from.x + ((to.x - from.x) * i) / n);
    const y = Math.round(from.sy + ((to.sy - from.sy) * i) / n);
    ctx.fillStyle = tones[1];
    ctx.fillRect(x, y - 6, 1, 1);
    ctx.fillRect(x, y - 3, 1, 1);
    ctx.fillStyle = tones[3];
    ctx.fillRect(x, y - 5, 1, 1);
    ctx.fillRect(x, y - 2, 1, 1);
  }
  for (const post of [from, to]) {
    const x = Math.round(post.x) - 1;
    const y = Math.round(post.sy);
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = tones[k === 2 ? 4 : k * 2];
      ctx.fillRect(x + k, y - 8 + (k === 2 ? 1 : 0), 1, 9 - (k === 2 ? 1 : 0));
    }
  }
}
/**
 * A piece of the fence, from one post to the next one. All of them together take more strokes than everybody else on the
 * hill, and nearly always they just stand there: that needs one picture of each piece, and not a new one every time.
 * @param {CanvasRenderingContext2D} ctx
 * @param {(ctx: CanvasRenderingContext2D) => void} plain Lets it count in art pixels.
 * @param {Array<{x: number, sy: number}>} ends Its posts.
 * @param {number} look See FENCING.
 * @param {boolean} stands Nothing moves the ground under it.
 */
export function paintFence(ctx, plain, [from, to], look, stands) {
  plain(ctx);
  if (!stands) return buildFence(ctx, from, to, FENCING[look]);
  const [left, top] = [Math.floor(Math.min(from.x, to.x)) - 2, Math.floor(Math.min(from.sy, to.sy)) - 9];
  const picture = once(`fence${[from.x, from.sy, to.x, to.sy, look]}`, () => {
    const canvas = makeCanvas(Math.ceil(Math.abs(to.x - from.x)) + 6, Math.ceil(Math.abs(to.sy - from.sy)) + 12);
    const own = canvas.getContext("2d");
    own.translate(-left, -top);
    buildFence(own, from, to, FENCING[look]);
    return canvas;
  });
  ctx.drawImage(picture, left, top);
}

/* ---- for a winner ---- */

/** The wreath: how wide it is, and how far it is open below (radians to both sides), where the bale begins. */
export const WREATH = 49;
const OPEN = 0.72;
/** Leaves and flowers all around the avatar, some of them in the player's colour. */
export const wreath = (color, night) => {
  const canvas = makeCanvas(WREATH, WREATH);
  const ctx = canvas.getContext("2d");
  const mid = WREATH / 2;
  const tones = (list) => list.map((c) => packed(night ? festive(c) : c));
  const leaf = [tones([LEAF[0], LEAF[1], LEAF[2], LEAF[3]]), tones([LEAF[1], LEAF[2], LEAF[3], LEAF[4]])];
  const [line] = tones(["#14381d"]);
  const random = seeded(4);
  // leaves in pairs, one of them leaning out, one in, from both ends up to the top
  const pairs = 14;
  const leaves = Array.from({ length: pairs * 2 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const k = Math.floor(i / 2);
    const a = Math.PI / 2 + side * (OPEN + (k * (Math.PI - OPEN)) / (pairs - 1));
    const out = k % 2 ? 1.7 : -0.9;
    const lean = side * (out > 0 ? 0.75 : -0.35);
    return {
      x: mid + Math.cos(a) * (19.4 + out),
      y: mid + Math.sin(a) * (19.4 + out),
      along: a + (side * Math.PI) / 2 - lean,
      long: (k ? 3.5 : 2.6) + random() * 0.7,
      kind: (k + (i % 2)) % 2,
    };
  });
  const leafAt = (x, y) => {
    for (let k = leaves.length - 1; k >= 0; k--) {
      const l = leaves[k];
      const dx = x + 0.5 - l.x;
      const dy = y + 0.5 - l.y;
      const u = dx * Math.cos(l.along) + dy * Math.sin(l.along);
      const v = dy * Math.cos(l.along) - dx * Math.sin(l.along);
      const wide = 1.75 * (1 - Math.max(0, u / l.long) ** 2 * 0.7);
      if (Math.abs(u) < l.long && Math.abs(v) < wide) return { l, v, u, dx, dy };
    }
    return null;
  };
  paintPixels(ctx, WREATH, WREATH, (x, y) => {
    const hit = leafAt(x, y);
    if (!hit) return leafAt(x + 1, y) || leafAt(x - 1, y) || leafAt(x, y + 1) || leafAt(x, y - 1) ? line : 0;
    const tone = Math.abs(hit.v) < 0.5 ? 0.4 : 1.4 + (hit.dx * 0.5 + hit.dy * 0.8) / 2.2;
    return leaf[hit.l.kind][clamp(Math.floor(tone + bayer(x, y) * 0.5), 0, 3)];
  });
  // blossoms, those of the player's colour among them
  const own = [shade(color, 0.6), shade(color, 0.18), shade(color, -0.28)];
  const sorts = [own, PETALS[0], PETALS[4]];
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const k = Math.floor(i / 2);
    const a = Math.PI / 2 + side * (OPEN + 0.12 + k * 0.5);
    const petals = sorts[k % 3];
    const ink = inks("abc", pens(petals, shade(petals[2], -0.55)), "Y", pens([k % 3 === 2 ? "#d9731c" : "#ffcf3f"]));
    const picture = lined(sketch(ink, BLOSSOM), false);
    ctx.drawImage(
      toCanvas(night ? toned(picture, festive) : picture),
      Math.round(mid + Math.cos(a) * 20 - 3.5),
      Math.round(mid + Math.sin(a) * 20 - 3.5),
    );
  }
  return canvas;
};

/** A pennant of the bunting: `i` counts, every second one has the player's colour. */
export function pennant(color, i, night) {
  const base = i % 2 ? TRIM : color;
  const tones = [shade(base, 0.35), base, shade(base, -0.18), shade(base, -0.4)];
  const flat = sketch(inks("abcd", pens(tones, shade(base, -0.62))), ["aabbc", "abbbc", " abb ", " bbc ", "  c  "]);
  const picture = lined(flat, false);
  return toCanvas(night ? toned(picture, festive) : picture);
}

/** The rope between the poles: how wide it hangs, and how far it has come down at f = 0 … 1. */
export const ROPE = 75;
export const sag = (f) => 20 * f * (1 - f);
export const rope = (night) =>
  once(`rope${night}`, () => {
    const canvas = makeCanvas(ROPE, 7);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = night ? dusk(STRAW[3]) : STRAW[3];
    for (let x = 0; x < ROPE; x++) ctx.fillRect(x, Math.round(sag(x / ROPE)), 1, 1);
    return canvas;
  });

/** One of the poles it hangs from. */
export const pole = (night) =>
  once(`pole${night}`, () => {
    const canvas = makeCanvas(3, 59);
    const ctx = canvas.getContext("2d");
    const tones = [WOOD[0], WOOD[2], WOOD[4]].map((c) => (night ? dusk(c) : c));
    tones.forEach((tone, x) => {
      ctx.fillStyle = tone;
      ctx.fillRect(x, 0, 1, 59);
    });
    ctx.fillStyle = night ? dusk(STRAW[3]) : STRAW[3];
    for (let y = 9; y < 59; y += 13) ctx.fillRect(0, y, 3, 1);
    return canvas;
  });
