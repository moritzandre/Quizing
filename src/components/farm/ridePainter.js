/* ====================================================================
   RIDE PAINTER — the country the hay wagon drives through
   --------------------------------------------------------------------
   Framework-free. Puts the picture together, from the station to the moment
   in front of the giant sun: skies, hills, fields, the road and what rushes
   by in front. The timetable is in rideRoad.js. Whoever writes the
   choreography paints the vehicle in between:

     const country = createCountry(home);
     // in every frame, while everybody waits, too:
     country.work();
     const view = { t, clock, snap };                    // t = 0 while everybody waits
     country.drawBehind(ctx, view);
     const { road } = country;
     const camera = road.cameraAt(t);
     const x = road.wayAt(t, length) - camera.x;         // the middle of a vehicle of this length on the screen,
     const y = country.rowAt(t)(x);                      // the row its wheels stand on there,
     const tilt = -Math.atan(road.slope(x + camera.x, 90)); // and how far it is turned (90 = from axle to axle)
     …
     country.drawBefore(ctx, view);

   When the wagon lands, the farm comes up from below and takes the place of
   all this. Meanwhile the giant sun goes home, to where it stands over the
   farm, and behind it the farm's sky (without its own sun) comes in, dot by
   dot:

     country.drawBehind(ctx, {
       ...view,
       sun: country.sunHome(smooth(10, 10.6, t), { x, y, r }), // where it stands over the farm
       sky: { f: smooth(10, 10.6, t), draw: (c) => c.drawImage(farmSky, 0, 0) },
     });

   From the landing on, nothing of this is left but that sun, and the farm's
   own picture can take over (`veil.fade` lets its stars and clouds come in
   dot by dot, too).

   It takes most of a second to paint a country (bit by bit, in `work`), so
   there is one for each size of the screen and each time of the day, not one
   for every wagon: if another player joins and it gets longer, `wayAt` only
   has to be told.

   How the layers work: the road is painted in pieces that lie side by side.
   Behind it is always the same land, painted once in the dress of every
   season; where the road goes from one season into the next, a front stands
   in the picture, and the new season is laid over the old one right of it
   (rideVeil.js). So all depths change at the same place and at the same time.
   ==================================================================== */

import { lazily } from "../scene/journey.js";
import { clamp, smooth } from "../scene/pixelTools.js";
import { drawStars } from "../scene/sky.js";
import { layAlong, paintAlong } from "./rideAlong.js";
import { canvasOf, createSheet, inSteps, nightfall } from "./rideBrush.js";
import { PACE, paintFront } from "./rideFront.js";
import { layMiddle, paintFar, paintMiddle } from "./rideHills.js";
import { createLife } from "./rideLife.js";
import { TIMES, VEHICLE, YEAR, layRoad } from "./rideRoad.js";
import {
  PHASES,
  discPlace,
  discSize,
  paintClouds,
  paintFace,
  paintGeese,
  paintJumpSky,
  paintPuffs,
  paintSea,
  paintSky,
  paintSuns,
  sunPlace,
  twinkles,
} from "./rideSky.js";
import { railing } from "./rideSpring.js";
import { PAINTS } from "./rideLooks.js";
import { createVeil } from "./rideVeil.js";

/** How fast the depths go by, compared with the road. */
const PACES = { far: 0.2, middle: 0.5 };
/** How wide a piece of the road is; the first one is as wide as the screen. */
const PIECE = 256;
/**
 * When the sky turns into the one behind the hilltop, when the winter's sun goes down before that, and when the giant one
 * comes up: it has to be there when they take off, because then there is a long breath in front of it, and nothing else.
 */
const TURN = [8.55, 9.55];
const SUNSET = [8.1, 8.95];
const SUNRISE = [TIMES.slips[0] - 0.3, TIMES.jump + 0.1];
/** So many seconds before something comes into the picture it is time to get it painted (`late`). */
const SOON = 2.5;

/**
 * @param {{W: number, H: number, u: number, night: boolean}} home What a scene hands to its painters.
 * @param {{long?: number}} [vehicle] How long the vehicle is if `road.wayAt` isn't told anything else (rideRoad.js).
 */
