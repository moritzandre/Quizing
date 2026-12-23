/* ====================================================================
   GATE ENGINE — the picture inside the warp gate
   --------------------------------------------------------------------
   Framework-free; WarpGate.jsx puts it on the page. The lamps on the rim
   light up one by one, the iris turns open, stars rush past, and the world
   this round is played on comes flying in. After that it stays alive: the
   planet turns, the stars drift, the lamps run around the rim.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { playCanvas } from "../scene/playCanvas.js";
import { TAU, between, box, clamp, makeCanvas, oneOf, pack, rgb, smooth } from "../scene/pixelTools.js";
import { createPlanet, drawPlanet } from "./planets.js";

const GATE = 104; // the picture's width and height in art pixels
const MID = GATE / 2;
const HOLE = 39; // radius of the opening
const RIM = 51; // radius of the whole gate
const LAMP_RING = 45;

/** Seconds: when the last lamp is lit, … */
const LIT = 0.72;
/** … when the iris starts to turn, … */
export const OPENS = 0.8;
/** … when it is open, and when the planet has arrived. */
const OPEN = 1.4;
const ARRIVED = 2.2;

const LAMPS = 12;
const TAIL = 7; // lamps in the light that runs around the rim
const BLADES = 8;
const METAL = ["#e9ecff", "#b9c0ec", "#7f86bd", "#525991", "#343a69"];
const color = (hex) => pack(...rgb(hex));

const lampAt = (i) => {
  const a = (i / LAMPS) * TAU;
  return [Math.round(MID + Math.sin(a) * LAMP_RING - 0.5), Math.round(MID - Math.cos(a) * LAMP_RING - 0.5)];
};

/** The rim: a metal ring, lit from the upper left, with a socket for every lamp. */
function paintRim() {
  const canvas = makeCanvas(GATE, GATE);
  const ctx = canvas.getContext("2d");
  for (let y = 0; y < GATE; y++)
    for (let x = 0; x < GATE; x++) {
      const dx = x + 0.5 - MID;
      const dy = y + 0.5 - MID;
      const d = Math.hypot(dx, dy);
      if (d > RIM || d < HOLE - 0.6) continue;
      const across = (d - HOLE) / (RIM - HOLE); // 0 = inner edge, 1 = outer edge
      const towardsLight = (-dx * 0.6 - dy * 0.8) / d;
      let shade = 0.5 - towardsLight * 0.42 * (across < 0.5 ? -1 : 1);
      if (across < 0.1 || across > 0.9) shade += 0.34;
      box(ctx, x, y, 1, 1, METAL[clamp(Math.floor(shade * 4 + bayer(x, y)), 0, 4)]);
    }
  for (let i = 0; i < LAMPS; i++) {
    const [x, y] = lampAt(i);
    box(ctx, x - 2, y - 2, 5, 5, "#1b1840");
    const a = ((i + 0.5) / LAMPS) * TAU; // a bolt between two lamps
    box(ctx, MID + Math.sin(a) * LAMP_RING - 0.5, MID - Math.cos(a) * LAMP_RING - 0.5, 1, 1, "#262a55");
  }
  return canvas;
}

const BLADE = [["#4a4390", "#3b3578", "#2d2861"].map(color), ["#3f387f", "#322c69", "#262154"].map(color)];
const SEAM = color("#120e2c");
const EDGE = color("#8df1ff");
const HAZARD = [color("#ffd75e"), color("#1b1840")];

/** The iris, `open` between 0 (shut) and 1; its blades turn while they draw back. */
function paintIris(img, open) {
  const buf = new Uint32Array(img.data.buffer);
  const gap = open * (HOLE + 2);
  const turn = open * 1.25 + 0.2;
  const sides = Array.from({ length: BLADES }, (_, i) => {
    const a = turn + (i / BLADES) * TAU;
    return [Math.cos(a), Math.sin(a)];
  });
  for (let y = 0, i = 0; y < GATE; y++)
    for (let x = 0; x < GATE; x++, i++) {
      const dx = x + 0.5 - MID;
      const dy = y + 0.5 - MID;
      const d = Math.hypot(dx, dy);
      buf[i] = 0;
      if (d > HOLE + 0.5) continue;
      // the blade whose side this pixel lies behind the furthest
      let best = -Infinity;
      let second = -Infinity;
      let blade = 0;
      for (let b = 0; b < BLADES; b++) {
        const v = dx * sides[b][0] + dy * sides[b][1];
        if (v > best) {
          second = best;
          best = v;
          blade = b;
        } else if (v > second) second = v;
      }
      if (best < gap) continue;
      if (open > 0.02 && best - gap < 1.4) buf[i] = EDGE;
      else if (best - second < 1) buf[i] = SEAM;
      else if (d > HOLE - 6 && d < HOLE - 2 && blade % 2 === 0)
        buf[i] = HAZARD[Math.floor((Math.atan2(dy, dx) / TAU + 1) * 40) % 2];
      else buf[i] = BLADE[blade % 2][clamp(Math.floor((d / HOLE) * 2.4 + bayer(x, y) - 0.2), 0, 2)];
    }
}

