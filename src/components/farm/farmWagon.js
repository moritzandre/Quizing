/* ====================================================================
   FARM WAGON — the hay wagon in the yard, with everybody on it
   --------------------------------------------------------------------
   Framework-free. It brings the players to the first round (wagonRide.js)
   and then stays where it has stopped, between house and barn, for as long
   as the quiz goes on. On the way and in the yard it is one and the same
   vehicle, and from the moment its wheels touch the ground here, it belongs
   to the valley: `parked` says how it brakes, how everybody tumbles forward
   and the farmer throws the bag of seeds, and how it comes to rest. So
   nothing jumps when the ride is over.

   How tractor, wagon and passengers look and move is in wagonRig.js, what
   they do on the way in rideMoves.js.
   ==================================================================== */

import { createCrew } from "../scene/journey.js";
import { createParticles } from "../scene/particles.js";
import { between, makeCanvas, oneOf } from "../scene/pixelTools.js";
import { DEPTH } from "./farmLife.js";
import { isSeen } from "./farmWind.js";
import { parkingOf } from "./farmYard.js";
import { farmer } from "./farmerArt.js";
import { seedOf } from "./plantArt.js";
import { AT_EASE, AT_REST, OPENS, THROW, actAt, arrivalAt, bagAt, restAt, sitsAt } from "./rideMoves.js";
import { TIMES, isUpright } from "./rideRoad.js";
import { riderOf } from "./riderArt.js";
import { thing } from "./things.js";
import { wagonPlan } from "./wagonArt.js";
import { SURPRISES, surprise } from "./wagonPose.js";
import { createRig } from "./wagonRig.js";

/** How high the snow lies on the hay, the bonnet and all hats, 0 … 1. */
const SNOW = { snow: 0.7, frost: 0.35 };
/** On a phone the wagon is wider than the yard. Then its rear end stands outside: so far the daisy is from the edge. */
const EDGE = 4;
/** When the farmer throws the bag of seeds, and when it opens: seconds after the landing. */
const THROWN = TIMES.seeds - TIMES.land;
const OPEN = THROWN + THROW * OPENS;
const GRAINS = ["#ffe9a0", "#f7cb55", "#d99a2b"];

/**
 * Every so many seconds somebody on it is up to something. At the station that is all there is to see; in the yard
 * people are reading a question in front of it, so there it happens much less often.
 */
const EVERY = 9;

/** A picture of the wagon in the yard is good for so long (seconds): at 60 frames a second that is three of them. */
const LASTS = 0.045;
/**
 * How far it reaches in there: above and below its wheels, and to the left of its rear end and the right of the daisy.
 * At night the lantern shines to one side, and the headlamps to the other.
 */
const REACH = { up: 84, down: 10, day: [16, 4], night: [30, 112] };

/**
 * Draws the wagon while it stands in the yard. It is put together from more pieces than all the rest of the valley, and
 * hardly anything on it moves. So that happens on a canvas of its own, some twenty times a second, and is copied.
 * @param {ReturnType<typeof createRig>} rig
 * @returns {(ctx: CanvasRenderingContext2D, state: object, snap: (v: number) => number) => void} Like `rig.draw`, for a
 *   state in which it stands still on level ground.
 */
function onFilm(rig) {
  const films = new Map(); // one for every depth of snow: while the season changes, two of them are to be seen
  return (ctx, state, snap) => {
    const { snow, night, clock } = state;
    const { up, down } = REACH;
    const [left, right] = night ? REACH.night : REACH.day;
    const sub = ctx.getTransform().a;
    const [wide, high] = [Math.ceil(left + rig.length + right), up + down];
    const [w, h] = [wide * sub, high * sub];
    let film = films.get(snow);
    if (film?.canvas.width !== w || film.canvas.height !== h) films.set(snow, (film = { canvas: makeCanvas(w, h) }));
    if (film.night !== night || !(Math.abs(clock - film.clock) < LASTS)) {
      const own = film.canvas.getContext("2d");
      own.setTransform(sub, 0, 0, sub, 0, 0);
      own.imageSmoothingEnabled = false;
      own.clearRect(0, 0, wide, high);
      rig.draw(own, { ...state, x: left, road: () => up }, snap);
      Object.assign(film, { night, clock });
    }
    ctx.drawImage(film.canvas, state.x - left, state.road(state.x) - up, wide, high);
  };
}

