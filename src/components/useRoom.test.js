import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { HOST_DEVICE } from "../lib/model.js";
import { using } from "./noPage.js";
import { useHostRoom } from "./useRoom.js";

/* The host's room as the game uses it. Instead of brokers there is a list of what was said: like roomHost.js, it leaves
   out what is no news. */
const wire = vi.hoisted(() => ({ said: [], last: {}, first: new Set(), hear: null, referee: false }));
vi.mock("../lib/stream/buzzer.js", async (original) => {
  wire.referee = true; // (somebody has loaded it)
  return original();
});
vi.mock("../lib/realtime.js", async (original) => ({
  ...(await original()),
  openRoom({ onMessage, onStatus }) {
    wire.said = [];
    wire.last = {};
    wire.first = new Set(); // what overtakes the others
    wire.hear = onMessage;
    onStatus("connected");
    return {
      say(channel, content, how) {
        if (how?.first) wire.first.add(channel);
        const text = JSON.stringify(content);
        if (wire.last[channel] === text) return;
        wire.last[channel] = text;
        wire.said.push([channel, JSON.parse(text)]);
      },
      close() {},
    };
  },
}));

/** What everybody was told since the last time we have looked. (`asked` is another one every time.) */
const news = () => {
  const said = wire.said.filter(([channel]) => channel === "state").map(([, content]) => content);
  wire.said = [];
  return said.map(({ asked, ...content }) => (asked ? { ...content, asked: "new" } : content));
};
const wait = (page, ms) => page.act(() => vi.advanceTimersByTimeAsync(ms));
const openShow = (page) =>
  page.act(async () => {
    const opening = page.now.openShow();
    await vi.advanceTimersByTimeAsync(1000);
    await opening;
  });

