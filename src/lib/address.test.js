import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { airPage, guestPage, hashFor, isKey, linkTo, parseHash, withoutHash } from "./address.js";

const KEY = "aB3_-".repeat(12) + "wxyz";

/** A tab, as far as an address is concerned. */
function tab(hash, { memory = {}, framed = false } = {}) {
  const win = {
    location: { hash },
    history: { replaceState: (_state, _title, to) => (win.location.hash = to) },
    sessionStorage: {
      getItem: (k) => memory[k] ?? null,
      setItem: (k, v) => (memory[k] = v),
      removeItem: (k) => delete memory[k],
    },
    memory,
  };
  win.window = win;
  win.parent = win.top = framed ? {} : win;
  return win;
}

/** What happens in a tab before the app is loaded. */
const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const NAMES = ["location", "sessionStorage", "history", "document", "localStorage", "window"];
const early = new Function(...NAMES, /<script>([^]*?)<\/script>/.exec(html)[1]);
const run = (win) => early(...NAMES.map((name) => win[name]));

describe("addresses", () => {
  it("lead to a page and back", () => {
    for (const hash of ["#/", "#/play", "#/builder", "#/leaderboard", "#/admin", "#/me", "#/studio", "#/privacy"]) {
      const { seg } = parseHash(hash);
      expect(hashFor({ name: seg || "home" })).toBe(hash);
    }
    expect(hashFor({ name: "setup", quiz: { id: "q1" } })).toBe("#/setup/q1");
    for (const name of ["join", "present", "host"]) expect(hashFor({ name, code: "ABC123" })).toBe(`#/${name}/ABC123`);
    expect(linkTo("#/join/ABC", { origin: "https://a.example", pathname: "/Quiz/" })).toBe(
      "https://a.example/Quiz/#/join/ABC",
    );
  });

  it("of an open room lead where they always have", () => {
    expect(guestPage(tab("#/join/ABC123"))).toEqual({ name: "join", code: "ABC123" });
    expect(guestPage(tab("#/present/ABC123"))).toEqual({ name: "present", code: "ABC123" });
    expect(guestPage(tab("#/host/ABC123"))).toEqual({ name: "host", code: "ABC123" });
    expect(guestPage(tab("#/me"))).toEqual({ name: "me" });
    for (const hash of ["", "#/", "#/play", "#/setup/x", "#/present", "#/stage"])
      expect(guestPage(tab(hash))).toBeNull();
  });

  it("of a show lose their key at once, and the tab remembers it", () => {
    expect(isKey(KEY)).toBe(true);
    const win = tab(`#/join/${KEY}`);
    expect(guestPage(win)).toEqual({ name: "seat", code: KEY });
    expect(win.location.hash).toBe("#/join");
    expect(guestPage(win)).toEqual({ name: "seat", code: KEY }); // loaded again
    expect(guestPage(tab(`#/host/${KEY}`))).toEqual({ name: "helper", code: KEY });
    expect(guestPage(tab(`#/live/${KEY}`))).toEqual({ name: "live", code: KEY });
    expect(hashFor({ name: "seat", code: KEY })).toBe("#/join");
    expect(hashFor({ name: "helper", code: KEY })).toBe("#/host");
  });

  it("without their key stay where they are: the page says what to do", () => {
    expect(guestPage(tab("#/join"))).toEqual({ name: "seat", code: null });
    expect(guestPage(tab("#/live"))).toEqual({ name: "live", code: null });
    expect(guestPage(tab("#/live", { memory: { "quiznight.link.live": "<script>" } }))).toEqual({
      name: "live",
      code: null,
    });
    const noMemory = tab(`#/live/${KEY}`);
    noMemory.sessionStorage = null;
    expect(guestPage(noMemory)).toEqual({ name: "live", code: KEY });
  });

  it("still work with something glued to them, and are no code of a room when their end is missing", () => {
    const pages = Object.entries({ join: "seat", host: "helper", live: "live" });
    const early = [() => {}, run]; // (with and without what happens before the app is loaded)
    for (const [seg, name] of pages)
      for (const first of early) {
        for (const end of [".", ")", "?", "**", "/", "/#", "%3E", "?x=1", ",and"]) {
          const win = tab(`#/${seg}/${KEY}${end}`);
          first(win);
          expect(guestPage(win), end).toEqual({ name, code: KEY });
          expect(win.location.hash).toBe(`#/${seg}`);
        }
        for (const cut of [KEY.slice(0, 63), `${KEY.slice(0, 63)}.`, KEY.slice(1), KEY.slice(0, 9)]) {
          const win = tab(`#/${seg}/${cut}`, { memory: { [`quiznight.link.${seg}`]: KEY } });
          first(win);
          expect(guestPage(win), cut).toEqual({ name, code: null }); // (and not the show of another evening)
          expect(win.location.hash).toBe(`#/${seg}`);
          expect(JSON.stringify(win.memory)).not.toContain(cut.slice(0, 9));
          expect(guestPage(win), cut).toEqual({ name, code: null }); // (loaded again)
        }
      }
  });

  it("have lost their key before the app is loaded", () => {
    for (const [seg, name] of Object.entries({ join: "seat", host: "helper", live: "live" })) {
      const win = tab(`#/${seg}/${KEY}`);
      run(win);
      expect(win.location.hash).toBe(`#/${seg}`);
      expect(guestPage(win)).toEqual({ name, code: KEY });
      run(win); // (loaded again: there is none in the address, and the one it knows is kept)
      expect(guestPage(win)).toEqual({ name, code: KEY });
    }
    for (const hash of ["#/join/ABC123", "#/play", "", `#/setup/${KEY}`]) {
      const win = tab(hash);
      run(win);
      expect(win.location.hash).toBe(hash);
    }
    const noMemory = tab(`#/live/${KEY}`);
    noMemory.sessionStorage = null;
    run(noMemory);
    expect(guestPage(noMemory)).toEqual({ name: "live", code: KEY });
  });

  it("decide whether a host's access to Twitch, left there by the page before, stays", () => {
    const left = (hash, how) => {
      const win = tab(hash, { ...how, memory: { "quiznight.twitch": "x" } });
      run(win);
      return "quiznight.twitch" in win.memory;
    };
    for (const hash of ["#/studio", "#/play"]) expect(left(hash)).toBe(true);
    for (const hash of ["", "#/", "#/player", "#/present/ABC123", `#/live/${KEY}`]) expect(left(hash)).toBe(false);
    expect(left("#/stage", { framed: true })).toBe(true);
  });

  it("know a part of a page from a page", () => {
    expect(guestPage(tab("#/stage", { framed: true }))).toEqual({ name: "stage" });
  });

  it("never bring the host's front door into a stream", () => {
    const cutOff = tab(`#/live/${KEY.slice(0, 40)}`, { memory: { "quiznight.link.live": KEY } });
    expect(guestPage(cutOff)).toEqual({ name: "live", code: null }); // (and not the show of another evening)
  });

  it("keep to themselves which room it is while somebody else's script has a look at them", () => {
    const page = "https://a.example/Quiz/?x=1";
    const win = { location: new URL(`${page}#/present/ABC123`), history: { state: { n: 1 } } };
    win.history.replaceState = (state, _title, to) => {
      win.history.state = state;
      win.location = new URL(to, win.location);
    };
    expect(withoutHash(() => win.location.href, win)).toBe(page);
    expect(() =>
      withoutHash(() => {
        throw new Error("no player today");
      }, win),
    ).toThrow("no player today");
    expect([win.location.href, win.history.state]).toEqual([`${page}#/present/ABC123`, { n: 1 }]);
    win.history.replaceState = () => {
      throw new Error("too often");
    };
    expect(withoutHash(() => "a player", win)).toBe("a player");
  });

  it("say whether a page is in a stream, without touching anything", () => {
    const win = tab(`#/live/${KEY}`);
    expect(airPage(win)).toBe("live");
    expect(win.location.hash).toBe(`#/live/${KEY}`);
    expect(airPage(tab("#/stage", { framed: true }))).toBe("stage");
    for (const hash of ["", "#/", "#/play", "#/stage", `#/join/${KEY}`, "#/present/ABC123"])
      expect(airPage(tab(hash))).toBeNull();
  });
});
