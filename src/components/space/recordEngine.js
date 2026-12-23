/* ====================================================================
   RECORD ENGINE — the golden record plays the song
   --------------------------------------------------------------------
   Framework-free; scene/SongCanvas.jsx puts it on the page. Like the one
   aboard the Voyager probes: engraved gold with the Earth in its middle. A
   projector holds it in the air, a laser follows the groove inwards while
   the clip runs, the ring of lamps around it shows how loud every pitch is,
   and four travellers circle it. With every note a ring of light spreads
   and a note flies out. When the music stops, the record coasts to a halt;
   when it runs backwards, so does the record.
   ==================================================================== */

import { BANDS } from "../../lib/spectrum.js";
import { bayer } from "../pixelArt.js";
import { noteSprites } from "../scene/music.js";
import { createParticles } from "../scene/particles.js";
import {
  TAU,
  between,
  box,
  clamp,
  makeCanvas,
  oneOf,
  pack,
  paintPixels,
  ramp,
  rasterise,
  rgb,
  seeded,
  smooth,
  withOutline,
} from "../scene/pixelTools.js";
import { ASTRONAUT, COSMIC, EMBLEMS } from "./art.js";
import { WORLDS, createPlanet, drawPlanet } from "./planets.js";

const H = 104;
const CY = 45; // the record's middle
const R = 31; // and its radius
const LABEL = 11; // the hole for the Earth
const FINE = 2; // the record is painted this much finer than everything else
const LAMPS_AT = R + 3.5; // where the ring of lamps begins
const RAYS = 24; // on each side
const DOTS = 4; // lamps per ray
const AROUND = 512; // steps of the engraving around the record

const LINE = "#1c1640";
const NEON = ["#ff5fc4", "#c26bff", "#6f7bff", "#4fd2ff", "#4dffc3"];

/** The probe that reads the groove: its lens looks to the left. */
// prettier-ignore
const PICKUP = [
  "       mMm    ",
  "        M     ",
  "   MWWWWWWWw  ",
  "C MWWWWWWWWwm ",
  "CCWBBCBBCBBwMO",
  "CCWBCBBCBBBwMY",
  "CCWwwwwwwwwwMO",
  "C MwwwwwwwwMm ",
  "   mmmmmmmmm  ",
];

// prettier-ignore
const PROJECTOR = [
  "              CCCCCCCCCCCC              ",
  "           MMCWWWWWWWWWWWWCMM           ",
  "         MWWMccccccccccccccMwwm         ",
  "       MWWwwwMMMMMMMMMMMMMMwwwwmm       ",
  "   MMMWWwwwwwwwwwwwwwwwwwwwwwwwwwmmmm   ",
  " MWWWwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwmm ",
  "MWWwNNwwNNwwNNwwNNwwNNwwNNwwNNwwNNwwwwmm",
  " mmwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwmmm ",
  "    mmmmmKKKmmmmmmmmmmmmmmmKKKmmmmmm    ",
];

/* ---- what stands still ---- */

const outlined = (picture) => withOutline(picture, LINE);

/**
 * What is engraved in the gold, wrapped around the middle: 1 where there is a line. The four
 * signs of the original: where we live (14 pulsars around the sun), what a second is (the
 * hydrogen atom), how to play the record, and what its first picture looks like.
 */
function paintEngraving() {
  const S = 8; // finer still, so that turned lines stay lines
  const sheet = makeCanvas(R * 2 * S, R * 2 * S);
  const ctx = sheet.getContext("2d");
  ctx.translate(R * S, R * S);
  ctx.scale(S, S);
  ctx.lineWidth = 0.62;
  const line = (...points) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  const circle = (x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
  };
  const rnd = seeded(14);
  const at = (angle, r) => [Math.cos(angle) * r, Math.sin(angle) * r];
  const mid = (LABEL + R - 2) / 2;
  // the pulsars
  const [px, py] = at(2.4, mid);
  for (let i = 0; i < 14; i++) {
    const [dx, dy] = at((i / 14) * TAU + rnd() * 0.3, 3.4 + rnd() * 4);
    line([px, py], [px + dx, py + dy]);
  }
  // the hydrogen atom, twice
  const [hx, hy] = at(0.75, mid);
  circle(hx - 3.6, hy + 2.6, 2.7);
  circle(hx + 3.6, hy - 2.6, 2.7);
  line([hx - 1.5, hy + 1], [hx + 1.5, hy - 1]);
  // a record with its needle
  const [rx, ry] = at(3.95, mid);
  circle(rx, ry, 5.6);
  circle(rx, ry, 3.4);
  circle(rx, ry, 1);
  line([rx - 7, ry - 3], [rx - 2.4, ry - 2.4]);
  // the first picture: a circle in a frame
  const [fx, fy] = at(5.5, mid);
  ctx.strokeRect(fx - 5, fy - 4, 10, 8);
  circle(fx, fy, 2.6);
  const drawn = ctx.getImageData(0, 0, sheet.width, sheet.height).data;
  const map = new Uint8Array(AROUND * R * FINE);
  for (let r = 0; r < R * FINE; r++)
    for (let a = 0; a < AROUND; a++) {
      const [x, y] = at((a / AROUND) * TAU, (r + 0.5) / FINE);
      const i = (Math.floor((y + R) * S) * sheet.width + Math.floor((x + R) * S)) * 4 + 3;
      map[r * AROUND + a] = drawn[i] > 110 ? 1 : 0;
    }
  return map;
}