/* What a show needs is loaded when it is opened. Here it is there already, so that nobody has to wait for a disk. */
beforeAll(async () => {
  await Promise.all([import("../lib/seal.js"), import("../lib/stream/gate.js"), import("../lib/stream/door.js")]);
});
beforeEach(() => {
  vi.useFakeTimers({ now: 1_800_000_000_000 });
  const kept = {}; // (what the browser remembers when the page is loaded anew)
  vi.stubGlobal("localStorage", { getItem: (k) => kept[k] ?? null, setItem: (k, v) => (kept[k] = v) });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("with nobody at home, everything is as it has always been", () => {
  it("in a living room", async () => {
    const page = await using(() => useHostRoom());
    const { now: room } = page;
    const phone = (deviceId) => (message) => wire.hear({ ...message, deviceId });
    const [mia, tom] = [phone("mia"), phone("tom")];
    await page.act(() => room.enable());
    await page.act(() => mia({ type: "join", name: "Mia" }));
    await page.act(() => tom({ type: "join", name: "Tom" }));
    await page.act(() => room.setKnownDevices(["mia", "tom"]));
    const always = { here: ["mia", "tom"], round: 0 };
    expect(news().at(-1)).toEqual({ ...always, phase: "idle", qKey: null, lockedBy: null });

    await page.act(() => room.arm("0-0", { retry: true }));
    const race = { ...always, phase: "buzz", qKey: "0-0", asked: "new", retry: true, teams: null };
    expect(news()).toEqual([{ ...race, lockedBy: null }]);
    await page.act(() => {
      tom({ type: "buzz", name: "Tom", qKey: "0-0" });
      mia({ type: "buzz", name: "Mia", qKey: "0-0" });
    });
    expect(page.now.buzz).toEqual({ deviceId: "tom", name: "Tom" });
    expect(news()).toEqual([{ ...race, lockedBy: "tom" }]);

    await page.act(() => room.passBuzz(["tom"]));
    await page.act(() => tom({ type: "buzz", name: "Tom", qKey: "0-0" }));
    await page.act(() => mia({ type: "buzz", name: "Mia", qKey: "0-0" }));
    await page.act(() => room.passBuzz(["mia"]));
    await page.act(() => mia({ type: "buzz", name: "Mia", qKey: "0-0" }));
    await page.act(() => room.resetBuzz());
    expect(news()).toEqual([
      { ...race, lockedBy: null, out: ["tom"], misses: 1 },
      { ...race, lockedBy: "mia", out: ["tom"], misses: 1 },
      { ...race, lockedBy: null, misses: 2 },
      { ...race, lockedBy: "mia", misses: 2 },
      { ...race, lockedBy: null, misses: 2 },
    ]);

    await page.act(() => room.collectAnswers("1-0", { phase: "choice", options: ["a", "b"], quick: true }));
    await page.act(() => tom({ type: "answer", value: 1, qKey: "1-0" }));
    expect(page.now.answers).toEqual({ tom: 1 });
    await page.act(() => room.collectPins("2-0"));
    await page.act(() => mia({ type: "pin", lat: 1, lng: 2, qKey: "2-0" }));
    expect(page.now.pins).toEqual({ mia: { lat: 1, lng: 2 } });
    await page.act(() => room.idle());
    await wait(page, 10_000);
    const rest = { ...always, lockedBy: null, teams: null };
    const pick = { phase: "choice", qKey: "1-0", asked: "new", quick: true, options: ["a", "b"] };
    expect(news()).toEqual([
      { ...rest, ...pick, misses: 2 },
      { ...rest, phase: "map", qKey: "2-0", asked: "new", mapTile: "map", misses: 2 },
      { ...rest, phase: "idle", qKey: null },
    ]);
    await page.leave();
  });

  it("in a show with only chats", async () => {
    const page = await using(() => useHostRoom());
    const { now: room } = page;
    await openShow(page);
    expect(page.now.show.state).toBe("open");
    await page.act(() => room.pushShow({ title: "Quiz" }));
    await page.act(() => room.setKnownDevices([HOST_DEVICE, "chat:kim", "chat:lou"]));
    // (a helper is no player, and somebody who still waits at the door isn't either)
    const helper = { id: "mod", kind: "helper", known: null, key: "k" };
    await page.act(() => wire.hear({ type: "knock", name: "Mod" }, helper));
    await page.act(() => room.admit("mod"));
    await page.act(() =>
      wire.hear({ type: "knock", name: "Tom" }, { id: "tom", kind: "guest", known: null, key: "k" }),
    );
    expect(page.now.guests.map(({ standing }) => standing)).toEqual(["in", "waiting"]);
    news();

    const always = { here: [], round: 0, show: { title: "Quiz", cover: null } };
    const race = { ...always, phase: "buzz", qKey: "0-0", asked: "new", retry: false, teams: null };
    const presses = [];
    await page.act(() => room.arm("0-0"));
    await page.act(() => {
      presses.push(room.buzzFor({ id: "chat:kim", name: "Kim", login: "kim", worth: 80 }));
      presses.push(room.buzzFor({ id: "chat:lou", login: "lou" }));
      room.act({ type: "buzz" });
    });
    expect(page.now.buzz).toEqual({ deviceId: "chat:kim", name: "Kim", worth: 80 });
    await page.act(() => room.passBuzz(["chat:kim"]));
    await page.act(() => presses.push(room.buzzFor({ id: "chat:kim", name: "Kim", login: "kim" })));
    await page.act(() => room.act({ type: "buzz" }));
    expect(page.now.buzz).toMatchObject({ deviceId: HOST_DEVICE });
    await page.act(() => room.freeBuzz());
    await page.act(() => room.collectAnswers("1-0", { phase: "number", quick: false, signs: ["a"] }));
    await page.act(() => room.act({ type: "answer", value: 7 }));
    expect(page.now.answers).toEqual({ [HOST_DEVICE]: 7 });
    await page.act(() => room.halt());
    await wait(page, 4000);

    expect(presses).toEqual([true, false, false]);
    expect([wire.referee, page.now.fair, page.now.covered, wire.first.size]).toEqual([false, false, false, 0]);
    const number = { ...always, qKey: "1-0", asked: "new", quick: false, options: null, signs: ["a"], teams: null };
    expect(news()).toEqual([
      { ...race, lockedBy: null },
      { ...race, lockedBy: "chat:kim" },
      { ...race, lockedBy: null, out: ["chat:kim"], misses: 1 },
      { ...race, lockedBy: HOST_DEVICE, out: ["chat:kim"], misses: 1 },
      { ...race, lockedBy: HOST_DEVICE, misses: 1 },
      { ...number, phase: "number", lockedBy: HOST_DEVICE, misses: 1 },
      { ...number, phase: "idle", lockedBy: HOST_DEVICE, misses: 1 },
    ]);
    await page.leave();
  });
});

describe("with people at home", () => {
  beforeAll(() => import("../lib/stream/buzzer.js"));

  /** A show with somebody who lives around the corner, and somebody for whom a message there and back takes 400 ms. */
  const evening = async () => {
    const page = await using(() => useHostRoom());
    await openShow(page);
    const guest = async (id, lag) => {
      const from = { id, kind: "guest", known: null, key: `key of ${id}` };
      const say = (message) => page.act(() => wire.hear(message, from));
      await say({ type: "knock", name: id });
      await page.act(() => page.now.admit(id));
      from.known = "guest";
      const tell = (ready, more) => say({ type: "seat", sound: true, ready, lag, ...more });
      await tell("");
      return {
        say,
        tell,
        has: (qKey, open = 0) => tell(`${qKey}|${JSON.parse(wire.last.state).opened}|${open}`),
        press: (ms, more) =>
          say({ type: "buzz", qKey: "0-0", opened: JSON.parse(wire.last.state).opened, step: 1, ms, ...more }),
      };
    };
    const near = await guest("near", 0);
    const far = await guest("far", 400);
    await page.act(() => page.now.setKnownDevices(["near", "far", "chat:kim"]));
    news();
    /** Put a question, and let everybody have it. */
    const ask = async (put) => {
      await page.act(put);
      const { qKey } = JSON.parse(wire.last.state);
      await near.has(qKey);
      await far.has(qKey);
      await wait(page, 420);
      news();
    };
    return { page, room: page.now, near, far, ask };
  };

  it("a question is covered until all of them have it, and then opens for everybody at the same moment", async () => {
    const { page, room, near, far } = await evening();
    await page.act(() => room.collectAnswers("1-0", { phase: "number" }));
    expect(page.now).toMatchObject({ fair: true, covered: true, seen: null });
    expect(page.now.has).toEqual({});
    const [{ opened, opens }] = news();
    expect([opened, opens]).toEqual([expect.stringMatching(/./), null]);

    await near.tell("0-9|before");
    await near.has("1-0");
    expect(page.now.covered).toBe(true);
    expect(page.now.has).toEqual({ near: 0 });
    expect(news()).toEqual([]);
    await near.say({ type: "answer", value: 7, qKey: "1-0" });
    await far.has("1-0", 2);
    expect(page.now.has).toEqual({ near: 0, far: 2 }); // (with so many of its hints)
    expect(news()).toEqual([expect.objectContaining({ opened, opens: Date.now() + 400 })]);
    expect([...wire.first]).toEqual(["state"]); // (it has to be there in time)
    await wait(page, 380);
    expect(page.now).toMatchObject({ covered: true, seen: null, answers: {} });
    await wait(page, 40);
    expect(page.now).toMatchObject({ covered: false, seen: "1-0" });
    await far.say({ type: "answer", value: 8, qKey: "1-0" });
    expect(page.now.answers).toEqual({ far: 8 });
    await page.leave();
  });

  it("whoever is quicker has the buzzer, however far away, and it is dark until it opens once more", async () => {
    const { page, room, near, far, ask } = await evening();
    const kim = () => page.act(() => kims.push(room.buzzFor({ id: "chat:kim", name: "Kim" })));
    const kims = [];
    await ask(() => room.arm("0-0"));
    await wait(page, 300);
    await near.press(300);
    expect(page.now).toMatchObject({ racing: true, buzz: null });
    await kim();
    await wait(page, 100);
    expect(news()).toEqual([]); // (nobody is told yet)
    await far.press(200);
    expect(page.now).toMatchObject({ racing: false, buzz: { deviceId: "far", name: "far" } });
    expect(news()).toEqual([expect.objectContaining({ lockedBy: "far" })]);

    await page.act(() => room.passBuzz(["far"]));
    expect(page.now).toMatchObject({ covered: true, seen: "0-0", buzz: null, out: ["far"] });
    expect(news()).toEqual([expect.objectContaining({ out: ["far"], opens: Date.now() + 400 })]);
    await kim();
    await near.press(0);
    expect(page.now.racing).toBe(false);
    await wait(page, 420);
    await far.press(10); // (still has to let the others try)
    await kim();
    expect(kims).toEqual([false, false, true]);
    expect(page.now.buzz).toEqual({ deviceId: "chat:kim", name: "Kim" });
    await page.leave();
  });

  it("what the chat is asked lies on top of a break, which is still there afterwards", async () => {
    const { page, room } = await evening();
    const survey = { card: "survey", question: "Which game?" };
    const rest = { card: "break", until: null };
    await page.act(() => room.pushShow({ title: "Quiz", cover: survey }));
    await page.act(() => room.setCover(rest));
    await page.act(() => room.pushShow({ title: "Quiz", cover: null }));
    await page.act(() => room.setCover(null));
    expect(news().map(({ show }) => show.cover)).toEqual([survey, rest, null]); // (nothing is said twice)
    await page.leave();
  });

  it("the mods are told who the guests are, but not who else is a mod", async () => {
    const { page, room } = await evening();
    const people = [
      { id: "near", role: "guest" },
      { id: "mod", role: "helper", name: "Lea" },
    ];
    await page.act(() => room.pushHost({ game: "on" }));
    await page.act(() => room.pushHostShow({ guests: people, chats: [] }));
    expect(JSON.parse(wire.last.host)).toEqual({ game: "on", show: { guests: [people[0]], chats: [] } });
    expect(page.now.hostShow.guests).toEqual(people); // (the host's own page knows)
    await page.act(() => room.pushHostShow(null));
    expect(JSON.parse(wire.last.host)).toEqual({ game: "on" });
    await page.leave();
  });

  it("the show is over when everybody has been told, and not before", async () => {
    const { page, room } = await evening();
    let isOver = false;
    await page.act(() => void room.endShow().then(() => (isOver = true)));
    expect(page.now.show.state).toBe("closed");
    expect(JSON.parse(wire.last.state).show.cover).toEqual({ card: "thanks", until: null });
    await wait(page, 1100);
    expect(isOver).toBe(false);
    await wait(page, 200);
    expect(isOver).toBe(true);
    await page.leave();
  });

  it("after a break the buzzer opens once more, at the same moment for everybody", async () => {
    const { page, room, near, ask } = await evening();
    await ask(() => room.arm("0-0"));
    await page.act(() => room.setCover({ card: "break", until: null }));
    await near.press(400);
    await wait(page, 5000);
    expect(page.now).toMatchObject({ covered: false, racing: false, buzz: null });
    news();
    await page.act(() => room.setCover(null));
    expect(page.now).toMatchObject({ covered: true, seen: "0-0" });
    expect(news()).toEqual([expect.objectContaining({ opens: Date.now() + 400 })]);
    await wait(page, 420);
    await near.press(400);
    expect(page.now.racing).toBe(true);
    await page.leave();
  });

  it("nobody at home can tell that somebody has pressed before it is known who was first", async () => {
    const { page, room, near, far, ask } = await evening();
    const live = (run) => page.act(() => room.pushLive({ clock: { left: 20, run } }));
    const said = () => wire.said.splice(0).map(([channel, { clock }]) => (clock ? `${channel} ${clock.run}` : channel));
    await ask(() => room.arm("0-0"));
    await live(true);
    expect(said()).toEqual(["live true"]);
    await near.press(300);
    await live(false); // (the clock stands still on this page)
    await wait(page, 200);
    expect(said()).toEqual([]);
    await far.press(100);
    expect(said()).toEqual(["state", "live false"]);

    await page.act(() => room.resetBuzz());
    await live(true);
    await wait(page, 420);
    said();
    await near.press(10);
    await live(false);
    // (whoever is sent away in the meantime doesn't get the buzzer, and the game goes on)
    await page.act(() => room.setKnownDevices(["far", "chat:kim"]));
    await live(true);
    await wait(page, 320);
    expect(page.now).toMatchObject({ racing: false, covered: false, buzz: null });
    expect(said()).toEqual([]);
    await page.leave();
  });

  it("whoever has pressed before the next hint could get there is paid what it was worth", async () => {
    const { page, room, near, far, ask } = await evening();
    const hint = (hintsShown, worth) => page.act(() => page.now.news({ hintsShown }, 0, worth));
    await ask(() => room.arm("0-0"));
    await hint(1, 30);
    await wait(page, 1000);
    await hint(2, 20);
    await wait(page, 150);
    await far.press(900, { step: 2 });
    await near.press(140, { step: 3 });
    expect(page.now.buzz).toEqual({ deviceId: "far", name: "far", more: 10 });
    await page.leave();
  });

  it("a host's page that was loaded again covers nothing, and only gives everybody the same start", async () => {
    const { page, near, far } = await evening();
    await page.leave();
    const next = await using(() => useHostRoom());
    await openShow(next);
    expect(next.now.guests.map(({ standing }) => standing)).toEqual(["away", "away"]);
    // (the game says what is on before it says who plays)
    await next.act(() => next.now.arm("0-0", { again: true }));
    await next.act(() => next.now.setKnownDevices(["near", "far"]));
    expect(next.now).toMatchObject({ covered: true, seen: "0-0" });
    await near.tell("");
    await wait(next, 800);
    expect(news().at(-1)).toMatchObject({ here: ["near"], opened: expect.stringMatching(/./), opens: null });
    await far.tell("");
    expect(news().at(-1).opens).toBe(Date.now() + 400);
    await wait(next, 420);
    expect(next.now).toMatchObject({ covered: false, seen: "0-0" });

    await next.act(() => next.now.collectAnswers("1-0", { phase: "number", again: true }));
    expect(next.now).toMatchObject({ covered: false, seen: "1-0" });
    expect(news().at(-1)).not.toHaveProperty("opened");
    await next.leave();
  });

  it("whoever says nothing keeps nobody waiting for long, and once all have gone it is as before", async () => {
    const { page, room, near, far } = await evening();
    await page.act(() => room.arm("0-0"));
    await near.has("0-0");
    await wait(page, 2900);
    expect(page.now.covered).toBe(true);
    await wait(page, 600);
    expect(page.now.covered).toBe(false);
    await page.act(() => room.idle());
    expect(page.now).toMatchObject({ covered: false, seen: null });

    await far.tell("", { gone: true });
    await page.act(() => room.arm("0-1"));
    await near.has("0-1");
    await wait(page, 420);
    expect(page.now.covered).toBe(false);

    await near.tell("", { gone: true });
    news();
    await page.act(() => room.arm("0-2"));
    expect(page.now).toMatchObject({ covered: false, seen: "0-2" });
    expect(news()).toEqual([expect.not.objectContaining({ opened: expect.anything() })]);
    await page.leave();
  });
});
