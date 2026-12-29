import { describe, expect, it } from "vitest";
import { PLANT } from "../../farm/plantEngine.js";
import { GIFT } from "../../xmas/giftEngine.js";
import { ROWS, SHAPE } from "./atlas.js";
import { sideBySide } from "./spread.js";
import {
  CATEGORIES,
  SPOKEN,
  chipSizes,
  clueSizes,
  gateNeeds,
  guessSizes,
  hintSizes,
  introSizes,
  lineSizes,
  listSizes,
  mapSizes,
  optionSizes,
  scaleSizes,
  shownSizes,
  traitSizes,
  typedSizes,
} from "./sizes.js";

const both = (list) => ({ upright: list(false), wide: list(true) });
const LISTS = Object.entries({
  spoken: { any: SPOKEN },
  "two options": both((wide) => optionSizes(2, wide)),
  "four options": both((wide) => optionSizes(4, wide)),
  "six options": both((wide) => optionSizes(6, wide)),
  guesses: both(guessSizes),
  scale: both(scaleSizes),
  typed: both(typedSizes),
  "shown, with a question": both((wide) => shownSizes(wide, true)),
  "shown, and what is it?": both((wide) => shownSizes(wide, false)),
  hints: both(hintSizes),
  "four clues": both((wide) => clueSizes(4, wide)),
  "six clues": both((wide) => clueSizes(6, wide)),
  map: both(mapSizes),
  "ten places": { upright: listSizes(10, 1.4), wide: listSizes(10, 2), broad: listSizes(10, 2.9) },
  chips: { few: chipSizes(false), many: chipSizes(true) },
  traits: both(traitSizes),
}).flatMap(([name, ways]) => Object.entries(ways).map(([way, list]) => [`${name}, ${way}`, list]));

/** Everything about a size that isn't there before the answer is … */
const LATER = {
  reply: undefined,
  large: undefined,
  note: undefined,
  silent: undefined,
  later: undefined,
  names: undefined,
  lines: undefined,
  bare: undefined,
  was: undefined,
};
/** … and the rest of it. (A long answer may get more of the width.) */
const before = (size) => JSON.stringify({ ...size, ...LATER, share: size.was ?? size.share });

