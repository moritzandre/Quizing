/* ====================================================================
   RIDE ALONG — the road itself, with everything that stands beside it
   --------------------------------------------------------------------
   Framework-free. The layer the wagon drives on. Where everything is gets
   decided once (`layAlong`); then the painter of any piece of the road paints
   whatever reaches into it, so the whole road never has to be in memory at
   once, and no tree is cut in two.

   A thing beside the road is {x, half, d, paint}: its middle, how far it
   reaches to both sides, how far its foot is below the wheels' row (negative
   = behind the road), and `paint(s, x, foot)`, which may be a generator if it
   takes long. What is further down is in front, unless `z` says otherwise.
   ==================================================================== */

import { layAutumn } from "./rideAutumn.js";
import { layYear, paintFlowers, paintGround } from "./rideGround.js";
import { laySpring } from "./rideSpring.js";
import { layStation, paintStation } from "./rideStation.js";
import { laySummer } from "./rideSummer.js";
import { DRESS } from "./rideTrees.js";
import { layWinter } from "./rideWinter.js";

/**
 * Everything on the road's layer.
 * @param {{W: number, H: number, u: number, night: boolean}} home
 * @param {object} road From `layRoad`.
 */
export function layAlong(home, road) {
  const year = layYear(road);
  const land = {
    road,
    year,
    /** The first and the last row that is painted (rows of the screen while everybody waits). */
    top: road.base - road.hill - 112,
    bottom: home.H + road.dip,
    /** The row the wheels stand on. */
    line: (x) => road.base - Math.round(road.height(x)),
    /**
     * What a tree wears at every place: `names` = its dress in each season. A season it has none for (null) leaves
     * the bough bare.
     */
    dressed: (names) => (x, y) => DRESS[names[year.name(x, y)]] || DRESS.bare,
  };
  land.station = layStation(home, road);
  land.spring = laySpring(home, land);
  land.summer = laySummer(home, land);
  land.autumn = layAutumn(home, land);
  land.winter = layWinter(home, land);
  const seasons = [land.spring, land.summer, land.autumn, land.winter];
  land.things = seasons.flatMap(({ things }) => things).sort((a, b) => (a.z ?? a.d) - (b.z ?? b.d));
  land.light = [...land.station.light, ...seasons.flatMap(({ light = [] }) => light)];
  return land;
}

/** Paint a piece of the road: whatever fits onto the sheet. */
export function* paintAlong(s, { night }, land) {
  const { road, year, station, line } = land;
  yield* paintGround(s, road, year);
  yield* paintFlowers(s, road, year);
  if (s.x0 < station.tower.x + 60) yield* paintStation(s, station, road, night);
  for (const thing of land.things) {
    if (thing.x + thing.half < s.x0 || thing.x - thing.half > s.x0 + s.w) continue;
    const steps = thing.paint(s, thing.x, line(thing.x) + thing.d);
    if (steps?.next) yield* steps;
    yield;
  }
}