/** The one vehicle of the scenery. */
export function createWagon() {
  let upright = false; // it is seen on a phone
  const planFor = (passengers) => wagonPlan(passengers, upright);
  const crew = createCrew(riderOf, planFor);
  const rig = createRig(crew);
  const film = onFilm(rig);
  let behind = createParticles([]); // the smoke, and whatever else flies about behind it
  let down = null; // when it lands here at the end of a ride (ms, see `lands`); null = it has been here for a while
  let calm = -Infinity; // the clock's time when it had just come to rest
  let joy = null; // from when until when there is something to be happy about, on the same clock

  /** Seconds since it has landed, if that isn't long ago. */
  const landed = () => {
    const s = down === null ? -1 : (performance.now() - down) / 1000;
    return s < 0 || s > AT_REST ? null : s;
  };

  /**
   * Where it stands in the yard, on the screen: its rear end, and the row of its wheels.
   * @param {{W: number, H: number}} home @param {import("./farmLife.js").Now} now
   */
  const standsAt = ({ W, H }, { snap, cam }) => {
    const { x, y } = parkingOf({ W, H, margin: 0 });
    return {
      x: Math.round(Math.min(x - rig.length / 2, W - rig.length - EDGE)) + snap(cam.x * DEPTH.near),
      y: y + snap(cam.y * DEPTH.near),
    };
  };

  /**
   * How it stands in the yard: the state to draw it in (RideState in wagonPose.js), on the screen.
   * @param {object} v The valley. @param {import("./farmLife.js").Now} now
   */
  const resting = (v, now) => {
    const { x, y } = standsAt(v, now);
    return {
      ...{ x, road: () => y, way: 0, speed: 0, clock: now.t, night: v.night, waiting: !now.still, every: EVERY },
      ...{ farmer: "idle", dog: { behind: 0 }, snow: SNOW[v.season.key] || 0 },
      acts: (i) => (now.still ? AT_EASE : restAt(now.t, i, { calm, joy })),
    };
  };

  /** … and how it gets there, if it has only just landed. */
  const parked = (v, now) => {
    const state = resting(v, now);
    const s = landed();
    if (s === null) {
      // (it needs a moment before the next surprise)
      if (surprise(now.t, EVERY).since < calm) state.waiting = false;
      return state;
    }
    calm = now.t;
    const own = arrivalAt(s, v.W);
    const acts = (i) => actAt(TIMES.land + s, i, sitsAt(crew.plan, i));
    return { ...state, ...own, waiting: false, x: state.x + own.x, acts };
  };

  /** The bag of seeds, on its way up and out of the picture, and what comes out of it. */
  const bag = (v, now, s) => {
    const { x, y } = standsAt(v, now);
    const own = arrivalAt(THROWN, v.W); // from where he has thrown it; the wagon still rolls on a little
    const hands = rig.spotAt("bag", { ...own, x: x + own.x, road: () => y });
    return bagAt(s - THROWN, hands, [v.W / 2, -0.2 * v.u]);
  };
  const drawTurned = (ctx, picture, { x, y, turn }, snap) => {
    ctx.save();
    ctx.translate(snap(x), snap(y));
    ctx.rotate(turn);
    ctx.drawImage(picture, -picture.width / 2, -picture.height / 2);
    ctx.restore();
  };

  /** The vehicle in any state, together with what flies about behind it. */
  const show = (ctx, state, snap) => {
    behind.draw(ctx, snap);
    rig.draw(ctx, state, snap);
  };

  /** Smoke, dust and hay, once per frame. @param {object} fx What is to be drawn in front of it. */
  const stir = (fx, state, dt, home) => {
    rig.emit(behind, state, dt, fx);
    behind.step(dt, home);
  };

  return {
    /** Who sits on it, see createCrew() in scene/journey.js. */
    crew,
    rig,
    /** What it looks like with so many passengers, on this screen: see `wagonPlan` in wagonArt.js. */
    planFor,
    standsAt,
    parked,
    show,
    stir,

    /** This is the screen now: on a wide one it is longer. @param {{W: number, H: number}} scenery */
    fit(scenery) {
      if (upright === isUpright(scenery)) return;
      upright = !upright;
      crew.replan();
    },

    /** A ride will bring it here: this is when it touches the ground (performance.now()); null = it won't. */
    lands(at) {
      down = at;
      calm = -Infinity;
    },

    /** Something has happened in the game: they are happy with whoever was right. @param {string} kind The cue. */
    hear(kind, t) {
      const long = { correct: 1.4, win: 9 }[kind];
      if (long) joy = { from: t, to: t + long };
    },

    /** It is somewhere else now: whatever has flown about there stays there. */
    reset() {
      rig.reset();
      behind = createParticles([]);
    },

    /** Draw it in the yard. */
    draw(ctx, v, now) {
      const { snap } = now;
      const state = parked(v, now);
      if (!isSeen(now, state.x - 16, rig.length + 20)) return;
      const s = landed();
      behind.draw(ctx, snap);
      (now.still || s !== null ? rig.draw : film)(ctx, state, snap); // (as long as it moves, it has to be drawn anew)
      const flying = s !== null && bag(v, now, s);
      if (!flying) return;
      if (flying.seed) drawTurned(ctx, seedOf(1, v.night), flying.seed, snap);
      drawTurned(ctx, thing("sack", { night: v.night }), flying, snap);
    },

    /** What it coughs up while it stands there: once per frame. @param {object} fx From createParticles(). */
    emit(fx, v, now, dt) {
      stir(fx, parked(v, now), dt, v);
      const s = landed();
      if (s === null || s < OPEN || s - dt >= OPEN) return;
      // a few grains fall out of the bag when it opens
      const { x, y } = bag(v, now, s);
      for (let n = 0; n < 9; n++)
        fx.add({
          ...{ x: x + between(-4, 4), y: y + between(-4, 4), vx: between(-46, 46), vy: between(-70, 10), g: 190 },
          ...{ life: between(0.5, 0.9), size: oneOf([1, 1, 2]), color: oneOf(GRAINS) },
        });
    },

    /**
     * All that will ever happen on it in this valley, on a canvas that nobody sees: most of its pictures are only painted
     * when they are needed for the first time.
     * @yields after every moment
     */
    *rehearse(ctx, v) {
      const now = { snap: Math.round, cam: { x: 0, y: 0 }, still: false };
      for (const pose of ["watch", "back", "wave0", "wave1"]) {
        farmer(pose, { shut: true, night: v.night }); // (he blinks so rarely that it could be missed)
        yield;
      }
      const every = 3; // here one thing may come right after the other
      for (let t = 0; t < every * SURPRISES.length; t += 0.3) {
        rig.draw(ctx, { ...resting(v, { ...now, t }), every }, Math.round);
        yield;
      }
      for (const paint of rig.clouds(v.night)) {
        paint();
        yield;
      }
    },
  };
}
