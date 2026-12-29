/* ====================================================================
   FARM SCENE — the valley behind every screen of the Farm Edition
   --------------------------------------------------------------------
   Framework-free (the React side is SceneCanvas.jsx). farmPainter.js paints,
   farmLife.js moves, this file only knows when. It hears of three places
   where the quiz can be, see `here` in lib/cues.js:

   home   Between two games: the valley of the first round, everything is
          ripe, and the yard is empty.
   road   Everybody gathers for the ride to the first round (`crew`), and
          after `launch` the hay wagon brings them here. All that is to be
          seen until then is up to wagonRide.js; it gets the valley to end
          the ride in, see `farm`.
   quiz   Every round is another season. `warp {n}` brings it with a gust of
          wind (farmGust.js), `here {n}` says that the quiz is there already:
          somebody has just tuned in, and the season is simply there. The hay
          wagon stands in the yard, the game makes the crops grow
          (farmCrops.js), and at the end there is the harvest festival
          (farmFeast.js): from `win` or `here {over: true}` on, for as long
          as the quiz doesn't go on after all or somewhere else.

   The season after the current one is painted while that is still to be seen,
   a few milliseconds per frame, so that a gust can start at once. If the quiz
   goes somewhere else, the wind rises and waits until the picture is
   finished. A second gust waits for the end of the first one. The same way
   it gets dark: the day goes on until the night has been painted, and then
   dissolves.

   While the valley is there, <html data-season> tells stylesheets and small
   pieces what time of the year it is.
   ==================================================================== */

import { DEPARTURE } from "../../lib/launch.js";
import { isUnseen } from "../../lib/still.js";
import { createParticles } from "../scene/particles.js";
import { makeCanvas } from "../scene/pixelTools.js";
import { createStage, wantsStill } from "../scene/stage.js";
import { hearInBeds, isHarvested, newGarden, skipAhead, sow, tend } from "./farmCrops.js";
import { layFeast, openFeast } from "./farmFeast.js";
import { startGust } from "./farmGust.js";
import { DEPTH, START, drawAir, drawLand, drawSky } from "./farmLife.js";
import { startValley } from "./farmPainter.js";
import { createWagon } from "./farmWagon.js";
import { setGust } from "./farmWind.js";
import { createResidents } from "./residents.js";
import { TIMES } from "./rideRoad.js";
import { seasonAt } from "./seasons.js";
import { createFlight } from "./wagonRide.js";

/**
 * How long the painting may hold up a frame: while nobody waits for it, and when it is needed now. So many ms, or such a
 * part of the time between two frames if that is more (a device with few frames also takes longest to paint).
 */
const ASIDE = [3, 0.18];
const URGENT = [9, 0.35];
/** How long there are fireworks when somebody has won (seconds). */
const FIREWORKS = 9;

let place = "home"; // where the quiz is: "home", "road" or "quiz"
let round = 0; // whose season the valley shows (during a gust: the one that comes)
let leaving = false; // everybody is about to gather for the ride, but the station there isn't painted yet
// The quiz has got somewhere else: {round, windy, how, now}, see travel(). Without `how` it is where it was, only day has
// become night or night day.
let coming = null;
let scenery = null; // {W, H, u, night}: the same object for as long as size and theme stay
let way = null; // … and that of the ride: for a while it can still be the one with the old theme, see dusk()
let valley = null; // on the road it may be missing: it has time until they get there
let next = null; // the valley that is being painted, see prepare()
let late = null; // the rehearsal of a valley that had to be there at once
let gust = null;
let restless = 0; // how hard the wind blows while it waits for a picture
let party = null; // somebody has won: {feast, job, since}, see celebrate()
let pace = 0; // ms from the last frame to this one

// what fireworks are made of on a farm: petals, straw and leaves
const particles = createParticles(["#ffb9d1", "#fff3dc", "#ffd76a", "#fda048", "#ee5445", "#96d352", "#c49bee"]);
const wagon = createWagon();
const ride = createFlight(particles, wagon);

/** Everything that moves goes by this, see Now in farmLife.js. */
const now = { t: START, snap: Math.round, cam: { x: 0, y: 0 }, gust: null, turned: 0, still: false, wagon: wagon.draw };

const canvases = []; // where the valley is being shown, top-most last

