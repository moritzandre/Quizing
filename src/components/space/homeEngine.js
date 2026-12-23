/* ====================================================================
   HOME ENGINE — a planet so small that you can see all of it
   --------------------------------------------------------------------
   Framework-free (the React side is HomePlanet.jsx, which stands the avatar
   on top). The planet rolls under the avatar's feet: its soil is looked up
   pixel by pixel in a map wrapped around the middle, so the light stays
   where it is, and what grows and stands on it comes along. Give it a push
   and it slowly comes to rest again.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { shade } from "../pixelSprites.js";
import { playCanvas } from "../scene/playCanvas.js";
import { TAU, between, clamp, oneOf, pack, rasterise, rgb, seeded } from "../scene/pixelTools.js";
import { COSMIC, EMBLEMS } from "./art.js";
import { createPlanet, drawPlanet, ownPlanet } from "./planets.js";

export const HOME_W = 84; // in art pixels, like the snow globe
export const HOME_H = 102;
export const FEET = 41; // where the avatar stands

const R = 29; // the planet's radius
const CX = HOME_W / 2;
const CY = FEET + R - 1;
const LAPS = 192; // how finely the soil is painted: around …
const SUB = 2; // canvas pixels per art pixel

/* ---- what stands on it, upright, with its foot at the bottom ---- */

const HERE = { ...COSMIC, T: "#8a5a3c", t: "#5f3b2a", L: "#7ff0a0", l: "#2fb56b" };
// prettier-ignore
const THINGS = {
  tree: ["  LLL  ", " LLLLl ", "LLLLLll", "LLLLlll", " LLlll ", "   T   ", "   T   ", "   t   "],
  dome: ["    CCC    ", "  CWWCCCc  ", " CWCCCCCcc ", " CCCCCCCcc ", "CCCCCCCCccc", "MMMMMMMMMMM"],
  flag: ["wPPPP ", "wPPPPP", "wPPPPP", "wPPP  ", "w     ", "w     ", "w     ", "M     "],
  mast: ["  R  ", "  w  ", " CwC ", "  w  ", "  M  ", "  M  ", " MMM "],
  shrooms: [" FF    ", "FFWF   ", " SS PP ", " SSPPWP", " SS SS "],
};
/** What stands where, as shares of the way around (0 = under the avatar's feet). */
const PLACES = [
  ["tree", 0.105],
  ["dome", 0.235],
  ["flag", 0.36],
  ["rocket", 0.5],
  ["shrooms", 0.625],
  ["mast", 0.735],
  ["tree", 0.885],
];

