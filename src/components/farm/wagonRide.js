/* ====================================================================
   WAGON RIDE — how the hay wagon brings everybody to the first round
   --------------------------------------------------------------------
   Framework-free; farmScene.js plays it, lib/launch.js says how long it
   takes. Before the first round everybody waits at a little station in the
   country, early in the morning. When the countdown runs, they jump into the
   hay, and the old tractor coughs and starts. Then a whole year goes by:
   spring, summer, autumn, and up the last hill through the snow, where the
   wheels slip. Behind its edge there is no more road. They fly, in front of a
   giant sun or moon, and below them the valley comes up in which the quiz will
   be played. There they land, brake, and the farmer throws a bag of seeds up
   into the air. What comes down again is the first round (RoundPlant.jsx).

   This file puts together what others know:
     rideRoad.js     when everything happens, the road, and the camera
     ridePainter.js  the country, from the station to the giant sun
     rideCrew.js     everybody on the platform
     rideMoves.js    what the vehicle and everybody on it do
     farmWagon.js    the vehicle; from the landing on it belongs to the yard
     farmScene.js    the valley to land in

   Where everything is depends on nothing but the time since the start, so
   all screens show the same. Lengths are art pixels, times are seconds.
   ==================================================================== */

import { makeCanvas, smooth } from "../scene/pixelTools.js";
import { DEPTH } from "./farmLife.js";
import { createCrowd } from "./rideCrew.js";
import { IN_SIGHT, actAt, layDrive, risen, sitsAt } from "./rideMoves.js";
import { createCountry } from "./ridePainter.js";
import { TIMES } from "./rideRoad.js";
import { riderPictures } from "./riderArt.js";
import { nest, wagon as wagonLayer } from "./wagonArt.js";
import { LEAP, surprise } from "./wagonPose.js";

const { go: GO, land: LAND } = TIMES;
/** The giant sun begins to go home, and the valley's sky takes the place of the winter's. */
const DAWN = 10.12;
/** From now on nothing but the valley is to be seen. */
const HOME = LAND + 0.4;

/**
 * How long painting in advance may hold up a frame: while everybody waits, when they are on their way already, and when a
 * slow device gets into difficulties. (Many frames that take a bit longer are better than one that stands still.)
 * So many ms, or such a part of the time between two frames if that is more: a device with few frames also takes longest
 * to paint, and a few ms in each of them would never be enough.
 */
const ASIDE = [4, 0.25];
const SOON = [8, 0.25];
const LATE = [24, 0.5];
/** How much of it is done in one go (ms). */
const PORTION = 2;

/**
 * The ride, for farmScene.js.
 * @param {ReturnType<import("../scene/particles.js").createParticles>} fx The scene's sparks: what flies about in front
 *   of the wagon.
 * @param {ReturnType<import("./farmWagon.js").createWagon>} wagon The one vehicle of the scenery, with its crew.
 */
