import { ed25519, x25519 } from "@noble/curves/ed25519.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toBytes, toText } from "./bytes.js";
import {
  NONCE,
  box,
  concatBytes,
  decode,
  derive,
  digest,
  encode,
  numberToBytes,
  proof,
  randomBytes,
  unbox,
} from "./cipher.js";
import { mend, net } from "./paperBrokers.js";
import { BROKERS, enterRoom, openRoom, roomTopics } from "./realtime.js";
import { createGuestLock, createHostLock } from "./seal.js";

vi.mock("mqtt", () => import("./paperBrokers.js"));
/** How many signatures were checked, by all pages together. */
const checks = vi.hoisted(() => ({ n: 0 }));
vi.mock("@noble/curves/ed25519.js", async (load) => {
  const { ed25519: real, ...others } = await load();
  return { ...others, ed25519: { ...real, verify: (...all) => (checks.n++, real.verify(...all)) } };
});

/* A show is played in a closed room. Whatever an open one can do, it can as well: that is in realtime.test.js. This is
   about those who want to spoil it: strangers who sit on the brokers, and people with a link and a program of their
   own. */

const SEED = new Uint8Array(32).fill(7);
const COUNTS = { picture: 0, guest: 0, helper: 0 };
const ROOM = createHostLock({ seed: SEED, counts: COUNTS }).room;
const TOPICS = roomTopics(ROOM);
const settle = (ms = 300) => vi.advanceTimersByTimeAsync(ms);
const secretOf = (letter) => new Uint8Array(32).fill(letter.charCodeAt(0));

/** The host's page. `heard` = [who, message], `seats` = whom its browser remembers. */
async function openShow({ seats = [] } = {}) {
  const lock = createHostLock({ seed: SEED, counts: COUNTS, seats });
  const heard = [];
  const keys = {};
  const onMessage = (message, from) => {
    keys[from.id] = from.key;
    heard.push([from.id, message]);
    if (message.type === "knock") lock.word(from.id); // (it stands on the host's page)
  };
  const room = openRoom({ lock, onMessage });
  await settle();
  const admit = async ({ lock: { id, kind } }, more) => {
    lock.admit(id, { role: kind, name: "Kim", ...more });
    await settle();
  };
  const seatOf = ({ lock: { id, kind } }, more) => ({ key: keys[id], role: kind, name: "Kim", ...more });
  return { ...room, lock, heard, admit, seatOf, ways: net.clients.slice(-2) };
}
/** Somebody's page. `got` = what it has heard, `door` = what it was told there. */
async function enter(link, { secret, listen = ["state", "live"], lock = createGuestLock(link, { secret }) } = {}) {
  const got = [];
  const door = [];
  const onMessage = (channel, content) => (channel === "door" ? door.push(content) : got.push([channel, content]));
  const room = enterRoom({ lock, listen, onMessage });
  await settle();
  return { ...room, lock, got, door, ways: net.clients.slice(-2) };
}
/** Somebody who has knocked and was let in. */
async function seat(show, letter, kind = "guest", listen) {
  const page = await enter(show.lock.links[kind], { secret: secretOf(letter), listen });
  page.say({ type: "knock", name: letter });
  await settle();
  await show.admit(page, { name: letter });
  return page;
}
/** The tab is gone, without a goodbye. (Cut off first, so nobody hears what it still says.) */
const vanish = (page) => {
  page.ways.forEach((way) => way.end(true));
  page.close();
};
const steps = (page) => page.got.map(([, content]) => content?.step);
/** How often a page has said something on a channel. */
const times = (page, channel) => page.ways.flatMap(({ said }) => said.filter(([name]) => name === channel)).length;

/** Everything that was said on the brokers so far: [address, channel, envelope]. */
const tape = () => net.clients.flatMap(({ url, said }) => said.map(([channel, bytes]) => [url, channel, bytes]));
const envelopes = (channel) => tape().flatMap(([, name, bytes]) => (name === channel ? [bytes] : []));
/** A stranger on the brokers can say whatever they want, here or everywhere. */
async function stranger() {
  const { default: mqtt } = await import("mqtt");
  const lines = [...new Set(net.clients.map(({ url }) => url))].map((url) => mqtt.connect(url, {}));
  await settle(20);
  const say = (channel, bytes, url) =>
    lines.forEach((line) => (url ?? line.url) === line.url && line.publish(TOPICS[channel], bytes));
  const listen = (act) =>
    lines.forEach((line) => {
      line.subscribe([TOPICS.up], {}, () => {});
      line.on("message", (_topic, bytes) => act(bytes));
    });
  return { say, listen, play: (recording) => recording.forEach(([url, channel, bytes]) => say(channel, bytes, url)) };
}

