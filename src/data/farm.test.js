import { describe, it, expect } from "vitest";
import {
  ALL_DRAWINGS,
  CHAT_SPRITE,
  EYES,
  FARM_SPRITES,
  FARM_SPRITE_KEYS,
  FESTIVE,
  HATS,
  PAINTS,
  RUSTIC,
  SPRITES,
  XMAS_SPRITES,
  isEye,
  mirrorRow,
  wearsHat,
} from "../components/pixelSprites.js";
import { pixelUri } from "../components/pixelArt.js";
import { FACE, HAT_AT, spriteTop } from "../components/pixelFace.js";

/** Letters without a colour of their own: a dark and a light shade of the player's, and nothing at all. */
const known = (ch) => " DL".includes(ch) || ch in PAINTS;

describe("the farm's characters", () => {
  it.each(Object.entries(FARM_SPRITES))("%s is the left half of a clean rectangle, in known colours", (_, rows) => {
    for (const row of rows) {
      expect(row).toHaveLength(6);
      expect(mirrorRow(row)).toHaveLength(11);
    }
    expect(rows.length).toBeGreaterThanOrEqual(10);
    expect(rows.length).toBeLessThanOrEqual(12);
    for (const ch of new Set(rows.join(""))) expect(known(ch), `"${ch}"`).toBe(true);
  });

  it("are fourteen, and all of them can blink", () => {
    expect(FARM_SPRITE_KEYS).toHaveLength(14);
    for (const key of FARM_SPRITE_KEYS) expect(EYES, key).toHaveProperty(key);
  });

  it("no key means two characters", () => {
    const keys = [SPRITES, XMAS_SPRITES, FARM_SPRITES, CHAT_SPRITE].flatMap((all) => Object.keys(all));
    expect(new Set(keys).size).toBe(keys.length);
    expect(Object.keys(ALL_DRAWINGS)).toHaveLength(keys.length);
  });

  it("no letter means two colours", () => {
    expect(Object.keys(RUSTIC).filter((ch) => ch in FESTIVE)).toEqual([]);
    // (D and L are the player's own shades, T, t and L those of the arcade)
    for (const ch of "DLTt") expect(PAINTS, ch).not.toHaveProperty(ch);
    for (const [ch, color] of Object.entries(PAINTS)) {
      expect(ch).toHaveLength(1);
      expect(color, ch).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
    }
  });
});

describe("eyes", () => {
  it.each(Object.entries(EYES))("%s has them where they are said to be, and a lid for them", (key, { rows, lid }) => {
    const drawing = ALL_DRAWINGS[key];
    expect(drawing).toBeDefined();
    for (const y of rows) expect([...drawing[y]].some((ch) => isEye(key, y, ch))).toBe(true);
    expect(known(lid)).toBe(true);
    for (const y of rows) expect(isEye(key, y, lid), "a lid that is an eye itself").toBe(false);
  });

  it("are only what lies in these rows", () => {
    expect(isEye("cow", 5, "K")).toBe(true);
    expect(isEye("cow", 5, "W")).toBe(false);
    expect(isEye("frog", 1, "W")).toBe(true); // the white around them closes, too
    expect(isEye("frog", 8, "K")).toBe(false);
    expect(isEye("gift", 0, "K")).toBe(false); // (has none)
  });
});

describe("hats", () => {
  const wearers = (edition) => Object.keys(ALL_DRAWINGS).filter((key) => wearsHat(edition, key));

  it.each(Object.entries(HATS))("%s: a clean rectangle in known colours", (_, rows) => {
    expect(new Set(rows.map((r) => r.length)).size).toBe(1);
    for (const ch of new Set(rows.join(""))) expect(known(ch), `"${ch}"`).toBe(true);
  });

  it("only sit where there is room on the head", () => {
    expect(FARM_SPRITE_KEYS.filter((key) => wearsHat("farm", key))).toEqual(["cow", "duck", "pig", "dog"]);
    for (const key of Object.keys(SPRITES)) expect(wearsHat("farm", key), key).toBe(true);
    for (const key of ["santa", "snowman", "carrot", "scarecrow"]) expect(wearsHat("xmas", key), key).toBe(false);
    expect(wearsHat("classic", "cow")).toBe(false);
  });

  it.each(Object.keys(HATS))("%s: nobody has it over the eyes", (edition) => {
    const { x: left, y: top } = HAT_AT[edition];
    const opaque = (x, y) => PAINTS[HATS[edition][y]?.[x]]?.length === 7;
    for (const key of wearers(edition).filter((k) => k in EYES)) {
      const down = spriteTop(ALL_DRAWINGS[key]);
      ALL_DRAWINGS[key].map(mirrorRow).forEach((row, y) =>
        [...row].forEach((ch, x) => {
          if (!isEye(key, y, ch)) return;
          const at = x + (FACE - row.length) / 2 - left; // (a hat may sit half a pixel to the side)
          for (const col of [Math.floor(at), Math.ceil(at)]) expect(opaque(col, down + y - top), key).toBe(false);
        }),
      );
    }
  });

  it("have no gaps when they are worn at an angle", () => {
    const inside = (uri) => decodeURIComponent(uri).replace(/^.*?<rect/s, "<rect");
    const straight = pixelUri(HATS.farm, PAINTS);
    const tilted = pixelUri(HATS.farm, PAINTS, true);
    expect(tilted).not.toBe(straight);
    expect(inside(tilted).endsWith(inside(straight))).toBe(true); // the drawing itself lies on top, as it was
    expect(inside(tilted)).toContain('y="4.5"'); // and between its rows something closes the seam
  });
});
