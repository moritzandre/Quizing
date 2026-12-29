import { describe, expect, it } from "vitest";
import { mayPass } from "./gate.js";

/** Whatever anybody could say, all in one message. */
const EVERYTHING = {
  _id: "x-1",
  deviceId: "host",
  id: "host",
  role: "tv",
  pass: "secret",
  profileId: "p1",
  name: "Kim",
  channel: "kim_live",
  color: "#A1b2C3",
  emoji: "fox",
  full: true,
  can: true,
  sound: false,
  inside: true,
  onAir: true,
  upright: false,
  gone: true,
  qKey: "k3x9a/2-0",
  lat: -33.9,
  lng: 151.2,
  value: 3,
  opened: "m0oxism",
  step: 2,
  ms: 540,
  ready: "k3x9a/2-0|m0oxism",
  lag: 40,
  gap: true,
  camOn: true,
  key: "abcdefghijklmnopqrst-_",
  lacks: "rights",
  action: "adjust",
  args: { id: "chat:kim_live", delta: -1 },
  seen: "2-0|question|false",
};
const TYPES = "screen knock leave join buzz pin answer seat stage ctrl createPlayer hello again constructor __proto__";
const words = (text) => text.split(" ").filter(Boolean).sort();

const guest = { kind: "guest", known: "guest" };
const helper = { kind: "helper", known: "helper" };
/** What becomes of a field, when it has these values. */
const become = (from, type, field, values) =>
  values.map((value) => mayPass(from, { ...EVERYTHING, type, [field]: value })?.[field]);

describe("who may say what", () => {
  it.each([
    [
      "a picture in OBS",
      { kind: "picture", known: null },
      { screen: "full can sound inside onAir upright lacks gone" },
    ],
    ["the picture on a guest's own stream", { kind: "stage", known: null }, {}],
    ["a guest at the door", { kind: "guest", known: null }, { knock: "name channel color emoji", leave: "" }],
    ["a helper at the door", { kind: "helper", known: null }, { knock: "name", leave: "" }],
    [
      "a guest",
      guest,
      {
        join: "",
        buzz: "qKey opened step ms",
        pin: "qKey lat lng",
        answer: "qKey value",
        seat: "sound ready lag gap camOn gone",
        stage: "key",
        leave: "",
      },
    ],
    ["a helper", helper, { ctrl: "action args seen", screen: "full can sound gone role", leave: "" }],
    ["somebody whom the lock doesn't know", null, {}],
  ])("%s", (_who, from, may) => {
    const said = words(TYPES).map((type) => mayPass(from, { ...EVERYTHING, type }));
    const passed = said.filter(Boolean).map(({ type, ...rest }) => [type, Object.keys(rest).sort()]);
    const listed = Object.entries(may).map(([type, fields]) => [type, words(fields)]);
    expect(Object.fromEntries(passed)).toEqual(Object.fromEntries(listed));
  });

  it("a helper's page is a remote, whatever it says of itself: it can't be taken for the TV", () => {
    expect(become(helper, "screen", "role", ["tv", "host", undefined])).toEqual(["remote", "remote", "remote"]);
  });
});

describe("what is left of a message", () => {
  it("is what was said, if it has the right shape", () => {
    const answers = [0, -4.5, 1e80, "", "Ouagadougou"];
    expect(become(guest, "answer", "value", answers)).toEqual(answers);
    expect(become(guest, "buzz", "qKey", ["0-0", "2-0-4", "k3x9a/2-0-4"])).toEqual(["0-0", "2-0-4", "k3x9a/2-0-4"]);
    const press = { type: "buzz", qKey: "0-0", opened: "m0oxism", step: 0, ms: 540.5 };
    expect(mayPass(guest, press)).toEqual(press);
    const seat = { type: "seat", sound: true, ready: "0-0|m0oxism", lag: 300, gap: false };
    expect(mayPass(guest, seat)).toEqual(seat);
    const args = { on: false, id: null, value: 0.4, name: "Mario & Luigi" };
    expect(become(helper, "ctrl", "args", [args])).toEqual([args]);
  });

  it("is nothing at all if we can't tell what it is about", () => {
    const junk = [undefined, null, true, {}, [], [1], NaN, Infinity, 1e308];
    const nothing = junk.map(() => undefined);
    for (const [type, field] of [...words("qKey lat lng").map((name) => ["pin", name]), ["answer", "value"]])
      expect([field, become(guest, type, field, junk)]).toEqual([field, nothing]);
    for (const said of [
      { type: "pin", qKey: "1-1", lat: 91, lng: 0 },
      { type: "buzz" },
      { type: "buzz", qKey: "a question?" },
      { type: "stage", key: "too short" },
      { type: ["buzz"], qKey: "1-1" },
      { qKey: "1-1" },
      "buzz",
      null,
    ])
      expect(mayPass(guest, said)).toBe(null);
    expect(mayPass(helper, { type: "ctrl", args: {} })).toBe(null);
  });

  it("has the usual length, and nothing in it that nobody has asked for", () => {
    const long = "x".repeat(50_000);
    const knock = { type: "knock", name: long, channel: long, color: "red", emoji: "<b>" };
    expect(mayPass({ kind: "guest", known: null }, knock)).toEqual({ type: "knock", name: long.slice(0, 100) });
    expect(become(guest, "answer", "value", [long])[0]).toHaveLength(200);
    expect(become(guest, "seat", "lag", [1e9, "40", NaN])).toEqual([undefined, undefined, undefined]);
    expect(become(guest, "seat", "ready", [true, long])).toEqual([undefined, long.slice(0, 80)]);
    const lacks = become({ kind: "picture", known: null }, "screen", "lacks", ["scenes", null, "a crew", long]);
    expect(lacks).toEqual(["scenes", undefined, undefined, undefined]);
    // (a press counts as well without a word about how it came to be)
    const boast = { type: "buzz", qKey: "0-0", opened: 7, step: "0", ms: Infinity };
    expect(mayPass(guest, boast)).toEqual({ type: "buzz", qKey: "0-0" });

    const args = { name: long, nested: { deep: [1] }, list: [1, 2], "not a name": 1 };
    expect(mayPass(helper, { type: "ctrl", action: "hint", args, seen: long })).toEqual({
      type: "ctrl",
      action: "hint",
      args: { name: long.slice(0, 500) },
      seen: long.slice(0, 100),
    });
    const many = Object.fromEntries(Array.from("abcdefghijklmnopqrstuvwxyz", (name) => [name, 1]));
    const [some, none] = become(helper, "ctrl", "args", [many, "junk"]);
    expect([Object.keys(some).length, none]).toEqual([8, undefined]);
  });
});