/**
 * How many rows at the lower edge of the picture are behind the scores? On the host's page the picture moves up for them,
 * but not all the way if there are many (see "room for the scores" in farm.css).
 */
function lookDown() {
  const canvas = canvases.at(-1);
  if (!valley || !canvas?.isConnected) return { low: 0 };
  const foot = parseFloat(canvas.closest(".qn-app-bg")?.style.getPropertyValue("--qn-foot")) || 0;
  if (!foot) return { low: 0 };
  const { bottom, height } = canvas.getBoundingClientRect();
  return { low: Math.max(0, ((bottom - window.innerHeight + foot) / height) * valley.H) };
}

// and who lives here
const residents = createResidents(wagon.rig, lookDown);
let inSight = true; // could one see the valley in the last picture? On the road one can't until the end
now.pasture = (ctx, ox, oy, v, rise) => residents.drawBack(ctx, now, v, rise);
now.yard = (ctx, ox, oy, v, from, to) => residents.drawYard(ctx, now, v, from, to);
now.front = (ctx, ox, oy, v) => residents.drawAir(ctx, now, v);

/* ---- the calendar ---- */

/** What a stylesheet has to know. It changes together with most of the picture. */
function wear() {
  const seen = gust && !gust.turned(now.t) ? gust.from : valley;
  const time = place === "road" ? seasonAt(0).time : seen?.season.time;
  const { dataset } = document.documentElement;
  if (time && dataset.season !== time) dataset.season = time;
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
  yield* residents.explore(v);
}

/** Until when something may be painted in this frame (performance.now()). */
const within = ([least, part]) => performance.now() + Math.max(least, pace * part);

/** Goes on with something that is done in portions until a moment (performance.now()). @returns {boolean} It is done. */
function goOn(job, until) {
  while (!job.next().done) if (performance.now() > until) return false;
  return true;
}

/** The size and the theme that a valley is needed for: the ride ends in the theme it began with. */
const wanted = () => (place === "road" ? way : scenery);

/** Begin with the valley of a round, unless it is under way already. */
function prepare(n) {
  const own = wanted();
  if (next?.round === n && next.scenery === own) return;
  const job = startValley(own.W, own.H, seasonAt(n), own.night);
  const all = (function* () {
    while (!job.work(0)) yield;
    yield* rehearse(job.valley);
  })();
  const work = (until) => goOn(all, until);
  next = { round: n, scenery: own, valley: job.valley, ready: false, work, finish: job.work };
}

/** What grows from now on. As long as everybody is still on the road, nothing does. */
const gardenFor = (how) => newGarden(how, place === "road" ? Infinity : now.t);

/**
 * This is the valley now, and what grows there.
 * @param {boolean} [goesOn] Everybody sees how it comes: with a gust, or because the wagon has just arrived.
 */
function settle(v, garden, goesOn) {
  valley = v;
  valley.parked = place === "quiz";
  valley.awaited = place === "road"; // the hay wagon will come
  valley.feast = null;
  sow(valley, garden, now);
  residents.settle(v, goesOn);
}

/** The wind brings a valley, and the first leaves come out of the ground behind it. */
function blow(from, to) {
  const { t } = now;
  gust = startGust(from, to, t, round * 7);
  // (this is all that the garden may know of the gust: that knows the valley before, whose garden would know its own gust,
  // and so on, and no valley would ever be forgotten)
  const { arrival } = gust;
  settle(
    to,
    newGarden("sown", t, (x) => arrival(x) + 0.3),
    true,
  );
}

/** Its picture is finished: here is the place where the quiz has got to. */
function change(v) {
  const { windy, how, now: atOnce } = coming;
  ({ round } = coming);
  coming = null;
  if (v !== valley) late = null;
  if (windy) blow(valley, v);
  else {
    gust = null;
    if (place !== "road" && !atOnce) stage.dissolve(0.9);
    settle(v, how ? gardenFor(how) : valley.garden);
  }
  if (party) inviteAgain();
  wear();
}

/**
 * The quiz is somewhere, or says once more where it is.
 * @param {{n?: number, home?: boolean, over?: boolean}} [to] See `here` in lib/cues.js.
 * @param {boolean} [opens] A round begins there.
 * @returns {boolean} Whether it is somewhere else than before.
 */
