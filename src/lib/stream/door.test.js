import { beforeEach, describe, expect, it } from "vitest";
import { SCREEN_LIFE } from "../screens.js";
import { createDoor } from "./door.js";

/* The door without its locks: with them, it is tried in wayIn.test.js. */

const HOUR = 60 * 60_000;
let clock = 0;
let drawn = 0; // so often something has been left to chance
let written = null;
let said = [];
let told = [];

const createHostLock = ({ counts, seats }) => {
  const note =
    (what) =>
    (...args) =>
      void said.push([what, ...args]);
  return {
    links: { ...counts },
    seats,
    word: (id) => `word of ${id}`,
    admit: note("admit"),
    dismiss: note("dismiss"),
    renew: note("renew"),
    stage: note("stage"),
  };
};
const open = () =>
  createDoor(
    {
      memory: { read: () => written, write: (value) => (written = structuredClone(value)) },
      onChange: (now) => told.push(now),
    },
    {
      createHostLock,
      mayPass: (_from, message) => (message.type === "nonsense" ? null : message),
      now: () => clock,
      random: (n) => new Uint8Array(n).fill(++drawn),
    },
  );

const guest = (id) => ({ id, kind: "guest", key: `key of ${id}` });
const helper = (id) => ({ id, kind: "helper", key: `key of ${id}` });
const knock = (name, more) => ({ type: "knock", name, ...more });
const anyName = () => false; // (a filter that refuses none)
const standing = (door) => Object.fromEntries(door.get().guests.map((one) => [one.name, one.standing]));

beforeEach(() => {
  drawn = 0;
  clock = 1_800_000_000_000;
  written = null;
  said = [];
  told = [];
});

describe("knocking", () => {
  it("shows the host who is at the door, and lets nobody in by itself", () => {
    const door = open();
    expect(door.hear(knock("Mia", { channel: "mia_live", color: "#ff0000", emoji: "robot" }), guest("a"))).toBe(null);
    expect(door.get().guests).toEqual([
      expect.objectContaining({
        id: "a",
        row: "a",
        name: "Mia",
        channel: "mia_live",
        role: "guest",
        standing: "waiting",
        word: "word of a",
      }),
    ]);
    expect(said).toEqual([]);
    expect(told).toHaveLength(1);
    door.hear(knock("Mia", { channel: "mia_live", color: "#ff0000", emoji: "robot" }), guest("a"));
    expect(told).toHaveLength(1); // (a sign of life is no news)
  });

  it("takes nothing from somebody who only waits", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    expect(door.hear({ type: "buzz", qKey: "0-0" }, guest("a"))).toBe(null);
    expect(door.hear({ type: "ctrl", action: "reveal" }, helper("b"))).toBe(null);
    expect(standing(door)).toEqual({ Mia: "waiting" });
  });

  it("doesn't believe what people say about themselves", () => {
    const door = open();
    const raw = { name: "x".repeat(90), channel: "https://evil.example", color: "red", emoji: "<b>", role: "helper" };
    door.hear(knock("", raw), guest("a"));
    expect(door.get().guests[0]).toMatchObject({ channel: null, color: null, emoji: null, role: "guest" });
    expect(door.get().guests[0].name.length).toBeLessThan(30);
  });

  it("isn't opened by a crowd", () => {
    const door = open();
    for (let i = 0; i < 200; i++) door.hear(knock(`Bot ${i}`), guest(`bot${i}`));
    expect(door.get().guests).toHaveLength(30);
    door.refuseAll();
    expect(door.get().guests).toEqual([]);
    for (let i = 0; i < 200; i++) door.hear(knock(`Bot ${i}`), guest(`bot${i}`));
    expect(door.get().guests.filter((one) => +one.id.slice(3) < 30)).toEqual([]); // (they have been turned away)
  });
});