/** The soil: a number per spot, from grass on the edge down to the core. */
function paintSoil() {
  const random = seeded(7);
  const layers = R + 3;
  const map = new Uint8Array(LAPS * layers);
  const craters = Array.from({ length: 11 }, () => ({ a: random(), d: 4 + random() * 17, r: 1.6 + random() * 3.2 }));
  for (let d = 0; d < layers; d++)
    for (let i = 0; i < LAPS; i++) {
      const a = i / LAPS;
      const wave = Math.sin(a * TAU * 5) * 0.8 + Math.sin(a * TAU * 11 + 2) * 0.7;
      let tone = d < 2.4 + wave * 0.5 ? 0 : d < 4 + wave ? 1 : d < 12 + wave * 2 ? 2 : 3;
      for (const c of craters) {
        const gap = Math.abs(((a - c.a + 1.5) % 1) - 0.5) * TAU * (R - c.d); // along the circle
        const far = Math.hypot(gap, d - c.d) / c.r;
        if (far < 1) tone = far > 0.72 ? 1 : 4;
      }
      map[d * LAPS + i] = tone;
    }
  return map;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {string} color The player's.
 * @returns {{push: (speed: number) => void, roll: (angle: number) => void, speed: () => number,
 *   puff: () => void, stop: () => void}} `push` adds speed (radians per second), `roll` turns it by
 *   hand, `puff` kicks up dust under the avatar.
 */
export function createHome(canvas, color) {
  const soil = paintSoil();
  const base = [shade(color, 0.55), shade(color, 0.28), color, shade(color, -0.16), shade(color, -0.36)].map(rgb);
  const LIGHTS = 6;
  const night = [16, 10, 40];
  const tones = base.map((c) =>
    Array.from({ length: LIGHTS }, (_, l) => {
      const dark = (l / (LIGHTS - 1)) ** 1.2 * 0.72;
      return pack(...c.map((v, k) => Math.round(v * (1 - dark) + night[k] * dark)));
    }),
  );
  const things = Object.fromEntries(
    Object.entries({ ...THINGS, rocket: EMBLEMS.rocket.slice(0, 10) }).map(([k, rows]) => [k, rasterise(rows, HERE)]),
  );
  const moon = createPlanet({ ...ownPlanet("#d6d1ee", 12), tilt: 0.2 }, 5);
  const random = seeded(3);
  const stars = Array.from({ length: 22 }, () => ({
    x: random() * HOME_W,
    y: random() * HOME_H * 0.8,
    phase: random() * TAU,
    big: random() < 0.25,
  }));

  // every canvas pixel of the globe: where on the soil map it looks, and how bright it is
  const size = (R * 2 + 2) * SUB;
  const globe = document.createElement("canvas");
  globe.width = size;
  globe.height = size;
  const gctx = globe.getContext("2d");
  const img = gctx.createImageData(size, size);
  const buf = new Uint32Array(img.data.buffer);
  const spots = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / SUB - R - 1;
      const dy = (y + 0.5) / SUB - R - 1;
      const d = Math.hypot(dx, dy);
      if (d > R) continue;
      const shaded = clamp(0.3 + (dx * 0.5 + dy * 0.72) / (R * 1.7), 0, 0.999);
      spots.push(
        y * size + x,
        Math.floor(R - d) * LAPS,
        (Math.atan2(dx, -dy) / TAU + 1) * LAPS, // 0 = the top, clockwise
        clamp(Math.floor(shaded * (LIGHTS - 1) + bayer(x, y)), 0, LIGHTS - 1),
      );
    }

  let angle = 0; // how far the planet has rolled (radians, clockwise)
  let speed = 0;
  let dust = [];

  const stop = playCanvas(
    canvas,
    HOME_W,
    HOME_H,
    (ctx, t, dt) => {
      speed *= Math.exp(-0.9 * dt);
      angle += (speed + 0.09) * dt; // it never quite stands still
      for (const s of stars) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + s.phase));
        ctx.globalAlpha = a;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(s.x, s.y, 1, 1);
        if (!s.big || a < 0.75) continue;
        ctx.fillRect(s.x - 1, s.y, 3, 1);
        ctx.fillRect(s.x, s.y - 1, 1, 3);
      }
      ctx.globalAlpha = 1;

      const m = t * 0.55 + 2.2;
      const front = Math.sin(m) > 0;
      const drawMoon = () =>
        drawPlanet(
          ctx,
          moon,
          CX + Math.cos(m) * 34,
          CY - 14 + Math.sin(m) * 10 + Math.cos(m) * -9,
          1 + Math.sin(m) * 0.2,
        );
      if (!front) drawMoon();

      const east = (((angle / TAU) % 1) + 1) * LAPS;
      for (let i = 0; i < spots.length; i += 4) {
        const at = Math.floor(spots[i + 2] - east + LAPS * 2) % LAPS;
        buf[spots[i]] = tones[soil[spots[i + 1] + at]][spots[i + 3]];
      }
      gctx.putImageData(img, 0, 0);
      for (const [name, place] of PLACES) {
        const picture = things[name];
        ctx.save();
        ctx.translate(CX, CY);
        ctx.rotate(angle + place * TAU);
        ctx.drawImage(picture, -picture.width / 2, -R - picture.height + 1.5);
        ctx.restore();
      }
      ctx.drawImage(globe, CX - R - 1, CY - R - 1, R * 2 + 2, R * 2 + 2);
      if (front) drawMoon();

      dust = dust.filter((p) => (p.age += dt) < p.life);
      for (const p of dust) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 26 * dt;
        ctx.globalAlpha = 1 - p.age / p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
    },
    { sub: SUB },
  );

  const light = [shade(color, 0.6), shade(color, 0.3), "#ffffff"];
  return {
    stop,
    push(v) {
      speed = clamp(speed + v, -9, 9);
    },
    roll(a) {
      angle += a;
      speed = 0;
    },
    speed: () => speed,
    puff() {
      for (let i = 0; i < 16; i++)
        dust.push({
          x: CX + between(-7, 7),
          y: FEET + 1,
          vx: between(-26, 26),
          vy: between(-20, -3),
          age: 0,
          life: between(0.35, 0.8),
          color: oneOf(light),
        });
    },
  };
}