const TONES = 18;
/** Every pixel of the record: `[where, groove and engraving, tone, …]`. */
function layRecord() {
  const size = R * 2 * FINE;
  const rnd = seeded(77);
  // songs are wide bands of fine grooves, with a smooth gap between them
  const groove = Array.from({ length: R * FINE }, (_, r) => {
    const gap = [27, 36, 44, 52].includes(r);
    return gap ? -2.4 : (r % 2 ? 1.1 : -0.7) + (rnd() - 0.5) * 1.3;
  });
  const spots = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / FINE - R;
      const dy = (y + 0.5) / FINE - R;
      const d = Math.hypot(dx, dy);
      if (d >= R || d < LABEL - 0.6) continue;
      const a = Math.atan2(dy, dx);
      // two wedges of light, as on every record; they stay where the lamp is
      const shine = Math.abs(Math.cos(a + 0.9)) ** 14 * 7 + Math.abs(Math.cos(a + 2.1)) ** 30 * 3;
      const r = Math.floor(d * FINE);
      let tone = 9.4 - shine + groove[r] + (dx + dy) * 0.045;
      if (d > R - 0.6) tone = 17;
      else if (d > R - 2) tone = 3.5 - shine * 0.4 + (dy > 0 ? 4 : 0);
      else if (d < LABEL + 1) tone = 14;
      spots.push(y * size + x, r * AROUND + Math.floor((a / TAU + 1) * AROUND), tone + bayer(x, y) - 0.5);
    }
  return { size, spots };
}

/** Light in fat dithered steps: behind the record, and up from the projector. */
function paintLights(time) {
  const w = 220;
  const night = time === "night";
  const violet = rgb(night ? "#7d5cff" : "#ffffff");
  const cyan = rgb(night ? "#6fe9ff" : "#2f8fe0");
  const glow = makeCanvas(w, H);
  paintPixels(glow.getContext("2d"), w, H, (x, y) => {
    const near = clamp(1 - Math.hypot((x - w / 2) / 104, (y - CY) / 60), 0, 1);
    const step = Math.floor(near * 6 + bayer(x, y) * 0.96);
    return step < 1 ? 0 : pack(...violet, Math.min(5, step) * (night ? 24 : 34));
  });
  const cone = makeCanvas(w, H);
  paintPixels(cone.getContext("2d"), w, H, (x, y) => {
    const up = (BASE - y) / (BASE - CY); // 0 = at the lens
    if (up < 0 || up > 1) return 0;
    const out = Math.abs(x + 0.5 - w / 2) / (7 + up * 25);
    if (out > 1) return 0;
    const step = Math.floor((1 - up) ** 0.7 * (1 - out ** 3) * 5 + (y % 3 ? 0 : 0.8) + bayer(x, y) * 0.9);
    return step < 1 ? 0 : pack(...cyan, Math.min(5, step) * (night ? 30 : 24));
  });
  return { glow, cone };
}

const BASE = H - 13; // the projector's lens

