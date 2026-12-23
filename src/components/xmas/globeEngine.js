/* ====================================================================
   GLOBE ENGINE — the inside of a snow globe
   --------------------------------------------------------------------
   Framework-free (the React side is SnowGlobe.jsx). Two canvases in art
   pixels: a still one behind the avatar (sky, cottage, firs, pedestal) and
   one in front of it (snow and glass). The flakes swim: the water carries
   them, swirls when the globe is shaken and slowly calms down; then they
   sink and pile up. With nothing left to move, the loop stops.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { FESTIVE } from "../pixelSprites.js";
import { TAU, ball, box, clamp, makeCanvas, pick, seeded } from "../scene/pixelTools.js";
import { NIGHT, gableHouse, pine } from "./sceneryPainter.js";

export const GLOBE_W = 84; // diameter of the glass, in art pixels
export const GLOBE_H = 102; // with its pedestal
export const FLOOR = 67; // where the avatar stands

const MID = (GLOBE_W - 1) / 2;
const R = 41; // inside of the glass
const RIM = 77; // the glass disappears into the pedestal here
const LEFT = 11; // the floor's reach
const RIGHT = GLOBE_W - 1 - LEFT;
const FLAKES = 190;
const SINK = 9; // how fast a flake falls in calm water (px/s)

/** The floor is a gentle mound. */
const floorAt = (x) => FLOOR + 1 - Math.round(2.4 * Math.cos(((x - MID) / 32) * (Math.PI / 2)));
const inGlass = (x, y, r = R) => Math.hypot(x - MID, y - MID) <= r;

/* ---- the still picture ---- */

function paintInside(ctx) {
  const sky = ["#081230", "#122a59", "#23488a", "#4672b5", "#7aa2da"];
  const snow = ["#f4f9ff", "#cfe0f6", "#a5c1e8", "#7f9fd0"];
  for (let y = 0; y < GLOBE_W; y++)
    for (let x = 0; x < GLOBE_W; x++) box(ctx, x, y, 1, 1, pick(sky, y / (FLOOR - 4), x, y));
  const rnd = seeded(12);
  for (let i = 0; i < 26; i++) box(ctx, rnd() * GLOBE_W, rnd() * 44, 1, 1, i % 4 ? "#a9c4ee" : "#ffffff");
  ball(ctx, 60, 17, 6, ["#fffdf0", "#f8eec8", "#e0cf95"]);
  for (let x = 0; x < GLOBE_W; x++) {
    const far = Math.round(56 + 3.5 * Math.sin(x * 0.085 + 0.6));
    const near = Math.round(61 + 2 * Math.sin(x * 0.12 + 3));
    box(ctx, x, far, 1, GLOBE_W, "#5d84bf");
    box(ctx, x, far, 1, 1, "#a5c3ec");
    box(ctx, x, near, 1, GLOBE_W, "#86a9da");
    box(ctx, x, near, 1, 1, "#d3e3f8");
  }
  pine(ctx, 27, 65, 17, NIGHT.pine, NIGHT.snow);
  pine(ctx, 71, 66, 26, NIGHT.pine, NIGHT.snow);
  pine(ctx, 61, 66, 19, NIGHT.pine, NIGHT.snow);
  const cottage = { P: NIGHT, windows: [], chimneys: [], lights: [] };
  gableHouse(ctx, cottage, 7, 66, 17, 10, NIGHT.walls[0], rnd);
  for (const w of cottage.windows) box(ctx, w.x, w.y, w.w, w.h, NIGHT.lit);
  for (const l of cottage.lights) box(ctx, l.x, l.y, 1, 1, l.on);
  for (let x = 0; x < GLOBE_W; x++)
    for (let y = floorAt(x); y < GLOBE_W; y++) box(ctx, x, y, 1, 1, pick(snow, (y - floorAt(x)) / 15, x, y));
}

function paintPedestal(ctx) {
  const row = (y, half, [light, middle, dark]) => {
    box(ctx, MID + 0.5 - half, y, half * 2, 1, middle);
    box(ctx, MID + 0.5 - half, y, Math.round(half * 0.35), 1, light);
    box(ctx, MID + 0.5 + half * 0.6, y, Math.round(half * 0.4), 1, dark);
  };
  const gold = ["#ffe9a3", "#f2b632", "#b97816"];
  const wood = ["#b3273a", "#8f1d2f", "#5f1322"];
  for (let y = RIM; y < RIM + 3; y++) row(y, 27, gold);
  for (let y = RIM + 3; y < 96; y++) row(y, 28 + Math.round((y - RIM) * 0.22), wood);
  for (let y = 96; y < 99; y++) row(y, 35, gold);
  for (let y = 99; y < GLOBE_H; y++) row(y, 36, ["#7b1b2b", "#5f1322", "#430c18"]);
  // the plate the name is engraved on
  box(ctx, MID - 25.5, 82, 52, 12, FESTIVE.y);
  box(ctx, MID - 24.5, 83, 50, 10, "#ffe08a");
  box(ctx, MID - 24.5, 83, 50, 1, "#fff6d2");
}

