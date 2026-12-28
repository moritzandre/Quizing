import { afterEach, describe, expect, it, vi } from "vitest";
import { rgb } from "../scene/pixelTools.js";
import { ART } from "./cropArt.js";
import { crop, cropPicture, CROPS, fruit, fruitPicture, FRUITS } from "./crops.js";
import { INK, LAMP, WATER } from "./palette.js";
import { SEASONS } from "./seasons.js";
import { drawn, inks, lined, moonlit, pens, sketch, snowed } from "./stencil.js";
import { THING_ART } from "./thingArt.js";
import { spot, thing, thingPicture, THINGS } from "./things.js";

const STAGES = [0, 1, 2, 3, 4];

/** Every single drawing there is. */
const DRAWINGS = [
  ...Object.entries(ART).flatMap(([key, { ink, stages = [], fruit: art }]) => [
    ...stages.map((stage, i) => ({ name: `${key} ${i}`, ink, art: stage, stands: true })),
    { name: `harvested ${key}`, ink, art, stands: false },
  ]),
  ...Object.entries(THING_ART).map(([name, { ink, art, hangs }]) => ({ name, ink, art, stands: !hangs })),
];
/** What it is put together from: [rows, x, y, ink] */
const partsOf = ({ ink, art }) =>
  Array.isArray(art) ? [[art, 0, 0, ink]] : art.parts.map(([rows, x, y, how]) => [rows, x, y, how?.ink || ink]);

/** All finished pictures, in a certain weather. */
const picturesIn = (when) => [
  ...CROPS.flatMap((key) => STAGES.map((stage) => [`${key} ${stage}`, cropPicture(key, stage, when)])),
  ...FRUITS.map((key) => [`harvested ${key}`, fruitPicture(key, when)]),
  ...THINGS.map((name) => [name, thingPicture(name, when)]),
];
const colorsOf = ({ px }) => new Set(px.filter(Boolean));
const rowOf = ({ w, px }, y) => px.slice(y * w, (y + 1) * w);
const brightness = (color) => rgb(color).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