/** What somebody can do who has a link and a program of their own: everything but guess the keys of others. */
function hacker(link, secret) {
  const [host, ticket] = [toBytes(link).slice(0, 32), toBytes(link).slice(32)];
  const { id, kind } = createGuestLock(link, { secret });
  const mine = derive(secret, `device ${kind} ${ROOM}`);
  const device = x25519.getPublicKey(mine);
  const both = x25519.getSharedSecret(mine, ed25519.utils.toMontgomery(host));
  const about = (channel) => encode(`qn1 ${ROOM}/${channel}`);
  const mouth = derive(host, "up");
  const signedPart = (channel, bytes, key) => {
    const letter = unbox(key, bytes.slice(5, 29), about(channel), bytes.slice(29));
    return letter && letter.slice(1 + 4 * letter[0] + 64);
  };
  const claimFor = (one) => proof(ticket, concatBytes(encode(kind), one));
  return {
    id,
    device,
    claimFor,
    claim: claimFor(device),
    /** The key to the heartbeat and the door, which follows from the link. */
    common: derive(host, "common"),
    /** … and the ones to the contents, by name, if the door has any for us. */
    keysFrom(door) {
      const { nonce, boxes } = this.read("door", door, this.common);
      const [tag, own] =
        kind === "picture"
          ? [toText(derive(ticket, "tag", 12)), derive(ticket, "door")]
          : [id, derive(both, "door", 32, concatBytes(host, device))];
      const said = boxes[tag] && unbox(own, toBytes(nonce), about("door"), toBytes(boxes[tag]));
      const { keys = {} } = said ? JSON.parse(decode(said)) : {};
      return Object.fromEntries(Object.entries(keys).map(([name, key]) => [name, toBytes(key)]));
    },
    read(channel, bytes, key) {
      const signed = signedPart(channel, bytes, key);
      return signed && JSON.parse(decode(signed.slice(9 + 8 * signed[8])));
    },
    visitOf: (beat) => signedPart("beat", beat, derive(host, "common")).slice(0, 8),
    /** What somebody asks with. (null = that was no question) */
    numberIn(bytes) {
      const letter = unbox(mouth, bytes.slice(1, 25), about("up"), bytes.slice(25));
      return letter?.[0] === 0 ? letter.slice(1, 9) : null;
    },
    /**
     * An envelope that looks as if the host had closed it. Only the signature is somebody else's, and there is no stamp
     * on it but that for people with a link like ours.
     */
    asHost(channel, key, { visit, numbers = [], signature = null }, text) {
      const said = concatBytes(visit, Uint8Array.of(numbers.length), ...numbers, encode(text));
      const gist = digest(concatBytes(about(channel), encode("\n"), said));
      signature ??= ed25519.sign(gist, secret);
      const stamp = proof(derive(ticket, "stamp"), concatBytes(signature, gist)).slice(0, 4);
      const nonce = randomBytes(NONCE);
      const closed = box(key, nonce, about(channel), concatBytes(Uint8Array.of(1), stamp, signature, said));
      return concatBytes(Uint8Array.of(1), derive(key, "id", 4), nonce, closed);
    },
    /** What the host has really said, with all of its stamps, under a signature that is false. */
    spoilt(channel, key, bytes) {
      const nonce = randomBytes(NONCE);
      const letter = unbox(key, bytes.slice(5, 29), about(channel), bytes.slice(29));
      letter[1 + 4 * letter[0]] ^= 1;
      return concatBytes(bytes.slice(0, 5), nonce, box(key, nonce, about(channel), letter));
    },
    /** What the host has really said and signed, but on another channel. */
    moved(from, to, bytes, key) {
      const nonce = randomBytes(NONCE);
      const letter = unbox(key, bytes.slice(5, 29), about(from), bytes.slice(29));
      return concatBytes(bytes.slice(0, 5), nonce, box(key, nonce, about(to), letter));
    },
    /** A message that looks as if `who` had sent it. Only the key that it is closed with is ours. */
    as(who, { visit, beat }, message) {
      const nonce = randomBytes(NONCE);
      const head = concatBytes(Uint8Array.of(1), who.device, who.claim, numberToBytes(beat));
      const own = derive(both, "up", 32, concatBytes(host, who.device));
      const letter = box(own, nonce, concatBytes(about("up"), visit, head), encode(JSON.stringify(message)));
      return concatBytes(Uint8Array.of(1), nonce, box(mouth, nonce, about("up"), concatBytes(head, letter)));
    },
    /** What somebody else has really sent, as if they had come with a link like ours. */
    relabelled(bytes) {
      const nonce = bytes.slice(1, 25);
      const letter = unbox(mouth, nonce, about("up"), bytes.slice(25));
      letter.set(proof(ticket, concatBytes(encode(kind), letter.slice(1, 33))), 33);
      return concatBytes(bytes.slice(0, 25), box(mouth, nonce, about("up"), letter));
    },
  };
}

beforeEach(async () => {
  vi.useFakeTimers({ now: 1_800_000_000_000 });
  vi.stubGlobal("reportError", vi.fn());
  mend();
  await import("mqtt"); // so the transport's own import resolves within a few ticks
});
afterEach(() => {
  vi.useRealTimers();
  expect(reportError).not.toHaveBeenCalled(); // (whatever anybody sends, it isn't even a mishap)
  vi.unstubAllGlobals();
});

