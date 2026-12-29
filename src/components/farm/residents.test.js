import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seeded } from "../scene/pixelTools.js";
import { M, oval, rect, sheet } from "./farmBrush.js";
import { be, cast, createBody, fly, go, interrupt, isMoving, stepBody } from "./residentBody.js";
import { firstVisit, poseMole } from "./residentGuests.js";
import { createPlaces, measureRow, openStretches } from "./residentPlaces.js";
import { createResidents } from "./residents.js";
import { SEASONS } from "./seasons.js";

// (an hour of life in the valley is played through here: that takes its time while the machine is busy with other things)
vi.setConfig({ testTimeout: 40_000 });

/* ---- chance, but always the same ---- */

const { random } = Math;
beforeEach(() => (Math.random = seeded(7)));
afterEach(() => (Math.random = random));

/* ---- a valley made of cardboard: the places as the painter reports them, and nothing to look at ---- */

const MARGIN = 16;
const thing = (name, x, y, wide, high, more) => {
  return { name, x, y, wide, high, picture: { width: wide, height: high }, ...more };
};

const TELEVISION = {
  ...{ W: 480, H: 270, k: 1, wide: true, yard: 230, top: 205 },
  walls: [
    [70, 160, 104, 71],
    [114, 130, 20, 32],
    [380, 150, 100, 82],
    [35, 192, 17, 44], // the trunk
  ],
  house: {
    steps: { x: 119, y: 232, w: 26 },
    door: { x: 125, y: 230, w: 14, h: 27 },
    ...{ roof: [[97, 161], [118, 163], [137, 162], [161, 160]], chimneys: [[117, 130]] }, // prettier-ignore
    sill: { x: 85, y: 220, w: 20 },
    sill2: { x: 147, y: 217, w: 15 },
  },
  barn: {
    door: { x: 421, y: 232, w: 32, h: 32 },
    ...{ perches: [[439, 146], [397, 162], [383, 171], [485, 131]], nests: [[438, 217], [446, 224], [429, 232]] }, // prettier-ignore
    ...{ hoist: [439, 172], bell: [462, 181] },
  },
  tree: { crown: { x: 46, y: 144, rx: 54, ry: 44 }, trunk: { x: 44, y: 236, w: 17, h: 44 }, perches: [[84, 175], [86, 154]] }, // prettier-ignore
  fence: { x: 186, y: 218, w: 184, high: 9 },
  gate: [229, 218],
  pasture: { x: 186, y: 215, w: 184, deep: 7 },
  pond: { x: 283, y: 226, rx: 43, ry: 9 },
  pickets: [[150, 241], [161, 241], [205, 241]], // prettier-ignore
  scarecrow: { x: 99, y: 263, high: 44, perches: [[88, 235], [110, 235], [99, 222]] }, // prettier-ignore
  parking: { x: 256, y: 246, w: 208, high: 74 },
  puddles: [{ x: 226, y: 258, rx: 18, ry: 3.6 }, { x: 370, y: 248, rx: 9, ry: 1.8 }], // prettier-ignore
  path: [[250, 280], [241, 250], [236, 230], [223, 208]], // prettier-ignore
  beds: [[10, 254, 68], [98, 254, 44], [402, 254, 102], [8, 267, 80], [110, 267, 82], [304, 267, 110], [426, 267, 78]], // prettier-ignore
  things: [
    thing("well", 356, 232, 28, 33),
    thing("bench", 157, 234, 22, 7),
    thing("rainbarrel", 197, 234, 14, 17),
    thing("bale", 412, 235, 25, 18),
    thing("hive", 20, 238, 19, 18),
    thing("hive", 36, 240, 19, 18),
    thing("pie", 95, 220, 12, 8, { spot: "sill" }),
    thing("watercan", 212, 264, 17, 10, { front: true }),
  ],
};

const PHONE = {
  ...{ W: 195, H: 422, k: 0.72, wide: false, yard: 369, top: 330 },
  walls: [
    [30, 318, 76, 51],
    [63, 296, 19, 23],
    [126, 310, 84, 60],
    [0, 341, 12, 32],
  ],
  house: {
    steps: { x: 68, y: 370, w: 19 },
    door: { x: 72, y: 369, w: 10, h: 20 },
    ...{ roof: [[51, 319], [66, 320], [80, 320], [97, 318]], chimneys: [[66, 296]] }, // prettier-ignore
    sill: { x: 43, y: 362, w: 14 },
    sill2: { x: 88, y: 359, w: 11 },
  },
  barn: {
    door: { x: 157, y: 370, w: 23, h: 23 },
    ...{ perches: [[171, 308], [140, 320], [130, 326], [204, 297]], nests: [[169, 359], [175, 364], [163, 370]] }, // prettier-ignore
    ...{ hoist: [171, 327], bell: [186, 333] },
  },
  tree: { crown: { x: 7, y: 307, rx: 39, ry: 32 }, trunk: { x: 6, y: 373, w: 12, h: 32 }, perches: [[35, 329], [36, 314]] }, // prettier-ignore
  pasture: { x: 129, y: 394, w: 79, deep: 7 },
  pond: { x: 0, y: 0, rx: 0, ry: 0 }, // there is no room for one
  parking: { x: 114, y: 404, w: 208, high: 74 },
  puddles: [{ x: 106, y: 403, rx: 13, ry: 2.6 }],
  path: [[109, 438], [103, 391], [100, 374], [90, 325]], // prettier-ignore
  beds: [[12, 410, 62], [162, 410, 55], [12, 420, 70], [145, 420, 72]], // prettier-ignore
  things: [thing("bale", 150, 367, 25, 18), thing("churn", 200, 369, 15, 18), thing("barrow", 129, 380, 30, 16)],
};

/** What else stands in the yard. */
const EXTRAS = {
  rain: [thing("umbrella", 382, 243, 27, 18)],
  snow: [thing("glasshouse", 375, 240, 52, 34), thing("sledge", 386, 246, 23, 11)],
  frost: [thing("glasshouse", 375, 240, 52, 34)],
};

