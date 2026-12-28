/* ====================================================================
   FARM SCENE — the valley behind every screen of the Farm Edition
   --------------------------------------------------------------------
   Framework-free (the React side is SceneCanvas.jsx). Every round is another
   season. `warp {n}` brings it with a gust of wind (farmGust.js), `here {n}`
   says that the quiz is there already: somebody has just tuned in, and the
   season is simply there. farmPainter.js paints, farmLife.js moves, this file
   only knows when.

   The season after the current one is painted while that is still to be seen,
   a few milliseconds per frame, so that a gust can start at once. If the quiz
   goes somewhere else, the wind rises and waits until the picture is
   finished. A second gust waits for the end of the first one.

   While the valley is there, <html data-season> tells stylesheets and small
   pieces what time of the year it is.
   ==================================================================== */

import { createParticles } from "../scene/particles.js";
import { makeCanvas } from "../scene/pixelTools.js";
import { createStage } from "../scene/stage.js";
import { GROWN, hearInBeds, isBare, newGarden, tend } from "./farmCrops.js";
import { startGust } from "./farmGust.js";
import { START, drawAir, drawLand, drawSky } from "./farmLife.js";
import { startValley } from "./farmPainter.js";
import { createWagon } from "./farmWagon.js";
import { setGust } from "./farmWind.js";
import { seasonAt } from "./seasons.js";

/** How long the painting may hold up a frame (ms): while nobody waits for it, and when it is needed now. */
const ASIDE = 3;
const URGENT = 9;

let round = 0; // whose season the valley shows (during a gust: the one that comes)
let goal = 0; // where the quiz has got to
let windy = false; // it is to get there with a gust
let valley = null;
let next = null; // the valley that is being painted: {round, valley, work, ready}
let gust = null;
let restless = 0; // how hard the wind blows while it waits for a picture

const particles = createParticles([]);
const wagon = createWagon();

/** Everything that moves goes by this, see Now in farmLife.js. */
const now = { t: START, snap: Math.round, cam: { x: 0, y: 0 }, gust: null, turned: 0, still: false, wagon: null };

/* ---- the calendar ---- */

/** What a stylesheet has to know. It changes together with most of the picture. */
function wear() {
  const seen = gust && !gust.turned(now.t) ? gust.from : valley;
  if (seen) document.documentElement.dataset.season = seen.season.time;
}

/** All the pictures there are somewhere in a thing. */
function picturesIn(thing, found = new Set()) {
  if (!thing || typeof thing !== "object" || found.has(thing) || ArrayBuffer.isView(thing)) return found;
  found.add(thing);
  if (!(thing instanceof HTMLCanvasElement)) for (const part of Object.values(thing)) picturesIn(part, found);
  return found;
}

/**
 * The first time takes longest: a picture has to get to where it is drawn, somebody on the wagon strikes a new pose. So
 * everything is drawn once on a canvas that nobody sees.
 * @yields after every few pictures
 */
function* rehearse(v) {
  const ctx = makeCanvas(256, 256).getContext("2d");
  let n = 0;
  for (const thing of picturesIn(v)) {
    if (!(thing instanceof HTMLCanvasElement)) continue;
    ctx.drawImage(thing, 0, 0, 1, 1);
    if (++n % 5 === 0) yield;
  }
  if (now.wagon) yield* wagon.rehearse(ctx, v);
}

/** Goes on with something that is done in portions until a moment (performance.now()). @returns {boolean} It is done. */
function goOn(job, until) {
  while (!job.next().done) if (performance.now() > until) return false;
  return true;
}

/** Begin with the valley of a round, unless it is under way already. */
function prepare(n) {
  const { W, H, night } = valley;
  if (next?.round === n && next.valley.W === W && next.valley.H === H && next.valley.night === night) return;
  const job = startValley(W, H, seasonAt(n), night);
  const all = (function* () {
    while (!job.work(0)) yield;
    yield* rehearse(job.valley);
  })();
  next = { round: n, valley: job.valley, ready: false, work: (until) => goOn(all, until) };
}

/** Another valley, and what grows there. */
function settle(v, garden) {
  valley = v;
  valley.garden = garden;
  tend(valley, now, 0);
}

/** The wind brings a valley, and the first leaves come out of the ground behind it. */
function blow(from, to) {
  const { t } = now;
  const own = startGust(from, to, t, round * 7);
  gust = own;
  settle(
    to,
    newGarden(t, GROWN.sown, (x) => own.arrival(x) + 0.3),
  );
}