export function createCountry(home, { long = VEHICLE } = {}) {
  const { W, H, night } = home;
  const road = layRoad(home, long);
  const land = layAlong(home, road);
  const middle = layMiddle(home, road);
  const life = createLife(home, land, middle);
  const veil = createVeil(home);
  const { at } = road;
  const giant = sunPlace(home);

  /* ---- where the seasons are ---- */

  // on a very wide screen, summer would reach into the picture of the station
  const early = Math.max(0, W + veil.zone / 2 + 2 - at.summer);
  /** Where on the screen the border to a season is. Uphill the wagon is slow, but winter doesn't wait for it. */
  const frontOf = (season, t, camera) => {
    const x = at[season] - camera.x;
    if (season === "summer") return x + early * (1 - smooth(TIMES.go, TIMES.go + 1.2, t));
    return season === "winter"
      ? x - (W * 0.36 + veil.zone * 0.4) * smooth(TIMES.winter - 0.1, TIMES.winter + 0.8, t)
      : x;
  };
  const turn = (t) => W + veil.zone * 0.6 - (W + veil.zone * 1.2) * clamp((t - TURN[0]) / (TURN[1] - TURN[0]), 0, 1);

  /** When a season comes into the picture. */
  const comes = (season) => {
    let t = 0;
    while (t < TIMES.jump && frontOf(season, t, road.cameraAt(t)) - veil.zone / 2 > W) t += 0.05;
    return t;
  };

  /** Which part of a layer can be seen in the dress of a season, over the whole ride. */
  const reach = (season, pace) => {
    const next = YEAR[YEAR.indexOf(season) + 1];
    let [from, to] = [Infinity, -Infinity];
    for (let t = 0; t < TIMES.jump + 1.2; t += 0.02) {
      const camera = road.cameraAt(t);
      const left = season === "spring" ? 0 : Math.max(0, frontOf(season, t, camera) - veil.zone / 2);
      const right = next ? Math.min(W, frontOf(next, t, camera) + veil.zone / 2) : W;
      if (left >= right) continue;
      from = Math.min(from, camera.x * pace + left);
      to = Math.max(to, camera.x * pace + right);
    }
    return [Math.floor(from) - 2, Math.ceil(to) + 2];
  };

  /* ---- what has to be painted ---- */

  function* paintPiece(x, w) {
    const s = createSheet(w, land.bottom - land.top, x, land.top);
    yield* paintAlong(s, home, land);
    if (night) {
      const lamps = land.light.filter((lamp) => lamp.x + lamp.r > x && lamp.x - lamp.r < x + w);
      for (let y = 0; y < s.h; y += 6) {
        nightfall(s, (px, py) => land.year.look(px, py).dark, lamps, y, Math.min(s.h, y + 6));
        yield;
      }
    }
    return { canvas: canvasOf(s), x, y: land.top };
  }
  /** The railing of the bridge that is in front of the wagon. */
  function* paintNear() {
    const s = railing(land.line, road.brook.x);
    if (night) for (let i = 0; i < s.px.length; i++) if (s.px[i]) s.px[i] = PAINTS.spring.dark(s.px[i]);
    yield;
    return { canvas: canvasOf(s), x: s.x0, y: s.y0 };
  }

  const pieces = [{ x: 0, w: Math.ceil(W) + 8 }];
  for (let x = pieces[0].w; x < at.lip + 70; x += PIECE) pieces.push({ x, w: Math.min(PIECE, at.lip + 70 - x) });
  const horizon = Math.min(H, Math.round(road.base - 26 + road.hill * 0.3));
  const backdrop = (season) => ({
    [`sky ${season}`]: () => inSteps(paintSky(home, season, { w: Math.ceil(W), horizon })),
    [`far ${season}`]: () => inSteps(paintFar(home, road, season, ...reach(season, PACES.far))),
    [`middle ${season}`]: () => inSteps(paintMiddle(home, road, middle, season, ...reach(season, PACES.middle))),
  });
  const piece = ({ x, w }, i) => [`road ${i}`, () => inSteps(paintPiece(x, w))];
  const faces = Array.from({ length: PHASES * (YEAR.length - 1) + 1 }, (_, n) => [
    `face ${n}`,
    () => paintFace(home, n),
  ]);
  // in the order in which they are seen
  const art = lazily({
    ...backdrop("spring"),
    "face 0": faces[0][1],
    clouds: () => inSteps(paintClouds(home)),
    "road 0": piece(pieces[0], 0)[1],
    life: () => life,
    ...Object.fromEntries(pieces.map(piece).slice(1, 3)),
    near: () => inSteps(paintNear()),
    veil: () => veil,
    ...Object.fromEntries(faces.slice(1)),
    ...backdrop("summer"),
    front: () => inSteps(paintFront(home, road)),
    ...Object.fromEntries(pieces.map(piece).slice(3)),
    ...backdrop("autumn"),
    ...backdrop("winter"),
    "sky jump": () => inSteps(paintJumpSky(home)),
    suns: () => inSteps(paintSuns(home)),
    sea: () => inSteps(paintSea(home)),
    puffs: () => inSteps(paintPuffs(home)),
    geese: () => paintGeese(night),
  });
  /** By when everything up to a picture has to be there. */
  const due = [...YEAR.slice(1).map((season) => [`middle ${season}`, comes(season)]), ["geese", SUNRISE[0]]];
  const stars = twinkles(home, "spring");

  /* ---- drawing ---- */

  /** How far down a layer is, compared with the station. After the jump all the land sinks out of sight. */
  const sunk = (pace, t, { y, dip }) =>
    pace * (y + dip) - dip + (1 - pace) * H * smooth(TIMES.jump - 0.05, TIMES.jump + 0.95, t);

  /** One picture after the other, each one right of its front. */
  const inOrder = (ctx, names, place, draw, kind) => {
    let first = 0;
    names.forEach((name, i) => i && place(name) + veil.zone / 2 <= 0 && (first = i));
    draw(ctx, names[first]);
    for (const name of names.slice(first + 1)) {
      const x = place(name);
      if (x - veil.zone / 2 < W) veil.sweep(ctx, x, (c) => draw(c, name), kind, name);
    }
  };

  /** The sun or the moon behind the seasons; it changes while a front goes past it. */
  const disc = discPlace(home);
  const faceAt = (t, camera) => {
    let n = 0;
    for (const season of YEAR.slice(1))
      n += clamp((disc.x - frontOf(season, t, camera)) / (veil.zone * 0.7) + 0.5, 0, 1) * PHASES;
    return art.get(`face ${Math.round(n)}`);
  };

  const drawSkies = (ctx, { t, clock, snap }, camera) => {
    const face = faceAt(t, camera);
    // the winter's sun is in a hurry: it goes down before the giant one comes up
    const down = clamp((t - SUNSET[0]) / (SUNSET[1] - SUNSET[0]), 0, 1) ** 2;
    inOrder(
      ctx,
      [...YEAR, "jump"],
      (name) => (name === "jump" ? turn(t) : frontOf(name, t, camera)),
      (c, name) => {
        c.drawImage(art.get(`sky ${name}`).canvas, 0, 0);
        // the same one in all of them, so nobody can see that they lie on top of each other
        if (name !== "jump")
          c.drawImage(face.canvas, snap(face.x + W * 0.05 * down), snap(face.y + (horizon - face.y) * down));
        if (name !== "spring") return;
        if (night) drawStars(c, stars, clock);
        for (const cloud of art.get("clouds").list) {
          const wide = W + cloud.canvas.width + 20;
          const x = (((cloud.x * wide + clock * cloud.speed - camera.x * 0.07) % wide) + wide) % wide;
          c.drawImage(cloud.canvas, snap(x - cloud.canvas.width - 10), cloud.y);
        }
        life.drawFlock(c, clock, snap);
      },
      "sky",
    );
  };

  const drawLand = (ctx, { t, snap }, camera) =>
    inOrder(
      ctx,
      YEAR,
      (name) => frontOf(name, t, camera),
      (c, name) => {
        for (const layer of ["far", "middle"]) {
          const { canvas, x, y } = art.get(`${layer} ${name}`);
          const top = snap(y + sunk(PACES[layer], t, camera));
          if (top < H) c.drawImage(canvas, snap(x - camera.x * PACES[layer]), top);
        }
      },
      "land",
    );

  /** Where the giant sun is: it comes up behind the last hill while the wagon climbs it. */
  const sunAt = (t) => {
    const up = smooth(...SUNRISE, t);
    return { x: giant.x + W * 0.1 * (1 - up), y: giant.y + H * 0.95 * (1 - up), r: giant.r };
  };

  /**
   * … and on its way home, f = 0 … 1.
   * @param {number} f
   * @param {{x: number, y: number, r: number}} [to] Where it stands over the farm, and how big it is there.
   */
  const sunHome = (f, to = { ...disc, r: discSize(home) }) => ({
    x: giant.x + (to.x - giant.x) * f,
    y: giant.y + (to.y - giant.y) * f,
    r: giant.r * (to.r / giant.r) ** f,
  });

  /**
   * The sun (or the moon) of the jump at any size; x/y = its middle. In between two of its pictures the nearest one is
   * drawn a little smaller or bigger than it is: when it shrinks, that is a matter of a few frames.
   */
  const drawSun = (ctx, { x, y, r }, snap = Math.round) => {
    const { list } = art.get("suns");
    const own = list.reduce((best, sun) => (Math.abs(sun.r - r) < Math.abs(best.r - r) ? sun : best));
    const half = (own.half * r) / own.r;
    const size = Math.round((own.canvas.width * r) / own.r);
    ctx.drawImage(own.canvas, snap(x - half), snap(y - half), size, size);
  };

  /** How high up the wagon is during the jump, 0 … 1 … 0. */
  const flight = (t) => {
    const f = clamp((t - TIMES.jump) / (TIMES.land - TIMES.jump), 0, 1);
    return 4 * f * (1 - f);
  };
  /**
   * When the wagon comes down again, whatever is in the air rushes upwards past it, 0 … 1: it dives through the clouds,
   * and then there is the farm.
   */
  const dive = (t) => (Math.max(0, t - TIMES.jump - 0.6) / (TIMES.land - TIMES.jump - 0.6)) ** 2;

  /** Clouds that go by during the jump, in front of the wagon or behind it. */
  const drawPuffs = (ctx, { t, snap }, before) => {
    if (t < TIMES.jump - 0.2 || t > TIMES.land) return;
    const { list } = art.get("puffs");
    const s = t - TIMES.jump;
    const up = H * dive(t);
    for (const [i, x0, y0, pace, near] of [
      [0, 0.96, 0.7, 0.34, false],
      [3, 0.5, 0.78, 0.26, false],
      [1, 1.24, 0.6, 0.5, false],
      [4, 0.2, 0.68, 0.3, false],
      [2, 1.34, 0.93, 0.95, true],
      [1, 0.86, 1, 1.15, true],
      [0, 1.62, 0.96, 1.05, true],
    ]) {
      if (near !== before) continue;
      const picture = list[i];
      const low = y0 + (1 - smooth(-0.15, 0.6, s)) * 0.5 * (0.6 + pace) + 0.12 * pace * flight(t);
      const y = H * low - up * (near ? 1.45 * pace : 0.9);
      ctx.drawImage(picture, snap(W * x0 - s * road.v * pace - picture.width / 2), snap(y - picture.height / 2));
    }
  };

  /** Wild geese that fly below the wagon for a while, in a wedge. */
  const drawGeese = (ctx, { t, snap }) => {
    const s = t - TIMES.jump;
    if (s < 0 || t > TIMES.land) return;
    const { pictures } = art.get("geese");
    const upright = W < H;
    const up = H * dive(t) * 1.05;
    for (let i = upright ? 4 : 6; i >= 0; i--) {
      const row = Math.ceil(i / 2);
      const side = i % 2 ? 1 : -1;
      const x = W * (upright ? 0.56 : 0.6) + s * W * 0.15 - row * 24 - (side > 0 ? 5 : 0);
      const y = H * (upright ? 0.76 : 0.83) + side * row * 9 - s * 7 + H * 0.34 * (1 - smooth(-0.1, 0.5, s)) - up;
      const beat = Math.floor(((t * 2.3 + row * 0.19 + (side > 0 ? 0.1 : 0)) % 1) * pictures.length);
      ctx.drawImage(pictures[beat], snap(x) - 19, snap(y) - 18);
    }
  };
  const viewOf = (view) => ({ clock: view.t || 0, snap: Math.round, ...view, t: view.t || 0 });

  /** What the station's clock shows: the time it is, and as soon as the ride begins, time flies. */
  const minutesAt = (t) => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60 + Math.max(0, t - 0.4) ** 2.6 * 14;
  };

  return {
    home,
    road,
    station: land.station,
    /** Where the giant sun hangs while the wagon is in the air: {x, y, r}. */
    sun: giant,
    sunAt,
    sunHome,
    drawSun,
    /** For the change from one picture to another (rideVeil.js): `sweep` as a front, `fade` dot by dot. */
    veil,
    /** Paint a few milliseconds in advance (or until a moment, performance.now()). @returns {boolean} All is there. */
    work: art.work,
    /** Everything that can be seen while everybody waits is painted. */
    get ready() {
      return art.has("life");
    },
    /** Something that will soon come into the picture isn't painted yet. @param {number} t As in `drawBehind`. */
    late: (t) => due.some(([name, at]) => t > at - SOON && !art.has(name)),
    /** One of the pictures; whatever isn't finished yet is painted on the spot. */
    get: art.get,
    /** The road on the screen at second t: a function that says for every x how far down it is. */
    rowAt(t) {
      const camera = road.cameraAt(t);
      return (x) => road.base - road.height(x + camera.x) + camera.y;
    },

    /**
     * Everything behind the vehicle.
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} view
     * @param {number} view.t Seconds since the start of the countdown; 0 while everybody waits.
     * @param {number} [view.clock] Seconds of a clock that always runs, for smoke, flags and animals.
     * @param {(v: number) => number} [view.snap] Where a pixel may be (the scene's).
     * @param {number} [view.minutes] What the clock at the station shows, in minutes since midnight.
     * @param {number} [view.signal] The arm of the signal: 0 = stop, 1 = go. It goes up with the horn by itself.
     * @param {{x: number, y: number, r: number}|null} [view.sun] Where the giant sun is and how big, if it isn't to do
     *   what it does by itself (`sunAt`); null = it isn't there.
     * @param {{f: number, draw: (ctx: CanvasRenderingContext2D) => void}} [view.sky] Another sky that takes the place of
     *   this one dot by dot, f = 0 … 1. The sun, the birds and the clouds stay in front of it.
     */
    drawBehind(ctx, view) {
      const full = viewOf(view);
      const { t, snap, minutes = minutesAt(t), signal = smooth(TIMES.engine + 0.3, TIMES.go, t) } = full;
      const camera = road.cameraAt(t);
      drawSkies(ctx, full, camera);
      if (view.sky) veil.fade(ctx, view.sky.f, view.sky.draw);
      if (t > SUNRISE[0]) {
        const sun = view.sun === undefined ? sunAt(t) : view.sun;
        if (sun) drawSun(ctx, sun, snap);
      }
      if (t > TIMES.jump) {
        const { canvas, y } = art.get("sea");
        const s = t - TIMES.jump;
        ctx.drawImage(
          canvas,
          snap(-s * W * 0.09),
          snap(y + H * 0.42 * (1 - smooth(-0.1, 0.75, s)) + H * 0.04 * flight(t)),
        );
        drawGeese(ctx, full);
        drawPuffs(ctx, full, false);
      }
      if (sunk(PACES.far, t, camera) > H * 0.7) return;
      drawLand(ctx, full, camera);
      ctx.save();
      ctx.translate(snap(-camera.x * PACES.middle), snap(sunk(PACES.middle, t, camera)));
      life.drawMiddle(ctx, full, camera.x * PACES.middle, camera.x * PACES.middle + W);
      ctx.restore();
      life.drawAir(ctx, full, camera, false);

      const [dx, dy] = [snap(-camera.x), snap(camera.y)];
      if (land.top + dy > H) return;
      pieces.forEach(({ x, w }, i) => {
        if (x + dx > W || x + w + dx < 0) return;
        const { canvas, y } = art.get(`road ${i}`);
        ctx.drawImage(canvas, x + dx, y + dy);
      });
      ctx.save();
      ctx.translate(dx, dy);
      if (camera.x < W) life.drawStation(ctx, { ...full, minutes, signal });
      life.drawRoadside(ctx, full, camera);
      ctx.restore();
    },

    /** Everything in front of the vehicle; the same `view`. */
    drawBefore(ctx, view) {
      const full = viewOf(view);
      const { t, snap } = full;
      if (t <= TIMES.go) return;
      const camera = road.cameraAt(t);
      const near = art.get("near");
      const x = near.x - camera.x;
      if (x < W && x > -near.canvas.width) ctx.drawImage(near.canvas, snap(x), snap(near.y + camera.y));
      for (const { canvas, x: own } of art.get("front").list) {
        const px = own - camera.x * PACE;
        const py = H - canvas.height + 2 + Math.max(0, camera.y) * PACE;
        if (px < W && px > -canvas.width && py < H) ctx.drawImage(canvas, snap(px), snap(py));
      }
      life.drawAir(ctx, full, camera, true);
      drawPuffs(ctx, full, true);
    },
  };
}