/**
 * Open a gate in this canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {object} world One of WORLDS (planets.js): what is on the other side.
 * @returns {() => void} stop
 */
export function openGate(canvas, world) {
  const rim = paintRim();
  const iris = makeCanvas(GATE, GATE);
  const irisCtx = iris.getContext("2d");
  const img = irisCtx.createImageData(GATE, GATE);
  const planet = createPlanet(world.planet, world.planet.ring ? 19 : 24);
  const lights = [...world.night.clouds, "#ffffff", "#ffffff"];
  const stars = Array.from({ length: 54 }, () => ({
    a: Math.random() * TAU,
    d: between(3, HOLE + 4),
    v: between(0.5, 1.4),
    color: oneOf(lights),
  }));
  let painted = -1; // how far open the iris was when it was last painted

  const drawStars = (ctx, t, dt) => {
    const rush = 1 - smooth(1.15, ARRIVED, t); // fast at first, then a slow drift
    for (const s of stars) {
      s.d += s.v * (5 + rush * 120) * (0.3 + s.d / HOLE) * dt;
      if (s.d > HOLE + 6) {
        s.d = between(1, 9);
        s.a = Math.random() * TAU;
      }
      const long = 1 + rush * s.d * 0.42 * s.v;
      const dx = Math.cos(s.a);
      const dy = Math.sin(s.a);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = clamp(s.d / 16, 0.1, 1) * (rush > 0 ? 1 : 0.55 + 0.45 * Math.sin(t * 2 + s.a * 9));
      for (let i = 0; i < long; i++) ctx.fillRect(MID + dx * (s.d - i), MID + dy * (s.d - i), 1, 1);
    }
    ctx.globalAlpha = 1;
  };

  const drawLamps = (ctx, t) => {
    for (let i = 0; i < LAMPS; i++) {
      const [x, y] = lampAt(i);
      const behind = (t * 7 - i + LAMPS * 9) % LAMPS; // how far behind the running light this lamp is
      const lit = t < OPEN ? t > 0.08 + (i / LAMPS) * (LIT - 0.08) : behind < TAIL;
      if (!lit) continue;
      const strength = t < OPEN ? 1 : clamp(1 - behind / TAIL, 0.15, 1);
      ctx.fillStyle = "#6fe9ff";
      ctx.globalAlpha = strength * 0.4;
      ctx.fillRect(x - 2, y - 2, 5, 5);
      ctx.globalAlpha = strength;
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  };

  return playCanvas(canvas, GATE, GATE, (ctx, t, dt) => {
    const open = smooth(OPENS, OPEN, t);
    ctx.save();
    ctx.beginPath();
    ctx.arc(MID, MID, HOLE + 0.4, 0, TAU);
    ctx.clip();
    if (open > 0) {
      ctx.fillStyle = world.night.sky[0];
      ctx.fillRect(0, 0, GATE, GATE);
      drawStars(ctx, t, dt);
      const near = 1 - (1 - clamp((t - 1) / (ARRIVED - 1), 0, 1)) ** 3;
      if (near > 0) {
        planet.turn(t * 0.05);
        drawPlanet(ctx, planet, MID, MID + (Math.sin(t * 1.3) * 0.8 - 3) * near, near);
      }
    }
    if (open < 1) {
      if (open !== painted) {
        paintIris(img, open);
        irisCtx.putImageData(img, 0, 0);
        painted = open;
      }
      ctx.drawImage(iris, 0, 0);
    }
    const flash = 1 - Math.abs(t - OPENS - 0.12) / 0.2;
    if (flash > 0) {
      ctx.globalAlpha = flash * 0.75;
      ctx.fillStyle = "#e8fdff";
      ctx.fillRect(0, 0, GATE, GATE);
    }
    ctx.restore();
    ctx.drawImage(rim, 0, 0);
    drawLamps(ctx, t);
  });
}
