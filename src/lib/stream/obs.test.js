import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchObs } from "./obs.js";

const OBS_33 =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36 OBS/33.0.3";
const CHROME = OBS_33.replace(/ OBS.*/, "");
const FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";

/**
 * A window as OBS makes it. `level` = what the streamer has allowed (null = a dock: nothing ever answers), and whoever
 * isn't allowed to ask gets null.
 */
function windowOf({ level = 1, streaming = false, scenes = ["Quiz", "Break"], scene = "Quiz", sources = [] } = {}) {
  const win = Object.assign(new EventTarget(), {
    navigator: { userAgent: OBS_33 },
    document: Object.assign(new EventTarget(), { hidden: false }),
    setTimeout: (...args) => setTimeout(...args),
    setInterval: (...args) => setInterval(...args),
    clearInterval: (id) => clearInterval(id),
    orders: [],
  });
  const answers = (least, what) => (done) => {
    if (level !== null) setTimeout(done, 5, level >= least ? what() : null);
  };
  win.say = (kind, detail) => win.dispatchEvent(new CustomEvent(kind, { detail }));
  win.hide = (hidden) => {
    win.document.hidden = hidden;
    win.document.dispatchEvent(new Event("visibilitychange"));
  };
  win.obsstudio = {
    getControlLevel: answers(0, () => level),
    getStatus: answers(1, () => ({ streaming, recording: false })),
    getScenes: answers(2, () => scenes),
    getCurrentScene: answers(2, () => ({ name: scene, width: 1920, height: 1080 })),
    setCurrentScene(name) {
      win.orders.push(name);
      if (!(level >= 4) || sources.includes(name) || !scenes.includes(name)) return;
      scene = name;
      setTimeout(() => win.say("obsSceneChanged", { name }), 20);
    },
  };
  return win;
}

