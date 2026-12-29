import { describe, expect, it } from "vitest";
import { isSurely, knownAs } from "./namesakes.js";

const mia = (id, standing, more) => ({ id, name: "Mia", role: "guest", standing, channel: null, ...more });

describe("somebody of the same name", () => {
  it("is recognised when they knock with another device", () => {
    const old = mia("old", "away");
    const again = mia("new", "waiting", { name: " mia" });
    expect(knownAs([old, again], again)).toBe(old);
    expect(knownAs([{ ...old, role: "helper" }, again], again)).toBe(null);
    // two who knock with the same name are both unknown
    expect(knownAs([{ ...old, standing: "waiting" }, again], again)).toBe(null);
  });

  it("may also be the same when they have come in by themselves, but not while the other one is here", () => {
    const old = mia("old", "away", { left: true });
    const again = mia("new", "in");
    expect(knownAs([old, again], again)).toBe(old);
    expect(knownAs([mia("old", "in"), again], again)).toBe(null);
    expect(knownAs([old, again], old)).toBe(null);
  });

  it("gets their own place back, not that of another one", () => {
    const again = mia("new", "waiting", { channel: "mia_live" });
    const [here, gone, hers] = [mia("a", "in"), mia("b", "away"), mia("c", "away", { channel: "mia_live" })];
    expect(knownAs([here, gone, hers, again], again)).toBe(hers);
    expect(knownAs([here, gone, again], again)).toBe(gone); // (rather the one who isn't here at the moment)
    expect(knownAs([here, again], again)).toBe(here);
  });

  it("is only taken for the same without a doubt if nobody would lose their place, and it is the same channel", () => {
    const old = mia("old", "away", { channel: "mia_live" });
    const again = mia("new", "waiting", { channel: "mia_live" });
    expect(isSurely(old, again)).toBe(true);
    expect(isSurely({ ...old, left: true }, again)).toBe(true);
    expect(isSurely({ ...old, channel: null }, { ...again, channel: null })).toBe(true);
    expect(isSurely({ ...old, standing: "in" }, again)).toBe(false);
    expect(isSurely(old, { ...again, channel: "somebody_else" })).toBe(false);
    expect(isSurely(old, { ...again, channel: null })).toBe(false);
  });
});