/** @param {boolean} [parked] Is the hay wagon in the yard, as it is during a quiz? */
function cardboard(plan, season, night = false, parked = true) {
  const { W, H, walls, top, yard, pond, fence, beds, puddles, pickets, ...places } = plan;
  const w = W + MARGIN * 2;
  const white = season.time === "winter";
  const wet = season.air === "rain" ? puddles : [];
  const [floor, railing, hillside, farside] = Array.from({ length: 4 }, () => sheet(w, H + 6));
  rect(floor, 0, top, w, H + 6 - top, (white ? M.snow : M.grass) + 1);
  rect(floor, W / 2, yard, 14, H, M.path + 1);
  for (const { x, y, rx, ry } of [pond, ...wet]) if (rx) oval(floor, x, y, rx, ry, M.water + 1);
  for (const wall of walls) rect(floor, ...wall, M.plank + 1);
  for (const [x, y, wide] of beds) rect(floor, x, y - 5, wide, 9, M.soil + 1);
  if (fence) rect(railing, fence.x, fence.y - fence.high + 1, fence.w, 2, M.plank);
  for (const x of [0, W * 0.6]) {
    rect(hillside, x, top - 40, W * 0.4, 44, M.field1 + 1);
    rect(farside, x, top - 60, W * 0.4, 60, M.field2 + 1);
  }
  const things = [...plan.things, ...((plan.wide && EXTRAS[season.key]) || [])];
  const leaf = { width: 13, height: 19 };
  const stages = [3, 7, 11, 15, 19].map((height) => [{ height }]);
  const slats = pickets && { width: pickets.at(-1)[0] - pickets[0][0] + 8, height: 12 };
  return {
    ...places,
    ...{ W, H, w, yard, pond, fence, night, season, white, floor, railing, hillside, farside, things, pickets, parked },
    margin: MARGIN,
    discAt: [W * 0.17, H * 0.2],
    puddles: wet,
    crates: [0, 1].map((i) => {
      const [x, y] = plan.wide ? [253 + i * 28, 264 - i * 2] : [111 + i * 21, 413 - i * 4];
      return { x, y, picture: { width: 17, height: 11 } };
    }),
    fog: season.key === "mist",
    meadowTop: Array(w).fill(top),
    slopes: [Array(w).fill(top - 40), Array(w).fill(top - 40)],
    beds: beds.map(([x, y, wide]) => ({ x, y, w: wide })),
    front: [
      ...beds.flatMap(([x, y, wide]) =>
        Array.from({ length: Math.floor(wide / 11) }, (_, i) => {
          const place = { x: x + 6 + i * 11, y, left: x + i * 11, top: y - leaf.height + 1 };
          return { ...place, crop: "leek", stages, stage: 2 + (i % 3), sway: [leaf, leaf, leaf] };
        }),
      ),
      ...things.filter((t) => t.front).map(({ x, y, high, picture }) => ({ x, y, top: y - high, picture })),
      ...(slats ? [{ x: (pickets[0][0] + pickets.at(-1)[0]) / 2, y: 253, top: 241, picture: slats }] : []),
    ],
    lamps: night
      ? [
          { x: plan.house.door.x, y: yard - 10, r: 40, power: 0.9 },
          { x: plan.barn.door.x, y: yard, r: 60, flat: 0.3, power: 0.6 },
        ]
      : [],
  };
}

const nameOf = (plan, season, night) => `${plan === PHONE ? "phone" : "tv"}, ${season.key}${night ? " by night" : ""}`;
const VALLEYS = [TELEVISION, PHONE].flatMap((plan) =>
  SEASONS.flatMap((season) => [false, true].map((night) => [nameOf(plan, season, night), plan, season, night])),
);
/** A gust that has been under way for so many seconds: how hard it blows at a place on the screen. */
const gustAfter = (t) => (x) => {
  const since = t - x / 340;
  return since < 0 ? 1.5 * Math.exp(2.6 * since) : 1.5 * Math.exp(-2.3 * since) * Math.cos(5.6 * since);
};
const [blossom, sunflower, , snow] = SEASONS;

/* ---- somebody watches them, and writes down whatever can't be right ---- */

const DT = 1 / 30;
/** These can stay in one place in the air. */
const HOVERING = ["bee", "butterfly", "bat", "mole", "frog"];

/** The hay wagon, with as many on it as there usually are. */
const WAGON = { length: 184 };

function observe(plan, season, night, parked) {
  const wagon = { ...WAGON };
  const residents = createResidents(wagon);
  residents.settle(cardboard(plan, season, night, parked));
  const seen = new Map();
  const wrong = new Map(); // what, and where it was noticed first
  let [steps, moving] = [0, 0];

  const look = (me, { places, v, mother, night: isNight }) => {
    const note = (what) => {
      const key = `${me.kind} ${what}`;
      if (!wrong.has(key)) wrong.set(key, `${key} at ${Math.round(me.x)}:${Math.round(me.y)}`);
    };
    const was = seen.get(me) || { off: 0, hung: 0, same: 0 };
    const isSeen = !me.away && me.alpha > 0;
    const y = me.y - me.lift;
    if (!Number.isFinite(me.x + y + me.alpha + me.i)) note("is nowhere");
    // (a gust carries off a butterfly almost as fast as it is itself)
    const most = me.layer === "air" ? 14 : 12;
    if (isSeen && was.isSeen && Math.hypot(me.x - was.x, y - was.y) > most) note("jumps");

    const inside = me.x > MARGIN && me.x < MARGIN + v.W && me.y < v.H - 1; // (they come in from below as well)
    // (a doorstep or the ground under the hay wagon will do for whoever lives there, and for her chicks)
    const [hx, hy] = (me.kind === "chick" ? mother : me).home || [0, 0];
    const isHome = Math.abs(me.x - hx) + Math.abs(me.y - hy) < (me.kind === "chick" ? 28 : 14);
    const walks = isSeen && me.alpha === 1 && me.layer === "yard" && !me.perch && !me.wet && !me.act?.to;
    const isWading = me.kind === "duck" && (v.white || me.story);
    const lost = walks && inside && !isHome && !isWading && !["mole", "mouse"].includes(me.kind);
    // (whoever runs after somebody else cuts the corners)
    const near = me.kind === "chick" ? [[0, 0], [-6, 0], [6, 0], [0, -3], [0, 3]] : [[0, 0]]; // prettier-ignore
    const isGround = near.some(([dx, dy]) => places.fits(me.x + dx, me.y + dy, 1));
    const off = lost && !isGround ? was.off + DT : 0;
    if (off > 0.4) note("stands where there is no ground");

    const hangs = isSeen && me.layer === "air" && !me.perch && !me.act?.to && !HOVERING.includes(me.kind);
    const hung = hangs ? was.hung + DT : 0;
    if (hung > 0.3) note("hangs in the air");

    const picture = `${me.pose} ${me.i} ${me.dir} ${me.x} ${me.y}`;
    const same = isSeen && was.picture === picture ? was.same + DT : 0;
    if (same > (isNight ? 60 : 30)) note("has turned to stone");
    if (isSeen && isMoving(me) && !me.tiny) moving++;
    seen.set(me, { x: me.x, y, isSeen, off, hung, picture, same });
  };

  return {
    residents,
    wagon,
    /** So many seconds go by, with a gust from their beginning on if there is one. */
    live(secs, isGusty) {
      for (let t = 0; t < secs; t += DT) {
        residents.step(DT, { gust: isGusty && t < 3 ? gustAfter(t) : null });
        const w = residents.world();
        for (const me of w.everybody) look(me, w);
        steps++;
      }
      return residents.world();
    },
    wrong: () => [...wrong.values()],
    /** How many were on their way at the same time, on average. */
    moving: () => moving / steps,
  };
}

