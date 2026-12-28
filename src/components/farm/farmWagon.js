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
import { nearAt } from "./farmLife.js";
import { wagonPlan } from "./wagonArt.js";
import { createRig } from "./wagonRig.js";

/** How high the snow lies on the hay, the bonnet and all hats, 0 … 1. */
const SNOW = { snow: 0.7, frost: 0.35 };
/** On a phone the wagon is wider than the yard. Then its rear end stands outside: so far the daisy is from the edge. */
const EDGE = 4;

/** The one vehicle of the scenery. */
export function createWagon() {
  const crew = createCrew((color, emoji, i) => faceOf(colorOf(color), emoji, { hats: "farm", i }), wagonPlan);
  const rig = createRig(crew);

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
    draw: (ctx, v, now) => rig.draw(ctx, parked(v, now), now.snap),
    /** What it coughs up while it stands there: once per frame. @param {object} fx From createParticles(). */
    emit: (fx, v, now, dt) => rig.emit(fx, parked(v, now), dt),
  };
}
