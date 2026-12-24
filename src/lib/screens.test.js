import { describe, expect, it } from "vitest";
import { STRINGS } from "../i18n/strings.js";
import {
  SCREEN_BEAT,
  SCREEN_LIFE,
  aboutScreens,
  normalizeScreen,
  normalizeScreens,
  tvNews,
  withScreen,
} from "./screens.js";

const TV = { role: "tv", full: false, can: true, sound: false };
const REMOTE = { role: "remote", full: false, can: true, sound: false };

describe("screens", () => {
  it("only say what is asked of them, whatever they send", () => {
    expect(normalizeScreen({ role: "remote", full: 1, sound: "yes", name: "x" })).toEqual({
      ...REMOTE,
      full: true,
      sound: true,
    });
    for (const junk of [null, 5, "tv", {}, { role: "fridge" }]) expect(normalizeScreen(junk)).toEqual(TV);
    expect(normalizeScreens("junk")).toEqual([]);
    expect(normalizeScreens([null, "junk", { role: "remote" }])).toEqual([REMOTE]);
    expect(normalizeScreens(Array(500).fill({})).length).toBeLessThan(50);
  });

  it("are counted once, and forgotten when they go", () => {
    let list = withScreen({}, "a", { role: "tv" });
    list = withScreen(list, "a", { role: "tv", full: true });
    list = withScreen(list, "b", { role: "remote" });
    expect(list).toEqual({ a: { ...TV, full: true }, b: REMOTE });
    expect(withScreen(list, "a", null)).toEqual({ b: REMOTE });
  });

  it("change nothing when there is nothing new, so that nobody has to be told", () => {
    const list = withScreen({}, "a", { role: "tv" });
    expect(withScreen(list, "a", { role: "tv", more: "junk" })).toBe(list);
    expect(withScreen(list, "somebody else", null)).toBe(list);
  });

  it("can't fill the memory", () => {
    let list = {};
    for (let i = 0; i < 500; i++) list = withScreen(list, `s${i}`, { role: "tv" });
    expect(Object.keys(list).length).toBeLessThan(50);
    expect(withScreen(list, "s0", { role: "tv", full: true }).s0.full).toBe(true); // those who are in still count
  });

  it("may miss two of their beats before they are given up", () => {
    expect(SCREEN_LIFE).toBeGreaterThan(3 * SCREEN_BEAT);
  });
});

describe("aboutScreens", () => {
  const about = (...list) => aboutScreens(list.map(normalizeScreen));

  it("tells TVs from remotes", () => {
    expect(about()).toEqual({ tvs: 0, remotes: 0, can: false, full: false, sound: false });
    expect(about(REMOTE, TV, REMOTE)).toMatchObject({ tvs: 1, remotes: 2 });
  });

  it("wants every TV to fill its display, except for those that can't", () => {
    expect(about({ ...TV, full: true })).toMatchObject({ can: true, full: true });
    expect(about({ ...TV, full: true }, TV)).toMatchObject({ can: true, full: false });
    expect(about({ ...TV, full: true }, { ...TV, can: false })).toMatchObject({ can: true, full: true });
    expect(about({ ...TV, can: false })).toMatchObject({ can: false, full: false });
  });

  it("is content with one TV that makes the sound, and a remote is none", () => {
    expect(about(TV, { ...TV, sound: true }).sound).toBe(true);
    expect(about(TV, { ...REMOTE, sound: true, full: true })).toMatchObject({ sound: false, full: false });
  });
});

describe("tvNews", () => {
  const news = (list, now) => tvNews(aboutScreens(list.map(normalizeScreen)), now);

  it("says what is still to be done, the most urgent thing first", () => {
    expect(news([])).toBe("tvHow");
    expect(news([REMOTE], { asked: true, loud: true })).toBe("tvHow");
    expect(news([TV])).toBe("tvSmall");
    expect(news([{ ...TV, can: false }])).toBe("tvCant");
    expect(news([TV], { asked: true })).toBe("tvPress");
    expect(news([{ ...TV, full: true }])).toBe("tvReady");
    expect(news([{ ...TV, full: true }], { loud: true })).toBe("tvTap");
    expect(news([{ ...TV, full: true, sound: true }], { loud: true })).toBe("tvReady");
  });

  it("has words for all of it", () => {
    for (const key of ["tvHow", "tvPress", "tvTap", "tvReady", "tvSmall", "tvCant"])
      expect(STRINGS.en).toHaveProperty([`devices.${key}`]);
  });
});