/* ---- the tests ---- */

describe("free stretches", () => {
  it("are what the things leave open, the longest first", () => {
    const taken = [[60, 95], [10, 30], [25, 40]]; // prettier-ignore
    expect(openStretches(0, 100, taken, 10)).toEqual([
      [40, 60],
      [0, 10],
    ]);
    expect(openStretches(0, 50, [[40, 80]], 5)).toEqual([[0, 40]]);
    expect(openStretches(0, 50, [[-5, 80]], 5)).toEqual([]);
  });

  it("know for every pixel how far it is to the next thing, and don't mind a pebble", () => {
    const measure = (row) => [...measureRow((x) => row[x] === ".", row.length)].join("");
    expect(measure(".....")).toBe("12321");
    expect(measure("...####...")).toBe("1210000121");
    expect(measure("....##....")).toBe("1234554321");
  });
});

describe("the places of a valley", () => {
  const places = createPlaces(cardboard(TELEVISION, blossom, false, false));

  it("have ground on the meadow, but not in a wall, in a thing, behind the fence or in a bed", () => {
    expect(places.fits(255, 252, 8)).toBe(true);
    expect(places.fits(150, 225, 1)).toBe(false);
    expect(places.fits(412, 234, 1)).toBe(false);
    expect(places.fits(215, 214, 1)).toBe(false);
    expect(places.fits(150, 266, 1)).toBe(false);
    expect(places.swims(283, 226, 8)).toBe(true);
  });

  it("keep free of feet where the hay wagon will stop, and know what it hides", () => {
    expect(places.fits(255, 245, 1)).toBe(false);
    expect(places.hidden(283, 226, 5, 13)).toBe(0);
    const parked = createPlaces(cardboard(TELEVISION, blossom), WAGON);
    expect(parked.hidden(283, 226, 5, 13)).toBe(1);
  });

  it("have a meadow behind the fence, and one under the tree that the hay wagon doesn't hide", () => {
    const { pasture, grove } = places.meadows;
    expect(pasture.room).toBeGreaterThan(5);
    expect(grove.room).toBeGreaterThan(1);
    // on both sides of the trunk
    expect(places.shows(grove, 28, -1, 8)).toBe(true);
    expect(places.shows(grove, 58, 1, 8)).toBe(true);
    expect(places.shows(grove, 43, 1, 8)).toBe(false);
    const parked = createPlaces(cardboard(TELEVISION, blossom), WAGON).meadows;
    expect(parked.pasture.room).toBeLessThan(pasture.room / 3);
    expect(parked.grove).toEqual(grove);
  });

  it("know how long the hay wagon is with everybody who is on it", () => {
    const wagon = { ...WAGON };
    const parked = createPlaces(cardboard(TELEVISION, blossom), wagon);
    expect(parked.isBehindWagon(200, 230)).toBe(true);
    expect(parked.isBehindWagon(140, 230)).toBe(false);
    wagon.length = 240;
    expect(parked.isUpToDate()).toBe(false);
    parked.lookAgain();
    expect(parked.isUpToDate()).toBe(true);
    expect(parked.isBehindWagon(140, 230)).toBe(true);
  });

  it("know a way around whatever is between here and there", () => {
    const way = places.way(300, 252, 470, 240, 6);
    let [x, y] = [300, 252];
    for (const [toX, toY] of way) {
      for (let f = 0; f <= 1; f += 0.01)
        expect(places.fits(x + (toX - x) * f, y + (toY - y) * f, 4), `${x}:${y} to ${toX}:${toY}`).toBe(true);
      [x, y] = [toX, toY];
    }
    expect([x, y]).toEqual([470, 240]);
    expect(places.way(255, 252, 150, 225, 6)).toBe(null);
    // and not right through a crate, however narrow it is
    const [crate] = cardboard(TELEVISION, blossom).crates;
    const around = places.way(crate.x, crate.y - 4, crate.x, crate.y + 4, 3);
    expect(around === null || around.length > 1).toBe(true);
  });

  it("have an edge for whoever can get up there", () => {
    const on = new Set(places.perches.map((p) => p.on));
    for (const name of ["roof", "barn", "tree", "sill2", "fence", "pickets", "arm", "hat", "bench", "bale"])
      expect(on, name).toContain(name);
    for (const { x, to, at } of places.perches)
      for (const col of [x, (x + to) / 2, to]) expect(Number.isFinite(at(col))).toBe(true);
  });

  it("leave the chimney alone, and take the ridge as high as it is", () => {
    for (const [plan, chimney, top] of [
      [TELEVISION, [114, 134], 160],
      [PHONE, [63, 82], 318],
    ]) {
      const ridge = createPlaces(cardboard(plan, blossom)).perches.find((p) => p.on === "roof");
      expect(ridge.x).toBeGreaterThan(chimney[1]);
      expect(ridge.to - ridge.x).toBeGreaterThan(9);
      expect(ridge.at(ridge.x)).toBe(top + 1);
      expect(ridge.at(ridge.to)).toBe(top + 1);
    }
  });
});