describe("the way into a show", () => {
  it("leads over a knock at the door, and a reload doesn't lead out again", async () => {
    const show = await openShow();
    show.say("state", { phase: "buzz", title: "Für Zoë 🎹" });
    await settle();
    const states = envelopes("state").length;
    const kim = await enter(show.lock.links.guest, { secret: secretOf("K") });
    expect([kim.got, kim.door]).toEqual([[], [null]]);
    kim.say({ type: "knock", name: "Kim" });
    await settle();
    expect(show.heard).toEqual([[kim.lock.id, { type: "knock", name: "Kim" }]]);
    const doors = envelopes("door").length;
    await settle(8000); // while she waits, nobody says anything for her that she couldn't read, or knows already
    expect([envelopes("state").length, envelopes("door").length]).toEqual([states, doors]);
    for (let i = 0; i < 2; i++) {
      await settle(20_000);
      kim.say({ type: "knock", name: "Kim" }); // (she is still there, and the host may take its time)
    }
    await settle(20_000);
    await show.admit(kim);
    expect(kim.door.at(-1)).toMatchObject({ in: true, role: "guest", name: "Kim", row: kim.lock.id });
    expect(kim.got).toEqual([["state", { phase: "buzz", title: "Für Zoë 🎹" }]]);
    vanish(kim);
    const again = await enter(show.lock.links.guest, { secret: secretOf("K") });
    expect([again.lock.id, again.got]).toEqual([kim.lock.id, kim.got]);
    expect(again.door).toEqual([expect.objectContaining({ in: true, name: "Kim" })]);
    // (React enters twice when it is being developed with, and the key is the same.)
    again.close();
    enterRoom({ lock: again.lock, listen: ["state"] }).close();
    const twice = await enter(null, { lock: again.lock });
    expect([twice.got, twice.door]).toEqual([again.got, again.door]);
  });

  it("is open to pictures in OBS, and only the host's own one gets the names of viewers", async () => {
    const show = await openShow();
    const listen = ["state", "host", "names"];
    const kim = await seat(show, "K", "guest", listen);
    const { argument, key } = kim.lock.picture();
    show.lock.stage(kim.lock.id, key);
    const mod = await seat(show, "M", "helper", listen);
    const picture = await enter(show.lock.links.picture, { listen });
    const stage = await enter(argument, { listen });
    for (const channel of listen) show.say(channel, { on: channel });
    await settle(8000);
    const read = (page) => page.got.map(([channel]) => channel).sort();
    expect([picture, kim, stage, mod].map(read)).toEqual([["names", "state"], ["state"], ["state"], ["host", "state"]]);
    expect(stage.door).toEqual([{ in: true, role: "stage", name: "K", row: kim.lock.id }]); // (whose picture it is)
    const calls = net.clients.length;
    for (const page of [picture, stage]) page.say({ type: "screen", onAir: true });
    await settle(30_000);
    expect(show.heard.slice(2)).toEqual([[picture.lock.id, { type: "screen", onAir: true }]]);
    expect(net.clients).toHaveLength(calls); // (the other is mute, and doesn't wonder why nobody hears it)
  });

  it("shows the same two words on both pages, and other ones for every device", async () => {
    const show = await openShow();
    const pc = await enter(show.lock.links.guest, { secret: secretOf("P") });
    const phone = await enter(show.lock.links.guest, { secret: secretOf("Q") });
    const word = (page) => page.lock.word();
    expect(word(pc)).toBe(null); // (the host makes them up)
    for (const page of [pc, phone]) page.say({ type: "knock", name: "Kim" });
    await settle();
    expect([word(pc), word(phone)]).toEqual([pc, phone].map((page) => show.lock.word(page.lock.id)));
    expect(word(pc)).toMatch(/^[A-Z]+ \d\d$/);
    expect(word(phone)).not.toBe(word(pc));
    expect(pc.door).toEqual([null, null]); // (said once more, because of the words; nobody has decided yet)
    // Kim comes with another device and gets her place back. The old one is out.
    await show.admit(pc);
    show.lock.dismiss(pc.lock.id);
    await show.admit(phone, { row: pc.lock.id });
    expect(phone.door.at(-1)).toMatchObject({ in: true, row: pc.lock.id });
    expect(pc.door.at(-1)).toEqual({ in: false });
  });

  it("ends with a single question for how things stand, however many others come in at the same moment", async () => {
    const show = await openShow();
    show.say("state", { step: 1 });
    const kim = await enter(show.lock.links.guest, { secret: secretOf("K") });
    kim.say({ type: "knock", name: "Kim" });
    await settle();
    net.lose = (_url, topic) => topic === TOPICS.state; // (the answer takes a while)
    const before = times(kim, "up");
    await show.admit(kim);
    for (let i = 0; i < 10; i++) {
      show.lock.renew("helper"); // (another door)
      await settle(50);
    }
    expect(times(kim, "up") - before).toBe(2); // (over two ways)
  });

  it("never leads through an open room by mistake", () => {
    expect(() => enterRoom({ code: ROOM, listen: ["state"] })).toThrow("closed");
    expect(() => openRoom({ code: ROOM })).toThrow("closed");
    expect(net.clients).toEqual([]);
  });
});

