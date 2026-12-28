import { describe, expect, it } from "vitest";
import { sayNext } from "./useSaying.js";

describe("when there is more to say than fits into the line", () => {
  it("says one thing after the other, and starts anew", () => {
    const ids = ["right", "first", "more"];
    expect(sayNext(ids, ["right"])).toEqual(["right", "first"]);
    expect(sayNext(ids, ["right", "first"])).toEqual(["right", "first", "more"]);
    expect(sayNext(ids, ["right", "first", "more"])).toEqual(["right"]);
  });

  it("goes back for what has only been known later", () => {
    const ids = ["right", "first", "more"];
    expect(sayNext(ids, ["right", "more"])).toEqual(["right", "more", "first"]);
    expect(sayNext(ids, ["right", "more", "first"])).toEqual(["right"]);
  });

  it("has nothing else to say", () => {
    expect(sayNext(["more"], ["more"])).toEqual(["more"]);
  });

  it("goes on when something isn't to be said any more", () => {
    expect(sayNext(["right", "more"], ["right", "best"])).toEqual(["right", "best", "more"]);
    expect(sayNext(["right", "more"], ["right", "more", "best"])).toEqual(["right"]);
  });
});
