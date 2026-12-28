import { describe, expect, it } from "vitest";
import { sayNext } from "./useSaying.js";

describe("when there is more to say than fits into the line", () => {
  it("says one thing after the other, and starts anew", () => {
    const ids = ["right", "first", "next"];
    expect(sayNext(ids, ["right"])).toEqual(["right", "first"]);
    expect(sayNext(ids, ["right", "first"])).toEqual(["right", "first", "next"]);
    expect(sayNext(ids, ["right", "first", "next"])).toEqual(["right"]);
  });

  it("goes back for what has only been known later", () => {
    const ids = ["right", "first", "next"];
    expect(sayNext(ids, ["right", "next"])).toEqual(["right", "next", "first"]);
    expect(sayNext(ids, ["right", "next", "first"])).toEqual(["right"]);
  });

  it("has nothing else to say", () => {
    expect(sayNext(["next"], ["next"])).toEqual(["next"]);
  });

  it("goes on when something isn't to be said any more", () => {
    expect(sayNext(["right", "next"], ["right", "best"])).toEqual(["right", "best", "next"]);
    expect(sayNext(["right", "next"], ["right", "next", "best"])).toEqual(["right"]);
  });
});