/** The rim, some shade at the bottom right and the shine at the top left. */
function paintGlass() {
  const glass = makeCanvas(GLOBE_W, GLOBE_W);
  const ctx = glass.getContext("2d");
  for (let y = 0; y < RIM; y++)
    for (let x = 0; x < GLOBE_W; x++) {
      const d = Math.hypot(x - MID, y - MID);
      if (d > R + 0.9) continue;
      const a = Math.atan2(y - MID, x - MID) / TAU; // 0 = right, -0.25 = top, ±0.5 = left
      let color = null;
      if (d > R - 0.4) color = "rgb(232 244 255 / 0.95)";
      else if (d > R - 1.5) color = "rgb(140 186 235 / 0.6)";
      else if (d > 33 && d < 36 && a > -0.45 && a < -0.33) color = "rgb(255 255 255 / 0.85)";
      else if (d > 33 && d < 36 && a > -0.315 && a < -0.295) color = "rgb(255 255 255 / 0.85)";
      else if (d > 30 && x + y > MID * 2 + 18 && bayer(x, y) < (d - 30) / 13) color = "rgb(6 18 46 / 0.32)";
      if (color) box(ctx, x, y, 1, 1, color);
    }
  return glass;
}

/* ---- the moving part ---- */

/**
 * Fill a snow globe.
 * @param {HTMLCanvasElement} back Drawn once, sits behind the avatar.
 * @param {HTMLCanvasElement} front Snow and glass, sits in front of it.
 * @param {boolean} [still] Reduced motion: the snow lies on the ground and stays there.
 * @returns {{shake: (dx: number, dy: number) => void, destroy: () => void}}
 *   `shake` takes the globe's movement in art pixels; it can be called again and again.
 */
export function createGlobe(back, front, still = false) {
  back.width = GLOBE_W;
  back.height = GLOBE_H;
  front.width = GLOBE_W;
  front.height = GLOBE_W;
  const bg = back.getContext("2d");
  paintInside(bg);
  // cut the picture to the shape of the glass before the pedestal goes on
  for (let y = 0; y < GLOBE_H; y++)
    for (let x = 0; x < GLOBE_W; x++) if (!inGlass(x, y, R + 0.5)) bg.clearRect(x, y, 1, 1);
  paintPedestal(bg);

  const ctx = front.getContext("2d");
  const glass = paintGlass();
  const piles = Array.from({ length: GLOBE_W }, () => []); // flakes lying in each column
  const flakes = Array.from({ length: FLAKES }, (_, i) => ({
    x: LEFT + Math.random() * (RIGHT - LEFT),
    y: 0,
    vx: 0,
    vy: 0,
    lying: false,
    phase: Math.random() * TAU,
    color: i % 3 ? "#ffffff" : "#dcebff",
  }));
  let restless = 0; // how much the water churns (0 = calm)
  let spin = 0; // and how fast it turns (rad/s)
  let time = 0;
  let last = 0;
  let raf = 0;

  const topOf = (c) => floorAt(c) - piles[c].length;

  /** Put a flake down; on a steep pile it rolls to the lower side first. */
  const settle = (f) => {
    let c = clamp(Math.round(f.x), LEFT, RIGHT);
    for (;;) {
      const lower = [c - 1, c + 1].filter((n) => n >= LEFT && n <= RIGHT && topOf(n) - topOf(c) > 1);
      if (!lower.length) break;
      c = lower[Math.floor(Math.random() * lower.length)];
    }
    piles[c].push(f);
    Object.assign(f, { x: c, y: topOf(c), vx: 0, vy: 0, lying: true });
  };

  const draw = () => {
    ctx.clearRect(0, 0, GLOBE_W, GLOBE_W);
    for (const f of flakes) box(ctx, f.x, f.y, 1, 1, f.color);
    ctx.drawImage(glass, 0, 0);
  };

  const step = (dt) => {
    time += dt;
    restless *= Math.exp(-0.75 * dt);
    spin *= Math.exp(-0.6 * dt);
    // the current picks up the snow from the top of the piles
    for (const pile of piles) {
      if (!pile.length || Math.random() > restless * dt * 16) continue;
      const f = pile.pop();
      f.lying = false;
      f.vx = (Math.random() - 0.5) * 90 * restless;
      f.vy = -(25 + Math.random() * 95) * restless;
    }
    const follow = 1 - Math.exp(-3 * dt);
    for (const f of flakes) {
      if (f.lying) continue;
      const dx = f.x - MID;
      const dy = f.y - MID;
      const eddy = restless * 30 + 2;
      f.vx += (-dy * spin + Math.sin(f.y * 0.2 + time * 2.1 + f.phase) * eddy - f.vx) * follow;
      f.vy += (dx * spin + Math.cos(f.x * 0.18 + time * 1.7 + f.phase) * eddy * 0.8 + SINK - f.vy) * follow;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const d = Math.hypot(f.x - MID, f.y - MID);
      if (d > R - 2) {
        // glide along the glass
        const nx = (f.x - MID) / d;
        const ny = (f.y - MID) / d;
        const outward = f.vx * nx + f.vy * ny;
        f.x = MID + nx * (R - 2);
        f.y = MID + ny * (R - 2);
        if (outward > 0) {
          f.vx -= outward * 1.3 * nx;
          f.vy -= outward * 1.3 * ny;
        }
      }
      if (f.y >= topOf(clamp(Math.round(f.x), LEFT, RIGHT)) - 1) {
        if (restless < 0.3) settle(f);
        else {
          f.y = topOf(clamp(Math.round(f.x), LEFT, RIGHT)) - 1;
          f.vy = -Math.abs(f.vy) * 0.4;
        }
      }
    }
  };

  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    draw();
    const moving = restless > 0.02 || flakes.some((f) => !f.lying);
    raf = moving ? requestAnimationFrame(tick) : 0;
  };

  flakes.forEach(settle);
  draw();

  return {
    shake(dx, dy) {
      if (still) return;
      const force = Math.min(1, Math.hypot(dx, dy) / 14);
      restless = Math.min(1.2, restless + force * 0.75);
      spin = clamp(spin + dx * 0.22, -4.5, 4.5);
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    },
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
  };
}
