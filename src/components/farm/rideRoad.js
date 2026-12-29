/* ====================================================================
   RIDE ROAD — the road through the year, in numbers
   --------------------------------------------------------------------
   Pure: no canvas, no clock of its own. Where the hay wagon is at which
   second, where one season ends and the next one begins, how the road goes
   up and down, and what the camera does. The painters of the country
   (ridePainter.js) and whoever drives the wagon both go by it, so the wheels
   always stand on the road that has been painted.

   The world: x counts in art pixels to the right, and x = 0 is the left edge
   of the screen while everybody waits at the station. Heights count upwards
   from the row the wheels stand on at the station (`base`).

   On the screen, a place of the world is therefore at
     x − cameraAt(t).x,   base − height + cameraAt(t).y
   ==================================================================== */

import { COUNT, LAUNCH } from "../../lib/launch.js";
import { clamp, smooth } from "../scene/pixelTools.js";

/**
 * The timetable, in seconds since the start of the countdown. The sounds are composed to the same one, `RIDE` in
 * lib/farmSounds.js: whoever moves something moves it there as well (a test compares the two).
 */
export const TIMES = {
  coughs: [0.5, 1.4],
  engine: 2.2,
  go: COUNT,
  summer: 4.7,
  autumn: 6.2,
  winter: 7.7,
  slips: [8.32, 8.82],
  jump: 9.3,
  land: 10.6,
  brake: [10.9, 11.5],
  seeds: 11.3,
  end: LAUNCH,
};

/** The seasons in the order of the ride. */
export const YEAR = ["spring", "summer", "autumn", "winter"];

/** How long the vehicle is if nobody says anything else: from the end of the hay wagon to the nose of the tractor. */
export const VEHICLE = 150;
/** How much of its nose is over the edge when it jumps: the big wheels are just leaving the snow. */
const NOSE = 45;
/** How far its nose stays away from the right edge of the screen, however long it is. */
const ROOM = 3;

/** Whether a screen is a phone's: there everybody stands in front of the wagon, because next to it is no room for them. */
export const isUpright = ({ W, H }) => W < H || W < 280;

/** How far something gets that sets off at `a` and is at full speed (1 per second) from `b` on. */
const run = (a, b, t) => {
  if (t <= a) return 0;
  if (t >= b) return (b - a) / 2 + (t - b);
  const f = (t - a) / (b - a);
  return (b - a) * (f ** 3 - f ** 4 / 2);
};

/** A little hill between −1 and 1, as high as 1 in the middle. */
const hump = (d) => (Math.abs(d) < 1 ? (1 - d * d) ** 2 : 0);

/** Stones and roots on the road: how far into their season they are, and how high. */
const BUMPS = {
  spring: [
    [0.28, 2],
    [0.88, 2],
  ],
  summer: [
    [0.16, 2],
    [0.52, 3],
    [0.8, 2],
  ],
  autumn: [
    [0.14, 2],
    [0.36, 3],
    [0.62, 2],
    [0.86, 3],
  ],
};

