import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { seeded } from "../scene/pixelTools.js";
import { M, oval, rect, sheet } from "./farmBrush.js";
import { be, cast, createBody, fly, go, interrupt, isMoving, stepBody } from "./residentBody.js";
import { firstVisit } from "./residentGuests.js";
import { createPlaces, measureRow, openStretches } from "./residentPlaces.js";
import { createResidents } from "./residents.js";
import { SEASONS } from "./seasons.js";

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
    [380, 150, 100, 82],
  ],
  house: {
    steps: { x: 119, y: 232, w: 26 },
    door: { x: 125, y: 230, w: 14, h: 27 },
    ...{ roof: [[97, 161], [118, 163], [137, 162], [161, 160]], chimneys: [[150, 128]] }, // prettier-ignore
    sill: { x: 85, y: 220, w: 20 },
    sill2: { x: 147, y: 217, w: 15 },
  },
  barn: {
    door: { x: 421, y: 232, w: 32, h: 32 },
    ...{ perches: [[439, 146], [397, 162], [383, 171], [485, 131]], nests: [[438, 217], [446, 224], [429, 232]] }, // prettier-ignore
    ...{ hoist: [439, 172], bell: [462, 181] },
  },
  tree: { crown: { x: 46, y: 144, rx: 54, ry: 44 }, perches: [[84, 175], [86, 154]] }, // prettier-ignore
  fence: { x: 186, y: 218, w: 184, high: 9 },
  gate: [229, 218],
  pasture: { x: 186, y: 215, w: 184, deep: 7 },
  pond: { x: 283, y: 226, rx: 43, ry: 9 },
  pickets: [[150, 241], [161, 241], [205, 241]], // prettier-ignore
  scarecrow: { x: 99, y: 263, high: 44, perches: [[88, 235], [110, 235], [99, 222]] }, // prettier-ignore
  path: [[250, 280], [241, 250], [236, 230], [223, 208]], // prettier-ignore
  beds: [[10, 254, 68], [98, 254, 44], [346, 254, 158], [8, 267, 80], [110, 267, 80], [304, 267, 110], [426, 267, 78]], // prettier-ignore
  things: [
    thing("well", 341, 233, 29, 38),
    thing("bench", 157, 234, 22, 7),
    thing("rainbarrel", 197, 234, 14, 17),
    thing("bale", 412, 235, 22, 14),
    thing("hives", 26, 239, 30, 20),
    thing("pie", 95, 220, 12, 8, { spot: "sill" }),
    thing("watercan", 212, 264, 17, 10, { front: true }),
  ],
};

const PHONE = {
  ...{ W: 195, H: 422, k: 0.72, wide: false, yard: 359, top: 320 },
  walls: [
    [30, 308, 76, 51],
    [126, 300, 84, 60],
  ],
  house: {
    steps: { x: 68, y: 360, w: 19 },
    door: { x: 72, y: 359, w: 10, h: 20 },
    ...{ roof: [[51, 309], [66, 310], [80, 310], [97, 308]], chimneys: [[90, 285]] }, // prettier-ignore
    sill: { x: 43, y: 352, w: 14 },
    sill2: { x: 88, y: 349, w: 11 },
  },
  barn: {
    door: { x: 157, y: 360, w: 23, h: 23 },
    ...{ perches: [[171, 298], [140, 310], [130, 316], [204, 287]], nests: [[169, 349], [175, 354], [163, 360]] }, // prettier-ignore
    ...{ hoist: [171, 317], bell: [186, 323] },
  },
  tree: { crown: { x: 20, y: 297, rx: 39, ry: 32 }, perches: [[48, 319], [49, 304]] }, // prettier-ignore
  pasture: { x: 129, y: 386, w: 79, deep: 7 },
  pond: { x: 67, y: 380, rx: 24, ry: 5 },
  path: [[109, 438], [100, 374], [90, 325]], // prettier-ignore
  beds: [[163, 401, 54], [12, 410, 62], [150, 410, 67], [12, 420, 70], [145, 420, 72]], // prettier-ignore
  things: [thing("bale", 150, 367, 22, 14), thing("churn", 200, 369, 10, 13)],
};

/** What else stands in the yard. */
const EXTRAS = {
  rain: [thing("umbrella", 178, 240, 27, 24)],
  snow: [thing("glasshouse", 312, 250, 52, 34), thing("sledge", 178, 240, 23, 11)],
  frost: [thing("glasshouse", 312, 250, 52, 34)],
};