function travel({ n = 0, home, over } = {}, opens = false) {
  const was = place;
  const goal = home ? "home" : n === DEPARTURE ? "road" : "quiz";
  const to = Math.max(0, n); // the ride ends in the spring of the first round
  if (was === "road") {
    if (goal === "road" && !ride.flying) return false; // they are still waiting
    if (goal === "quiz" && !n && ride.time > TIMES.brake[0]) return false; // almost there: they arrive by themselves
  } else if (goal === was && to === (coming || { round }).round && (!opens || gust || coming)) return false;

  place = goal;
  // (whoever only gets there when it is over finds the feast in full swing)
  party = over && goal === "quiz" ? { since: now.t - FIREWORKS - 1 } : null;
  if (was === "road" || goal === "road") {
    stage.dissolve();
    ride.wait(); // if they are on their way, they don't get any further
    way = scenery;
    gust = null;
  }
  if (goal !== "road") ride.leave(); // nobody needs it before the next game
  let how = "midway"; // somebody tunes in
  if (goal === "home") how = "home";
  else if (goal === "road" || (was === "road" && !n))
    how = "bare"; // the wagon gets there first
  else if (opens || was === "quiz") how = "sown"; // they see it from its beginning, even if its intro is cut short
  const same = was === "home" && to === round; // the season is there already, only the quiz isn't
  coming = { round: to, how, windy: opens && was !== "road" && !same, now: was === "road" };
  return true;
}

/**
 * One step further with whatever has to be painted: first of all what is needed now.
 * @param {boolean} [atOnce] There is no time for steps.
 */
function paintAhead(atOnce) {
  if (place === "road" && way !== scenery && !ride.flying && !atOnce) return dusk();
  if (coming && valley?.night === wanted().night && coming.round === round && !gust) return change(valley);
  if (!coming && (gust || ride.flying)) return; // nothing may hold up the gust, or the ride
  if (!coming && late) {
    if (goOn(late, within(ASIDE))) late = null;
    return;
  }
  if (!coming && party) return celebrate();
  if (!coming && place === "home") return ride.prepare(scenery, within(ASIDE)); // the next quiz begins there
  if (!coming && ride.busy) return; // the way to the first round comes before the second round
  prepare(coming ? coming.round : round + 1);
  if (atOnce) next.ready = next.finish();
  else if (!next.ready) {
    // (while everybody waits for the ride, there is time enough for the end of it)
    const waited = coming && !gust && (place !== "road" || ride.flying);
    next.ready = next.work(within(waited ? URGENT : ASIDE));
  }
  // (a gust has to be over before the next one comes, and before night falls)
  if (!coming || !next.ready || (gust && (coming.windy || !coming.how))) return;
  const v = next.valley;
  next = null;
  change(v);
}

/* ---- the ride to the first round ---- */

/**
 * The farm as the ride gets it, to come home to: the valley of the first round, in as many parts as are needed to let
 * it come into the picture bit by bit, with something else between them. All of it is alive, and in its last frame the
 * ride draws exactly what the scene draws from then on: sky, land with the parked wagon, sparks, air.
 *
 * It is painted while everybody waits. Whatever is still missing when one of these is used is painted on the spot.
 */
const farm = {
  /** See startValley() in farmPainter.js. */
  get valley() {
    if (coming) paintAhead(true);
    return valley;
  },
  /** Nothing is missing. */
  get painted() {
    return !coming;
  },
  /** What everything in it goes by, see Now in farmLife.js. */
  now,
  /** Where sun or moon stand over it, on the screen, and how big they are: {x, y, r}. */
  get disc() {
    const { x, y, r } = farm.valley.disc;
    return { x: x + now.snap(now.cam.x * DEPTH.sky), y, r };
  },
  /**
   * The sky down to the lower edge of the screen, with clouds, stars and birds.
   * @param {CanvasRenderingContext2D} ctx
   * @param {?{x: number, y: number, r?: number}} [disc] Sun or moon somewhere else, and bigger; null = without them.
   */
  sky: (ctx, disc) => drawSky(ctx, farm.valley, now, disc),
  /**
   * All the land from the mountains to the beds.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} [rise] How much lower than usual it lies, in art pixels: from H (out of sight) to 0.
   * @param {(ctx: CanvasRenderingContext2D) => void} [drawWagon] Draws the wagon wherever it is on the screen: this is
   *   called when it is its turn, between those who live in the yard and in front of them the beds.
   */
  land(ctx, rise, drawWagon) {
    inSight = true;
    drawLand(ctx, farm.valley, now, rise, drawWagon);
  },
  /** The sparks that the ride has made. */
  sparks: (ctx) => particles.draw(ctx, now.snap),
  /** What the season has in the air, in front of everything. */
  air: (ctx) => drawAir(ctx, farm.valley, now),
};