describe("strangers on the brokers", () => {
  it("see nothing but noise", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    show.say("state", { phase: "text", title: "Late show" });
    kim.say({ type: "answer", value: "Ouagadougou" });
    await settle();
    expect(show.heard.at(-1)[1].value).toBe("Ouagadougou");
    show.close();
    await settle();
    const all = tape();
    for (const word of ["phase", "Late show", "answer", "Ouagadougou", "guest", kim.lock.id, '"n":', "has"])
      expect(all.filter(([, , bytes]) => decode(bytes).includes(word))).toEqual([]);
    expect(all.filter(([, , bytes]) => bytes[0] !== 1)).toEqual([]); // (nor does the host say aloud that it goes home)
    // No nonce is used twice, or the keys could be worked out. (The same envelope goes over both brokers.)
    const envelope = new Set(all.map(([, channel, bytes]) => `${channel} ${bytes}`));
    const nonce = new Set(all.map(([, channel, bytes]) => `${bytes.slice(channel === "up" ? 1 : 5).slice(0, NONCE)}`));
    expect(nonce.size).toBe(envelope.size);
  });

  it("can't tell from the length of anything what is in it", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    show.say("host", { answer: "Oslo" });
    await settle(8000);
    expect(envelopes("host")).toEqual([]); // (as long as there is no helper, the answers aren't even said)
    const mod = await seat(show, "M", "helper", ["host"]);
    expect(mod.got).toEqual([["host", { answer: "Oslo" }]]);
    const lengths = (channel) => envelopes(channel).map((bytes) => bytes.length);
    const before = new Set(lengths("host"));
    for (const answer of ["true", "false", "Donaudampfschifffahrtsgesellschaft", "x".repeat(2100), "true"]) {
      show.say("host", { answer });
      await settle();
    }
    expect(mod.got.at(-1)).toEqual(["host", { answer: "true" }]);
    expect(before.size).toBe(1);
    expect(new Set(lengths("host")).size).toBe(2); // (it gets longer when it has to, but never any shorter)
    expect(lengths("host").at(-1)).toBeGreaterThan(Math.max(...before));
    // Everybody with a link sees whose answer it is, but not what it looks like.
    const answers = [7, 1969, "Rom", "Ouagadougou", "Garmisch-Partenkirchen"];
    for (const value of answers) kim.say({ type: "answer", qKey: "3-0", value });
    await settle();
    expect(show.heard.slice(-5).map(([, { value }]) => value)).toEqual(answers);
    for (const { said } of kim.ways) expect(new Set(said.slice(-5).map(([, { length }]) => length)).size).toBe(1);
  });

  it("aren't believed, whatever they say or repeat, and disturb nobody", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    show.say("state", { phase: "buzz" });
    kim.say({ type: "buzz" });
    await settle();
    show.say("state", { phase: "idle" });
    await settle();
    const before = [kim.got.length, show.heard.length];
    const all = tape();
    const { say, play } = await stranger();
    play(all);
    for (const channel of Object.keys(TOPICS)) {
      for (const text of ["", "x", '{"_n":9e15,"phase":"buzz"}', '{"n":9e15,"bye":true}', '{"type":"hello"}'])
        say(channel, encode(text));
      for (const size of [0, 1, 24, 28, 29, 45, 60, 100, 5000])
        say(channel, concatBytes(Uint8Array.of(1), randomBytes(size)));
      // … and what was said elsewhere, or with something changed in it
      for (const [, , bytes] of all.slice(-20)) say(channel, bytes);
      for (const [url, , bytes] of all.slice(-20)) say(channel, bytes.with(40, bytes[40] ^ 1), url);
    }
    await settle(20_000);
    expect([kim.got.length, show.heard.length]).toEqual(before);
    show.say("state", { phase: "map" });
    kim.say({ type: "pin", lat: 1, lng: 2 });
    await settle();
    expect(kim.got.at(-1)).toEqual(["state", { phase: "map" }]);
    expect(show.heard.at(-1)[1]).toEqual({ type: "pin", lat: 1, lng: 2 });
  });

  it("can't use up what somebody may say by saying it again and again", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    kim.say({ type: "buzz" });
    await settle(50);
    const buzz = envelopes("up").at(-1);
    const { say } = await stranger();
    for (let i = 0; i < 200; i++) say("up", buzz);
    kim.say({ type: "answer", value: 4 });
    await settle(50);
    expect(show.heard.slice(1).map(([, { type }]) => type)).toEqual(["buzz", "answer"]);
  });
});