describe("the sizes of a scene", () => {
  it("start with what a phone needs, and only what would be cut off otherwise gets too small", () => {
    for (const [name, list] of LISTS) {
      expect(list[0].ask, name).toBeGreaterThanOrEqual(64);
      expect(list[0].say, name).toBeGreaterThanOrEqual(44);
      const readable = list.filter((size) => Math.min(size.ask, size.say) >= 32);
      expect(readable.length, name).toBeGreaterThan(list.length * 0.7);
      expect(list.slice(0, readable.length), name).toEqual(readable);
    }
  });

  it("never let a question grow again while somebody reads it", () => {
    for (const [name, list] of LISTS) {
      const asks = list.map((size) => size.ask);
      expect(asks, name).toEqual(asks.toSorted((a, b) => b - a));
    }
  });

  it("ask in 64 pixels whatever is still to come, if there is any way to do it", () => {
    for (const sizes of [guessSizes, scaleSizes, typedSizes])
      for (const list of Object.values(both(sizes))) {
        const first = list.findIndex((size) => size.open);
        expect(list[first - 1].ask).toBe(64);
        expect(list.filter((size) => size.open).every((size) => size.ask === 64 && !size.reply)).toBe(true);
        expect(list.slice(first).find((size) => !size.open).ask).toBeLessThan(64);
      }
  });

  it("make a long answer smaller, not what was there before it, and never too small to be read", () => {
    for (const [name, list] of LISTS)
      for (const [i, size] of list.entries()) {
        if (!size.reply) continue;
        expect(before(size), name).toBe(before(list[i - 1]));
        if (size.ask > 48) expect(size.reply, name).toBeGreaterThanOrEqual(name === "chips, many" ? 28 : 32);
      }
    const [first, second] = SPOKEN;
    expect([first.reply, second.reply]).toEqual([undefined, 80]);
    expect(SPOKEN.filter((size) => size.ask === first.ask).at(-1).reply).toBe(32);
  });

  const NOTED = {
    "four options": (wide, noted) => optionSizes(4, wide, noted),
    guesses: guessSizes,
    scale: scaleSizes,
    typed: typedSizes,
  };
  const wideOrNot = (sizes, noted) => [true, false].map((wide) => sizes(wide, noted));

  it("have room for what is behind an answer, or leave it to the host: nothing gets smaller once it is out", () => {
    for (const [name, sizes] of Object.entries(NOTED))
      for (const list of [...wideOrNot(sizes, false), ...wideOrNot(sizes, true)])
        for (const [i, size] of list.entries()) {
          if (!size.later) continue;
          expect(before(size), name).toBe(before(list[i - 1]));
          expect(size.silent || size.note >= 32, name).toBe(true);
          // the last way to do it is always the one without: with everybody's names again, and the answer as it was
          if (list[i + 1]?.later) continue;
          const own = list.slice(0, i).findLast((one) => !one.later);
          expect(size, name).toEqual({ ...own, silent: true, later: "note" });
        }
  });

  it("leave room for it from the start where it is known, but only while a question has its 64 pixels", () => {
    for (const [name, sizes] of Object.entries(NOTED))
      for (const [n, list] of wideOrNot(sizes, true).entries()) {
        const from = list.findIndex((size) => size.silent && !size.later);
        const [first, rest] = [list.slice(0, from), list.slice(from)];
        expect(Math.min(...first.map((size) => size.ask)), name).toBe(64);
        // (a question without room for what will come has none for that either: rather a large one without the note)
        expect(
          first.some((size) => size.open),
          name,
        ).toBe(false);
        expect(
          rest.every((size) => size.silent && !size.later),
          name,
        ).toBe(true);
        // where there is no way to do both, the question is as large as if there was no note
        const plain = wideOrNot(sizes, false)[n].filter((size) => !size.later);
        expect(
          rest.map((size) => ({ ...size, silent: undefined })),
          name,
        ).toEqual(plain.map((size) => ({ ...size, silent: undefined })));
      }
  });

  it("rather give a long answer more of the width than make it small", () => {
    for (const [list, most] of [
      [hintSizes(true), 72],
      [shownSizes(true, false), 80],
      [shownSizes(true, true), 72],
    ]) {
      const ways = list.filter((size) => before(size) === before(list[0]));
      const wider = ways.findIndex((size) => size.share > list[0].share);
      expect(Math.min(...ways.slice(0, wider).map((size) => size.reply ?? most))).toBeGreaterThan(50);
      expect(ways[wider].reply).toBe(most);
      expect(new Set(ways.slice(wider).map((size) => size.share)).size).toBe(1);
    }
  });

  it("rather make an answer a little smaller than leave a single word of it in a second line", () => {
    for (const list of [SPOKEN, typedSizes(false), shownSizes(false, true)]) {
      const ways = list.filter((size) => size.ask === 72);
      const two = ways.findIndex((size) => size.lines.reply !== 1);
      expect(ways[two - 1].reply).toBe(52);
      expect(ways[two].reply).toBeGreaterThan(52);
    }
  });

  it("rather leave the edge of a question empty than make six options small", () => {
    for (const wide of [true, false]) {
      expect(optionSizes(6, wide).find((size) => size.plain)).toMatchObject({ ask: 64, say: 48 });
      expect(optionSizes(4, wide).find((size) => size.plain).ask).toBeLessThan(40);
    }
  });

  it("are the very same list every time", () => {
    expect(optionSizes(4, true)).toBe(optionSizes(4, true));
    expect(listSizes(10, 2.9)).toBe(listSizes(10, 2.7));
    expect(listSizes(10, 2.9)).not.toBe(listSizes(10, 1.4));
  });
});

