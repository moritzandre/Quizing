import { createHash } from "node:crypto";
import { setImmediate as breathe } from "node:timers/promises";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { challengeOf, openAccount } from "./account.js";

const HOUR = 60 * 60_000;
const ME = { user_id: "1", login: "nova_plays" };
const NAMES = { 1: "Nova_Plays", 2: "Somebody" };
/** The browser's own one calculates somewhere else, and nobody knows when it is done. */
const quick = {
  getRandomValues: (list) => crypto.getRandomValues(list),
  subtle: { digest: async (_, bytes) => createHash("sha256").update(bytes).digest() },
};

/* A Twitch of our own, with everything the log-in asks of it. */
let twitch;
function openTwitch() {
  let n = 0;
  const live = new Map(); // access token → whose it is, and what it may do
  const refresh = new Map(); // refresh token → the same
  const codes = new Map(); // code → the same, and the question it answers
  const answer = (status, body = {}) => new Response(status === 204 ? null : JSON.stringify(body), { status });
  const hand = (what) => {
    n++;
    live.set(`access-${n}`, what);
    refresh.set(`refresh-${n}`, what);
    return answer(200, {
      access_token: `access-${n}`,
      refresh_token: `refresh-${n}`,
      scope: what.scopes,
      expires_in: 1,
    });
  };
  const self = {
    asked: [], // "POST /token", …
    away: false, // nobody answers
    api: () => answer(200, { data: [] }), // what the API says to those who may ask
    live,
    refresh,
    answer,
    /** The person says yes in the small window. */
    agree(url, who = ME) {
      const ask = new URL(url).searchParams;
      const code = `code-${++n}`;
      codes.set(code, { ...who, scopes: ask.get("scope").split(" "), ask });
      return { state: ask.get("state"), code, error: null };
    },
    async fetch(address, { method = "GET", headers = {}, body } = {}) {
      const url = new URL(address);
      const path = url.pathname.replace(/^\/(oauth2|helix)/, "");
      self.asked.push(`${method} ${path}`);
      if (self.away) throw new TypeError("Failed to fetch");
      const token = headers.Authorization?.split(" ")[1];
      if (url.host === "api.twitch.tv") {
        if (!live.has(token) || headers["Client-Id"] !== "quiz") return answer(401, { message: "Invalid OAuth token" });
        const who = live.get(token);
        if (path === "/users") return answer(200, { data: [{ id: who.user_id, display_name: NAMES[who.user_id] }] });
        return self.api(url, who);
      }
      if (path === "/validate") return live.has(token) ? answer(200, live.get(token)) : answer(401);
      expect(body.get("client_id")).toBe("quiz");
      if (path === "/revoke") return answer(live.delete(body.get("token")) ? 200 : 400);
      if (body.get("grant_type") === "refresh_token") {
        const who = refresh.get(body.get("refresh_token"));
        refresh.delete(body.get("refresh_token")); // works once
        return who ? hand(who) : answer(400, { message: "Invalid refresh token" });
      }
      const given = codes.get(body.get("code"));
      const right =
        given &&
        (await challengeOf(body.get("code_verifier"), quick)) === given.ask.get("code_challenge") &&
        body.get("redirect_uri") === given.ask.get("redirect_uri");
      return right ? hand({ user_id: given.user_id, login: given.login, scopes: given.scopes }) : answer(400);
    },
  };
  return self;
}

/* A browser of our own: one window, those it opens, and the line between them. */
let lines, windows, heard;
class Line {
  constructor(name) {
    this.name = name;
    lines.add(this);
  }
  postMessage(data) {
    for (const other of lines)
      if (other !== this && other.name === this.name) queueMicrotask(() => other.onmessage?.({ data }));
  }
  close() {
    lines.delete(this);
  }
}
const store = new Map();
function openPage(more) {
  return Object.assign(new EventTarget(), {
    crypto: quick,
    location: { origin: "https://nova.example", pathname: "/quiz/", hash: "#/studio" },
    screenX: 100,
    outerWidth: 1300,
    BroadcastChannel: Line,
    fetch: (...args) => twitch.fetch(...args),
    sessionStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
      removeItem: (key) => store.delete(key),
    },
    open(url, name, features) {
      const win = { url, name, features, opener: page, closed: false, location: {}, close: () => (win.closed = true) };
      win.kept = new Map(store); // (what the tab remembers, a window that it opens knows as well)
      win.sessionStorage = { clear: () => win.kept.clear() };
      windows.push(win);
      return win;
    },
    ...more,
  });
}
const event = (name, more) => Object.assign(new Event(name), more);
const every = (ms, act) => {
  const timer = setInterval(() => act(ms), ms);
  return () => clearInterval(timer);
};
/** Lets everything happen that is already on its way. */
const settle = async () => {
  for (let i = 0; i < 40; i++) await breathe();
};
const pass = async (ms) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};