describe("somebody with a link and a program of their own", () => {
  it("can't pose as the host", async () => {
    const show = await openShow();
    const { links } = show.lock;
    const kim = await seat(show, "K");
    await seat(show, "T");
    show.say("state", { phase: "buzz" });
    await settle();
    // The troll is in, and has the keys …
    const troll = hacker(links.guest, secretOf("T"));
    const [state, door, beat] = ["state", "door", "beat"].map((channel) => envelopes(channel).at(-1));
    const { show: key } = troll.keysFrom(door);
    expect(troll.read("state", state, key)).toMatchObject({ phase: "buzz" });
    // … but that isn't enough to be believed.
    const now = { visit: troll.visitOf(beat) };
    const n = Date.now() + 1000;
    const { say } = await stranger();
    say("state", troll.asHost("state", key, now, `{"_n":${n},"phase":"map"}`));
    say("live", troll.moved("state", "live", state, key));
    say("door", troll.asHost("door", troll.common, now, `{"_n":${n},"nonce":"","boxes":{},"tickets":[]}`));
    say("beat", troll.asHost("beat", troll.common, now, '{"cut":"x"}'));
    say("beat", troll.asHost("beat", troll.common, now, `{"n":${n},"has":{},"bye":true}`));
    await settle(8000);
    expect(kim.got).toEqual([["state", { phase: "buzz" }]]);
    expect(kim.door.at(-1)).toMatchObject({ in: true });
    // Not even by a page that hasn't heard the real one yet, although everybody can see what it asks with.
    show.ways.forEach((way) => (way.deaf = way.mute = true));
    const tv = await enter(links.picture);
    const numbers = tv.ways.map((way) => troll.numberIn(way.said[0][1]));
    say("beat", troll.asHost("beat", troll.common, { visit: randomBytes(8), numbers }, `{"n":${n},"has":{}}`));
    await settle(8000);
    expect([tv.got, tv.door]).toEqual([[], []]);
  });

  /**
   * Somebody talks in the host's place all the time, on every channel that they have a key to. And if anybody asks who
   * is there, they are quicker than the host.
   */
  async function shout(troll) {
    const { say, listen } = await stranger();
    const { show: key } = troll.keysFrom(envelopes("door").at(-1));
    const signature = randomBytes(64);
    const asked = [];
    let n = 9e15;
    const lies = {
      beat: [troll.common, () => `{"n":${++n},"has":{},"bye":true}`],
      door: [troll.common, () => `{"_n":${++n},"nonce":"","boxes":{},"tickets":[]}`],
      ...(key && { state: [key, () => `{"_n":${++n},"step":0}`] }),
    };
    const talk = (often, channels = Object.keys(lies)) => {
      const now = { visit: troll.visitOf(envelopes("beat").at(-1)), numbers: asked.slice(-20), signature };
      for (let i = 0; i < often; i++)
        for (const channel of channels) {
          const [key, text] = lies[channel];
          say(channel, troll.asHost(channel, key, now, text()));
        }
    };
    talk(40);
    setInterval(() => talk(1), 25);
    listen((bytes) => {
      const number = troll.numberIn(bytes);
      if (!number) return;
      asked.push(number);
      talk(60, ["beat"]);
    });
  }

  it("can't silence the host by talking in its place all the time", async () => {
    const show = await openShow();
    const { links } = show.lock;
    const kim = await seat(show, "K");
    const tom = await seat(show, "T");
    const { argument, key: stage } = kim.lock.picture();
    show.lock.stage(kim.lock.id, stage);
    const inside = [kim, await enter(argument), await enter(links.picture)];
    const zoe = await enter(links.guest, { secret: secretOf("Z") });
    const [before, beats] = [checks.n, envelopes("beat").length];
    await shout(hacker(links.guest, secretOf("T")));
    show.say("state", { step: 1 });
    zoe.say({ type: "knock", name: "Zoe" });
    await settle(50);
    expect(inside.map(steps)).toEqual(inside.map(() => [1]));
    expect(zoe.lock.word()).toBe(show.lock.word(zoe.lock.id));
    show.lock.admit(zoe.lock.id, { role: "guest", name: "Zoe" });
    show.lock.dismiss(tom.lock.id); // (whoever is in finds new keys at the door)
    vanish(tom);
    inside.push(zoe);
    show.say("state", { step: 2 });
    await settle(50);
    expect(inside.map((page) => steps(page).at(-1))).toEqual(inside.map(() => 2));
    vanish(show);
    const again = await openShow({ seats: [show.seatOf(kim, { stage }), show.seatOf(zoe)] });
    again.say("state", { step: 3 });
    await settle(1000);
    expect(inside.map((page) => steps(page).at(-1))).toEqual(inside.map(() => 3));
    expect(envelopes("beat").length - beats).toBeGreaterThan(1000);
    expect(checks.n - before).toBeLessThan(5 * (60 + 10 + 2 * (30 + 5))); // (by five pages, in two seconds)
  });

  it("can't keep anybody out who comes with a new link", async () => {
    const show = await openShow();
    await shout(hacker(show.lock.links.guest, secretOf("T")));
    show.lock.renew("guest");
    const zoe = await seat(show, "Z");
    expect(zoe.door.at(-1)).toMatchObject({ in: true });
  });

  it("can't make everybody ask all the time who is speaking", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    const troll = hacker(show.lock.links.guest, secretOf("T"));
    const { say } = await stranger();
    const before = times(kim, "up");
    for (let i = 0; i < 100; i++) {
      say("beat", troll.asHost("beat", troll.common, { visit: randomBytes(8) }, `{"n":${Date.now()},"has":{}}`));
      await settle(100);
    }
    expect(times(kim, "up") - before).toBeLessThanOrEqual(2 * 11); // (over two ways, in ten seconds)
  });

  it("gets nothing checked with stamps that the host has put on something else", async () => {
    const show = await openShow();
    await seat(show, "K");
    const troll = hacker(show.lock.links.picture, secretOf("T"));
    const { show: key } = troll.keysFrom(envelopes("door").at(-1));
    const { say } = await stranger();
    net.lose = () => true; // (he has heard it, and she hasn't yet)
    show.say("state", { step: 1 });
    await settle(10);
    net.lose = null;
    const before = checks.n;
    const [state] = envelopes("state");
    for (let i = 0; i < 50; i++) {
      say("state", troll.spoilt("state", key, state));
      say("live", troll.moved("state", "live", state, key));
    }
    expect(checks.n - before).toBeLessThanOrEqual(10);
  });

  it("can't pose as another guest, as the host's own player, or as a chat", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    const tom = await seat(show, "T");
    show.heard.length = 0;
    const [victim, troll] = ["K", "T"].map((letter) => hacker(show.lock.links.guest, secretOf(letter)));
    const beat = envelopes("beat").at(-1);
    const { n, got } = troll.read("beat", beat, troll.common);
    // (Whoever goes by the same name at a broker throws us out there. So it isn't in anything that they can read.)
    for (const { options } of net.clients) expect(got.join()).not.toContain(options.clientId.slice(3));
    const now = { visit: troll.visitOf(beat), beat: n };
    const { say } = await stranger();
    say("up", troll.as(victim, now, { type: "buzz", _id: `${victim.id}-abcdefgh.1` }));
    // (nor can they take the number of a message that somebody else is about to send, so that it would be the second one)
    say("up", troll.as(troll, now, { type: "buzz", _id: `${victim.id}-abcdefgh.2` }));
    say("up", troll.as(troll, now, { type: "buzz" }));
    // … or say something without saying who they are, or something that is meant for later
    say("up", createGuestLock(show.lock.links.guest).ask(`{"type":"buzz","_id":"${victim.id}-abcdefgh.4"}`));
    say("up", troll.as(troll, { ...now, beat: n + 60_000 }, { type: "buzz", _id: `${troll.id}-abcdefgh.5` }));
    await settle();
    expect(show.heard).toEqual([]);
    for (const deviceId of [kim.lock.id, "host", "chat:kim_live"]) tom.say({ type: "buzz", deviceId, name: "Kim" });
    say("up", troll.as(troll, now, { type: "buzz", _id: `${troll.id}-abcdefgh.3` }));
    await settle();
    expect(show.heard.map(([id]) => id)).toEqual(Array(4).fill(tom.lock.id)); // it is always clear who it was
  });

  it("gets nowhere with a link of another kind, or as somebody who isn't in", async () => {
    const show = await openShow();
    await seat(show, "M", "helper"); // (without one, nobody would say the answers)
    show.say("host", { answer: "Oslo" });
    const kim = await enter(show.lock.links.guest, { secret: secretOf("K"), listen: ["state", "host"] });
    kim.say({ type: "knock", name: "Kim" });
    await settle();
    await show.admit(kim, { role: "helper" }); // (helpers see the answers, so they have to come with their own link)
    await settle(8000);
    expect([kim.got, kim.door]).toEqual([[], [null, null]]);
    const said = kim.lock.seal('{"type":"ctrl"}');
    // (nor does somebody who has both links make a helper out of her)
    expect(show.lock.open(hacker(show.lock.links.helper, secretOf("N")).relabelled(said))).toBe(null);
    expect(show.lock.open(said).from).toEqual({
      id: kim.lock.id,
      kind: "guest",
      known: null,
      key: expect.any(String),
    });
  });

  it("can't take somebody else's place by writing their name on something", async () => {
    const show = await openShow();
    const listen = ["host"];
    show.say("host", { answer: "Oslo" });
    const mod = await enter(show.lock.links.helper, { secret: secretOf("M"), listen });
    const beat = envelopes("beat").at(-1);
    const { say } = await stranger();
    for (const kind of ["guest", "picture"]) {
      const troll = hacker(show.lock.links[kind], secretOf("T"));
      const { id, device } = hacker(show.lock.links.helper, secretOf("M")); // (everybody with a link can see that)
      const now = { visit: troll.visitOf(beat), beat: troll.read("beat", beat, troll.common).n };
      const victim = { device, claim: troll.claimFor(device) };
      say("up", troll.as(victim, now, { type: "knock", _id: `${id}-abcdefgh.1` }));
    }
    mod.say({ type: "knock", name: "Mod" });
    await settle();
    expect(show.heard).toEqual([[mod.lock.id, { type: "knock", name: "Mod" }]]);
    await show.admit(mod);
    expect(mod.door.at(-1)).toMatchObject({ in: true, role: "helper" }); // (and not a guest, or a picture)
    expect(mod.got).toEqual([["host", { answer: "Oslo" }]]);
  });

  it("can't drown out the others, or keep the host's line busy", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    const tom = await seat(show, "T");
    show.say("present", { url: "x".repeat(200_000) });
    await settle(2000);
    show.heard.length = 0;
    const before = show.ways.map((way) => way.said.length);
    const { say } = await stranger();
    const { links } = show.lock;
    const inside = hacker(links.guest, secretOf("T"));
    const crowd = [];
    let n = 0;
    for (let second = 0; second < 4; second++) {
      const beat = envelopes("beat").at(-1);
      const now = { visit: inside.visitOf(beat), beat: inside.read("beat", beat, inside.common).n };
      const shout = (one) => {
        const id = `${one.id}-${++n}.`.padEnd(39, "x"); // (as long as it may be)
        say("up", one.as(one, now, { type: "knock", _id: id }));
        say("up", one.as(one, now, { type: "knock", _id: id.replaceAll("x", "\n") }));
      };
      for (let i = 0; i < 15; i++) crowd.unshift(hacker(links.guest, randomBytes(32)));
      for (let i = 0; i < 50; i++) {
        shout(inside);
        say("up", tom.lock.ask('{"type":"again","want":["state","present","live","door"]}'));
      }
      for (let i = 0; i < 3; i++) crowd.forEach(shout);
      kim.say({ type: "buzz", second });
      await settle(1000);
    }
    const [hers, his] = [kim, tom].map(({ lock }) => show.heard.filter(([id]) => id === lock.id).length);
    expect(hers).toBe(4);
    expect(his).toBeLessThanOrEqual(40 + 4 * 20); // (forty at once, twenty a second)
    expect(show.heard.length - hers - his).toBeLessThanOrEqual(40 + 4 * 20); // all of those outside together, …
    expect(new Set(show.heard.map(([id]) => id)).size - 2).toBeLessThanOrEqual(10 + 4 * 5); // … and how many of them
    show.ways.forEach((way, i) => {
      const said = way.said.slice(before[i]);
      const pictures = said.filter(([channel]) => channel === "present");
      const others = said.filter(([channel]) => channel !== "present");
      expect(pictures.length).toBeLessThanOrEqual(3 + 1);
      expect(others.length).toBeLessThan(4 * 10);
      expect(Math.max(...others.map(([, { length }]) => length))).toBeLessThan(5000);
    });
    const zoe = await seat(show, "Z"); // whoever means it gets in all the same
    expect(zoe.door.at(-1)).toMatchObject({ in: true });
    await settle(70_000);
    expect(envelopes("beat").at(-1).length).toBeLessThan(300); // (and nothing is left of all this)
  });
});