describe("somebody", () => {
  const hen = (...acts) => {
    const me = createBody("hen", { x: 50, y: 100 });
    cast(me, acts.values());
    return me;
  };
  const live = (me, secs) => {
    for (let t = 0; t < secs - DT / 2; t += DT) stepBody(me, DT);
    return me;
  };

  it("does one thing after the other", () => {
    const me = hen(be("peck", 1, 4), be("sit", 1));
    expect(live(me, 0.5).pose).toBe("peck");
    expect(live(me, 1).pose).toBe("sit");
  });

  it("gets exactly to where it wants to go, and uphill it takes longer", () => {
    const me = hen(go([[72, 100]], "walk")); // 11 pixels a second
    expect(live(me, 1).x).toBeCloseTo(61, 0);
    expect(live(me, 1.2)).toMatchObject({ x: 72, y: 100, dir: 1, pose: "walk" });
    const climber = hen(go([[50, 89]], "walk"));
    expect(live(climber, 1).y).toBeCloseTo(94.5, 0);
    expect(live(climber, 1.2).y).toBe(89);
  });

  it("goes on with that after something has come in between", () => {
    const me = hen(go([[72, 100]], "walk"));
    live(me, 1);
    interrupt(me, 0.2, be("look", 1));
    expect(live(me, 0.7).pose).toBe("look");
    const { x } = me;
    expect(live(me, 0.3).x).toBe(x);
    expect(live(me, 1.8)).toMatchObject({ x: 72, pose: "walk", aside: null });
  });

  it("doesn't stop in mid-air", () => {
    const me = hen(fly(90, 80, 1), be("stand", 1));
    live(me, 0.5);
    interrupt(me, 0, be("look", 1));
    expect(live(me, 0.3).pose).toBe("fly");
    expect(live(me, 0.5)).toMatchObject({ x: 90, y: 80, pose: "look" });
  });

  it("comes down again after every hop", () => {
    const me = hen(be("flap", 0.6, 10, { hop: 46 }));
    expect(live(me, 0.2).lift).toBeGreaterThan(1);
    expect(live(me, 1).lift).toBe(0);
  });

  it("can't be called away while somebody has got hold of it", () => {
    const me = hen(be("stand", 5));
    me.held = true;
    interrupt(me, 0, be("look", 1));
    expect(live(me, 0.5).pose).toBe("stand");
  });
});

