import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aboutBrowser, watchObs } from "./obs.js";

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

describe("which browser this is", () => {
  it("OBS says so itself", () => {
    expect(aboutBrowser(OBS_33)).toEqual({ version: "33.0.3", old: false });
    expect(aboutBrowser(CHROME)).toEqual({ version: null, old: false });
  });

  it("one that is too old to show the picture", () => {
    expect(aboutBrowser(OBS_33.replace("Chrome/150", "Chrome/103")).old).toBe(true);
    expect(aboutBrowser(OBS_33.replace("Chrome/150", "Chrome/111")).old).toBe(false);
    expect(aboutBrowser(FIREFOX).old).toBe(false);
  });
});

describe("a page in OBS", () => {
  it("knows whether it is seen by viewers", async () => {
    const win = windowOf({ streaming: true });
    const obs = watchObs(win);
    const { seen } = listen(obs);
    expect(obs.get()).toMatchObject({ inside: true, onAir: false, hidden: false, version: "33.0.3" });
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

describe("a page in an ordinary browser", () => {
  it("has no OBS around it, and gets along without", async () => {
    const win = windowOf();
    delete win.obsstudio;
    win.navigator.userAgent = CHROME;
    const obs = watchObs(win);
    listen(obs);
    await pass(2000);
    expect(obs.get()).toEqual({ inside: false, version: null, old: false, hidden: false, onAir: false });
    win.hide(true);
    expect(obs.get().hidden).toBe(true);
    const scene = obs.showScene("Break");
    await pass(2000);
    expect(await scene).toBe(false);
  });
});