describe("the drawings", () => {
  it("are rectangles in known colours", () => {
    const wrong = [];
    for (const drawing of DRAWINGS)
      for (const [rows, , , ink] of partsOf(drawing)) {
        if (rows.some((row) => row.length !== rows[0].length)) wrong.push(`${drawing.name}: uneven rows`);
        const unknown = [...new Set(rows.join(""))].filter((letter) => letter !== " " && !ink[letter]);
        if (unknown.length) wrong.push(`${drawing.name}: what is "${unknown.join("")}"?`);
      }
    expect(wrong).toEqual([]);
  });

  it("are put together from parts that fit in", () => {
    for (const drawing of DRAWINGS.filter(({ art }) => art.size)) {
      const [w, h] = drawing.art.size;
      const outside = partsOf(drawing).filter(
        ([rows, x, y]) => x < 0 || y < 0 || x + rows[0].length > w || y + rows.length > h,
      );
      expect(outside, drawing.name).toEqual([]);
    }
  });

  it("have a line all around, only not where they stand on the ground", () => {
    const open = [];
    for (const { name, ink, art, stands } of DRAWINGS) {
      const inside = sketch(ink, art);
      const { w, h, px } = lined(inside, stands);
      inside.px.forEach((pen, i) => {
        if (!pen) return;
        const [x, y] = [(i % inside.w) + 1, Math.floor(i / inside.w) + 1];
        for (const [i2, j2] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) // prettier-ignore
          if (j2 < h && !px[j2 * w + i2]) open.push(`${name} at ${i2}/${j2}`);
      });
    }
    expect(open).toEqual([]);
  });

  it("get a rim of moonlight just inside of that line, and never on it", () => {
    const wrong = [];
    for (const { name, ink, art, stands } of DRAWINGS) {
      const inside = sketch(ink, art);
      const { w, rim } = lined(inside, stands);
      const isInside = (x, y) => x >= 0 && y >= 0 && x < inside.w && Boolean(inside.px[y * inside.w + x]);
      rim.forEach((light, i) => {
        const [x, y] = [(i % w) - 1, Math.floor(i / w) - 1];
        const edge = isInside(x, y) && !(isInside(x, y - 1) && isInside(x - 1, y));
        if (light > 0 !== edge) wrong.push(`${name} at ${x}/${y}`);
      });
    }
    expect(wrong).toEqual([]);
  });

  it("know no black: nothing is darker than the farm's darkest tone, by day or by night", () => {
    for (const [when, darkest] of [
      [{}, INK.day],
      [{ night: true }, INK.night],
    ]) {
      const colors = new Set(picturesIn(when).flatMap(([, picture]) => [...colorsOf(picture)]));
      expect([...colors].filter((color) => !/^#[0-9a-f]{6}$/.test(color))).toEqual([]);
      expect([...colors].filter((color) => brightness(color) < brightness(darkest))).toEqual([]);
    }
  });
});

describe("the plants", () => {
  it("are all those the calendar asks for, and a few more", () => {
    const more = ["beetroot", "aubergine", "pepper", "onion", "potato", "blueberry", "tulip", "lavender"];
    expect(CROPS).toEqual(expect.arrayContaining([...SEASONS.flatMap((season) => season.crops), ...more]));
  });

  it.each(CROPS)("grow from stage to stage: %s", (key) => {
    expect(ART[key].stages).toHaveLength(STAGES.length);
    const pictures = STAGES.map((stage) => cropPicture(key, stage));
    const size = ({ px }) => px.filter(Boolean).length;
    for (let i = 1; i < pictures.length; i++) {
      expect(size(pictures[i])).toBeGreaterThan(size(pictures[i - 1]));
      expect(pictures[i].h).toBeGreaterThanOrEqual(pictures[i - 1].h);
    }
  });

  it("come out of the soil in the middle of their bottom row", () => {
    for (const key of CROPS)
      for (const stage of STAGES) {
        const { w, h, px } = cropPicture(key, stage);
        expect(w % 2, `${key} ${stage}`).toBe(1);
        expect(px[(h - 1) * w + (w - 1) / 2], `${key} ${stage}`).toBeTruthy();
      }
  });

  it("can all be harvested, and there are things that grow elsewhere", () => {
    const elsewhere = ["apple", "pear", "cherry", "egg", "goldenEgg", "honey", "cheese", "bread", "milk", "flower"];
    expect(FRUITS).toEqual([...CROPS, ...elsewhere]);
    for (const key of FRUITS) {
      const { w, h } = fruitPicture(key);
      expect(Math.max(w, h), key).toBeGreaterThanOrEqual(14);
      expect(Math.max(w, h), key).toBeLessThanOrEqual(18);
    }
  });
});

describe("the things", () => {
  it("are all there", () => {
    const promised = [
      "sign arrow letterbox crate crateFull basket basketFull barrel bucket sack",
      "can canTilted spade fork rake hoe ladder barrow barrowFull",
      "bale block stack cornString trough churn hive nest nestFull kennel birdhouse",
      "post rail gate well stump wheel horseshoe bell bellLeft bellRight lantern lanternHanging",
      "scarecrow scarecrowLeft scarecrowRight pot potFull",
      "daisy poppy cornflower dandelion blowball tulip snowdrop fern mushroomRed",
      "tuft0 tuft1 tuft2 stone0 stone1 stone2",
    ];
    expect([...THINGS].sort()).toEqual(promised.join(" ").split(" ").sort());
  });

  it("have a sign with a blank face, large enough for a number of three digits", () => {
    const { w, h, px } = thingPicture("sign");
    const face = spot("sign", "face");
    expect(face.w).toBeGreaterThanOrEqual(3 * 3 + 2);
    expect(face.h).toBeGreaterThanOrEqual(5 + 2);
    const inside = px.filter((_, i) => {
      const [x, y] = [i % w, Math.floor(i / w) - h];
      return x >= face.x && x < face.x + face.w && y >= face.y && y < face.y + face.h;
    });
    expect(inside).toHaveLength(face.w * face.h);
    expect(new Set(inside).size).toBe(1);
  });

  it("have a trough with water in all of the place that is marked for it, and nowhere else", () => {
    const { w, h, px } = thingPicture("trough");
    const water = spot("trough", "water");
    const wet = px.flatMap((color, i) => (WATER.includes(color) ? [[i % w, Math.floor(i / w) - h]] : []));
    expect(wet).toHaveLength(water.w * water.h);
    expect(Math.min(...wet.map(([x]) => x))).toBe(water.x);
    expect(Math.min(...wet.map(([, y]) => y))).toBe(water.y);
  });

  it("know where their special places are, with and without snow", () => {
    for (const snow of [false, true])
      for (const name of THINGS)
        for (const which of Object.keys(THING_ART[name].spots || {})) {
          const picture = thingPicture(name, { snow });
          const { x, y, w, h } = spot(name, which);
          expect(x, `${name} ${which}`).toBeGreaterThanOrEqual(0);
          expect(x + w, `${name} ${which}`).toBeLessThanOrEqual(picture.w);
          expect(-y, `${name} ${which}`).toBeLessThanOrEqual(picture.h);
          expect(y + h, `${name} ${which}`).toBeLessThanOrEqual(0);
        }
  });

  it.each([{}, { snow: true }, { frost: true }, { night: true }])(
    "have a rail that goes on in the next one: %o",
    (when) => {
      const rail = thingPicture("rail", when);
      expect(rail.w).toBe(16);
      for (let y = 0; y < rail.h; y++) {
        // no line at the sides: where there is wood, there is wood from one edge to the other
        const row = rowOf(rail, y);
        expect(row.every(Boolean) || !row.some(Boolean)).toBe(true);
        // and it looks the same there as anywhere else
        for (const color of [...row.slice(0, 2), ...row.slice(-2)]) expect(row.slice(2, -2)).toContain(color);
      }
    },
  );
});

describe("weather and night", () => {
  it("puts snow on top of everything and leaves the foot where it is", () => {
    const bare = picturesIn({});
    picturesIn({ snow: true }).forEach(([name, picture], i) => {
      const before = bare[i][1];
      expect([picture.w, picture.h], name).toEqual([before.w, before.h + 2]);
      if (before.h > 4) expect(rowOf(picture, picture.h - 1), name).toEqual(rowOf(before, before.h - 1));
      expect(colorsOf(picture).has("#ffffff"), name).toBe(true);
    });
  });

  it("covers with hoarfrost what looks up to the sky, and nothing beside it", () => {
    const bare = picturesIn({});
    picturesIn({ frost: true }).forEach(([name, picture], i) => {
      const before = bare[i][1];
      expect(
        picture.px.filter((color, k) => !color !== !before.px[k]),
        name,
      ).toEqual([]);
      expect(
        picture.px.some((color, k) => color !== before.px[k]),
        name,
      ).toBe(true);
    });
  });

  it("turns everything dark at night, but the lanterns shine", () => {
    const light = new Set(LAMP);
    const bare = picturesIn({});
    const lit = [];
    picturesIn({ night: true }).forEach(([name, picture], i) => {
      const before = bare[i][1];
      expect([picture.w, picture.h], name).toEqual([before.w, before.h]);
      if (picture.px.some((color) => light.has(color))) lit.push(name);
      else
        expect(
          picture.px.filter((color, k) => color && color === before.px[k]),
          name,
        ).toEqual([]);
    });
    expect(lit).toEqual(["lantern", "lanternHanging"]);
  });

  it("lets a lantern shine in the snow, but not the snow on it", () => {
    for (const cold of [{ snow: true }, { frost: true }]) {
      const flame = Object.values(THING_ART.lantern.lit).map((pen) => pen.color);
      const lantern = thingPicture("lantern", { night: true, ...cold });
      expect(colorsOf(lantern).has(LAMP[2])).toBe(true);
      expect(rowOf(lantern, 0).filter((color) => flame.includes(color))).toEqual([]);
      expect(rowOf(lantern, 1).filter((color) => flame.includes(color))).toEqual([]);
    }
  });

  it("does the same to drawings of other pieces", () => {
    const [red, glow] = ["#d3553a", "#ffcf6b"];
    const own = lined(drawn(["rrr", "rgr"], inks("r", pens([red], "#42140e"), "g", pens([glow]))));
    expect(snowed(own)).toMatchObject({ w: own.w, h: own.h + 2 });
    expect(moonlit(own, [glow]).px.map((color) => color === glow)).toEqual(own.px.map((color) => color === glow));
    // a petal in the wind has no line around it, and an older picture may lie under its snow already
    expect(moonlit({ w: 2, h: 1, px: [red, ""] }).px).toEqual([expect.not.stringContaining(red), ""]);
    expect(colorsOf(moonlit(snowed(own))).has("#ffffff")).toBe(false);
  });
});

describe("crop, fruit and thing", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("paint every picture only once", () => {
    const createElement = vi.fn(() => ({
      getContext: () => ({
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: () => {},
      }),
    }));
    vi.stubGlobal("document", { createElement });
    const all = () => [
      crop("radish", 4),
      crop("radish", 3),
      crop("radish", 4, { night: true }),
      crop("radish", 4, { snow: true }),
      fruit("radish"),
      fruit("radish", { night: true }),
      thing("lantern"),
      thing("lantern", { night: true }),
    ];
    const first = all();
    expect(new Set(first).size).toBe(first.length);
    expect(all()).toEqual(first);
    all().forEach((canvas, i) => expect(canvas).toBe(first[i]));
    expect(createElement).toHaveBeenCalledTimes(first.length);
    const { w, h } = cropPicture("radish", 4);
    expect(first[0]).toMatchObject({ width: w, height: h });
  });
});