/** The station is painted, or can't wait any longer: everybody gathers there. */
function depart() {
  leaving = false;
  travel({ n: DEPARTURE });
}

/** Night falls at the station, or day breaks, as soon as it is painted that way. (On the way there nobody has time.) */
function dusk() {
  if (!ride.prepare(scenery, within(URGENT))) return;
  stage.dissolve(0.9);
  way = scenery;
  // and it is another valley that they will come to
  valley = next = null;
  coming = { round: 0, how: "bare" };
}

/** The wagon has come down in the yard. From now on it is a part of the valley, and the first round can begin. */
function arrive() {
  const v = farm.valley;
  place = "quiz";
  ride.leave();
  settle(v, gardenFor("bare"), true);
  if (v.night !== scenery.night) coming = { round }; // the theme has changed on the way
  wear();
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
  if (party.job && goOn(party.job, within(ASIDE))) party.job = null;
  if (party.job || party.since || !isHarvested(valley, now.t)) return;
  party.since = now.t;
  openFeast(valley, party.feast, now);
}

/** The valley is another picture now, and the feast has to go on in there. */
function inviteAgain() {
  const { since } = party;
  party = null;
  invite();
  if (!since) return;
  skipAhead(valley, now); // the harvest was long ago
  goOn(party.job, Infinity);
  Object.assign(party, { job: null, since });
  openFeast(valley, party.feast, now, true);
}

/** From the podium back to a question: no feast after all, and in the beds something new begins to grow. */
function resume() {
  party = valley.feast = null;
  stage.dissolve();
  hearInBeds(valley, "advance", now.t);
}

/** Fireworks, and in the beds they hop for joy. */
function rejoice() {
  const { since, feast } = party;
  if (now.t > since + FIREWORKS) return;
  particles.celebrate(now.t, scenery);
  if (now.t - feast.garden.cheer > 1.7) feast.garden.cheer = now.t;
}

/* ---- the show ---- */

const paintValley = (ctx, v) => {
  drawSky(ctx, v, now);
  drawLand(ctx, v, now);
};

/** How much harder it blows than usual, for whatever bends in the wind. */
const blows = (x) => restless + residents.wind() + (gust ? gust.blows(now.t, x) : 0);

/** Which valley there is around the wagon right now. */
const aroundTheWagon = () => (gust && now.t < gust.arrival(valley.parking.x - valley.margin) ? gust.from : valley);

/** Time goes by in the valley. */
function live(dt) {
  if (now.gust) now.turned += Math.max(0, blows(valley.mill.hub[0] - valley.margin)) * dt * 2.4;
  tend(valley, now, dt);
  if (valley.feast) tend(valley.feast, now, dt);
  if (party?.since) rejoice();
  const around = aroundTheWagon();
  if (around.parked) wagon.emit(particles, around, now, dt);
}