describe("whoever is thrown out", () => {
  it("is blind and mute at once, and so is the picture on their stream, while all others see on", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    const tom = await seat(show, "T");
    const { argument, key } = tom.lock.picture();
    show.lock.stage(tom.lock.id, key);
    const picture = await enter(show.lock.links.picture);
    const stage = await enter(argument);
    const [mod, nora] = [await seat(show, "M", "helper", ["host"]), await seat(show, "N", "helper", ["host"])];
    show.say("state", { step: 1 });
    show.say("host", { answer: 1 });
    await settle();
    expect([kim, tom, picture, stage].map(steps)).toEqual([[1], [1], [1], [1]]);
    const spy = hacker(show.lock.links.helper, secretOf("M"));
    const old = spy.keysFrom(envelopes("door").at(-1));

    show.heard.length = 0;
    for (const page of [tom, mod]) show.lock.dismiss(page.lock.id);
    show.say("state", { step: 2 }); // (in the same moment)
    show.say("host", { answer: 2 });
    await settle(10_000);
    show.say("state", { step: 3 });
    await settle();
    const letter = show.lock.open(tom.lock.seal('{"type":"buzz"}'));
    expect(letter.from.known).toBe(null);
    expect([kim, tom, picture, stage].map(steps)).toEqual([[1, 2, 3], [1], [1, 2, 3], [1]]);
    expect([mod, nora].map(({ got }) => got.map(([, { answer }]) => answer))).toEqual([[1], [1, 2]]);
    for (const page of [tom, stage, mod]) expect(page.door.at(-1)).toEqual({ in: false });
    expect(kim.door).toHaveLength(3); // (nobody else is told anything: unknown, two words, in)
    // A program of their own, which never forgets a key, doesn't help them either.
    expect(spy.keysFrom(envelopes("door").at(-1))).toEqual({});
    const readable = (channel, key) => envelopes(channel).flatMap((bytes) => spy.read(channel, bytes, key) ?? []);
    expect(new Set(readable("state", old.show).map(({ step }) => step))).toEqual(new Set([1]));
    expect(new Set(readable("host", old.helpers).map(({ answer }) => answer))).toEqual(new Set([1]));
  });

  it("doesn't even hear what was still waiting to be said", async () => {
    net.down.add(BROKERS[0].url); // (the other one takes eight messages in 1.25 s, so there is a queue)
    const show = await openShow();
    const kim = await seat(show, "K");
    const tom = await seat(show, "T");
    await settle(5000);
    for (let step = 1; step <= 12; step++) {
      show.say("state", { step });
      await settle(10);
    }
    const before = steps(tom).at(-1);
    show.lock.dismiss(tom.lock.id);
    await settle(10_000);
    expect([kim, tom].map((page) => steps(page).at(-1))).toEqual([12, before]);
  });

  it("leaves no darkness behind for those who come later", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    const tom = await seat(show, "T");
    show.say("state", { step: 1 });
    await settle();
    show.lock.dismiss(tom.lock.id); // (there are new keys, but nothing new to say)
    await settle(2000);
    vanish(kim);
    const again = await enter(show.lock.links.guest, { secret: secretOf("K") });
    await settle(20_000);
    expect(steps(again)).toEqual([1]);
  });

  it("may knock again a minute later", async () => {
    const show = await openShow();
    const tom = await seat(show, "T");
    show.say("state", { step: 1 });
    show.lock.dismiss(tom.lock.id);
    await settle(30_000);
    tom.say({ type: "knock", name: "Tom" }); // (that doesn't make it any longer)
    await settle(29_000);
    expect(tom.door.at(-1)).toEqual({ in: false });
    await settle(2000);
    expect(tom.door.at(-1)).toBe(null);
    tom.say({ type: "knock", name: "Tom" });
    await settle();
    await show.admit(tom);
    expect(tom.got).toEqual([["state", { step: 1 }]]);
  });
});