let page, account;
const open = (more = {}) => {
  page = openPage(more.page);
  account = openAccount({ clientId: "quiz", page, every, ...more, ...(more.page && { page }) });
  return account;
};
/** What twitch-login.html does with the answer. */
const comeBack = async (answer) => {
  const line = new Line("twitch-login");
  line.onmessage = ({ data }) => heard.push(data);
  line.postMessage(answer);
  await settle();
  line.close();
};
const logIn = async (how, who) => {
  const done = account.logIn(how);
  await settle();
  await comeBack(twitch.agree(windows.at(-1).location.href, who));
  return done;
};
const count = (what) => twitch.asked.filter((one) => one === what).length;
/** Something happens while an answer to this kind of question is on its way; the answer waits for it. */
const meanwhile = (path, act) => {
  const { fetch } = twitch;
  twitch.fetch = async (url, init) => {
    const res = await fetch(url, init);
    if (new URL(url).pathname.endsWith(path)) await act(res);
    return res;
  };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  [lines, windows, heard] = [new Set(), [], []];
  store.clear();
  twitch = openTwitch();
});
afterEach(() => vi.useRealTimers());

describe("the log-in", () => {
  it("proves in the end that it was this page that asked (the example of RFC 7636)", async () => {
    expect(await challengeOf("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });

  it("takes place in a small window, and asks for no more than reading", async () => {
    open();
    const done = account.logIn();
    // in the very click, or the browser takes it for advertising
    expect(windows).toMatchObject([{ url: "about:blank", features: "popup,width=500,height=800,left=500,top=0" }]);
    expect(account.get()).toMatchObject({ who: null, asking: true });
    await settle();
    const url = new URL(windows[0].location.href);
    const { state, code_challenge, ...asked } = Object.fromEntries(url.searchParams);
    expect(url.origin + url.pathname).toBe("https://id.twitch.tv/oauth2/authorize");
    expect(asked).toEqual({
      response_type: "code",
      client_id: "quiz",
      redirect_uri: "https://nova.example/quiz/twitch-login.html",
      scope: "user:read:chat",
      code_challenge_method: "S256",
    });
    expect([state, code_challenge]).toEqual(Array(2).fill(expect.stringMatching(/^[\w-]{43}$/)));
    expect(state).not.toBe(code_challenge);

    await comeBack(twitch.agree(url));
    expect(await done).toEqual({ ok: true });
    expect(heard).toEqual([{ heard: state }]); // so that the small window knows that it can go
    expect(windows[0].closed).toBe(true);
    expect(account.get()).toEqual({
      who: { id: "1", login: "nova_plays", name: "Nova_Plays" },
      scopes: ["user:read:chat"],
      asking: false,
      trouble: null,
    });
    expect([account.may(["user:read:chat"]), account.may(["user:read:chat", "clips:edit"])]).toEqual([true, false]);
    expect(lines.size).toBe(0);
  });

  it("takes place in a window that nobody can have prepared, and that has no hold on this page", async () => {
    // (a link can open this very page under any name, and then `open` would find it under that name)
    open();
    store.set("quiznight.viewers", "their names");
    await logIn();
    expect(windows).toMatchObject([{ name: "_blank", opener: null }]);
    expect([windows[0].kept.size, store.get("quiznight.viewers")]).toEqual([0, "their names"]);
  });

  it("only believes the answer to its own question", async () => {
    open();
    account.logIn();
    await settle();
    const mine = twitch.agree(windows[0].location.href);
    for (const foreign of [{ ...mine, state: "another" }, { code: mine.code }, "hello", null]) await comeBack(foreign);
    expect(heard).toEqual([]);
    expect(account.get()).toMatchObject({ who: null, asking: true });
    await comeBack(mine);
    expect(account.get().who.id).toBe("1");
  });

  it.each([
    ["blocked", { page: { open: () => null } }, null],
    ["insecure", { page: { crypto: { getRandomValues: () => {} } } }, null],
    ["denied", {}, ({ state }) => ({ state, code: null, error: "access_denied" })],
    ["failed", {}, ({ state }) => ({ state, code: null, error: "redirect_mismatch" })],
    ["failed", {}, ({ state }) => ({ state, code: "made-up", error: null })],
    ["offline", {}, (answer) => ((twitch.away = true), answer)],
  ])("says so when it is %s", async (reason, how, twist) => {
    open(how);
    const done = account.logIn();
    await settle();
    if (twist) await comeBack(twist(twitch.agree(windows[0].location.href)));
    expect(await done).toEqual({ ok: false, reason });
    expect(account.get()).toEqual({ who: null, scopes: [], asking: false, trouble: reason });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("doesn't trust a window that looks closed: the answer may still come", async () => {
    open();
    const done = account.logIn();
    await settle();
    windows[0].closed = true;
    await pass(1000);
    expect(account.get().trouble).toBe(null); // (its last words may be on their way)
    await pass(1000);
    expect(account.get()).toMatchObject({ asking: true, trouble: "closed" });
    await comeBack(twitch.agree(windows[0].location.href));
    expect(await done).toEqual({ ok: true });
    expect(account.get()).toMatchObject({ asking: false, trouble: null });
  });

  it("can be called off, and then nobody listens any more", async () => {
    open();
    const done = account.logIn();
    await settle();
    const late = twitch.agree(windows[0].location.href);
    account.cancel();
    expect(await done).toEqual({ ok: false, reason: "closed" });
    expect(windows[0].closed).toBe(true);
    await comeBack(late);
    expect(account.get()).toEqual({ who: null, scopes: [], asking: false, trouble: null });
    expect([heard, count("POST /token"), vi.getTimerCount()]).toEqual([[], 0, 0]);
    // not even when the answer is being looked at already
    meanwhile("/validate", () => account.cancel());
    expect(await logIn()).toEqual({ ok: false, reason: "closed" });
    expect(account.get().who).toBe(null);
    expect(twitch.live.size).toBe(0); // (Twitch has let somebody in, and that is taken back)
  });

  it("can be started once more, and then only the second one counts", async () => {
    open();
    const first = account.logIn();
    await settle();
    const late = twitch.agree(windows[0].location.href);
    const second = logIn();
    expect(windows.map(({ closed }) => closed)).toEqual([true, false]);
    expect(await first).toEqual({ ok: false, reason: "closed" });
    expect(await second).toEqual({ ok: true });
    await comeBack(late);
    expect(count("POST /token")).toBe(1);
  });
});

describe("somebody who is logged in", () => {
  beforeEach(async () => {
    open();
    await logIn();
    twitch.asked.length = 0;
  });
  /** Twitch's tokens are good for four hours. */
  const runOut = () => twitch.live.clear();

  it("is asked for more in addition to what is allowed already", async () => {
    const names = new Set();
    account.subscribe(({ who }) => names.add(who.name));
    account.memory.write({ said: ["hello"] });
    expect(await logIn({ scopes: ["clips:edit"] })).toEqual({ ok: true });
    expect([...names]).toEqual(["Nova_Plays"]); // never in small letters in between
    expect(account.memory.read()).toEqual({ said: ["hello"] }); // (a show may be going on)
    const asked = new URL(windows[1].location.href).searchParams;
    expect(asked.get("scope")).toBe("user:read:chat clips:edit");
    expect(asked.has("force_verify")).toBe(false);
    expect(account.may(["user:read:chat", "clips:edit"])).toBe(true);
    // a no takes nothing away
    const done = account.logIn({ scopes: ["user:write:chat"] });
    await settle();
    await comeBack({ ...twitch.agree(windows[2].location.href), code: null, error: "access_denied" });
    expect(await done).toEqual({ ok: false, reason: "denied" });
    expect(account.get()).toMatchObject({ who: { name: "Nova_Plays" }, scopes: ["user:read:chat", "clips:edit"] });
    // and somebody else hasn't allowed anything yet
    await logIn({ other: true }, { user_id: "2", login: "somebody" });
    expect(new URL(windows[3].location.href).searchParams.get("scope")).toBe("user:read:chat");
  });

  it("can hand over to somebody else, who isn't mixed up with them", async () => {
    account.memory.write({ said: ["hello"] });
    await logIn({ other: true }, { user_id: "2", login: "somebody" });
    expect(new URL(windows[1].location.href).searchParams.get("force_verify")).toBe("true");
    expect(account.get().who).toEqual({ id: "2", login: "somebody", name: "Somebody" });
    expect(account.memory.read()).toBe(null);
    expect([...twitch.live.values()].map((one) => one.user_id)).toEqual(["2"]); // the first one is logged out
  });

  it("doesn't notice when the token runs out: it is renewed once, for all who need one", async () => {
    twitch.api = (url) => twitch.answer(200, { data: [url.search] });
    runOut();
    let go;
    meanwhile("/late", ({ status }) => status === 401 && new Promise((done) => (go = done)));
    const late = account.helix("GET", "/late"); // it hears of it when the others have a new one already
    const all = await Promise.all([
      account.helix("GET", "/a", { login: ["x", "y"], first: 1 }),
      account.helix("POST", "/b", {}, { x: 1 }),
      account.helix("GET", "/c"),
    ]);
    expect(all.map(({ ok, data }) => [ok, data])).toEqual([
      [true, ["?login=x&login=y&first=1"]],
      [true, [""]],
      [true, [""]],
    ]);
    go();
    expect(await late).toMatchObject({ ok: true });
    expect(count("POST /token")).toBe(1);
    expect(account.get().who.name).toBe("Nova_Plays");
  });

  it("leaves nothing to somebody else who logs in while the token is being renewed", async () => {
    let first = true;
    meanwhile("/token", () => {
      if (!first) return;
      first = false;
      return logIn({ other: true }, { user_id: "2", login: "somebody" });
    });
    runOut();
    // what the first one has begun isn't finished under the other one's name …
    expect(await account.helix("POST", "/x")).toMatchObject({ ok: false, reason: "gone" });
    expect(count("POST /x")).toBe(1);
    // … and the new token that nobody needs any more is good for nothing
    expect([...twitch.live.values()].map((one) => one.user_id)).toEqual(["2"]);
  });

  it("keeps the token when only the permission is missing: renewing it would change nothing", async () => {
    twitch.api = () => twitch.answer(401, { message: "Missing scope: clips:edit" });
    expect(await account.helix("POST", "/clips")).toEqual({
      ok: false,
      reason: "scope",
      status: 401,
      message: "Missing scope: clips:edit",
    });
    expect(twitch.asked).toEqual(["POST /clips", "GET /validate"]);
  });

  it.each([
    [400, "failed", 1],
    [403, "unavailable", 1],
    [404, "failed", 1],
    [429, "limit", 1],
    [500, "offline", 1],
    [503, "offline", 2], // Twitch asks for one more try
  ])("hears what a %i means", async (status, reason, times) => {
    twitch.api = () => twitch.answer(status);
    expect(await account.helix("GET", "/x")).toEqual({ ok: false, reason, status, message: "" });
    expect(count("GET /x")).toBe(times);
  });

  it("isn't told that something is forbidden because Twitch has stumbled just when the token ran out", async () => {
    const { fetch } = twitch;
    twitch.fetch = async () => {
      twitch.fetch = fetch;
      return twitch.answer(503);
    };
    runOut();
    expect(await account.helix("GET", "/x")).toMatchObject({ ok: true });
  });

  it("is asked for every hour, and is gone when Twitch says so", async () => {
    await pass(HOUR - 10_000);
    expect(twitch.asked).toEqual([]);
    await pass(15_000);
    expect(twitch.asked).toEqual(["GET /validate"]);
    runOut();
    twitch.refresh.clear(); // taken back at twitch.tv/settings/connections
    await pass(HOUR);
    expect(account.get()).toEqual({ who: null, scopes: [], asking: false, trouble: "gone" });
    expect(await account.helix("GET", "/x")).toMatchObject({ ok: false, reason: "gone" });
    expect(count("GET /x")).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("isn't thrown out because nobody answers", async () => {
    twitch.away = true;
    await pass(HOUR + 5000);
    expect(await account.helix("GET", "/x")).toMatchObject({ ok: false, reason: "offline" });
    expect(account.get().who.id).toBe("1");
    twitch.away = false;
    twitch.asked.length = 0;
    await pass(5 * 60_000 + 5000);
    expect(twitch.asked).toEqual(["GET /validate"]); // sooner than in an hour
  });

  it("is forgotten at the log-out, whether Twitch hears it or not", async () => {
    account.memory.write({ said: ["hello"] });
    await account.logOut();
    expect(twitch.asked).toEqual(["POST /revoke"]);
    expect(twitch.live.size).toBe(0);
    expect(account.get()).toEqual({ who: null, scopes: [], asking: false, trouble: null });
    expect(account.memory.read()).toBe(null);
    account.subscribe(() => {});
    page.dispatchEvent(new Event("pagehide"));
    expect(store.size).toBe(0);

    await logIn();
    twitch.away = true;
    await account.logOut();
    expect(account.get().who).toBe(null);
  });

  it.each([
    ["new tokens", "/token", () => (runOut(), account.helix("GET", "/x"))],
    ["the name", "/users", () => logIn({ other: true }, { user_id: "2", login: "somebody" })],
  ])("stays logged out when that happens while Twitch is looking for %s", async (_, path, act) => {
    meanwhile(path, () => account.logOut());
    await act();
    expect(account.get()).toEqual({ who: null, scopes: [], asking: false, trouble: null });
    expect(await account.helix("GET", "/x")).toMatchObject({ ok: false, reason: "gone" });
    expect(twitch.live.size).toBe(0); // (not even those that came too late are good for anything)
  });

  it("never lets the tokens out of its hands", async () => {
    const news = [];
    account.subscribe((state) => news.push(state));
    await account.check();
    await logIn({ scopes: ["clips:edit"] });
    expect(news.length).toBeGreaterThan(2);
    expect(JSON.stringify([news, account.get(), await account.helix("GET", "/x")])).not.toMatch(
      /access-|refresh-|code-/,
    );
    expect(store.size).toBe(0);
  });
});

describe("a page that is loaded anew", () => {
  /** The page goes; `more` = how it comes back. */
  const reload = async (more) => {
    page.dispatchEvent(event("pagehide"));
    const left = store.size;
    open(more);
    await settle();
    return left;
  };
  beforeEach(async () => {
    open();
    await logIn({ scopes: ["clips:edit"] });
    account.subscribe(() => {});
  });

  it("finds the log-in, and leaves nothing lying about for the windows it opens", async () => {
    twitch.asked.length = 0;
    account.memory.write({ said: ["hello"] });
    expect(store.size).toBe(0);
    expect(await reload()).toBe(1);
    expect(account.memory.read()).toEqual({ said: ["hello"] });
    expect(account.get()).toMatchObject({
      who: { id: "1", name: "Nova_Plays" },
      scopes: ["user:read:chat", "clips:edit"],
    });
    expect(store.size).toBe(0);
    expect(twitch.asked).toEqual(["GET /validate"]);
  });

  it("asks once more after a while: it may be somebody else who is sitting there by then", async () => {
    page.dispatchEvent(event("pagehide"));
    vi.setSystemTime(Date.now() + 11 * 60_000);
    open();
    expect(account.get().who).toBe(null);
    expect(store.size).toBe(0);
  });

  it("is told when the log-in has ended in the meantime", async () => {
    twitch.live.clear();
    twitch.refresh.clear();
    await reload();
    expect(account.get()).toMatchObject({ who: null, trouble: "gone" });
  });

  it("doesn't keep what nobody uses, nor what nobody would pick up where the page comes back", async () => {
    await reload(); // nobody asks for news on this one
    expect(await reload()).toBe(0);
    expect(account.get().who).toBe(null);
    for (const [hash, left] of [
      ["#/play", 1],
      ["#/", 0], // the studio is still open, but this is the way home
      ["", 0],
    ]) {
      await logIn();
      account.subscribe(() => {});
      page.location.hash = hash;
      expect(await reload()).toBe(left);
      expect(!!account.get().who).toBe(!!left);
    }
  });

  it("knows what has happened while the browser had put it aside", async () => {
    // back with one press, nothing in between
    const before = account;
    page.dispatchEvent(event("pagehide"));
    page.dispatchEvent(event("pageshow", { persisted: true }));
    await settle();
    expect(before.get().who.id).toBe("1");
    expect(store.size).toBe(0);
    // logged out on the page in between
    const old = page;
    old.dispatchEvent(event("pagehide"));
    await open().logOut();
    old.dispatchEvent(event("pageshow", { persisted: true }));
    expect(before.get().who).toBe(null);
  });

  it("isn't troubled by rubbish, nor by a browser that keeps nothing", async () => {
    for (const rubbish of ["{", "null", "7", '{"access":1,"at":9e99}']) {
      store.set("quiznight.twitch", rubbish);
      expect(open().get().who).toBe(null);
      expect(store.size).toBe(0);
    }
    const refuse = () => {
      throw new Error("not allowed");
    };
    open({ page: { sessionStorage: { getItem: refuse, setItem: refuse, removeItem: refuse } } });
    await logIn();
    account.subscribe(() => {});
    page.dispatchEvent(event("pagehide"));
    expect(account.get().who.id).toBe("1");
  });
});

describe("a site that has no application at Twitch", () => {
  it("does nothing at all", async () => {
    store.set("quiznight.twitch", "somebody else's");
    const quiet = openPage({ addEventListener: () => expect.unreachable() });
    const { get, may } = openAccount({ clientId: "", page: quiet, every: () => expect.unreachable() });
    expect([get().who, may([])]).toEqual([null, false]);
    expect([twitch.asked, store.size]).toEqual([[], 1]);
  });
});