describe("coming in", () => {
  it("passes on what somebody says who is in, under the name the host knows them by", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    door.admit("a");
    expect(said).toEqual([["admit", "a", { role: "guest", name: "Mia", row: "a" }]]);
    expect(standing(door)).toEqual({ Mia: "in" });
    expect(door.hear({ type: "buzz", qKey: "0-0", name: "Host", deviceId: "host" }, guest("a"))).toEqual({
      type: "buzz",
      qKey: "0-0",
      deviceId: "a",
      name: "Mia",
    });
    expect(door.hear({ type: "nonsense" }, guest("a"))).toBe(null);
  });

  it("remembers them when the page is loaded again, and notices them when they speak", () => {
    const first = open();
    first.hear(knock("Mia"), guest("a"));
    first.admit("a");
    first.hear(knock("Tom"), guest("b")); // (still waits)
    const again = open();
    expect(again.lock.seats.map(({ id, key }) => [id, key])).toEqual([["a", "key of a"]]);
    expect(standing(again)).toEqual({ Mia: "away" });
    expect(again.get().guests[0].ready).toBe("");
    again.hear({ type: "seat", sound: true, ready: "0-0|k3x9a", lag: 300 }, guest("a"));
    expect(again.get().guests[0]).toMatchObject({ standing: "in", sound: true, ready: "0-0|k3x9a", lag: 300 });
  });

  it("gives somebody their place back who comes with another device", () => {
    const door = open();
    door.hear(knock("Mia"), guest("old"));
    door.admit("old");
    door.hear(knock("Mia"), guest("new"));
    door.admit("new", "old");
    expect(door.get().guests).toEqual([expect.objectContaining({ id: "new", row: "old", standing: "in" })]);
    expect(said.slice(1)).toEqual([
      ["dismiss", "old"],
      ["admit", "new", { role: "guest", name: "Mia", row: "old" }],
    ]);
    expect(open().get().guests).toEqual([expect.objectContaining({ id: "new", row: "old" })]);
  });

  it("lets every guest in at once if the host wants it, but never a helper", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    door.hear(knock("Mod"), helper("m"));
    door.letEverybodyIn(true, anyName);
    door.hear(knock("Tom"), guest("b"));
    expect(standing(door)).toEqual({ Mia: "in", Mod: "waiting", Tom: "in" });
    // nobody has looked at them, though, until the host says that they are welcome
    expect(door.get().guests.map((one) => one.invited)).toEqual([false, false, false]);
    door.admit("a");
    expect(door.get().guests.find((one) => one.id === "a").invited).toBe(true);
    expect(
      open()
        .get()
        .guests.map((one) => [one.name, one.invited]),
    ).toEqual([
      ["Mia", true],
      ["Tom", false],
    ]);
  });

  it("asks the host again about somebody who comes back under another name, or with another chat", () => {
    const door = open();
    const mia = (name, channel) => {
      door.hear({ type: "leave" }, guest("a"));
      door.hear(knock(name, { channel }), guest("a"));
      const { standing, invited, row } = door.get().guests[0];
      return [standing, invited, row];
    };
    mia("Mia", "mia_live");
    door.admit("a");
    door.letEverybodyIn(true, anyName);
    expect(mia("Mia", "mia_live")).toEqual(["in", true, "a"]);
    // (they are in, with their place at the table: but this chat doesn't play before the host has said so)
    expect(mia("Mia", "a_big_channel")).toEqual(["in", false, "a"]);
    expect(mia("Mia", "mia_live")).toEqual(["in", false, "a"]);
    door.admit("a");
    expect(mia("Somebody", "mia_live")).toEqual(["in", false, "a"]);
    door.letEverybodyIn(false);
    expect(mia("Somebody", "mia_live")).toEqual(["waiting", false, "a"]);
  });

  it("asks the host about names that nobody wants on a stream, and about those that are none", () => {
    const door = open();
    door.hear(knock("Zwiebel"), guest("z"));
    door.hear(knock("Mia"), guest("a"));
    door.letEverybodyIn(true); // (the filter isn't there yet)
    expect(standing(door)).toEqual({ Zwiebel: "waiting", Mia: "waiting" });
    door.letEverybodyIn(true, (name) => name === "Zwiebel");
    door.hear(knock("\u3164"), guest("n"));
    expect(standing(door)).toEqual({ Zwiebel: "waiting", Mia: "in", "?": "waiting" });
    door.admit("z");
    expect(standing(door).Zwiebel).toBe("in");
  });

  it("lets no more in by itself than there are chairs, just because the link has got around", () => {
    const door = open();
    door.letEverybodyIn(true, anyName);
    for (let i = 0; i < 15; i++) door.hear(knock(`Guest ${i}`), guest(`g${i}`));
    const count = (what) => door.get().guests.filter((one) => one.standing === what).length;
    expect([count("in"), count("waiting")]).toEqual([9, 6]);
    door.dismiss("g0");
    door.letEverybodyIn(true, anyName); // (there is one place again)
    expect([count("in"), count("waiting")]).toEqual([9, 5]);
    door.admit("g14"); // (the host may)
    expect(count("in")).toBe(10);
  });

  it("doesn't give anybody the place of a helper, or of somebody who has none", () => {
    const door = open();
    door.hear(knock("Mod"), helper("m"));
    door.admit("m");
    door.hear(knock("Ben"), guest("b"));
    door.hear(knock("Mia"), guest("a"));
    door.admit("a", "m");
    door.admit("a", "b");
    expect(standing(door)).toEqual({ Mod: "in", Ben: "waiting", Mia: "in" });
    expect(door.get().guests.find((one) => one.id === "a").row).toBe("a");
    expect(said.filter(([what]) => what === "dismiss")).toEqual([]);
  });

  it("gives somebody their place back who came in by themselves with another device", () => {
    const door = open();
    door.letEverybodyIn(true, anyName);
    door.hear(knock("Mia"), guest("old"));
    door.hear({ type: "leave" }, guest("old"));
    door.hear(knock("Mia"), guest("new"));
    expect(door.get().guests.map((one) => [one.id, one.row, one.standing])).toEqual([
      ["old", "old", "away"],
      ["new", "new", "in"],
    ]);
    door.admit("new", "old");
    expect(door.get().guests.map((one) => [one.id, one.row, one.standing])).toEqual([["new", "old", "in"]]);
    expect(said.at(-1)).toEqual(["admit", "new", { role: "guest", name: "Mia", row: "old" }]);
  });

  it("knows who wants room for their own camera, also after a goodbye and when the page is loaded again", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    door.admit("a");
    const both = () => [door, open()].map((one) => one.get().guests[0].gap);
    const says = (more) => door.hear({ type: "seat", sound: true, ready: "", lag: null, ...more }, guest("a"));
    expect(both()).toEqual([false, false]);
    says({ gap: true });
    says({}); // (nobody has to say it again and again)
    expect(both()).toEqual([true, true]);
    door.hear({ type: "leave" }, guest("a"));
    door.hear(knock("Mia"), guest("a"));
    door.admit("a");
    expect(both()).toEqual([true, true]);
    says({ gap: false });
    expect(both()).toEqual([false, false]);
  });

  it("doesn't give the same place to two devices", () => {
    const door = open();
    door.hear(knock("Mia"), guest("phone"));
    door.admit("phone");
    door.hear(knock("Mia"), guest("pc"));
    door.admit("pc", "phone");
    // (the page on the phone is still open, and somebody presses "knock again")
    clock += 61_000;
    door.hear(knock("Mia's sister"), guest("phone"));
    door.admit("phone");
    const rows = door.get().guests.map((one) => [one.id, one.row]);
    expect(rows).toEqual([
      ["pc", "phone"],
      ["phone", expect.stringMatching(/^[\w-]{20}$/)],
    ]);
  });

  it("isn't excited about every millisecond", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    door.admit("a");
    const lags = [141, 152, 160, 139, 149];
    door.hear({ type: "seat", sound: true, ready: "", lag: 150 }, guest("a"));
    const before = told.length;
    for (const lag of lags) door.hear({ type: "seat", sound: true, ready: "", lag }, guest("a"));
    expect(told.length).toBe(before);
    expect(door.get().guests[0].lag).toBe(150);
    door.hear({ type: "seat", sound: true, ready: "", lag: 460 }, guest("a"));
    expect(door.get().guests[0].lag).toBe(450);
    door.hear({ type: "seat", sound: true, ready: "", lag: null }, guest("a"));
    expect(door.get().guests[0].lag).toBe(null);
  });
});