let things = null;
const paintThings = () =>
  (things ??= {
    engraving: paintEngraving(),
    record: layRecord(),
    earth: createPlanet(WORLDS[1].planet, 9),
    pickup: outlined(rasterise(PICKUP, COSMIC)),
    projector: outlined(rasterise(PROJECTOR, COSMIC)),
    travellers: [
      [outlined(rasterise(ASTRONAUT.jump.slice(0, 13), COSMIC)), outlined(rasterise(ASTRONAUT.stand, COSMIC))],
      [outlined(rasterise(EMBLEMS.ufo, COSMIC))],
      [outlined(rasterise(EMBLEMS.rocket, COSMIC))],
      [outlined(rasterise(EMBLEMS.alien, COSMIC))],
    ],
    notes: noteSprites(["#ff7ad9", "#c99bff", "#8fe9ff", "#7dffc0", "#ffe27a"], LINE),
  });
const settings = {};
const settingFor = (time) => (settings[time] ??= paintLights(time));

const ROCKET = 2; // which of the travellers flies nose first
const GOLDS = ramp(["#fffde0", "#ffe98f", "#ffce4a", "#e59f2c", "#b36c1e", "#743f17", "#3d1f10"], TONES + 4);

/* ---- what moves ---- */

/** @type {import("../scene/SongCanvas.jsx").default} what a `stage` is, see there */
export const GOLDEN_RECORD = {
  H,
  MIN: 150,
  build(W) {
    const art = paintThings();
    const cx = Math.round(W / 2);
    const disc = makeCanvas(art.record.size, art.record.size);
    const dctx = disc.getContext("2d");
    const img = dctx.createImageData(art.record.size, art.record.size);
    const buf = new Uint32Array(img.data.buffer);
    const sparks = createParticles(["#ffe27a", "#ff7ad9", "#8fe9ff", "#c99bff", "#ffffff"]);
    const reach = Math.min(63, W / 2 - 12); // how far the travellers get
    let rings = [];
    let bursts = 0;

    const flyNote = (band) => {
      const picture = oneOf(oneOf(art.notes));
      const a = Math.random() < 0.5 ? between(-0.5, 0.35) : Math.PI - between(-0.5, 0.35);
      const speed = between(26, 44);
      sparks.add({
        x: cx + Math.cos(a) * (R + 2),
        y: CY + Math.sin(a) * (R - 6) - band * 0.8,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed * 0.6 - between(6, 16),
        drag: 0.7,
        life: between(1.6, 2.4),
        draw(ctx, x, y) {
          const size = clamp(this.age * 6, 0.3, 1) * clamp((this.life - this.age) * 3, 0, 1);
          const w = picture.width * size;
          const h = picture.height * size;
          ctx.drawImage(picture, x - w / 2, y - h / 2 + Math.sin(this.age * 4 + this.life * 9) * 1.6, w, h);
        },
      });
    };

    const drawRecord = (ctx, t, m) => {
      const { spots, size } = art.record;
      const off = Math.floor((((m.turn * 0.42) % 1) + 1) * AROUND);
      const bright = m.beat * 1.6 + (m.cheer >= 0 ? 1.5 + Math.sin(t * 7) : 0);
      for (let i = 0; i < spots.length; i += 3) {
        const at = spots[i + 1];
        const row = at - (at % AROUND);
        const cut = art.engraving[row + ((at - off + AROUND * 3) % AROUND)];
        buf[spots[i]] = GOLDS[clamp(Math.floor(spots[i + 2] + (cut ? 5 : 0) - bright), 0, GOLDS.length - 1)];
      }
      dctx.putImageData(img, 0, 0);
      ctx.drawImage(disc, cx - R, CY - R, size / FINE, size / FINE);
      art.earth.turn(m.turn * 0.12 + t * 0.03);
      box(ctx, cx - LABEL + 1, CY - LABEL + 4, LABEL * 2 - 2, LABEL * 2 - 8, "#120b2c");
      box(ctx, cx - LABEL + 4, CY - LABEL + 1, LABEL * 2 - 8, LABEL * 2 - 2, "#120b2c");
      box(ctx, cx - LABEL + 2, CY - LABEL + 2, LABEL * 2 - 4, LABEL * 2 - 4, "#120b2c");
      drawPlanet(ctx, art.earth, cx, CY, 1 + m.beat * 0.07);
    };

    /** The ring of lamps: deep notes at the bottom, high ones at the top, the same on both sides. */
    const drawLamps = (ctx, t, m, night) => {
      for (let k = 0; k < RAYS; k++) {
        const f = (k / (RAYS - 1)) * (BANDS - 1);
        const b = Math.min(BANDS - 2, Math.floor(f));
        const level = m.levels[b] + (m.levels[b + 1] - m.levels[b]) * (f - b);
        const peak = m.peaks[b] + (m.peaks[b + 1] - m.peaks[b]) * (f - b);
        const chase = m.cheer >= 0 ? 0.55 + 0.45 * Math.sin(t * 8 - k * 0.5) : 0;
        const lit = Math.max(level, chase) * (DOTS + 0.6);
        const top = Math.floor(peak * DOTS);
        const color = NEON[Math.min(NEON.length - 1, Math.floor((k / RAYS) * NEON.length))];
        const a = Math.PI / 2 - ((k + 0.5) / RAYS) * Math.PI;
        for (let d = 0; d < DOTS; d++) {
          const r = LAMPS_AT + d * 3;
          const on = d < lit;
          ctx.globalAlpha = on ? 1 : d === top && top > 0 ? 0.75 : night ? 0.2 : 0.3;
          ctx.fillStyle = on || d === top ? color : night ? "#8f86d8" : "#8b83c9";
          for (const side of [1, -1])
            ctx.fillRect(Math.round(cx + side * Math.cos(a) * r) - 1, Math.round(CY + Math.sin(a) * r) - 1, 2, 2);
        }
      }
      ctx.globalAlpha = 1;
    };

    const drawRings = (ctx) => {
      for (const ring of rings) {
        const left = 1 - ring.age / ring.life;
        ctx.globalAlpha = left * 0.8;
        ctx.fillStyle = ring.color;
        const n = Math.round(ring.r * 1.5);
        for (let i = 0; i < n; i++) {
          const a = ((i + ring.r * 0.02) / n) * TAU;
          ctx.fillRect(cx + Math.cos(a) * ring.r - 0.5, CY + Math.sin(a) * ring.r * 0.94 - 0.5, 1, 1);
        }
      }
      ctx.globalAlpha = 1;
    };

    /** The laser follows the groove, from the rim to the middle. */
    const drawLaser = (ctx, t, m) => {
      const px = cx + 44;
      const py = 12 + Math.sin(t * 1.4) * 1.2;
      const on = Math.min(1, Math.abs(m.speed) * 1.4);
      if (on > 0.05) {
        const r = R - 3 - clamp(m.played, 0, 1) * (R - 5 - LABEL);
        const x = cx + Math.cos(-0.72) * r;
        const y = CY + Math.sin(-0.72) * r;
        ctx.globalAlpha = on * (0.65 + 0.35 * Math.sin(t * 40));
        const n = Math.ceil(Math.hypot(px - x, py + 5 - y) * 1.5);
        for (let i = 0; i <= n; i++) {
          ctx.fillStyle = i % 4 ? "#ff5468" : "#ffd0d6";
          ctx.fillRect(px + ((x - px) * i) / n - 0.5, py + 5 + ((y - py - 5) * i) / n - 0.5, 1, 1);
        }
        ctx.globalAlpha = on;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x - 1, y - 1, 2, 2);
        ctx.fillStyle = "#ff8fa0";
        const s = 2 + m.beat * 2;
        ctx.fillRect(x - s, y - 0.5, s * 2, 1);
        ctx.fillRect(x - 0.5, y - s, 1, s * 2);
        ctx.globalAlpha = 1;
        if (m.note)
          for (let i = 0; i < 5; i++)
            sparks.add({
              x,
              y,
              vx: between(-22, 30),
              vy: between(-34, 6),
              g: 60,
              life: between(0.25, 0.55),
              color: oneOf(["#ffe27a", "#ffffff", "#ff9a3d"]),
            });
      }
      ctx.drawImage(art.pickup, px - 1, py);
    };

    const drawTraveller = (ctx, t, m, i, a) => {
      const near = Math.sin(a); // −1 = behind the record, 1 = in front of it
      const lean = -0.17;
      const ox = Math.cos(a) * reach;
      const oy = near * 14;
      const x = cx + ox * Math.cos(lean) - oy * Math.sin(lean);
      const y = CY + 6 + ox * Math.sin(lean) + oy * Math.cos(lean) + Math.sin(t * 1.7 + i * 2) * 1.5 - m.beat * 1.6;
      const poses = art.travellers[i];
      const picture = poses[poses.length > 1 && m.beat < 0.25 && m.cheer < 0 ? 1 : 0];
      const size = 0.98 + near * 0.2;
      const party = m.cheer >= 0 && m.cheer < 6 ? t * 5 : 0;
      ctx.save();
      ctx.translate(x, y);
      if (i === ROCKET) {
        // it flies nose first: to the right in front, to the left behind the record
        const way = (near >= 0 ? 1 : -1) * (m.speed < -0.05 ? -1 : 1);
        ctx.rotate(way * (Math.PI / 2) + Math.cos(a) * 0.35 + party);
        if (Math.abs(m.speed) > 0.2 || m.cheer >= 0) {
          ctx.fillStyle = "#ffd75e";
          ctx.fillRect(-1.5, 5, 3, 3 + Math.random() * 3 + m.loud * 4);
          ctx.fillStyle = "#ff7a3d";
          ctx.fillRect(-0.5, 6, 1, 5 + Math.random() * 4 + m.loud * 5);
        }
      } else ctx.rotate(Math.sin(t * 1.1 + i) * 0.16 + party * (i % 2 ? 1 : -1));
      ctx.scale(size, size);
      ctx.drawImage(picture, -picture.width / 2, -picture.height / 2);
      ctx.restore();
    };

    return (ctx, t, dt, m) => {
      const night = document.documentElement.classList.contains("dark");
      const look = settingFor(night ? "night" : "day");
      if (m.note) {
        rings.push({ r: LAMPS_AT + 2, age: 0, life: 1.1, color: NEON[m.count % NEON.length] });
        if (m.count % 2) flyNote(m.band);
      }
      if (m.cheer < 0) bursts = 0;
      else if (bursts < 6 && m.cheer >= bursts * 0.32) {
        const side = bursts % 2 ? 1 : -1;
        sparks.burst(cx + side * between(42, Math.min(80, W / 2 - 8)), between(18, 52), 130);
        rings.push({ r: LAMPS_AT + 2, age: 0, life: 1.4, color: NEON[bursts % NEON.length] });
        for (let i = 0; i < 3; i++) flyNote(between(0, BANDS));
        bursts += 1;
      }
      for (const ring of rings) {
        ring.age += dt;
        ring.r += dt * (34 - ring.age * 12);
      }
      rings = rings.filter((ring) => ring.age < ring.life);
      sparks.step(dt, { H, u: 130 });

      const w = look.glow.width;
      ctx.globalAlpha = clamp(0.4 + m.loud * 0.4 + m.beat * 0.25, 0, 1);
      ctx.drawImage(look.glow, cx - w / 2, 0);
      ctx.globalAlpha = clamp(0.62 + m.loud * 0.3 + Math.sin(t * 23) * 0.05, 0, 1);
      ctx.drawImage(look.cone, cx - w / 2, 0);
      ctx.globalAlpha = 1;

      // the projector hovers on two small flames
      const lift = Math.sin(t * 1.9) * 0.7;
      const base = BASE + lift;
      for (const side of [-1, 1]) {
        const flame = 2.5 + Math.abs(Math.sin(t * 17 + side)) * 2;
        ctx.fillStyle = "#6fe9ff";
        ctx.fillRect(cx + side * 9.5 - 1.5, base + 9, 3, flame);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(cx + side * 9.5 - 0.5, base + 9, 1, flame * 0.6);
      }
      ctx.drawImage(art.projector, cx - art.projector.width / 2, base - 1);
      // its row of small lamps counts the beat
      for (let i = 0; i < 8; i++)
        box(ctx, cx - 16 + i * 4, base + 6, 2, 1, i / 8 < Math.max(m.loud, m.beat * 0.9) ? NEON[i % 5] : COSMIC.N);

      const places = art.travellers.map((_, i) => (i / art.travellers.length) * TAU + 0.5 - m.turn * 0.75 - t * 0.05);
      places.forEach((a, i) => Math.sin(a) < 0 && drawTraveller(ctx, t, m, i, a));
      drawRings(ctx);
      drawLamps(ctx, t, m, night);
      // it floats, and shivers a little with the bass
      ctx.save();
      ctx.translate(0, Math.sin(t * 1.3) * 0.6 * smooth(0, 1, t));
      drawRecord(ctx, t, m);
      drawLaser(ctx, t, m);
      ctx.restore();
      places
        .map((a, i) => [a, i])
        .filter(([a]) => Math.sin(a) >= 0)
        .sort(([a], [b]) => Math.sin(a) - Math.sin(b))
        .forEach(([a, i]) => drawTraveller(ctx, t, m, i, a));
      sparks.draw(ctx, (v) => v);
    };
  },
};