describe("the sizes of what is between the questions", () => {
  it("keep a round's title large, and rather leave out its rules than make them small", () => {
    for (const wide of [true, false]) {
      const list = introSizes(wide, false);
      const asks = list.map((size) => size.ask);
      expect(asks).toEqual(asks.toSorted((a, b) => b - a));
      const large = list.filter((size) => size.ask >= 64);
      expect(Math.min(...large.map((size) => size.say))).toBeGreaterThanOrEqual(40);
      expect(large.at(-1).bare).toBe(true);
    }
  });

  it("have the rules for somebody who plays, if there is any way to do it", () => {
    for (const wide of [true, false]) {
      const list = introSizes(wide, true);
      const without = list.findIndex((size) => size.bare);
      expect(without).toBeGreaterThan(2);
      expect(list.slice(without).every((size) => size.bare)).toBe(true);
      expect(new Set(list)).toEqual(new Set(introSizes(wide, false)));
      expect(introSizes(wide, true)).toBe(list);
    }
  });

  it("break a word only where nothing else helps", () => {
    for (const list of [CATEGORIES, lineSizes(48), lineSizes(32)]) {
      const first = list.findIndex((size) => size.broken);
      expect(list.slice(first).every((size) => size.broken)).toBe(true);
      expect(Math.min(...list.slice(0, first).map((size) => size.say))).toBeLessThanOrEqual(28);
    }
  });

  it("never make a line larger than its place asks for", () => {
    for (const most of [64, 48, 40, 30]) {
      expect(lineSizes(most)[0]).toMatchObject({ say: most, lines: { say: 1 } });
      expect(Math.max(...lineSizes(most).map((size) => size.say))).toBe(most);
    }
    expect(lineSizes(48)).toBe(lineSizes(48));
  });
});

describe("a round's gate", () => {
  it("has room for what the round is about, however little there is", () => {
    // Measured, in pixels of art: so far above the lower edge of the present or the plant is the top of the tallest one.
    for (const [{ room, H }, top] of [
      [GIFT, 74],
      [PLANT, 78],
    ])
      for (const zoom of [1, 2, 3]) {
        const inside = gateNeeds(room * zoom, H * zoom, false) * 0.94; // (both stand a little higher than that, see Gate.jsx)
        expect(inside).toBeGreaterThanOrEqual(top * zoom);
      }
  });

  it("fills its place if nothing sticks out of it", () => {
    expect(gateNeeds(190, 190, false)).toBeCloseTo(200);
  });
});

describe("the ruler around the map", () => {
  it("has higher rows where a map on the web stretches the world", () => {
    expect(ROWS).toHaveLength(9);
    expect(ROWS[0]).toBeGreaterThan(ROWS[3]);
    expect(Math.min(...ROWS)).toBeCloseTo(1, 1); // at the equator a field is a square
    expect(SHAPE).toBeCloseTo(1.88, 2);
  });
});

describe("faces that want to be in the same place", () => {
  it("stay where they belong as long as there is room", () => {
    expect(sideBySide([10, 50, 90], 8)).toEqual([10, 50, 90]);
    expect(sideBySide([], 8)).toEqual([]);
  });

  it("step aside, each as little as possible, and keep their order", () => {
    const places = sideBySide([71, 73, 30, 74], 8);
    expect(places[2]).toBe(30);
    expect(places[1] - places[0]).toBeCloseTo(8);
    expect(places[3] - places[1]).toBeCloseTo(8);
    expect((places[0] + places[1] + places[3]) / 3).toBeCloseTo((71 + 73 + 74) / 3);
  });

  it("push others along, and never stand over an end", () => {
    const [a, b, c] = sideBySide([98, 100, 90], 6);
    expect([c, a, b]).toEqual([88, 94, 100]);
    expect(sideBySide([0, 0], 6)).toEqual([0, 6]);
  });

  it("move together when there are more of them than fit", () => {
    const places = sideBySide(Array(21).fill(50), 8);
    expect(Math.min(...places)).toBe(0);
    expect(Math.max(...places)).toBe(100);
  });
});
