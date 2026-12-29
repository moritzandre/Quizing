import { beforeEach, describe, expect, it, vi } from "vitest";

/** A storage of the browser: what is in it are its own properties, like in the real one. */
class Shelf {
  getItem(key) {
    return Object.hasOwn(this, key) ? this[key] : null;
  }
  setItem(key, value) {
    this[key] = String(value);
  }
  removeItem(key) {
    delete this[key];
  }
}
const shelf = (content = {}) => Object.assign(new Shelf(), content);
const saved = (data) => JSON.stringify({ v: 1, data });
const quiz = (title) => ({ id: title, title, rounds: [{ id: "r", type: "classic", questions: [{ q: "?", a: "!" }] }] });

let local, tab;
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_SUPABASE_URL", "https://abc.supabase.co");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "key");
  local = shelf({
    "quiznight.lang": "de",
    "quiznight.quizzes": saved([quiz("Omas Geburtstag"), null]),
    "quiznight.leaderboard": saved([{}, {}]),
    "quiznight.show": "x",
    "quiznight.showKey.seat": "x",
    "quiznight.somethingNew": "x",
    "quiznight-quizzes": JSON.stringify([quiz("Von früher")]),
    "sb-abc-auth-token": JSON.stringify({ user: { email: "host@example.org" } }),
    "sb-abc-auth-token-code-verifier": "x",
    // what other pages of the same address have put there
    "sb-other-auth-token": "x",
    quiznightmare: "x",
    recipes: "x",
  });
  tab = shelf({ "quiznight.roomCode": "ABCD", scroll: "12" });
  vi.stubGlobal("window", { localStorage: local, sessionStorage: tab });
});

describe("delete everything", () => {
  it("takes all of ours, in every storage, and leaves alone what other pages have put there", async () => {
    const { forgetEverything } = await import("./forget.js");
    await forgetEverything();
    expect(Object.keys(local)).toEqual(["sb-other-auth-token", "quiznightmare", "recipes"]);
    expect(Object.keys(tab)).toEqual(["scroll"]);
  });

  it("asks whoever still holds something to let go first, or it would be back at once", async () => {
    const { beforeForgetting, forgetEverything } = await import("./forget.js");
    beforeForgetting(() => {
      throw new Error("this one can't");
    });
    beforeForgetting(async () => local.setItem("quiznight.game", "written down for the last time"));
    const gone = vi.fn();
    beforeForgetting(gone)();
    await forgetEverything();
    expect(local.getItem("quiznight.game")).toBe(null);
    expect(gone).not.toHaveBeenCalled();
  });

  it("doesn't wait for them with what is there: whoever looks meanwhile finds nothing", async () => {
    const { beforeForgetting, forgetEverything } = await import("./forget.js");
    let goodbye;
    beforeForgetting(() => new Promise((said) => (goodbye = said)));
    const done = forgetEverything();
    await vi.waitFor(() => expect(Object.keys(local)).toEqual(["sb-other-auth-token", "quiznightmare", "recipes"]));
    local.setItem("quiznight.show", "written down for the last time");
    goodbye();
    await done;
    expect(local.getItem("quiznight.show")).toBe(null);
  });

  it("reaches the other tabs, which would bring the old quizzes back", async () => {
    const other = await import("./forget.js");
    const started = new Promise((anew) => {
      const stop = other.onForgotten(() => (stop(), anew(Object.keys(local))));
    });
    vi.resetModules();
    const { forgetEverything, onForgotten } = await import("./forget.js");
    const here = vi.fn();
    const stop = onForgotten(here);
    await forgetEverything();
    local.setItem("quiznight.quizzes", "written by the other tab");
    expect(await started).not.toContain("quiznight.quizzes");
    expect(here).not.toHaveBeenCalled(); // (this page loads itself anew when it is ready)
    stop();
  });

  it("says before what there is to lose", async () => {
    const { whatIsStored } = await import("./forget.js");
    const { groups, quizzes, game, evenings, host } = await whatIsStored();
    expect([...groups].sort()).toEqual([
      "database",
      "evenings",
      "guest",
      "looks",
      "other",
      "quizzes",
      "room",
      "studio",
    ]);
    expect(quizzes.map((q) => q.title)).toEqual(["Omas Geburtstag"]);
    expect([game, evenings, host]).toEqual([null, 2, true]);
  });

  it("knows of a show that is open in another tab, for that one ends as well", async () => {
    const { whatIsStored } = await import("./forget.js");
    const isOn = async (now) => {
      local["quiznight.show"] = JSON.stringify({ v: 1, ...now });
      return (await whatIsStored()).groups.has("show");
    };
    const minutesAgo = (n) => ({ at: Date.now() - n * 60_000 });
    expect(await isOn(minutesAgo(1.5))).toBe(true);
    expect(await isOn({ ...minutesAgo(1.5), over: true })).toBe(false);
    expect(await isOn(minutesAgo(5))).toBe(false); // (a tab that was closed doesn't say anything any more)
    expect(await isOn({})).toBe(false);
    tab["quiznight.viewers"] = "x"; // (this very tab)
    expect(await isOn({})).toBe(true);
  });

  it("finds nothing where nothing may be stored", async () => {
    vi.stubGlobal("window", {
      get localStorage() {
        throw new Error("denied");
      },
      get sessionStorage() {
        throw new Error("denied");
      },
    });
    const { forgetEverything, whatIsStored } = await import("./forget.js");
    await forgetEverything();
    expect((await whatIsStored()).groups.size).toBe(0);
  });
});