/**
 * The road for a size of the screen.
 * @param {{W: number, H: number}} home The screen, in art pixels.
 * @param {number} [long] How long the vehicle is. Only `wayAt` cares: the road, the seasons and the camera are the same
 *   for all of them, so a longer wagon doesn't need another landscape.
 * @returns {{
 *   upright: boolean, base: number, v: number, long: number, end: number, dip: number, hill: number,
 *   at: {station: number, spring: number, summer: number, autumn: number, winter: number, lip: number},
 *   brook: {x: number, half: number}, zone: number, part: (season: string, x: number) => number,
 *   height: (x: number) => number, slope: (x: number, span?: number) => number,
 *   wayAt: (t: number, length?: number) => number, cameraAt: (t: number) => {x: number, y: number, dip: number},
 * }}
 *   `upright` = `isUpright`: the wagon stands at the very left and the crew in front of it; `base` = the row the wheels
 *   stand on; `v` = the speed on the open road, in art pixels per second; `end` = as far as the camera ever sees
 *   along the road; `dip` = how far the land moves up on the way (upright only, so that there is ground in front of the
 *   road); `hill` = how high the last edge is.
 *   `at` = where the seasons begin; `lip` = the edge of snow the road ends at. Up to `zone` pixels before and behind such
 *   a border both of them lie side by side: `part(season, x)` = how much of the way into the season somebody is at x, 0
 *   before that, 1 behind it.
 *   `height(x)` = how far the road is above `base`; `slope(x, span)` = its rise per pixel (positive = uphill), measured
 *   from `span / 2` before x to `span / 2` behind it: with the distance between two axles as the span, a vehicle with
 *   its middle at x is turned by `−Math.atan(slope)`. Behind the lip the ground falls away, nothing drives there.
 *   `wayAt(t, length)` = where the middle of the vehicle is. The wagon gets longer whenever another player joins:
 *   `length` = how long it is right now. `cameraAt(t)` = `x`: the left edge of the screen in the world;
 *   `y`: how far everything on the road has moved down on the screen (because the camera has gone up). A slower layer
 *   only takes its share of both, except for `dip`: that part of `y` moves all the land up by the same number of
 *   pixels, or the fields would sink behind the road. After the jump the camera leaves the ground below, until nothing
 *   of the land can be seen any more.
 */