const stage = createStage({
  // Only day has become night, or the other way round (or back again). Painting that takes longer than anybody should have
  // to hold their breath: until then the old valley goes on, and so does the old station.
  unhurried: true,
  paint(W, H, night) {
    if (scenery?.W !== W || scenery.H !== H || scenery.night !== night) scenery = { W, H, u: Math.min(W, H), night };
    wagon.fit(scenery);
    if (place === "road" && way?.W === W && way.H === H && !wantsStill()) {
      if (way.night === night) scenery = way;
      if (!ride.flying) ride.prepare(scenery, 0);
      return scenery;
    }
    way = scenery;
    const sameSize = valley && valley.W === W && valley.H === H;
    if (sameSize && place !== "road" && !wantsStill()) {
      if (valley.night !== night) coming ??= { round };
      else if (coming && !coming.how) coming = null;
      return scenery;
    }
    // where the quiz has got to, and with everything as far as it was
    const garden = valley && !coming?.how ? valley.garden : gardenFor(coming?.how ?? "home");
    if (coming) ({ round } = coming);
    coming = next = gust = null;
    const season = seasonAt(round);
    const fits = sameSize && valley.night === night && valley.season.key === season.key;
    if (fits) settle(valley, garden);
    else if (place === "road") {
      // there is time for it until they arrive
      valley = late = null;
      coming = { round, how: "bare" };
    } else {
      const job = startValley(W, H, season, night);
      job.work();
      settle(job.valley, garden);
      late = rehearse(valley);
    }
    if (party) inviteAgain();
    wear();
    return scenery;
  },
  step(_, dt) {
    now.t += dt;
    pace = dt * 1000;
    // a slow look around: what is near moves more than what is far away
    now.cam.x = Math.sin(now.t * 0.11) * 0.55;
    now.cam.y = Math.sin(now.t * 0.07) * 0.12 - 0.12;
    if (gust?.over(now.t)) gust = null;
    if (!leaving) paintAhead();
    else if (ride.prepare(scenery, within(URGENT))) depart();
    restless += ((coming?.windy ? 0.5 : 0) - restless) * (1 - Math.exp(-dt * 4));
    now.gust = gust || restless > 0.01 || residents.wind() ? blows : null;
    setGust(now.gust && ((part) => blows(part * scenery.W)));
    residents.step(dt, now, inSight || place !== "road");
    inSight = false;
    if (place === "road") {
      ride.step(way, dt, farm);
      if (ride.landed) arrive();
    } else live(dt);
    if (gust || place === "road") wear();
    particles.step(dt, scenery);
  },
  draw(ctx, _, { snap, veil }) {
    now.snap = snap;
    if (place === "road") {
      ride.draw(ctx, way, snap, farm);
      return veil();
    }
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
    residents.react(kind, detail);
    wagon.hear(kind, now.t);
    if (kind === "crew") ride.setCrew(detail);
    else if (kind === "here" || kind === "warp") {
      // (until the station is painted, everything stays as it is)
      leaving = !detail?.home && detail?.n === DEPARTURE && place !== "road" && !ride.prepare(scenery, 0);
      if (leaving) return;
      // (a gust that nobody sees would blow through the first question, when the picture is back)
      const unseen = isUnseen();
      const goes = travel(detail, kind === "warp" && !unseen);
      // at the end of a ride nobody waits for a picture, nor while nobody looks
      if (coming && (coming.now || unseen)) paintAhead(true);
      if (!goes && detail?.over) invite();
      else if (!goes && party) resume();
    } else if (kind === "launch") {
      if (leaving) depart();
      if (place === "road") ride.start();
    } else if (kind === "win") invite();
    else if (kind === "fanfare" && place === "road") ride.cheer(now.t);
    else if (place === "quiz") {
      if (kind === "advance" && party) resume();
      else hearInBeds(valley, kind, now.t);
    }
    // somebody has just climbed up, and the wagon may have become longer
    if (kind === "crew" && place === "quiz" && !gust) stage.dissolve(0.5);
  },
  settle(kind, detail) {
    if (kind === "crew") ride.setCrew(detail);
    if (kind === "here" || kind === "warp") {
      leaving = false;
      const goes = travel(detail);
      // nobody will see it grow
      if (goes && place === "quiz") coming.how = "midway";
      if (goes || !!detail?.over === !!party) return goes;
      kind = party ? "advance" : "win"; // at the same place, but it goes on after all, or is over now
    }
    if (kind === "crew" && place === "road") return true;
    if (!valley || place !== "quiz") return false;
    if (kind === "win") party = { since: now.t };
    else if (kind === "advance") party = null;
    hearInBeds(valley, kind === "win" ? "fanfare" : kind, now.t);
    skipAhead(valley, now);
    return ["crew", "advance", "fanfare", "win"].includes(kind);
  },
  pose() {
    now.still = true;
    if (place === "road") ride.pose(way);
    const undo = residents.pose();
    return () => {
      now.still = false;
      undo();
    };
  },
  // it paints the next season, the feast or the way of the ride, or shows two seasons at once
  isBusy: () => !!(gust || coming || (next && !next.ready) || party?.job || ride.busy),
});

/** Paints the valley into a canvas for as long as it is attached; see stage.js. */
export function attachFarm(canvas) {
  canvases.push(canvas);
  const detach = stage.attach(canvas);
  wear();
  return () => {
    detach();
    canvases.splice(canvases.indexOf(canvas), 1);
    if (!canvases.length) delete document.documentElement.dataset.season;
  };
}