export function createFlight(fx, wagon) {
  const { crew, rig } = wagon;
  const crowd = createCrowd(crew);
  let trip = null; // the one that is to be seen, for its size and theme: see tripFor()
  let ahead = null; // one that will soon be: it is being painted, see prepare()
  let since = null; // when the countdown began (ms, performance.now()); null = everybody waits
  let slot = null; // of the surprise that was going on then
  let long = null; // how long the wagon was in the last frame
  let room = 0; // it has got longer since, and still has to roll on by so much

  const time = () => (since === null ? 0 : (performance.now() - since) / 1000);

  /* ---- painting in advance ---- */

  /** What can be seen while everybody waits. */
  function* paintStation(own) {
    while (!own.country.ready) {
      own.country.work(performance.now() + PORTION);
      yield;
    }
    yield* paintCrew(own.home);
    // all of it for the first time, on a canvas that nobody sees: then nothing is missing any more
    const now = { t: 0, snap: Math.round, cam: { x: 0, y: 0 }, still: false };
    rig.draw(makeCanvas(1, 1).getContext("2d"), stateAt(0, own, now), Math.round);
    yield;
    own.ready = true;
  }

  /** Everybody who rides along, and the wagon for so many, as well as the one for one more. */
  function* paintCrew({ night }) {
    for (const plan of [crew.plan, wagon.planFor(crew.list.length + 1)]) {
      for (const layer of ["back", "middle", "front"]) {
        wagonLayer(plan, layer, night);
        yield;
      }
      for (const i of plan.seats.keys()) {
        nest(plan, i, night);
        yield;
      }
    }
    for (const { face } of crew.list)
      for (const paint of riderPictures(face, night)) {
        paint();
        yield;
      }
  }

  /** What tractor and wagon look like on the way, up to the snow on the hay. */
  function* paintRig({ night }) {
    const pictures = rig.pictures(night);
    while (!pictures.work(performance.now() + PORTION)) yield;
  }

  /** Everything that comes after that, and then a dress rehearsal on a canvas that nobody sees. */
  function* paintWay(own) {
    const { home, country } = own;
    while (!country.work(performance.now() + PORTION)) yield;
    yield* paintRig(home);
    const ctx = makeCanvas(home.W, home.H).getContext("2d");
    const now = { t: 0, snap: Math.round, cam: { x: 0, y: 0 }, still: true };
    for (let t = GO; t < LAND && since === null; t += 0.35) {
      const view = { t, clock: t, snap: Math.round };
      country.drawBehind(ctx, view);
      yield;
      rig.draw(ctx, { ...stateAt(t, own, now, true), jumped: () => 99 }, Math.round);
      yield;
      country.drawBefore(ctx, view);
      yield;
    }
  }

  /**
   * The landing has to be rehearsed as well: a graphics card takes up to 50 ms for a way of drawing that is new to it.
   * That needs a valley to land in, and on a screen that begins at the station it is painted last. (If the host presses
   * at once, they are on their way by then. Better a little hitch on the road than one when the wheels hit the ground.)
   */
  const tryLanding = (own, farm) => {
    if (own.tried || own.jobs.length || !farm.painted) return;
    own.tried = true;
    drawArrival(makeCanvas(own.home.W, own.home.H).getContext("2d"), (LAND + HOME) / 2, own, farm);
  };

  /** Goes on with it. @param {number} until performance.now() */
  const work = ({ jobs }, until) => {
    while (jobs.length && performance.now() < until) if (jobs[0].next().done) jobs.shift();
  };

  const patience = ({ country }, t, dt) => {
    const [least, part] = since === null ? ASIDE : country.late(t) ? LATE : SOON;
    return Math.max(least, dt * 1000 * part);
  };

  /** The country, the way through it, and what still has to be painted: for this size and theme. */
  const layTrip = (home) => {
    const country = createCountry(home);
    const own = { home, country, drive: layDrive(home, country.road, country.sun), ready: false };
    own.jobs = [paintStation(own), paintWay(own)];
    return own;
  };

  /** From now on this is the one that is to be seen. */
  const tripFor = (home) => {
    const before = trip?.home;
    if (before === home) return trip;
    trip = ahead?.home === home ? ahead : layTrip(home);
    ahead = null;
    const { station, road } = trip.country;
    // (if only night has fallen, or day has broken, nobody there takes any notice)
    if (before?.W !== home.W || before.H !== home.H) crowd.at(station, road.upright);
    return trip;
  };

  /* ---- the show ---- */

  /**
   * Tractor and wagon with everybody on it, up to the landing: see RideState in wagonPose.js.
   * @param {boolean} [rides] It is under way, or will be.
   */
  const stateAt = (t, { home, drive }, now, rides = since !== null) => {
    const { plan } = crew;
    // Whatever was just going on when the countdown began comes to its end. (Only the engine has better things to do.)
    const going = surprise(now.t);
    const lasts = going.since === slot && going.what !== "hiccup";
    const state = drive.stateAt(t, { long: plan.long, length: rig.length }, wagon.standsAt(home, now));
    return {
      ...state,
      ...{ x: state.x - room, way: state.way - room },
      ...(!rides && { farmer: "idle" }),
      ...{ clock: now.t, night: home.night, waiting: !now.still && (!rides || lasts) },
      jumped: (i) => crowd.jumped(i, t),
      from: crowd.from,
      acts: (i) => actAt(t, i, sitsAt(plan, i), t - crowd.jumped(i, t) + LEAP),
    };
  };

  /** Everybody who is still at the station. After the start it stays behind. */
  const drawCrowd = (ctx, t, { home, country }, { t: clock, snap }) => {
    const { x, y } = country.road.cameraAt(t);
    if (x > home.W) return;
    ctx.save();
    ctx.translate(snap(-x), snap(y));
    crowd.draw(ctx, { t, clock, snap, night: home.night });
    ctx.restore();
  };

  /** The valley's sky without its sun: that one is still on its way. */
  const drawDawn = (ctx, { valley, now }) =>
    ctx.drawImage(valley.bare, now.snap(now.cam.x * DEPTH.sky) - valley.margin, 0);

  /** From the station to the moment when the wheels touch the ground. */
  const drawRide = (ctx, t, own, farm) => {
    const { home, country } = own;
    const { now } = farm;
    const view = { t, clock: now.t, snap: now.snap };
    if (t > DAWN) {
      const f = smooth(DAWN, LAND, t);
      view.sun = country.sunHome(f, farm.disc);
      view.sky = { f, draw: (sheet) => drawDawn(sheet, farm) };
    }
    const vehicle = (layer) => wagon.show(layer, stateAt(t, own, now), now.snap);
    const { upright } = country.road; // then the platform is in front of the wagon, and otherwise behind it

    country.drawBehind(ctx, view);
    if (!upright) drawCrowd(ctx, t, own, now);
    if (t > IN_SIGHT) farm.land(ctx, risen(t, home.H), vehicle);
    else vehicle(ctx);
    if (upright) drawCrowd(ctx, t, own, now);
    farm.sparks(ctx);
    country.drawBefore(ctx, view);
  };

  /** Down in the valley. Its clouds, its birds and what is in its air come in dot by dot, and then it is itself. */
  const drawArrival = (ctx, t, { home, country }, farm) => {
    const { valley, now, disc } = farm;
    const f = smooth(LAND, HOME, t);
    if (f < 1) {
      drawDawn(ctx, farm);
      // (from the jolt of the landing on it is the valley's own sun or moon: not all of their spots are the same)
      const { picture } = valley.disc;
      ctx.drawImage(picture, now.snap(disc.x - picture.width / 2), now.snap(disc.y - picture.height / 2));
    }
    country.veil.fade(ctx, f, (sheet) => farm.sky(sheet), "sky");
    farm.land(ctx, risen(t, home.H), (layer) => wagon.draw(layer, valley, now));
    farm.sparks(ctx);
    country.veil.fade(ctx, f, (sheet) => farm.air(sheet), "air");
  };

  /** Whoever joins gets a longer wagon. The tractor stays where it is at first, and then pulls it on by that much. */
  const makeRoom = (dt) => {
    room = (room + crew.plan.long - (long ?? crew.plan.long)) * Math.exp(-dt * 4);
    long = crew.plan.long;
  };

  const wait = () => {
    since = slot = long = null;
    wagon.lands(null);
    wagon.reset();
  };

  return {
    /** Who travels along (the cue `crew`); at any time, also before the first picture. */
    setCrew(list) {
      crew.set(list);
      for (const own of [trip, ahead]) {
        own?.jobs.unshift(paintCrew(own.home));
        own?.jobs.push(paintRig(own.home));
      }
    },

    /**
     * Paints the station (and then all the rest), in portions, before it is to be seen for the first time. `step` and
     * `draw` may go on with another one meanwhile: when night falls there, it is still day until this one is painted.
     * @param {{W: number, H: number, u: number, night: boolean}} scenery The same object while size and theme stay.
     * @param {number} until performance.now()
     * @returns {boolean} Everybody can go there.
     */
    prepare(scenery, until) {
      if (trip?.home === scenery) ahead = null;
      else if (ahead?.home !== scenery) ahead = layTrip(scenery);
      const own = ahead ?? trip;
      work(own, until);
      return own.ready;
    },

    /** Everybody waits (again). If they are on their way, it is over, and the wagon stands where it belongs. */
    wait,

    /** The countdown begins. */
    start() {
      since = performance.now();
      ahead = null; // now it is too late for another one
      wagon.lands(since + LAND * 1000);
    },

    /**
     * They have arrived, and the wagon comes to rest by itself; or the quiz goes on somewhere else, and nobody rides at
     * all. The country is let go until the next game.
     */
    leave() {
      since = slot = trip = ahead = null;
    },

    /** From `start` until `wait` or `leave`. */
    get flying() {
      return since !== null;
    },

    /** Seconds since the countdown began. */
    get time() {
      return time();
    },

    /** There is something to paint. */
    get busy() {
      return [trip, ahead].some((own) => own?.jobs.length);
    },

    /** From now on there is only the valley, with the wagon parked in it, and the scene goes on by itself. */
    get landed() {
      return time() >= HOME;
    },

    /** There is something to be happy about while they wait. @param {number} clock */
    cheer: (clock) => crowd.cheer(clock),

    /**
     * Once per frame, for as long as the ride is what there is to be seen.
     * @param {object} scenery See `prepare`.
     * @param {number} dt Seconds.
     * @param {object} farm Where the ride ends: the valley of the first round, see `farm` in farmScene.js.
     */
    step(scenery, dt, farm) {
      const own = tripFor(scenery);
      const { now } = farm;
      const t = time();
      if (since !== null) slot ??= surprise(now.t).since;
      makeRoom(dt);
      crowd.step(dt, now.t, since === null ? null : t);
      if (t < LAND) wagon.stir(fx, stateAt(t, own, now), dt, scenery);
      else wagon.emit(fx, farm.valley, now, dt);
      if (t < TIMES.slips[0]) tryLanding(own, farm);
      if (t < IN_SIGHT && !ahead) work(own, performance.now() + patience(own, t, dt));
    },

    /**
     * The whole picture.
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} scenery
     * @param {(n: number) => number} snap Rounds to what the canvas can show.
     * @param {object} farm
     */
    draw(ctx, scenery, snap, farm) {
      const own = tripFor(scenery);
      const t = time();
      if (t < LAND) drawRide(ctx, t, own, farm);
      else drawArrival(ctx, t, own, farm);
    },

    /** Reduced motion: there will be only one picture of everybody waiting. */
    pose(scenery) {
      tripFor(scenery);
      crowd.settle();
    },
  };
}