export function layRoad({ W, H }, long = VEHICLE) {
  const upright = isUpright({ W, H });
  const base = Math.round(H * 0.945);
  const rest = (upright ? 4 : Math.round(W * 0.32)) + VEHICLE / 2;
  // fast enough that summer can't be seen from the station yet, even on a very wide screen
  const v = Math.max(clamp(W * 0.62, 150, 320), (W + 40 - rest) / 1.4);
  const slip = v * (upright ? 0.105 : 0.115);
  const lurch = 4;

  /** The middle of a vehicle of the usual length, without the moments when its wheels slip. */
  const cruise = (t) =>
    rest +
    lurch * smooth(TIMES.go, TIMES.go + 0.08, t) +
    v * (run(TIMES.go, TIMES.go + 0.6, t) - 0.5 * run(7.5, 7.95, t) + 0.65 * run(9, TIMES.jump, t));
  const slipped = (t) => TIMES.slips.reduce((sum, at) => sum + slip * smooth(at, at + 0.2, t), 0);
  const middle = (t) => cruise(t) - slipped(t);

  const at = {
    station: 0,
    spring: Math.round(rest + VEHICLE / 2 + (upright ? 24 : W * 0.2)),
    summer: Math.round(middle(TIMES.summer)),
    autumn: Math.round(middle(TIMES.autumn)),
    winter: Math.round(middle(TIMES.winter)),
    lip: Math.round(middle(TIMES.jump) + VEHICLE / 2 - NOSE),
  };
  const zone = upright ? 36 : 50;
  const part = (season, x) => clamp((x - at[season]) / (zone * 2) + 0.5, 0, 1);
  // on an upright screen, its bridge would lie on the platform if it could be seen from the station
  const brook = {
    x: Math.round(Math.max(at.spring + (at.summer - at.spring) * (upright ? 0.55 : 0.6), upright ? W + 28 : 0)),
    half: 15,
  };

  /* ---- up and down ---- */

  const foot = at.winter - 24;
  const climb = at.lip - foot;
  const hill = Math.round(climb * 0.27) + 4;
  const bumps = Object.entries(BUMPS).flatMap(([season, list]) => {
    const from = at[season];
    const to = at[YEAR[YEAR.indexOf(season) + 1]];
    return list.map(([f, high]) => [from + (to - from) * f, high]);
  });
  const height = (x) => {
    if (x > at.lip) return hill - 2 - (x - at.lip) * 2.4 - (1 - Math.exp(-(x - at.lip) / 5)) * 12;
    const calm = smooth(at.spring - 10, at.spring + 80, x) * (1 - smooth(foot - 40, foot + 60, x));
    let high = calm * (2.6 * Math.sin(x / 61) + 1.7 * Math.sin(x / 24 + 1));
    high += 5 * hump((x - brook.x) / (brook.half * 2.2));
    for (const [where, up] of bumps) high += up * hump((x - where) / 9);
    const f = clamp((x - foot) / climb, 0, 1);
    high += (hill - 4) * f ** 1.75; // steeper and steeper …
    high += 4 * smooth(at.lip - 34, at.lip + 34, x) * 2 * f; // … and the last bit is a ramp
    return high;
  };
  const slope = (x, span = 3) => {
    const [from, to] = [x - span / 2, Math.min(x + span / 2, at.lip)];
    return (height(to) - height(from)) / (to - from);
  };

  /* ---- driving along ---- */

  /** Where on the screen the vehicle's middle is on the open road. */
  const seat = W * (upright ? 0.515 : 0.44);
  const wayAt = (t, length = long) => {
    const more = (length - VEHICLE) / 2;
    /** How far the middle can be to the right of x before the nose is off the screen. */
    const free = (x) => W - ROOM - length / 2 - x;
    // Whatever its length: at the station its rear end stays in its place, on the road its middle does, and at the
    // jump its nose. If it is too long for a phone, nobody misses the end of the wagon, but the tractor has a face.
    const waiting = Math.min(more, free(rest));
    const driving = Math.min(0, free(seat));
    const shift = waiting + (driving - waiting) * smooth(TIMES.go + 0.6, TIMES.summer, t);
    return middle(t) + shift - (shift + more) * smooth(TIMES.winter - 0.7, TIMES.jump, t);
  };

  /* ---- the camera ---- */

  // The vehicle runs ahead a little when it sets off, then the camera catches up.
  const ahead = Math.max(3, Math.min(W * 0.1, (W - VEHICLE) / 2 - 15));
  // Uphill, all heads are farther back than the wheels. A phone has no room for that behind the wagon, but in front.
  const lean = upright ? clamp(W - ROOM - VEHICLE / 2 - 2 - seat, 0, 20) : 0;
  const dip = upright ? Math.round(H * 0.12) : 0;
  // (it climbs less than the wagon does, or the rear wheels would sink below the lower edge of the screen)
  const lift = Math.round(hill * 0.18);
  const cameraAt = (t) => {
    const place =
      rest +
      (seat - rest) * smooth(TIMES.go + 0.5, TIMES.summer + 0.6, t) +
      ahead * smooth(TIMES.go, TIMES.go + 0.7, t) * (1 - smooth(TIMES.go + 0.8, TIMES.summer + 0.5, t)) +
      lean * smooth(TIMES.winter, 8.6, t);
    // it doesn't notice that the wheels slip: that is what makes the wagon slide back on the screen
    const x = cruise(t) - lurch * smooth(TIMES.go, TIMES.go + 0.3, t) - 2 * slip * smooth(8.2, 9.2, t) - place;
    const down = dip * smooth(TIMES.go + 0.2, TIMES.summer, t);
    // (not before the wheels are in the air: the wagon would sink together with the ground)
    const up =
      lift * smooth(TIMES.winter - 0.1, TIMES.jump, t) + (dip + H * 1.1) * smooth(TIMES.jump, TIMES.jump + 0.85, t);
    // (and to the left of the station there is no world)
    return { x: t <= TIMES.go ? 0 : Math.max(0, x), y: up - down, dip: down };
  };

  return {
    upright,
    base,
    v,
    long,
    end: Math.ceil(at.lip + W * 0.75),
    dip,
    hill,
    at,
    brook,
    zone,
    part,
    height,
    slope,
    wayAt,
    cameraAt,
  };
}