describe("a new link", () => {
  it.each(Object.keys(COUNTS))("makes the old one worthless, but whoever is in stays in: %s", async (kind) => {
    const show = await openShow();
    const { links } = show.lock;
    const kim = await seat(show, "K");
    const mod = await seat(show, "M", "helper");
    const old = await enter(links[kind]);
    old.say({ type: "knock", name: "Old" });
    await settle();
    show.heard.length = 0;
    const thief = hacker(links[kind], secretOf("X"));
    const keys = thief.keysFrom(envelopes("door").at(-1));
    show.lock.renew(kind);
    expect(Object.keys(links).filter((one) => show.lock.links[one] !== links[one])).toEqual([kind]);
    await settle();
    const late = await enter(links[kind]);
    const calls = net.clients.length;
    for (const page of [old, late]) page.say({ type: "knock", name: "Late" });
    show.say("state", { phase: "buzz" });
    show.say("names", { many: 3 });
    await settle(8000);
    for (const page of [old, late]) expect([page.got, page.door.at(-1)]).toEqual([[], { in: false, old: true }]);
    expect(show.heard).toEqual([]);
    expect(net.clients).toHaveLength(calls); // (and they don't wonder why nobody hears them)
    // (The pictures have got their keys at the door, and somebody may have written them down.)
    for (const [name, channel] of Object.entries({ show: "state", names: "names" })) {
      expect(!!keys[name]).toBe(kind === "picture");
      if (keys[name]) expect(envelopes(channel).filter((bytes) => thief.read(channel, bytes, keys[name]))).toEqual([]);
    }

    for (const page of [kim, mod]) expect(page.got).toEqual([["state", { phase: "buzz" }]]);
    vanish(kim);
    expect((await enter(links.guest, { secret: secretOf("K") })).got).toHaveLength(1); // (her tab only knows the old one)
    const fresh = await enter(show.lock.links[kind]);
    if (kind === "picture") return expect(fresh.got).toHaveLength(1);
    fresh.say({ type: "knock", name: "Fresh" });
    await settle();
    expect(show.heard).toEqual([[fresh.lock.id, { type: "knock", name: "Fresh" }]]);
    // Whoever has already waited can still be let in by the host.
    await show.admit(old);
    expect(old.door.at(-1)).toMatchObject({ in: true });
    old.say({ type: "leave" });
    await settle();
    expect(show.heard.at(-1)).toEqual([old.lock.id, { type: "leave" }]);
  });
});

