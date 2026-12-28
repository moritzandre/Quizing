import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ROUND_TYPES } from "../../lib/model.js";
import { LOOKS, lookOf } from "./plantArt.js";
import { EMBLEM, THEME_KEYS, themeOf } from "./plantThemes.js";
import { SEASONS } from "./seasons.js";

/** Pictures that are painted right up to an edge other than the lower one: there is no room for the line around them. */
const cramped = new Set();

/** As much of a canvas as the painters need: it only remembers which of its pixels have something on them. */
function fakeCanvas() {
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  let pixels = null;
  const data = () => (pixels ??= new Uint8ClampedArray(canvas.width * canvas.height * 4));
  const nothing = () => {};
  const ctx = {
    canvas,
    beginPath: nothing,
    rect: nothing,
    clip: nothing,
    save: nothing,
    restore: () => (ctx.globalCompositeOperation = "source-over"),
    globalCompositeOperation: "source-over",
    fillRect(x, y, w, h) {
      if (ctx.globalCompositeOperation !== "source-over") return; // that would only tint what is there already
      if (x < 1 || y < 1 || x + w >= canvas.width) cramped.add(canvas);
      for (let j = Math.max(0, y); j < Math.min(canvas.height, y + h); j++)
        for (let i = Math.max(0, x); i < Math.min(canvas.width, x + w); i++)
          data()[(j * canvas.width + i) * 4 + 3] = 255;
    },
    getImageData: () => ({ data: data() }),
    putImageData: (img) => (pixels = img.data),
  };
  return canvas;
}

/** The box around everything that is painted: left, top, right, bottom. */
function boxOf(picture) {
  const { width, height } = picture;
  const { data } = picture.getContext("2d").getImageData(0, 0, width, height);
  const box = [width, height, -1, -1];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!data[(y * width + x) * 4 + 3]) continue;
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }
  return box;
}

describe("what grows on the wonder plant", () => {
  beforeAll(() => vi.stubGlobal("document", { createElement: fakeCanvas }));
  afterAll(() => vi.unstubAllGlobals());

  it("has an emblem and bits for every type of round", () => {
    expect([...THEME_KEYS].sort()).toEqual([...ROUND_TYPES].sort());
  });

  it.each(ROUND_TYPES)("%s: a big emblem that stands on its foot, at rest and in the middle of its act", (type) => {
    const theme = themeOf(type);
    expect(theme.steps).toBeGreaterThan(4);
    for (const i of [0, Math.floor(theme.steps / 2)]) {
      const picture = theme.pose(i);
      expect([picture.width, picture.height]).toEqual([EMBLEM, EMBLEM]);
      const [left, top, right, bottom] = boxOf(picture);
      expect(Math.max(right - left, bottom - top)).toBeGreaterThanOrEqual(36);
      if (!i) expect(Math.abs(bottom + 1 - theme.foot)).toBeLessThanOrEqual(1);
    }
    expect(cramped.size).toBe(0);
  });

  it.each(ROUND_TYPES)("%s: small bits, more than one of them", (type) => {
    const { bits } = themeOf(type);
    expect(bits.length).toBeGreaterThan(1);
    for (const bit of bits) {
      const [left, top, right, bottom] = boxOf(bit);
      expect(right - left).toBeGreaterThan(3);
      expect(bottom - top).toBeGreaterThan(3);
      expect(Math.max(bit.width, bit.height)).toBeLessThanOrEqual(16);
    }
  });

  it("shows something, even if it doesn't know the type", () => {
    expect(themeOf("something new")).toBe(themeOf("classic"));
  });
});

describe("the plants", () => {
  it("follow the farm's calendar", () => {
    expect(LOOKS.map((look) => look.key)).toEqual(SEASONS.map((season) => season.key));
  });

  it("are all different: leaves, blossoms, and what is on the sign", () => {
    for (const trait of [
      (look) => look.leaf.kind,
      (look) => look.bloom.kind,
      (look) => look.bloom.line,
      (look) => look.mark,
    ])
      expect(new Set(LOOKS.map(trait)).size).toBe(LOOKS.length);
  });

  it("begin again after a year, whatever the round", () => {
    expect(lookOf(1)).toBe(LOOKS[0]);
    expect(lookOf(LOOKS.length + 1)).toBe(LOOKS[0]);
    expect(lookOf(0)).toBe(LOOKS.at(-1));
  });
});