/** Everything that is under way gets the time it needs. */
const pass = (ms) => vi.advanceTimersByTimeAsync(ms);
const listen = (obs) => {
  const seen = [];
  const stop = obs.subscribe(() => seen.push(obs.get().onAir));
  return { seen, stop };
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("an OBS that is too old for this app", () => {
  const html = readFileSync(new URL("../../../index.html", import.meta.url), "utf8");
  const script = [...html.matchAll(/<script>([^]*?)<\/script>/g)].at(-1)[1];
  const OBS_30 = OBS_33.replace("Chrome/150", "Chrome/103");
  /** Opens a page in this browser: what does index.html say, and does it go on after that? */
  const open = (userAgent, { hash = "#/live", language = "en-US" } = {}) => {
    const page = { says: [], stops: false };
    const body = { appendChild: ({ textContent }) => page.says.push(textContent) };
    new Function("window", "document", "navigator", "location", script)(
      { stop: () => (page.stops = true) },
      { body, createElement: () => ({ style: {} }) },
      { userAgent, language },
      { hash },
    );
    return page;
  };

  it("says so in the picture, and nothing else is loaded", () => {
    expect(open(OBS_30)).toEqual({ says: ["Please update OBS"], stops: true });
    expect(open(OBS_30, { language: "de-DE" }).says).toEqual(["Bitte OBS aktualisieren"]);
  });

  it("is the only one that is held up, and only there", () => {
    const goesOn = { says: [], stops: false };
    for (const browser of [OBS_33, OBS_33.replace("Chrome/150", "Chrome/111"), CHROME, FIREFOX])
      expect(open(browser)).toEqual(goesOn);
    expect(open(OBS_30, { hash: "#/join/ABCD" })).toEqual(goesOn);
  });
});

describe("a page in OBS", () => {
  it("knows whether it is seen by viewers", async () => {
    const win = windowOf({ streaming: true });
    const obs = watchObs(win);
    const { seen } = listen(obs);
    expect(obs.get()).toMatchObject({ inside: true, onAir: false, hidden: false });
    await pass(50);
    expect(obs.get().onAir).toBe(true); // (it isn't hidden, and nobody has said that it is only in the preview)
    win.say("obsSourceActiveChanged", { active: false });
    expect(obs.get().onAir).toBe(false);
    win.say("obsSourceActiveChanged", { active: true });
    win.say("obsStreamingStopped");
    expect(obs.get().onAir).toBe(false);
    win.say("obsStreamingStarted");
    expect(seen).toEqual([true, false, true, false, true]);
  });

  it("isn't on air while it is hidden, and while no stream is running", async () => {
    const win = windowOf({ streaming: true });
    win.document.hidden = true;
    const obs = watchObs(win);
    listen(obs);
    await pass(50);
    expect(obs.get()).toMatchObject({ hidden: true, onAir: false });
    win.hide(false);
    expect(obs.get()).toMatchObject({ hidden: false, onAir: true });

    const quiet = watchObs(windowOf());
    listen(quiet);
    await pass(50);
    expect(quiet.get().onAir).toBe(false);
  });

  it("gives the same answer until something has changed, and tells nobody who has gone", async () => {
    const win = windowOf();
    const obs = watchObs(win);
    const { seen, stop } = listen(obs);
    await pass(50);
    const before = obs.get();
    win.say("obsSourceActiveChanged", { active: true });
    expect(obs.get()).toBe(before);
    expect(seen).toEqual([]);
    stop();
    win.say("obsStreamingStarted");
    expect(obs.get()).toBe(before);
    listen(obs); // (whoever comes back hears the latest)
    await pass(50);
    expect(obs.get().onAir).toBe(false);
  });
});

describe("changing the scene", () => {
  const show = async (win, name) => {
    let done;
    watchObs(win)
      .showScene(name)
      .then((yes) => (done = yes));
    await pass(8000);
    return done;
  };

  it("works with the right to do so", async () => {
    const win = windowOf({ level: 4 });
    expect(await show(win, "Break")).toBe(true);
    expect(win.orders).toEqual(["Break"]);
  });

  it("isn't even tried without that right", async () => {
    for (const level of [0, 1, 2, 3, null]) {
      const win = windowOf({ level });
      expect(await show(win, "Break")).toBe(false);
      expect(win.orders).toEqual([]);
    }
  });

  it("only to a scene that exists, and not to the one that is there already", async () => {
    const win = windowOf({ level: 4 });
    expect(await show(win, "Nowhere")).toBe(false);
    expect(await show(win, "")).toBe(false);
    expect(await show(win, "Quiz")).toBe(true);
    expect(win.orders).toEqual([]);
  });

  it("says when OBS hasn't done it: a source has the same name", async () => {
    const win = windowOf({ level: 4, sources: ["Break"] });
    expect(await show(win, "Break")).toBe(false);
  });
});

describe("whether changing the scene would work", () => {
  /** `lacks()` = what was said last, a while later. */
  const watch = (win) => {
    let said = "nothing yet";
    const stop = watchObs(win).watchScenes(["Quiz", "Break"], (lacks) => (said = lacks));
    const lacks = async () => {
      await pass(6000);
      return said;
    };
    return { lacks, stop };
  };

  it("names the right that only the streamer can give", async () => {
    for (const level of [0, 1, 2, 3]) expect(await watch(windowOf({ level })).lacks()).toBe("rights");
    for (const level of [4, 5]) expect(await watch(windowOf({ level })).lacks()).toBe(null);
  });

  it("knows whether there are such scenes, also after they have got another name", async () => {
    const scenes = ["Quiz", "break"]; // (capitals count)
    const { lacks, stop } = watch(windowOf({ level: 4, scenes }));
    expect(await lacks()).toBe("scenes");
    scenes[1] = "Break";
    expect(await lacks()).toBe(null);
    scenes.pop();
    stop();
    expect(await lacks()).toBe(null);
  });

  it("says nothing as long as OBS doesn't: that is a dock, or an ordinary browser", async () => {
    expect(await watch(windowOf({ level: null })).lacks()).toBe("nothing yet");
    const win = windowOf();
    delete win.obsstudio;
    expect(await watch(win).lacks()).toBe("nothing yet");
  });
});

describe("a page in an ordinary browser", () => {
  it("has no OBS around it, and gets along without", async () => {
    const win = windowOf();
    delete win.obsstudio;
    win.navigator.userAgent = CHROME;
    const obs = watchObs(win);
    listen(obs);
    await pass(2000);
    expect(obs.get()).toEqual({ inside: false, hidden: false, onAir: false });
    win.hide(true);
    expect(obs.get().hidden).toBe(true);
    const scene = obs.showScene("Break");
    await pass(2000);
    expect(await scene).toBe(false);
  });
});
