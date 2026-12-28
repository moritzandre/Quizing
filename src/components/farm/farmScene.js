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

   As long as a quiz goes on, the hay wagon stands in the yard, and the game
   makes the crops grow (farmCrops.js). Between two games the yard is empty,
   and everything is ripe. `win` is the harvest festival (farmFeast.js).

   While the valley is there, <html data-season> tells stylesheets and small
   pieces what time of the year it is.
   ==================================================================== */

import { createParticles } from "../scene/particles.js";
import { makeCanvas } from "../scene/pixelTools.js";
import { createStage } from "../scene/stage.js";
import { hearInBeds, isHarvested, newGarden, skipAhead, sow, tend } from "./farmCrops.js";
import { layFeast, openFeast } from "./farmFeast.js";
import { startGust } from "./farmGust.js";
import { START, drawAir, drawLand, drawSky } from "./farmLife.js";
import { startValley } from "./farmPainter.js";
import { createWagon } from "./farmWagon.js";
import { setGust } from "./farmWind.js";
import { seasonAt } from "./seasons.js";

/** How long the painting may hold up a frame (ms): while nobody waits for it, and when it is needed now. */
const ASIDE = 3;
const URGENT = 9;
/** How long there are fireworks when somebody has won (seconds). */
const FIREWORKS = 9;

let place = "home"; // where the quiz is: nowhere ("home"), or at one of its rounds ("quiz")
let round = 0; // whose season the valley shows (during a gust: the one that comes)
let coming = null; // the quiz has got somewhere else: {round, windy, how}, see travel()
let valley = null;
let next = null; // the valley that is being painted: {round, valley, work, ready}
let gust = null;
let restless = 0; // how hard the wind blows while it waits for a picture
let party = null; // somebody has won: {feast, job, since}, see celebrate()

// what fireworks are made of on a farm: petals, straw and leaves
const particles = createParticles(["#ffb9d1", "#fff3dc", "#ffd76a", "#fda048", "#ee5445", "#96d352", "#c49bee"]);
const wagon = createWagon();

/** Everything that moves goes by this, see Now in farmLife.js. */
const now = { t: START, snap: Math.round, cam: { x: 0, y: 0 }, gust: null, turned: 0, still: false, wagon: wagon.draw };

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
  yield* wagon.rehearse(ctx, v);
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

/** This is the valley now, and what grows there. */
function settle(v, garden) {
  valley = v;
  valley.parked = place === "quiz";
  valley.feast = null;
  sow(valley, garden, now);
}

/** The wind brings a valley, and the first leaves come out of the ground behind it. */
function blow(from, to) {
  const { t } = now;
  const own = startGust(from, to, t, round * 7);
  gust = own;
  settle(
    to,
    newGarden("sown", t, (x) => own.arrival(x) + 0.3),
  );
}

/** Its picture is finished: here is the place where the quiz has got to. */
function change(v) {
  const { windy, how } = coming;
  ({ round } = coming);
  coming = null;
  if (windy) blow(valley, v);
  else {
    gust = null;
    stage.dissolve(0.9);
    settle(v, newGarden(how, now.t));
  }
  inviteAgain();
  wear();
}

/**
 * The quiz is somewhere, or says once more where it is.
 * @param {{n?: number, home?: boolean}} [to] See `here` in lib/cues.js.
 * @param {boolean} [windy] It gets there with the wind.
 * @returns {boolean} Whether anything has to change.
 */
function travel({ n = 0, home } = {}, windy = false) {
  const to = Math.max(0, n); // before the first round it is spring already
  const was = place;
  place = home || n < 0 ? "home" : "quiz";
  const stays = place === was && to === (coming || { round }).round;
  // (the first round begins where everybody has arrived: only a breeze blows then, and what has been sown comes up)
  if (stays && (!windy || gust || coming)) return false;
  party = null;
  // whoever has seen the round before sees this one from its beginning, even if its intro is cut short
  const how = place === "home" ? "home" : was === "quiz" ? "sown" : "midway";
  coming = { round: to, windy: windy && !(to === round && was === "home"), how };
  return true;
}

