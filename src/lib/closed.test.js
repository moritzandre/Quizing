import { ed25519, x25519 } from "@noble/curves/ed25519.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toBytes, toText } from "./bytes.js";
import { NONCE, box, concatBytes, decode, derive, encode, numberToBytes, proof, randomBytes, unbox } from "./cipher.js";
import { mend, net } from "./paperBrokers.js";
import { enterRoom, openRoom, roomTopics } from "./realtime.js";
import { createGuestLock, createHostLock } from "./seal.js";

vi.mock("mqtt", () => import("./paperBrokers.js"));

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
const vanish = (page) => page.ways.forEach((way) => way.end(true));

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
  return { say, play: (recording) => recording.forEach(([url, channel, bytes]) => say(channel, bytes, url)) };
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
  const signedPart = (channel, bytes, key) =>
    unbox(key, bytes.slice(5, 29), about(channel), bytes.slice(29))?.slice(64) ?? null;
  return {
    id,
    device,
    claim: proof(ticket, concatBytes(encode(kind), device)),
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
    numberIn: (question) => unbox(mouth, question.slice(1, 25), about("up"), question.slice(25)).slice(1, 9),
    /** An envelope that looks as if the host had closed it. Only the signature is somebody else's. */
    asHost(channel, key, { visit, numbers = [] }, text) {
      const signed = concatBytes(visit, Uint8Array.of(numbers.length), ...numbers, encode(text));
      const signature = ed25519.sign(concatBytes(about(channel), encode("\n"), signed), secret);
      const nonce = randomBytes(NONCE);
      const closed = box(key, nonce, about(channel), concatBytes(signature, signed));
      return concatBytes(Uint8Array.of(1), derive(key, "id", 4), nonce, closed);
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
    const all = tape();
    for (const word of ["phase", "Late show", "answer", "Ouagadougou", "guest", kim.lock.id, '"n":', "has"])
      expect(all.filter(([, , bytes]) => decode(bytes).includes(word))).toEqual([]);
    // No nonce is used twice, or the keys could be worked out. (The same envelope goes over both brokers.)
    const envelope = new Set(all.map(([, channel, bytes]) => `${channel} ${bytes}`));
    const nonce = new Set(all.map(([, channel, bytes]) => `${bytes.slice(channel === "up" ? 1 : 5).slice(0, NONCE)}`));
    expect(nonce.size).toBe(envelope.size);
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

  it("can't silence the host by talking in its place all the time", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    await seat(show, "T");
    const troll = hacker(show.lock.links.guest, secretOf("T"));
    const [door, beat] = ["door", "beat"].map((channel) => envelopes(channel).at(-1));
    const [{ show: key }, now] = [troll.keysFrom(door), { visit: troll.visitOf(beat) }];
    const { say } = await stranger();
    for (let i = 0; i < 100; i++) say("state", troll.asHost("state", key, now, `{"_n":${9e15 + i},"step":0}`));
    show.say("state", { step: 1 });
    show.say("live", { step: 1 });
    await settle(50);
    expect(kim.got).toEqual([["live", { step: 1 }]]); // (we don't check more signatures than we can afford)
    await settle(8000);
    expect(kim.got.at(-1)).toEqual(["state", { step: 1 }]);
  });

  it("can't pose as another guest, as the host's own player, or as a chat", async () => {
    const show = await openShow();
    const kim = await seat(show, "K");
    const tom = await seat(show, "T");
    show.heard.length = 0;
    const [victim, troll] = ["K", "T"].map((letter) => hacker(show.lock.links.guest, secretOf(letter)));
    const beat = envelopes("beat").at(-1);
    const now = { visit: troll.visitOf(beat), beat: troll.read("beat", beat, troll.common).n };
    const { say } = await stranger();
    say("up", troll.as(victim, now, { type: "buzz", _id: `${victim.id}-abcdefgh.1` }));
    // (nor can they take the number of a message that somebody else is about to send, so that it would be the second one)
    say("up", troll.as(troll, now, { type: "buzz", _id: `${victim.id}-abcdefgh.2` }));
    say("up", troll.as(troll, now, { type: "buzz" }));
    // … or say something without saying who they are
    say("up", createGuestLock(show.lock.links.guest).ask(`{"type":"buzz","_id":"${victim.id}-abcdefgh.4"}`));
    await settle();
    expect(show.heard).toEqual([]);
    for (const deviceId of [kim.lock.id, "host", "chat:kim_live"]) tom.say({ type: "buzz", deviceId, name: "Kim" });
    say("up", troll.as(troll, now, { type: "buzz", _id: `${troll.id}-abcdefgh.3` }));
    await settle();
    expect(show.heard.map(([id]) => id)).toEqual(Array(4).fill(tom.lock.id)); // it is always clear who it was
  });

  it("gets nowhere with a link of another kind, or as somebody who isn't in", async () => {
    const show = await openShow();
    show.say("host", { answer: "Oslo" });
    const kim = await enter(show.lock.links.guest, { secret: secretOf("K"), listen: ["state", "host"] });
    kim.say({ type: "knock", name: "Kim" });
    await settle();
    await show.admit(kim, { role: "helper" }); // (helpers see the answers, so they have to come with their own link)
    await settle(8000);
    expect([kim.got, kim.door]).toEqual([[], [null, null]]);
    const said = kim.lock.seal('{"type":"ctrl"}');
    // (nor does somebody who has both links make a helper out of her)
    expect(show.lock.open(hacker(show.lock.links.helper, secretOf("M")).relabelled(said))).toBe(null);
    expect(show.lock.open(said).from).toEqual({
      id: kim.lock.id,
      kind: "guest",
      known: null,
      key: expect.any(String),
    });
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
    for (let second = 0; second < 6; second++) {
      const beat = envelopes("beat").at(-1);
      const now = { visit: inside.visitOf(beat), beat: inside.read("beat", beat, inside.common).n };
      const shout = (one) => say("up", one.as(one, now, { type: "knock", _id: `${one.id}-abcdefgh.${++n}` }));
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
    expect(hers).toBe(6);
    expect(his).toBeLessThanOrEqual(40 + 6 * 20); // (forty at once, twenty a second)
    expect(show.heard.length - hers - his).toBeLessThanOrEqual(40 + 6 * 20); // all of those outside together, …
    expect(new Set(show.heard.map(([id]) => id)).size - 2).toBeLessThanOrEqual(10 + 6 * 5); // … and how many of them
    show.ways.forEach((way, i) => {
      const said = way.said.slice(before[i]).map(([channel]) => channel);
      expect(said.length).toBeLessThan(6 * 10);
      expect(said.filter((channel) => channel === "present").length).toBeLessThanOrEqual(3 + 1);
    });
    const zoe = await seat(show, "Z"); // whoever means it gets in all the same
    expect(zoe.door.at(-1)).toMatchObject({ in: true });
    await settle(20_000);
    expect(envelopes("beat").at(-1).length).toBeLessThan(400); // (and nothing is left of all this)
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
    const mod = await seat(show, "M", "helper", ["host"]);
    show.say("state", { step: 1 });
    show.say("host", { answer: 1 });
    await settle();
    const steps = (page) => page.got.map(([, { step }]) => step);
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
    expect(mod.got).toEqual([["host", { answer: 1 }]]);
    for (const page of [tom, stage, mod]) expect(page.door.at(-1)).toEqual({ in: false });
    expect(kim.door).toHaveLength(3); // (nobody else is told anything: unknown, two words, in)
    // A program of their own, which never forgets a key, doesn't help them either.
    expect(spy.keysFrom(envelopes("door").at(-1))).toEqual({});
    const readable = (channel, key) => envelopes(channel).flatMap((bytes) => spy.read(channel, bytes, key) ?? []);
    expect(new Set(readable("state", old.show).map(({ step }) => step))).toEqual(new Set([1]));
    expect(new Set(readable("host", old.helpers).map(({ answer }) => answer))).toEqual(new Set([1]));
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
    for (const page of [old, late]) page.say({ type: "knock", name: "Late" });
    show.say("state", { phase: "buzz" });
    show.say("names", { many: 3 });
    await settle(8000);
    for (const page of [old, late]) expect([page.got, page.door.at(-1)]).toEqual([[], { in: false, old: true }]);
    expect(show.heard).toEqual([]);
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
});