function cardboard(plan, season, night = false) {
  const { W, H, walls, top, yard, pond, fence, beds, ...places } = plan;
  const w = W + MARGIN * 2;
  const white = season.time === "winter";
  const [floor, railing, hillside, farside] = Array.from({ length: 4 }, () => sheet(w, H + 6));
  rect(floor, 0, top, w, H + 6 - top, (white ? M.snow : M.grass) + 1);
  rect(floor, W / 2, yard, 14, H, M.path + 1);
  oval(floor, pond.x, pond.y, pond.rx, pond.ry, M.water + 1);
  for (const wall of walls) rect(floor, ...wall, M.plank + 1);
  for (const [x, y, wide] of beds) rect(floor, x, y - 5, wide, 9, M.soil + 1);
  if (fence) rect(railing, fence.x, fence.y - fence.high + 1, fence.w, 2, M.plank);
  for (const x of [0, W * 0.6]) {
    rect(hillside, x, top - 40, W * 0.4, 44, M.field1 + 1);
    rect(farside, x, top - 60, W * 0.4, 60, M.field2 + 1);
  }
  const things = [...plan.things, ...((plan.wide && EXTRAS[season.key]) || [])];
  const leaf = { width: 13, height: 19 };
  return {
    ...places,
    ...{ W, H, w, yard, pond, fence, night, season, white, floor, railing, hillside, farside, things },
    margin: MARGIN,
    fog: season.key === "mist",
    meadowTop: Array(w).fill(top),
    slopes: [Array(w).fill(top - 40), Array(w).fill(top - 40)],
    beds: beds.map(([x, y, wide]) => ({ x, y, w: wide })),
    front: [
      ...beds.flatMap(([x, y, wide]) =>
        Array.from({ length: Math.floor(wide / 11) }, (_, i) => {
          return { x: x + 6 + i * 11, y, left: x + i * 11, top: y - leaf.height + 1, sway: [leaf, leaf, leaf] };
        }),
      ),
      ...things.filter((t) => t.front).map(({ x, y, high, picture }) => ({ x, y, top: y - high, picture })),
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
const [blossom, sunflower, , snow] = SEASONS;

/* ---- somebody watches them, and writes down whatever can't be right ---- */

const DT = 1 / 30;
/** These can stay in one place in the air. */
const HOVERING = ["bee", "butterfly", "bat", "mole", "frog"];

function observe(plan, season, night) {
  const residents = createResidents();
  residents.settle(cardboard(plan, season, night));
  const seen = new Map();
  const wrong = new Map(); // what, and where it was noticed first
  let [steps, moving] = [0, 0];

  const look = (me, { places, v, night: isNight }) => {
    const note = (what) => {
      const key = `${me.kind} ${what}`;
      if (!wrong.has(key)) wrong.set(key, `${key} at ${Math.round(me.x)}:${Math.round(me.y)}`);
    };
    const was = seen.get(me) || { off: 0, hung: 0, same: 0 };
    const isSeen = !me.away && me.alpha > 0;
    const y = me.y - me.lift;
    if (!Number.isFinite(me.x + y + me.alpha + me.i)) note("is nowhere");
    if (isSeen && was.isSeen && Math.hypot(me.x - was.x, y - was.y) > 12) note("jumps");

    const inside = me.x > MARGIN && me.x < MARGIN + v.W && me.y < v.H - 1; // (they come in from below as well)
    const isHome = me.home && Math.abs(me.x - me.home[0]) + Math.abs(me.y - me.home[1]) < 14;
    const walks = isSeen && me.alpha === 1 && me.layer === "yard" && !me.perch && !me.wet && !me.act?.to;
    const isWading = me.kind === "duck" && (v.white || me.story);
    const lost = walks && inside && !isHome && !isWading && !["mole", "mouse"].includes(me.kind);
    const off = lost && !places.fits(me.x, me.y, 1) ? was.off + DT : 0;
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
    /** So many seconds go by. */
    live(secs) {
      for (let t = 0; t < secs; t += DT) {
        residents.step(DT);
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
  const places = createPlaces(cardboard(TELEVISION, blossom));

  it("have ground on the meadow, but not in a wall, in a thing, behind the fence or in a bed", () => {
    expect(places.fits(255, 245, 8)).toBe(true);
    expect(places.fits(150, 225, 1)).toBe(false);
    expect(places.fits(412, 234, 1)).toBe(false);
    expect(places.fits(215, 214, 1)).toBe(false);
    expect(places.fits(150, 266, 1)).toBe(false);
    expect(places.swims(283, 226, 8)).toBe(true);
  });

  it("know a way around whatever is between here and there", () => {
    const way = places.way(300, 243, 470, 240, 6);
    let [x, y] = [300, 243];
    for (const [toX, toY] of way) {
      for (let f = 0; f <= 1; f += 0.01)
        expect(places.fits(x + (toX - x) * f, y + (toY - y) * f, 4), `${x}:${y} to ${toX}:${toY}`).toBe(true);
      [x, y] = [toX, toY];
    }
    expect([x, y]).toEqual([470, 240]);
    expect(places.way(255, 245, 150, 225, 6)).toBe(null);
  });

  it("have an edge for whoever can get up there", () => {
    const on = new Set(places.perches.map((p) => p.on));
    for (const name of ["roof", "barn", "tree", "sill2", "fence", "pickets", "arm", "hat", "bench", "bale"])
      expect(on, name).toContain(name);
    for (const { x, to, at } of places.perches)
      for (const col of [x, (x + to) / 2, to]) expect(Number.isFinite(at(col))).toBe(true);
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
    const { live, wrong, moving } = observe(plan, season, night);
    live(90);
    expect(wrong()).toEqual([]);
    // people are reading in front of this
    expect(moving()).toBeLessThan(night ? 0.6 : 1.8);
  });

  it("has a dog, a cat, hens by day, and at night an owl", () => {
    for (const plan of [TELEVISION, PHONE]) {
      const day = observe(plan, blossom).live(1);
      expect(day.dog && day.hens.length && day.ducks.length && day.rooster).toBeTruthy();
      expect(day.owl).toBeUndefined();
      const night = observe(plan, blossom, true).live(1);
      expect(night.dog && night.owl && night.rooster.perch.on).toBe("nest");
    }
    expect(observe(TELEVISION, blossom).live(1).cat).toBeTruthy();
  });

  it("is full of stories, and every one of them comes to an end", () => {
    const told = new Set();
    let names = [];
    for (const [, plan, season, night] of VALLEYS) {
      if (plan === PHONE || (names.length && told.size === names.length)) break;
      const { live, residents, wrong } = observe(plan, season, night);
      const w = live(night ? 21 : 72); // the dog leaves the hens alone for a while, and the owl sits still at first
      ({ names } = residents.teller());
      for (const name of names) {
        if (told.has(name)) continue;
        for (let tries = 0; tries < 4 && !told.has(name); tries++) {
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
  }, 20000);

  it("stands still for a picture, and goes on afterwards as if nothing had been the matter", () => {
    for (const night of [false, true]) {
      const { live, residents } = observe(TELEVISION, blossom, night);
      const before = live(12).everybody.map(({ x, y, pose, i, alpha }) => ({ x, y, pose, i, alpha }));
      const undo = residents.pose();
      const { dog, mole } = residents.world();
      expect(dog.pose).toBe(night ? "sleep" : "lie");
      expect(mole.alpha === 0 || mole.prop.name === "telescope").toBe(true);
      undo();
      expect(residents.world().everybody.map(({ x, y, pose, i, alpha }) => ({ x, y, pose, i, alpha }))).toEqual(before);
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

  it("lets those who were there stay where they are when another season comes", () => {
    const { live, residents, wrong } = observe(TELEVISION, blossom);
    const before = live(8);
    residents.react("warp", { n: 3 });
    const dog = { ...before.dog };
    residents.settle(cardboard(TELEVISION, snow));
    const w = live(DT / 2);
    expect(w).not.toBe(before);
    expect(Math.hypot(w.dog.x - dog.x, w.dog.y - dog.y)).toBeLessThan(5);
    expect(w.mother).toBeUndefined(); // no chicks in the snow
    live(15);
    expect(w.everybody.filter((me) => me.away && !me.guest)).toEqual([]);
    expect(wrong()).toEqual([]);
  });

  it("can come as quickly and as mixed up as it likes", () => {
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
          if (SEASONS[n] !== residents.world().season) residents.settle(cardboard(plan, SEASONS[n], night));
          residents.react("here", { n });
        }
      }
      const { everybody } = live(20);
      expect(wrong()).toEqual([]);
      expect(everybody.filter((me) => me.aside).map((me) => me.kind)).toEqual([]);
      expect(residents.wind()).toBe(0);
    }
  }, 20000);
});

describe("somebody from very far away", () => {
  it("comes late, takes a cow a little way up, and puts it back when somebody buzzes", () => {
    expect(firstVisit().due).toBeGreaterThanOrEqual(300);
    const { live, residents, wrong } = observe(TELEVISION, blossom, true);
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