/** One step further with whatever has to be painted: first of all what is needed now. */
function paintAhead() {
  if (coming?.round === round && !gust) return change(valley);
  if (gust && !coming) return; // nothing may hold up the gust
  if (party && !coming) return celebrate();
  prepare(coming ? coming.round : round + 1);
  if (!next.ready) next.ready = next.work(performance.now() + (coming && !gust ? URGENT : ASIDE));
  // (a gust has to be over before the next one comes)
  if (!coming || !next.ready || (coming.windy && gust)) return;
  const v = next.valley;
  next = null;
  change(v);
}

/* ---- somebody has won ---- */

/** Whatever is still in the beds is harvested; in the meantime everything gets ready for the feast. */
function invite() {
  if (party || place !== "quiz") return;
  hearInBeds(valley, "fanfare", now.t);
  const feast = {};
  party = { feast, job: layFeast(valley, feast), since: null };
}

/** One step further with the preparations. When all is ready, and the harvest is in, the feast begins. */
function celebrate() {
  if (party.job && goOn(party.job, performance.now() + ASIDE)) party.job = null;
  if (party.job || party.since || !isHarvested(valley, now.t)) return;
  party.since = now.t;
  openFeast(valley, party.feast, now);
}

/** The valley is another picture now, and the feast has to go on in there. */
function inviteAgain() {
  if (!party) return;
  const { since } = party;
  party = null;
  invite();
  if (!since) return;
  goOn(party.job, Infinity);
  Object.assign(party, { job: null, since });
  openFeast(valley, party.feast, now, true);
}

/** Fireworks, and in the beds they hop for joy. */
function rejoice() {
  const { since, feast } = party;
  if (now.t > since + FIREWORKS) return;
  particles.celebrate(now.t, valley);
  if (now.t - feast.garden.cheer > 1.7) feast.garden.cheer = now.t;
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
    // where the quiz has got to, and with everything as far as it was
    const garden = valley && !coming ? valley.garden : newGarden(coming?.how ?? "home", now.t);
    if (coming) ({ round } = coming);
    coming = next = gust = null;
    const season = seasonAt(round);
    const fits =
      valley && valley.W === W && valley.H === H && valley.night === night && valley.season.key === season.key;
    if (fits) settle(valley, garden);
    else {
      const job = startValley(W, H, season, night);
      job.work();
      settle(job.valley, garden);
    }
    inviteAgain();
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
    restless += ((coming?.windy ? 0.5 : 0) - restless) * (1 - Math.exp(-dt * 4));
    now.gust = gust || restless > 0.01 ? blows : null;
    setGust(now.gust && ((part) => blows(part * valley.W)));
    if (now.gust) now.turned += Math.max(0, blows(valley.mill.hub[0] - valley.margin)) * dt * 2.4;
    if (gust) wear();
    tend(valley, now, dt);
    if (valley.feast) tend(valley.feast, now, dt);
    if (party?.since) rejoice();
    const around = aroundTheWagon();
    if (around.parked) wagon.emit(particles, around, now, dt);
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
    if (kind === "crew") wagon.crew.set(detail);
    else if (kind === "here" || kind === "warp") travel(detail, kind === "warp");
    else if (kind === "win") invite();
    else if (place === "quiz") {
      if (kind === "advance" && party) {
        // back from the podium to a question
        party = valley.feast = null;
        stage.dissolve();
      }
      hearInBeds(valley, kind, now.t);
    }
  },
  settle(kind, detail) {
    if (kind === "crew") wagon.crew.set(detail);
    if (kind === "here" || kind === "warp") {
      const goes = travel(detail);
      // nobody will see it grow
      if (goes && place === "quiz") coming.how = "midway";
      return goes;
    }
    if (!valley || place !== "quiz") return false;
    if (kind === "win") party = { since: now.t };
    else if (kind === "advance") party = null;
    hearInBeds(valley, kind === "win" ? "fanfare" : kind, now.t);
    skipAhead(valley, now);
    return ["crew", "advance", "fanfare", "win"].includes(kind);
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