describe("going", () => {
  it("throws somebody out for good, and hears nothing of them for a while", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    door.admit("a");
    door.dismiss("a");
    expect(said.at(-1)).toEqual(["dismiss", "a"]);
    expect(door.hear({ type: "buzz", qKey: "0-0" }, guest("a"))).toBe(null);
    door.hear(knock("Mia"), guest("a"));
    expect(door.get().guests).toEqual([]);
    expect(open().get().guests).toEqual([]);
    clock += 61_000;
    door.hear(knock("Mia"), guest("a"));
    expect(standing(door)).toEqual({ Mia: "waiting" });
  });

  it("asks the host about somebody who was thrown out, also when everybody is let in, or after a reload", () => {
    const door = open();
    door.letEverybodyIn(true, anyName);
    door.hear(knock("Eve"), guest("e"));
    door.dismiss("e");
    door.hear({ type: "leave" }, guest("e")); // (that doesn't make them somebody new)
    door.hear(knock("Eve"), guest("e"));
    expect(door.get().guests).toEqual([]);
    clock += 61_000;
    door.hear(knock("Eve"), guest("e"));
    expect(standing(door)).toEqual({ Eve: "waiting" });
    const again = open();
    again.letEverybodyIn(true, anyName);
    clock += 61_000;
    again.hear(knock("Eve"), guest("e"));
    expect(standing(again)).toEqual({ Eve: "waiting" });
    again.admit("e"); // (the host has forgiven them)
    again.hear({ type: "leave" }, guest("e"));
    again.hear(knock("Eve"), guest("e"));
    expect(standing(again)).toEqual({ Eve: "in" });
  });

  it("keeps the place of somebody whose connection breaks, but not that of somebody who only waited", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    door.admit("a");
    door.hear(knock("Tom"), guest("b"));
    clock += SCREEN_LIFE + 1;
    door.tick();
    expect(standing(door)).toEqual({ Mia: "away" });
    door.hear({ type: "seat", sound: false, ready: "", lag: null }, guest("a"));
    expect(standing(door)).toEqual({ Mia: "in" });
    door.hear({ type: "seat", gone: true }, guest("a"));
    expect(standing(door)).toEqual({ Mia: "away" });
  });

  it("lets somebody come back who has left by themselves", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    door.admit("a");
    const there = () => door.get().guests.map((one) => [one.standing, one.left]);
    door.hear({ type: "leave" }, guest("a"));
    expect(there()).toEqual([["away", true]]);
    expect(said.at(-1)).toEqual(["dismiss", "a", { goodbye: true }]);
    expect(door.hear({ type: "buzz", qKey: "0-0" }, guest("a"))).toBe(null);
    door.hear(knock("Mia"), guest("a"));
    expect(there()).toEqual([["waiting", false]]);
    // whoever gives up waiting still has their place, also when the page is loaded again
    clock += SCREEN_LIFE + 1;
    door.tick();
    expect(there()).toEqual([["away", true]]);
    door.hear(knock("Mia"), guest("a"));
    expect(open().lock.seats).toEqual([]); // (nobody is in without having been let in)
    expect(open().get().guests).toMatchObject([{ id: "a", row: "a", standing: "away", left: true }]);
    door.admit("a");
    expect(door.get().guests[0]).toMatchObject({ row: "a", standing: "in", left: false });
  });

  it("sends off whoever still waits with an old link, but not those with a link of another kind", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    door.admit("a");
    door.hear({ type: "leave" }, guest("a"));
    door.hear(knock("Mia"), guest("a"));
    door.hear(knock("Stranger"), guest("s"));
    door.hear(knock("Tom"), guest("t"));
    door.admit("t");
    door.hear(knock("Mod"), helper("m"));
    told = [];
    door.renew("guest");
    expect(standing(door)).toEqual({ Mia: "away", Tom: "in", Mod: "waiting" }); // (Mia has a place, whenever she comes)
    expect(told).toHaveLength(1);
    door.letEverybodyIn(true, anyName);
    expect(standing(door)).toEqual({ Mia: "away", Tom: "in", Mod: "waiting" });
    door.renew("helper");
    expect(standing(door)).toEqual({ Mia: "away", Tom: "in" });
  });

  it("forgets everybody after the show, but not its links", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    door.admit("a");
    door.renew("guest");
    const { seed } = written;
    door.forget();
    expect(written).toMatchObject({ seed, counts: { guest: 1 }, seats: [] });
  });

  it("forgets a show that nobody has ended after half a day, but none that is still going on", () => {
    const door = open();
    door.hear(knock("Mia"), guest("a"));
    door.admit("a");
    for (let hour = 0; hour < 20; hour++) {
      clock += HOUR;
      door.tick();
    }
    expect(standing(open())).toEqual({ Mia: "away" });
    clock += 13 * HOUR;
    expect(open().get().guests).toEqual([]);
  });
});