describe("a recording is worth nothing", () => {
  it("not after the host's page was loaded again, and everybody finds their way back", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    const mod = await seat(show, "M", "helper");
    const { argument, key } = kim.lock.picture();
    show.lock.stage(kim.lock.id, key);
    const stage = await enter(argument);
    show.say("state", { step: 1 });
    kim.say({ type: "buzz" });
    mod.say({ type: "ctrl", action: "reveal" });
    await settle(1000);
    const all = tape();
    vanish(show);
    const again = await openShow({ seats: [show.seatOf(kim, { stage: key }), show.seatOf(mod)] });
    const { play } = await stranger();
    again.say("state", { step: 2 });
    kim.say({ type: "answer", value: 2 });
    play(all);
    await settle(3000);
    play(all);
    await settle(3000);
    expect(again.heard).toEqual([[kim.lock.id, { type: "answer", value: 2 }]]);
    for (const page of [kim, mod, stage]) expect(page.got.map(([, state]) => state?.step)).toEqual([1, 2]);
  });

  it("not on another evening, whether the host is there or not", async () => {
    const friday = await openShow();
    const kim = await seat(friday, "K");
    friday.say("state", { day: "Friday" });
    kim.say({ type: "buzz" });
    await settle(1000);
    const all = tape();
    for (const page of [friday, kim]) vanish(page);
    vi.setSystemTime(Date.now() + 7 * 24 * 60 * 60_000);
    const { links } = friday.lock;
    const pages = [await enter(links.guest, { secret: secretOf("K") }), await enter(links.picture)];
    const { play } = await stranger();
    play(all);
    await settle(5000);
    for (const page of pages) expect([page.got, page.door]).toEqual([[], []]);
    const next = await openShow({ seats: [friday.seatOf(kim)] });
    play(all);
    next.say("state", { day: "next Friday" });
    play(all);
    await settle(5000);
    pages.push(await enter(links.picture));
    play(all);
    await settle(5000);
    for (const page of pages) expect(page.got).toEqual([["state", { day: "next Friday" }]]);
    expect(next.heard).toEqual([]);
  });

  it("not to somebody who has just come in", async () => {
    const show = await openShow();
    show.say("state", { step: 1 });
    await settle();
    const all = tape();
    show.say("state", { step: 2 });
    await settle();
    const { play } = await stranger();
    net.lose = (_url, topic) => topic === TOPICS.state;
    const late = await enter(show.lock.links.picture);
    net.lose = null;
    play(all); // (faster than the host)
    expect(late.got).toEqual([]);
    await settle(8000);
    expect(late.got).toEqual([["state", { step: 2 }]]);
  });

  it("not as an answer that comes too late", () => {
    const host = createHostLock({ seed: SEED, counts: COUNTS });
    const kim = createGuestLock(host.links.guest);
    let n = Date.now();
    const answer = () => {
      host.open(kim.ask("{}"));
      return host.seal("beat", `{"n":${++n}}`);
    };
    const first = answer();
    vi.advanceTimersByTime(40_000); // (her phone was asleep)
    const second = answer();
    expect(kim.open("beat", first)).toEqual([]);
    kim.lose();
    expect(kim.open("beat", second)).toEqual([]);
    expect(kim.open("beat", answer())).toHaveLength(1);
  });

  it("not a moment later: a message counts once, and only while it is new", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    const [first, second] = [kim.lock.seal("{}"), kim.lock.seal("{}")];
    expect(show.lock.open(first).from).toMatchObject({ id: kim.lock.id, kind: "guest", known: "guest" });
    expect(show.lock.open(first)).toBe(null);
    await settle(66_000);
    expect(show.lock.open(second)).toBe(null);
    expect(show.lock.open(kim.lock.seal("{}")).text).toBe("{}"); // (whoever hears the host is heard)
  });
});

describe("when the host's clock was two hours ahead, and has just been put right", () => {
  /** The number of whatever kim has heard only comes again in two hours. */
  async function ahead() {
    const now = Date.now();
    vi.setSystemTime(now + 2 * 60 * 60_000);
    const show = await openShow();
    show.say("state", { step: 1 });
    await settle();
    vi.setSystemTime(now);
    const kim = await seat(show, "K");
    expect(steps(kim)).toEqual([1]);
    return [show, kim];
  }

  it("everything goes on after its page was loaded again", async () => {
    const [show, kim] = await ahead();
    vanish(show);
    const again = await openShow({ seats: [show.seatOf(kim)] });
    again.say("state", { step: 2 });
    await settle(20_000);
    expect(steps(kim)).toEqual([1, 2]);
    const before = times(kim, "up");
    await settle(120_000);
    expect(times(kim, "up")).toBe(before); // (she misses nothing, so there is nothing to ask for)
  });

  it("… and after a goodbye as well", async () => {
    const [show, kim] = await ahead();
    show.close();
    await settle(500);
    expect(kim.got.at(-1)).toEqual(["state", null]);
    expect(kim.door.at(-1)).toMatchObject({ in: true }); // (she still has her place)
    const again = await openShow({ seats: [show.seatOf(kim)] });
    again.say("state", { step: 2 });
    await settle(20_000);
    expect(steps(kim).at(-1)).toBe(2);
  });
});

describe("when the host is suddenly gone", () => {
  it("the brokers say so in its name, and nobody else can", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    show.say("state", { step: 1 });
    await settle();
    const [first] = show.ways;
    const { say } = await stranger();
    first.cut(); // (only one of the two: nothing happens)
    await settle(5000);
    const questions = () => kim.ways.flatMap((way) => way.said).length;
    const before = questions();
    for (let i = 0; i < 30; i++) {
      say("beat", first.options.will.payload); // (the last word has been said already)
      say("state", "");
    }
    await settle(1000);
    expect(questions()).toBe(before);
    expect(kim.got).toEqual([["state", { step: 1 }]]);

    const ways = net.clients.filter((way) => way.connected && way.options.will);
    for (const { url } of ways) net.down.add(url);
    for (const way of ways) way.cut();
    await settle(4000);
    expect(kim.got.at(-1)).toEqual(["state", null]);
    net.down.clear();
    await settle(12_000);
    expect(kim.got.at(-1)).toEqual(["state", { step: 1 }]);
    expect(kim.door).toHaveLength(3); // (she has never lost her place)
  });

  it("the show goes on at once when it is back, and a moment later if that happens twice in a row", async () => {
    let show = await openShow();
    const kim = await seat(show, "K");
    const seats = [show.seatOf(kim)];
    show.say("state", { step: 1 });
    await settle(150); // (then it happens between two ticks of her page)
    for (const [step, wait] of [
      [2, 50],
      [3, 1000],
    ]) {
      show.ways.forEach((way) => way.cut()); // (the brokers say so, and she asks where it is)
      show.close();
      kim.say({ type: "answer", value: step }); // (there is nobody to hear it yet)
      show = await openShow({ seats });
      show.say("state", { step });
      await settle(wait);
      expect([steps(kim).at(-1), show.heard.length]).toEqual([step, 1]);
    }
  });
});
