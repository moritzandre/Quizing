/* ====================================================================
   FARM WAGON — the hay wagon in the yard, with everybody on it
   --------------------------------------------------------------------
   Framework-free. It brings the players to the first round (wagonRide.js)
   and then stays where it has stopped, between house and barn, for as long
   as the quiz goes on. On the way and in the yard it is one and the same
   vehicle: the ride ends in the state that `parked` describes, so nothing
   jumps when the valley takes over.

   How tractor, wagon and passengers look and move is in wagonRig.js.
   ==================================================================== */

import { colorOf, faceOf } from "../pixelFace.js";
import { createCrew } from "../scene/journey.js";
import { makeCanvas } from "../scene/pixelTools.js";
import { nearAt } from "./farmLife.js";
import { isSeen } from "./farmWind.js";
import { farmer } from "./farmerArt.js";
import { wagonPlan } from "./wagonArt.js";
import { SURPRISES } from "./wagonPose.js";
import { createRig } from "./wagonRig.js";

/** How high the snow lies on the hay, the bonnet and all hats, 0 … 1. */
const SNOW = { snow: 0.7, frost: 0.35 };
/** On a phone the wagon is wider than the yard. Then its rear end stands outside: so far the daisy is from the edge. */
const EDGE = 4;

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
  const crew = createCrew((color, emoji, i) => faceOf(colorOf(color), emoji, { hats: "farm", i }), wagonPlan);
  const rig = createRig(crew);
  const film = onFilm(rig);

  /**
   * How it stands in the yard: the state to draw it in (RideState in wagonPose.js), on the screen.
   * @param {object} v The valley. @param {import("./farmLife.js").Now} now
   */
  const parked = (v, now) => {
    const { parking, margin, W, night, season } = v;
    const [ox, oy] = nearAt(v, now);
    const x = Math.round(Math.min(parking.x - rig.length / 2, margin + W - rig.length - EDGE));
    return {
      x: x + ox,
      road: () => parking.y + oy,
      way: 0,
      speed: 0,
      clock: now.t,
      night,
      waiting: !now.still,
      every: EVERY,
      farmer: "idle",
      snow: SNOW[season.key] || 0,
    };
  };

  return {
    /** Who sits on it, see createCrew() in scene/journey.js. */
    crew,
    rig,
    parked,

    /** Draw it in the yard. */
    draw(ctx, v, now) {
      const state = parked(v, now);
      if (isSeen(now, state.x - 16, rig.length + 20)) (now.still ? rig.draw : film)(ctx, state, now.snap);
    },

    /** What it coughs up while it stands there: once per frame. @param {object} fx From createParticles(). */
    emit: (fx, v, now, dt) => rig.emit(fx, parked(v, now), dt),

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
        rig.draw(ctx, { ...parked(v, { ...now, t }), every }, Math.round);
        yield;
      }
      for (const paint of rig.clouds(v.night)) {
        paint();
        yield;
      }
    },
  };
}
