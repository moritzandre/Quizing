import { describe, it, expect } from "vitest";
import { ALL_DRAWINGS, EYES, SPRITE_KEYS, isEye, wearsHat } from "./pixelSprites.js";

describe("an avatar's key", () => {
  it("comes from somebody's phone, so it finds a drawing or nothing at all", () => {
    for (const key of ["constructor", "toString", "valueOf", "hasOwnProperty", "__proto__"]) {
      expect([key, ALL_DRAWINGS[key], EYES[key], isEye(key, 3, "K")]).toEqual([key, undefined, undefined, false]);
      expect(wearsHat(key, SPRITE_KEYS[0])).toBe(false);
    }
    expect(ALL_DRAWINGS[SPRITE_KEYS[0]].length).toBeGreaterThan(5);
  });
});