describe("the guests' cameras", () => {
  const says = (camOn) => ({ type: "seat", sound: true, ready: "", lag: null, camOn });
  /** Three of them are in, and Mia's camera is on. */
  const evening = () => {
    const door = open();
    for (const name of ["Mia", "Tom", "Eve"]) {
      door.hear(knock(name), guest(name));
      door.admit(name);
    }
    door.hear(says(true), guest("Mia"));
    return door;
  };
  const camOf = (door, name) => door.get().guests.find((one) => one.name === name).cam;
  const isOn = (door) =>
    door
      .get()
      .guests.filter((one) => one.camOn)
      .map((one) => one.name);

  it("are on as long as their own pages say so, whatever comes in under their ids", () => {
    const door = evening();
    expect(isOn(door)).toEqual(["Mia"]);
    door.hear({ type: "seat", gone: true }, guest("Mia"));
    expect(isOn(door)).toEqual([]);
    door.hear({ type: "stage", key: "s" }, guest("Mia")); // (her page has been loaded again, and says something else first)
    expect(isOn(door)).toEqual([]);
    door.hear(says(true), guest("Mia"));
    expect(isOn(door)).toEqual(["Mia"]);
    const again = open(); // (the host's page is loaded anew: it has to hear it once more)
    expect(isOn(again)).toEqual([]);
    expect(camOf(again, "Mia")).toBe(camOf(door, "Mia"));
    again.hear(says(true), guest("Mia"));
    expect(isOn(again)).toEqual(["Mia"]);
    clock += SCREEN_LIFE + 1;
    again.tick();
    expect(isOn(again)).toEqual([]);
  });

  it("are somewhere else as soon as somebody has gone who knew where they are", () => {
    const ways = {
      "sent away": (door) => door.dismiss("Eve"),
      "gone home": (door) => door.hear({ type: "leave" }, guest("Eve")),
      "here with another device": (door) => {
        door.hear(knock("Eve"), guest("phone"));
        door.admit("phone", "Eve");
      },
      "an old link of the picture": (door) => door.renew("picture"),
    };
    for (const [way, go] of Object.entries(ways)) {
      const door = evening();
      const before = ["Mia", "Tom", "Eve"].map((name) => camOf(door, name));
      go(door);
      const now = door.get().guests.map(({ cam }) => cam);
      expect(new Set([...before, ...now]).size, way).toBe(before.length + now.length);
      expect(isOn(door), way).toEqual([]); // (so nobody is seen before their page has heard of it)
      expect(open().get().guests, way).toMatchObject(now.map((cam) => ({ cam }))); // (also after a reload)
      written = null;
    }
  });

  it("stay where they are whoever else comes, waits, or loses the connection", () => {
    const door = evening();
    const before = camOf(door, "Mia");
    door.hear(knock("Bot"), guest("bot"));
    door.dismiss("bot");
    door.hear(knock("Ben"), guest("ben"));
    door.hear({ type: "leave" }, guest("ben"));
    door.hear({ type: "seat", gone: true }, guest("Tom"));
    door.renew("guest");
    expect(camOf(door, "Mia")).toBe(before);
    expect(isOn(door)).toEqual(["Mia"]);
  });
});