/** The next season is painted: here it is. */
function change() {
  round = goal;
  if (windy) blow(valley, next.valley);
  else {
    gust = null;
    stage.dissolve(0.9);
    settle(next.valley, newGarden(now.t, GROWN.midway));
  }
  windy = false;
  next = null;
  wear();
}

/** The quiz has got to another round. @param {boolean} blows Whether it gets there with a gust. */
function travel(n, blows) {
  const to = Math.max(0, n ?? 0); // before the first round it is spring already
  // the first round begins where everybody has arrived: only the wind blows, and what has been sown comes up
  if (to === goal && blows && !gust && isBare(valley)) blow(valley, valley);
  if (to === goal) return;
  goal = to;
  windy = blows;
}

/** One step further with whatever has to be painted: first of all what is needed now. */
function paintAhead() {
  const waits = goal !== round;
  if (gust && !waits) return; // nothing may hold up the gust
  prepare(waits ? goal : round + 1);
  if (!next.ready) next.ready = next.work(performance.now() + (waits && !gust ? URGENT : ASIDE));
  // (a gust has to be over before the next one comes)
  if (waits && next.ready && !(windy && gust)) change();
}

/* ---- the show ---- */

const paintValley = (ctx, v) => {
  now.ctx = ctx;
  drawSky(ctx, v, now);
  drawLand(ctx, v, now);
};

/** How much harder it blows than usual, for whatever bends in the wind. */
const blows = (x) => restless + (gust ? gust.blows(now.t, x) : 0);

/** Which valley there is around the wagon right now. */
const aroundTheWagon = () => (gust && now.t < gust.arrival(valley.parking.x - valley.margin) ? gust.from : valley);

const stage = createStage({
  paint(W, H, night) {
    round = goal;
    const job = startValley(W, H, seasonAt(round), night);
    job.work();
    settle(job.valley, newGarden(now.t, GROWN.home));
    next = gust = null;
    windy = false;
    wear();
    return { W, H, night };
  },
  step(_, dt) {
    now.t += dt;
    // a slow look around: what is near moves more than what is far away
    now.cam.x = Math.sin(now.t * 0.11) * 0.55;
    now.cam.y = Math.sin(now.t * 0.07) * 0.12 - 0.12;
    if (gust?.over(now.t)) gust = null;
    paintAhead();
    restless += ((goal !== round && windy ? 0.5 : 0) - restless) * (1 - Math.exp(-dt * 4));
    now.gust = gust || restless > 0.01 ? blows : null;
    setGust(now.gust && ((part) => blows(part * valley.W)));
    if (now.gust) now.turned += Math.max(0, blows(valley.mill.hub[0] - valley.margin)) * dt * 2.4;
    if (gust) wear();
    tend(valley, now, dt);
    if (now.wagon) wagon.emit(particles, aroundTheWagon(), now, dt);
    particles.step(dt, valley);
  },
  draw(ctx, _, { snap, veil }) {
    now.snap = snap;
    if (gust)
      gust.draw(ctx, now, (own, v) => {
        paintValley(own, v);
        drawAir(own, v, now);
      });
    else paintValley(ctx, valley);
    particles.draw(ctx, snap);
    veil();
    if (!gust) drawAir(ctx, valley, now);
  },
  react(kind, detail) {
    hearInBeds(valley, kind, now.t);
    if (kind === "crew") wagon.crew.set(detail);
    if (kind !== "here" && kind !== "warp") return;
    now.wagon = detail.home || detail.n < 0 ? null : wagon.draw;
    travel(detail.n, kind === "warp");
  },
  settle(kind, detail) {
    if (kind === "crew") wagon.crew.set(detail);
    if (kind !== "here" && kind !== "warp") return false;
    now.wagon = detail.home || detail.n < 0 ? null : wagon.draw;
    travel(detail.n, false);
    return goal !== round;
  },
  pose() {
    now.still = true;
    return () => (now.still = false);
  },
});

let attached = 0;
/** Paints the valley into a canvas for as long as it is attached; see stage.js. */
export function attachFarm(canvas) {
  attached++;
  const detach = stage.attach(canvas);
  wear();
  return () => {
    detach();
    if (--attached === 0) delete document.documentElement.dataset.season;
  };
}