describe("life in the valley", () => {
  it.each(VALLEYS)("goes on for a minute and a half without anybody getting lost: %s", (_, plan, season, night) => {
    for (const parked of [true, false]) {
      const { live, wrong, moving } = observe(plan, season, night, parked);
      live(parked ? 90 : 45);
      expect(wrong()).toEqual([]);
      // people are reading in front of this
      expect(moving()).toBeLessThan(night ? 0.6 : 1.8);
    }
  });

  it("has a dog, a cat, hens by day, and at night an owl", () => {
    for (const plan of [TELEVISION, PHONE]) {
      const day = observe(plan, blossom).live(1);
      expect(day.dog && day.hens.length && day.rooster).toBeTruthy();
      expect(day.ducks).toHaveLength(plan.wide ? 2 : 0); // no pond, no ducks
      expect(day.owl).toBeUndefined();
      const night = observe(plan, blossom, true).live(1);
      expect(night.dog && night.owl && night.rooster.perch.on).toBe("nest");
    }
    expect(observe(TELEVISION, blossom).live(1).cat).toBeTruthy();
  });

  it("is to be seen on this side of the hay wagon as well", () => {
    for (const season of SEASONS) {
      const { everybody, places, ducks, pool, night } = observe(TELEVISION, season).live(0);
      const seen = everybody.filter((me) => me.layer === "yard" && !me.perch && !me.guest);
      const kinds = new Set(
        seen.filter((me) => places.hidden(me.x, me.y, me.half, me.high) < 0.4).map((me) => me.kind),
      );
      expect(night).toBe(false);
      expect(kinds, season.key).toContain("duck");
      expect(
        ["cow", "sheep", "sheepInFleece"].filter((kind) => kinds.has(kind)),
        season.key,
      ).toHaveLength(1);
      // in the rain a puddle will do
      expect(!!pool).toBe(season.air === "rain");
      expect(ducks.some((duck) => duck.wet)).toBe(season.air === "rain");
    }
    const { lawn, ducks } = observe(TELEVISION, blossom, false, false).live(0);
    expect(lawn).toBe(null);
    expect(ducks.every((duck) => duck.wet)).toBe(true);
  });

  it("always has somebody on the meadow behind the houses, also while the hay wagon is in front of it", () => {
    for (const season of SEASONS)
      for (const night of [false, true]) {
        const { live } = observe(TELEVISION, season, night);
        let empty = 0;
        for (let secs = 0; secs < 90; secs++) {
          const w = live(1);
          const herd = w.everybody.filter((me) => me.layer === "back");
          if (!herd.some((me) => w.isInSight(me))) empty++;
        }
        // (while one of them goes and the next one comes there may be nobody)
        expect(empty, nameOf(TELEVISION, season, night)).toBeLessThan(30);
      }
  });

  it("lets them take turns there", () => {
    const { live } = observe(TELEVISION, blossom);
    const seen = new Set();
    for (let secs = 0; secs < 400; secs++) {
      const w = live(1);
      for (const me of w.everybody) if (me.layer === "back" && w.isInSight(me)) seen.add(me.member);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("has a pig that doesn't lie down in front of the dog, however little room is left", () => {
    let lying = 0;
    for (let from = 150; from < 330; from += 10) {
      // hedges on both sides: all the ground there is lies around the door
      const walls = [...TELEVISION.walls, [0, 236, 112, 40], [from, 212, 512 - from, 64]];
      const { dog, pig } = observe({ ...TELEVISION, walls }, sunflower).live(0);
      if (!pig || pig.away) continue; // it would rather stay at home
      lying++;
      expect(Math.hypot(dog.home[0] - pig.home[0], dog.home[1] - pig.home[1])).toBeGreaterThan(20);
    }
    expect(lying).toBeGreaterThan(5);
  });

  it("isn't the same picture in every season", () => {
    const at = ({ lawn, haunt }) => [lawn.x, haunt.x];
    const [one, other] = [blossom, sunflower].map((season) => at(observe(TELEVISION, season).live(0)));
    for (const i of [0, 1]) expect(Math.abs(one[i] - other[i])).toBeGreaterThan(60);
  });

  it("finds another place for the cat when so many have climbed up that the hay wagon hides it", () => {
    // (it would have liked to be on the bench)
    const { live, wagon, wrong } = observe(TELEVISION, SEASONS[2]);
    const before = live(3).cat;
    expect(before.perch.on).toBe("bench");
    wagon.length = 230;
    const w = live(5);
    expect(w.cat).not.toBe(before);
    expect(w.isInView(w.cat) && w.cat.alpha === 1).toBe(true);
    expect(wrong()).toEqual([]);
  });

  it("brings ducks back into the pond, whatever has come in between", () => {
    const { live, residents, wrong } = observe(TELEVISION, blossom, false, false);
    const w = live(3);
    for (let tries = 0; tries < 20 && !residents.teller().tell("outing"); tries++) live(1);
    for (let secs = 0; secs < 40 && w.ducks[0].wet; secs++) live(1);
    expect(w.ducks[0].wet).toBe(false);
    residents.react("fanfare");
    live(40);
    expect(w.ducks.every((duck) => duck.wet && w.places.swims(duck.x, duck.y, 3))).toBe(true);
    expect(wrong()).toEqual([]);
  });

  it("isn't there as long as nobody can see the valley, and looks up when it comes into sight", () => {
    const residents = createResidents(WAGON);
    residents.settle({ ...cardboard(TELEVISION, blossom, false, false), awaited: true });
    const w = residents.world();
    residents.step(DT, undefined, false);
    expect(w.t).toBe(0);
    for (let t = 0; t < 0.6; t += DT) residents.step(DT);
    const looking = w.everybody.filter((me) => !me.guest && me.aside);
    expect(looking.length).toBeGreaterThan(6);
    expect(looking.every((me) => me.dir === -1)).toBe(true);
  });

  it("has a mole that keeps out of a bed as long as the scores are in front of it", () => {
    const layers = (low) => {
      const residents = createResidents(WAGON, () => ({ low }));
      residents.settle(cardboard(TELEVISION, blossom));
      const w = residents.world();
      return new Set(Array.from({ length: 60 }, () => (poseMole(w, w.mole), w.mole.layer)));
    };
    expect([...layers(0)].sort()).toEqual(["air", "yard"]); // in front of everything, and in the yard
    expect([...layers(12)]).toEqual(["yard"]);
  });

  it("has its flock beside the list of quizzes between two games, and in the way of the hay wagon before the first round", () => {
    const flockOf = (more) => {
      const residents = createResidents(WAGON);
      residents.settle({ ...cardboard(TELEVISION, blossom, false, false), ...more });
      const { hens, left, v } = residents.world();
      return hens.map((hen) => (hen.x - left) / v.W);
    };
    expect(Math.min(...flockOf())).toBeGreaterThan(0.72);
    expect(Math.max(...flockOf({ awaited: true }))).toBeLessThan(0.6);
  });

  it("is full of stories, and every one of them comes to an end", () => {
    const told = new Set();
    let names = [];
    // (while the hay wagon hides the pond, nobody comes out of it)
    for (const [season, night, parked] of [
      [blossom, false, false],
      [blossom, true, true],
      [sunflower, false, true],
      [snow, false, true],
    ]) {
      const { live, residents, wrong } = observe(TELEVISION, season, night, parked);
      const w = live(night ? 21 : 72); // the dog leaves the hens alone for a while, and the owl sits still at first
      ({ names } = residents.teller());
      for (const name of names) {
        if (told.has(name)) continue;
        for (let tries = 0; tries < 9 && !told.has(name); tries++) {
          residents.teller().stop();
          live(3);
          if (!residents.teller().tell(name)) continue;
          for (let secs = 0; secs < 75 && w.telling === name; secs++) live(1);
          expect(w.telling, `the end of "${name}"`).not.toBe(name);
          told.add(name);
        }
      }
      expect(wrong()).toEqual([]);
    }
    expect([...told].sort()).toEqual([...names].sort());
  });

  it("goes on telling when there is only one story left", () => {
    const { live, residents } = observe(TELEVISION, sunflower);
    const w = live(2);
    for (const me of w.everybody) me.away = me !== w.pig;
    const told = [];
    for (let secs = 0; secs < 240; secs++) {
      const was = w.telling;
      live(1);
      if (w.telling && w.telling !== was) told.push(w.telling);
    }
    expect(told.length).toBeGreaterThan(2);
    expect(new Set(told)).toEqual(new Set(["snout"]));
    expect(residents.teller().names).toContain("snout");
  });

  it("doesn't fall silent when nothing comes of all the others", () => {
    const { live } = observe(TELEVISION, sunflower);
    const w = live(2);
    w.cat.away = true;
    Object.assign(w, { around: () => null, ashore: () => null, sights: () => [], way: () => null });
    let told = 0;
    for (let secs = 0; secs < 240; secs++) {
      const was = w.telling;
      if (live(1).telling === "nose" && was !== "nose") told++;
    }
    expect(told).toBeGreaterThan(2);
  });

  it("has a frog that doesn't sit down in anybody's lap", () => {
    const { live, residents } = observe(TELEVISION, blossom, true, false);
    const w = live(3);
    let sat = 0;
    for (let tries = 0; tries < 60; tries++) {
      residents.teller().stop();
      live(0.5);
      if (!residents.teller().tell("frog")) continue;
      live(0.1);
      const frog = w.everybody.find((me) => me.kind === "frog" && !me.over);
      const [x, y] = frog.act.to;
      for (const duck of w.ducks) expect(Math.hypot((duck.x - x) / 15, (duck.y - y) / 13)).toBeGreaterThan(1);
      frog.over = true;
      sat++;
    }
    expect(sat).toBeGreaterThan(20);
  });

  it("has a worm that is never where the hen looks for it, and is gone as soon as she is called away", () => {
    const { live, residents, wrong } = observe(TELEVISION, sunflower);
    const w = live(4);
    const begin = () => {
      for (let tries = 0; tries < 30 && !residents.teller().tell("worm"); tries++) {
        residents.teller().stop();
        live(1);
      }
      const isOut = (me) => me.kind === "worm" && !me.over;
      return [w.everybody.find(isOut), w.hens.find((hen) => hen.story)];
    };
    const [worm, hen] = begin();
    // (the others leave the two holes alone: she is going to sit down on one of them)
    const others = w.hens.filter((me) => me !== hen);
    for (const [x, y] of [worm.bound, hen.bound]) {
      expect(others.filter((me) => Math.abs(me.x - x) < 9 && Math.abs(me.y - y) < 4)).toEqual([]);
      expect(w.taken(others[0], x, y)).toBe(true);
    }
    const holes = new Set();
    let caught = 0;
    for (let t = 0; t < 40 && !worm.over; t += DT) {
      live(DT / 2);
      if (worm.away || worm.lift < -3) continue;
      holes.add(worm.x);
      if (hen.pose === "peck") caught++;
    }
    expect(holes.size).toBe(2);
    expect(caught).toBeLessThan(6); // it is as quick as a flash
    expect(worm.over && !w.everybody.includes(worm)).toBe(true);

    const [other, busy] = begin();
    for (let t = 0; t < 20 && other.away; t += DT) live(DT / 2);
    expect(other).toMatchObject({ away: false, alpha: 1 });
    cast(busy, [be("look", 9)].values());
    live(0.5);
    expect(w.everybody).not.toContain(other);
    expect(wrong()).toEqual([]);
  });

  it("has nobody standing in somebody else, neither on the meadow nor on the ice", () => {
    /** Two of them who both stand still, and yet one can't see both. */
    const tooClose = ({ everybody }) => {
      const still = everybody.filter(
        (me) =>
          me.layer === "yard" && !me.perch && !me.away && !isMoving(me) && ["hen", "duck", "frog"].includes(me.kind),
      );
      return still.flatMap((a, i) =>
        still
          .slice(i + 1)
          .filter((b) => Math.abs(a.x - b.x) < 10 && Math.abs(a.y - b.y) < 6)
          .map((b) => `${a.kind} and ${b.kind}`),
      );
    };
    for (const season of [snow, sunflower]) {
      const { live, residents } = observe(TELEVISION, season);
      const w = live(3);
      const since = {}; // how long they have been like that
      for (let i = 0; i < 1600; i++) {
        if (!w.telling) residents.teller().tell("parade");
        live(0.25);
        const now = tooClose(w);
        for (const pair of Object.keys(since)) if (!now.includes(pair)) delete since[pair];
        for (const pair of now) since[pair] = (since[pair] || 0) + 0.25;
        // (whoever has run into somebody gets out of the way)
        for (const [pair, secs] of Object.entries(since)) expect(secs, `${pair}, ${season.key}`).toBeLessThan(5);
      }
    }
  });

  it("stands still for a picture, and goes on afterwards as if nothing had been the matter", () => {
    const props = new Set();
    for (const season of SEASONS)
      for (const night of [false, true]) {
        const { live, residents } = observe(TELEVISION, season, night);
        const before = live(12).everybody.map(({ x, y, pose, i, alpha }) => ({ x, y, pose, i, alpha }));
        const undo = residents.pose();
        const { dog, mole } = residents.world();
        expect(dog.pose).toBe(night ? "sleep" : "lie");
        if (mole.alpha) props.add(mole.prop?.name ?? mole.pose);
        undo();
        expect(residents.world().everybody.map(({ x, y, pose, i, alpha }) => ({ x, y, pose, i, alpha }))).toEqual(
          before,
        );
      }
    // he has something else in every season
    expect(props.size).toBeGreaterThan(4);
  });

  it("has nobody behind the crates of the harvest in that picture either", () => {
    for (const plan of [TELEVISION, PHONE])
      for (const season of SEASONS) {
        const { live, residents } = observe(plan, season);
        const { v, everybody, places } = live(3);
        v.garden = { harvest: 1 };
        residents.pose();
        const onFoot = everybody.filter((me) => me.layer === "yard" && !me.perch && !me.wet && !me.guest);
        // (in the rain some hens stand under the hay wagon, where one sees them between its wheels)
        const buried = onFoot.filter(
          (me) => !me.sheltered && me.kind !== "chick" && places.hidden(me.x, me.y, me.half, me.high) > 0.3,
        );
        expect(buried.map((me) => me.kind)).toEqual([]);
      }
  });
});

describe("what happens in the game", () => {
  /** What some of them do in the next seconds. */
  const posesOf = (live, secs, ...bodies) => {
    const seen = bodies.map(() => new Set());
    for (let t = 0; t < secs; t += DT) {
      live(DT / 2);
      for (const [i, me] of bodies.entries()) seen[i].add(me.pose);
    }
    return seen;
  };

  it("makes the rooster crow and the dog bark when somebody presses the buzzer", () => {
    const { live, residents } = observe(TELEVISION, blossom);
    const { rooster, dog, everybody } = live(4);
    residents.react("buzz");
    residents.react("first");
    const [crowing, barking] = posesOf(live, 1.2, rooster, dog);
    expect(crowing).toContain("crow");
    expect(barking).toContain("bark");
    live(5);
    expect(everybody.filter((me) => me.aside).map((me) => me.kind)).toEqual([]);
  });

  it("startles a flock out of the tree at the buzzer, but not again and again, and at night only the owl", () => {
    const { live, residents, wrong } = observe(TELEVISION, sunflower);
    const w = live(4);
    const flock = () => w.everybody.filter((me) => me.kind === "sparrow" && !w.sparrows.includes(me));
    residents.react("buzz");
    live(0.7);
    expect(flock().filter((me) => me.alpha === 1).length).toBeGreaterThan(8);
    live(3);
    expect(flock()).toEqual([]);
    residents.react("buzz");
    expect(flock()).toEqual([]);
    live(12);
    residents.react("buzz");
    expect(flock().length).toBeGreaterThan(8);
    // not even a gust brings them back
    live(6, true);
    expect(flock()).toEqual([]);
    expect(wrong()).toEqual([]);

    const night = observe(TELEVISION, sunflower, true);
    const { owl, everybody } = night.live(21);
    let isUp = false;
    for (let tries = 0; tries < 24 && !isUp; tries++) {
      if (tries % 4 === 0) night.residents.react("buzz");
      night.live(1);
      isUp = owl.layer === "air";
    }
    expect(isUp).toBe(true);
    expect(everybody.some((me) => me.kind === "sparrow")).toBe(false);
  });

  it("calls the crow away when an answer was wrong: it is needed in front of the game", () => {
    const { live, residents } = observe(TELEVISION, sunflower);
    const w = live(1);
    for (let secs = 0; secs < 300 && !w.crow.perch; secs++) live(1);
    expect(w.crow).toMatchObject({ away: false, alpha: 1 });
    residents.react("wrong");
    live(1.5);
    expect(w.crow.away).toBe(true);
  });

  it("lets everybody dance when somebody has won, and then it is calm again", () => {
    const { live, residents, wrong } = observe(TELEVISION, sunflower);
    live(3);
    residents.react("win");
    const { everybody } = live(3);
    const dancing = everybody.filter((me) => !me.guest && me.aside);
    expect(dancing.length).toBeGreaterThan(6);
    live(12);
    expect(everybody.filter((me) => me.aside)).toEqual([]);
    expect(wrong()).toEqual([]);
  });

  it.each(["fanfare", "win"])("brings nobody behind the crates of the harvest, and nobody stays there: %s", (kind) => {
    for (const season of SEASONS) {
      const { live, residents, wrong } = observe(TELEVISION, season);
      live(6);
      residents.react(kind);
      const { everybody, places } = live(6);
      const hidden = () => {
        const isOnFoot = (me) => me.layer === "yard" && !me.perch && !me.guest && !me.tiny && !me.act?.way;
        const isUnseen = (me) => isOnFoot(me) && !me.sheltered && places.hidden(me.x, me.y, me.half, me.high) > 0.4;
        return everybody.filter(isUnseen).map((me) => `${me.kind} in ${season.key}`);
      };
      // (whoever hasn't found any room at first moves over a little later)
      for (let secs = 0; secs < 6 && hidden().length; secs++) live(1);
      expect(hidden()).toEqual([]);
      live(20);
      expect(wrong()).toEqual([]);
    }
  });

  it("finds a gap for whoever a crate has come down in front of, however crowded the yard is", () => {
    const w = observe(TELEVISION, SEASONS[2]).live(2);
    const { places, v } = w;
    const [duck] = w.ducks;
    const hens = [];
    for (let x = 28; x < 500; x += 24)
      for (let y = 238; y < 270; y += 9) hens.push(createBody("hen", { x, y, layer: "yard" }));
    w.everybody = [duck, ...hens];
    places.lookAgain(true);
    Object.assign(duck, { x: v.crates[0].x, y: v.crates[0].y - 4 });
    expect(places.hidden(duck.x, duck.y, duck.half, duck.high)).toBeGreaterThan(0.4);
    const [x, y] = w.wayOut(duck).at(-1);
    expect(places.hidden(x, y, duck.half, duck.high)).toBeLessThan(0.3);
    expect(w.taken(duck, x, y, 1)).toBe(false);
  });

  it("has a lantern at the harvest by night, and whoever stands beside it stands in its light", () => {
    const { live } = observe(TELEVISION, sunflower, true);
    const { v, places, pig } = live(2);
    const [x, y] = [Math.round(pig.x) - 14, Math.round(pig.y)];
    const picture = { width: 9, height: 14 };
    v.crateLantern = { x, y, picture, heap: [], lamps: [...v.lamps, { x, y, r: 60, power: 0.9 }] };
    const before = pig.glow;
    v.garden = { harvest: 1 };
    live(0.1);
    expect(pig.glow).toBeGreaterThan(before + 0.2);
    expect(places.hidden(x, y - 2, 4, 10)).toBeGreaterThan(0.5); // and it hides whoever stands behind it
    v.garden = { harvest: 0 };
    live(0.1);
    expect(pig.glow).toBeCloseTo(before);
  });

  it("lets those who were there stay where they are when a gust brings another season", () => {
    const { live, residents, wrong } = observe(TELEVISION, blossom);
    const before = live(8);
    residents.react("warp", { n: 3 });
    const dog = { ...before.dog };
    residents.settle(cardboard(TELEVISION, snow), true);
    const w = live(DT / 2);
    expect(w).not.toBe(before);
    expect(Math.hypot(w.dog.x - dog.x, w.dog.y - dog.y)).toBeLessThan(5);
    expect(w.mother).toBeUndefined(); // no chicks in the snow
    live(15);
    expect(w.everybody.filter((me) => me.away && !me.guest)).toEqual([]);
    expect(wrong()).toEqual([]);
  });

  it("leaves nobody where somebody else is at home in the next season: the ducks fly over", () => {
    let flights = 0;
    for (const night of [false, true]) {
      const { live, residents, wrong } = observe(TELEVISION, SEASONS.at(-1), night);
      live(6);
      for (const [n, season] of SEASONS.entries()) {
        residents.react("warp", { n });
        residents.settle(cardboard(TELEVISION, season, night), true);
        const { everybody, ducks } = live(3, true);
        const there = ducks.filter((duck) => !duck.away);
        for (let t = 0; t < 12; t += 0.5) {
          live(0.5);
          flights += there.filter((duck) => duck.layer === "air").length;
        }
        for (const duck of ducks) {
          expect(duck.layer).toBe("yard");
          expect(Math.abs(duck.x - duck.home[0])).toBeLessThan(90);
        }
        const standing = everybody.filter((me) => me.layer !== "air" && !me.perch && !me.tiny && !isMoving(me));
        for (const [i, a] of standing.entries())
          for (const b of standing.slice(i + 1)) {
            const isClose = Math.abs(a.x - b.x) < (a.half + b.half) * 0.6 && Math.abs(a.y - b.y) < 5;
            expect(a.layer === b.layer && isClose, `${a.kind} and ${b.kind}, ${season.key}`).toBe(false);
          }
      }
      expect(wrong()).toEqual([]);
    }
    expect(flights).toBeGreaterThan(10);
  });

  it("lets the gust get to one after the other, and carries away whatever is light", () => {
    const { live, residents, wrong } = observe(TELEVISION, blossom);
    const w = live(6);
    const sparrows = w.sparrows.filter((me) => me.x > w.left && me.x < w.right);
    live(2.2, true);
    const blown = w.everybody.filter((me) => !me.guest && me.blown > 0).sort((a, b) => a.blown - b.blown);
    expect(blown.length).toBeGreaterThan(6);
    expect(blown[0].x).toBeLessThan(blown.at(-1).x - 200);
    expect(sparrows.every((me) => me.layer === "air")).toBe(true);
    live(20);
    expect(wrong()).toEqual([]);
    expect(residents.world().everybody.filter((me) => me.aside)).toEqual([]);
  });

  it("pushes nobody onto somebody else with a gust", () => {
    const { live } = observe(TELEVISION, sunflower);
    const w = live(1);
    const { pig, ducks } = w;
    const [duck, alone] = ducks;
    for (const me of ducks) cast(me, [be("stand", 9)].values());
    [duck.x, duck.y] = [pig.x - 16, pig.y + 1];
    w.everybody = [pig, duck, alone];
    const from = alone.x;
    live(4, true);
    expect(alone.x - from).toBeGreaterThan(8); // that is how far it would have got
    expect(duck.x).toBeLessThan(pig.x - 10);
  });

  it("keeps a place free for whoever is about to come down there", () => {
    const { live } = observe(TELEVISION, sunflower);
    const w = live(1);
    const [duck, other] = w.ducks;
    const goal = [duck.x, duck.y];
    [duck.x, duck.y, duck.layer] = [other.x + 90, other.y - 40, "air"];
    cast(duck, [fly(...goal, 3)].values(), true, goal);
    live(0.5);
    expect(w.taken(other, ...goal)).toBe(true);
    expect(w.taken(other, duck.x, duck.y)).toBe(false);
  });

  it("brings a part of the herd round to this side when the hay wagon arrives", () => {
    const { live, residents, wrong } = observe(TELEVISION, blossom, false, false);
    const w = live(5);
    expect(w.ducks.every((duck) => duck.wet)).toBe(true);
    const { v, dog } = w;
    v.parked = true;
    residents.settle(v, true);
    expect(residents.world()).toBe(w);
    const [running] = posesOf(live, 2, dog);
    expect(running).toContain("run");
    live(12);
    expect(w.ducks.length > 0 && w.ducks.every((duck) => duck.turf && !duck.away)).toBe(true);
    expect(w.everybody.some((me) => me.kind === "cow" && me.turf && me.alpha === 1)).toBe(true);
    expect(w.everybody.filter((me) => me.away && !me.guest)).toEqual([]);
    expect(wrong()).toEqual([]);
    // and if the same is said again, nothing happens
    const { script } = dog;
    const before = w.everybody.map((me) => me.soon);
    residents.settle(v, true);
    expect(dog.script).toBe(script);
    expect(w.everybody.map((me) => me.soon).every((soon, i) => soon === before[i])).toBe(true);
  });

  it("shuts nobody in behind the hay wagon", () => {
    // with a wall on either side there is no way out from between the fence and the wagon
    const walls = [...TELEVISION.walls, [156, 205, 8, 44], [348, 205, 8, 44]];
    const { live, residents, wrong } = observe({ ...TELEVISION, walls }, blossom, false, false);
    const w = residents.world();
    const { v, places, dog, hens } = w;
    const chicks = w.everybody.filter((me) => me.kind === "chick");
    expect(chicks).toHaveLength(3);
    for (const [i, me] of [dog, ...hens].entries()) {
      cast(me, [be("look", 9)].values());
      [me.x, me.y] = [312 - i * 26, 238];
      expect(places.fits(me.x, me.y, 4)).toBe(true);
    }
    live(1);
    v.parked = true;
    residents.settle(v, true);
    expect([dog, ...hens].every((me) => me.away)).toBe(true);
    live(16);
    for (const me of [dog, ...hens, ...chicks]) {
      expect(me).toMatchObject({ away: false, alpha: 1 });
      expect(places.isBehindWagon(me.x, me.y), `${me.kind} at ${me.x}:${me.y}`).toBe(false);
    }
    expect(wrong()).toEqual([]);

    // on a phone it stands right in front of the door, from one edge of the screen to the other
    const edges = [...PHONE.walls, [0, 340, 24, 50], [204, 340, 23, 50]];
    const phone = observe({ ...PHONE, walls: edges }, blossom, false, false);
    const small = phone.live(3);
    small.v.parked = true;
    phone.residents.settle(small.v, true);
    expect(small.dog.away).toBe(true);
    phone.live(16);
    expect(small.dog.away).toBe(false);
    expect(small.places.hidden(small.dog.x, small.dog.y, small.dog.half, small.dog.high)).toBeLessThan(0.5);
    expect(phone.wrong()).toEqual([]);
  });

  it("leaves nobody where they don't belong", () => {
    const { live, residents } = observe(TELEVISION, blossom);
    const { rooster, hens, ducks } = live(4);
    for (let tries = 0; tries < 20 && !residents.teller().tell("inspection"); tries++) {
      residents.teller().stop();
      live(1);
    }
    for (let secs = 0; secs < 20 && (rooster.perch || rooster.layer === "air"); secs++) live(1);
    expect(rooster.layer).toBe("yard");
    // it is called away while it is down here, and somebody runs into a duck
    cast(rooster, [be("stand", 1)].values());
    [hens[0].x, hens[0].y] = [ducks[0].x + 1, ducks[0].y];
    live(25);
    expect(rooster.perch.on).toBe("roof");
    expect(Math.hypot(hens[0].x - ducks[0].x, (hens[0].y - ducks[0].y) * 2)).toBeGreaterThan(8);
  });

  const KINDS = [
    "buzz",
    "first",
    "reveal",
    "correct",
    "wrong",
    "timeup",
    "advance",
    "fanfare",
    "win",
    "launch",
    "crew",
  ];

  it("doesn't need anybody to be there", () => {
    const { live, residents } = observe(TELEVISION, blossom);
    for (const me of live(1).everybody) me.away = true;
    for (const kind of KINDS) residents.react(kind);
    expect(() => live(12)).not.toThrow();
  });

  it("can come as quickly and as mixed up as it likes", () => {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    for (const [plan, night] of [
      [TELEVISION, false],
      [TELEVISION, true],
      [PHONE, false],
    ]) {
      const { live, residents, wrong } = observe(plan, blossom, night);
      for (let i = 0; i < 90; i++) {
        live(pick([0.2, 0.6, 1.4, 3]));
        if (i % 6) residents.react(pick(KINDS), [{}, {}]);
        else {
          const n = Math.floor(Math.random() * SEASONS.length);
          residents.react("warp", { n });
          if (SEASONS[n] !== residents.world().season) residents.settle(cardboard(plan, SEASONS[n], night), true);
          live(pick([0.4, 2]), true);
        }
      }
      // whatever is still going on has only just begun, and won't last
      const { everybody } = live(20);
      const asides = everybody.map((me) => me.aside);
      live(5);
      expect(everybody.filter((me, i) => me.aside && me.aside === asides[i]).map((me) => me.kind)).toEqual([]);
      expect(wrong()).toEqual([]);
      expect(residents.wind()).toBe(0);
    }
  });
});

describe("somebody from very far away", () => {
  it("comes late, takes a cow a little way up, and puts it back when somebody buzzes", () => {
    expect(firstVisit().due).toBeGreaterThanOrEqual(300);
    const { live, residents, wrong } = observe(TELEVISION, blossom, true, false);
    const w = live(4);
    const feet = new Map(w.everybody.map((me) => [me, me.x]));
    w.saucer.call();
    live(9);
    const cow = w.everybody.find((me) => me.held);
    expect(cow.kind).toMatch(/Afar$/);
    expect(cow.lift).toBeGreaterThan(10);
    residents.react("buzz");
    live(5);
    expect(cow).toMatchObject({ lift: 0, held: false, x: feet.get(cow) });
    expect(wrong()).toEqual([]);
  });
});