describe("pictures in OBS", () => {
  const obs = (id) => ({ id, kind: "picture" });
  const nothing = { onAir: false, inObs: 0, loud: 0, upright: false, lacks: null, seen: null };

  it("are there as long as they say so, and only news is told", () => {
    const door = open();
    door.hear({ type: "screen", onAir: false }, obs("p"));
    door.hear({ type: "screen", onAir: false }, obs("p"));
    expect(door.get().picture).toMatchObject({ there: true, onAir: false });
    expect(told).toHaveLength(1);
    door.hear({ type: "screen", onAir: true }, obs("p"));
    expect(door.get().picture.onAir).toBe(true);
    clock += SCREEN_LIFE + 1;
    door.tick();
    expect(door.get().picture).toMatchObject({ there: false, onAir: false });
  });

  it("are counted, and not mixed up with one that is open in some other browser", () => {
    const door = open();
    door.hear({ type: "screen", inside: false }, obs("window"));
    expect(door.get().picture).toEqual({ ...nothing, there: true });
    door.hear({ type: "screen", inside: true }, obs("a"));
    door.hear({ type: "screen", inside: true }, obs("b"));
    expect(door.get().picture).toMatchObject({ inObs: 2, seen: clock });
    door.hear({ type: "screen", inside: true, gone: true }, obs("a"));
    expect(door.get().picture).toMatchObject({ inObs: 1 });
    const then = clock;
    clock += SCREEN_LIFE + 1;
    door.hear({ type: "screen", inside: false }, obs("window"));
    door.tick();
    expect(door.get().picture).toEqual({ ...nothing, there: true, seen: then });
  });

  it("say whether they can be heard, and we know when there are only upright ones", () => {
    const door = open();
    const hear = (id, more) => {
      door.hear({ type: "screen", inside: true, ...more }, obs(id));
      const { loud, upright } = door.get().picture;
      return [loud, upright];
    };
    expect(hear("window", { inside: false, sound: true })).toEqual([0, false]); // (nobody streams that one)
    expect(hear("tall", { upright: true })).toEqual([0, true]); // (so it is its turn to make the sounds)
    expect(hear("tall", { upright: true, sound: true })).toEqual([1, true]);
    expect(hear("wide", { sound: true })).toEqual([2, false]);
    expect(hear("tall", { upright: true })).toEqual([1, false]);
    const before = told.length;
    hear("tall", { upright: true });
    expect(told).toHaveLength(before);
  });

  it("say why OBS can't change its scenes, as long as none of them can", () => {
    const door = open();
    const hear = (id, lacks) => {
      door.hear({ type: "screen", inside: true, lacks }, obs(id));
      return door.get().picture.lacks;
    };
    expect(hear("a", "rights")).toBe("rights");
    expect(told).toHaveLength(1);
    expect(hear("a", "scenes")).toBe("scenes");
    expect(told).toHaveLength(2);
    expect(hear("b", null)).toBe(null); // (a second one, and this one may)
    expect(hear("b", "rights")).toBe("rights"); // (the latest knows best)
    expect(hear("b", undefined)).toBe(null);
  });

  it("are known from the last show as well, until they get a new link", () => {
    const door = open();
    door.hear({ type: "screen", inside: false }, obs("window"));
    expect(open().get().picture.seen).toBe(null);
    door.hear({ type: "screen", inside: true }, obs("a"));
    door.forget();
    expect(open().get().picture).toMatchObject({ there: false, inObs: 0, seen: clock });
    door.renew("guest");
    expect(open().get().picture.seen).toBe(clock);
    door.renew("picture");
    expect(door.get().picture).toMatchObject({ there: false, inObs: 0, seen: null });
    expect(open().get().picture.seen).toBe(null);
  });

  it("can't say anything else", () => {
    const door = open();
    expect(door.hear({ type: "ctrl", action: "reveal" }, obs("p"))).toBe(null);
    expect(door.hear({ type: "buzz" }, { id: "s", kind: "stage" })).toBe(null);
  });
});

it("makes something of any memory", () => {
  for (const raw of [
    undefined,
    7,
    "x",
    {},
    { v: 1, seed: "short" },
    { v: 1, seed: "a".repeat(43), counts: 3, seats: 5 },
  ]) {
    written = raw;
    expect(open().get().guests).toEqual([]);
    expect(written.seed).toMatch(/^[\w-]{43}$/);
  }
});
