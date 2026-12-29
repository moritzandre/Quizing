import { describe, expect, it } from "vitest";
import { toBytes, toText } from "./bytes.js";
import { randomBytes } from "./cipher.js";
import { roomTopics } from "./realtime.js";
import { createGuestLock, createHostLock, sealed } from "./seal.js";

/* The locks by themselves. What they are good for once somebody tries to get in is in closed.test.js. */

const COUNTS = { picture: 0, guest: 0, helper: 0 };
const hostLock = (n = 7, more) => createHostLock({ seed: new Uint8Array(32).fill(n), counts: COUNTS, ...more });

let clock = 1_800_000_000_000;
/** A question, and the heartbeat that answers it: from then on the two know each other. */
function acquaint(host, guest) {
  host.open(guest.ask("{}"));
  guest.open("beat", host.seal("beat", `{"n":${++clock},"has":{}}`));
}
/** The host and Kim, who has been let in. `doors` = what has stood at the door so far. */
async function together() {
  const host = hostLock();
  const kim = createGuestLock(host.links.guest);
  const doors = [];
  host.watch((door) => {
    doors.push(door);
    kim.open("door", host.seal("door", JSON.stringify({ _n: ++clock, ...door })));
  });
  acquaint(host, kim);
  const { key } = host.open(kim.seal("{}")).from;
  host.admit(kim.id, { role: "guest", name: "Kim" });
  await null;
  return { host, kim, key, doors };
}

describe("the links of a show", () => {
  it("are the same ones every evening, until there is a new one", () => {
    const lock = hostLock();
    const { room, links } = lock;
    expect(hostLock()).toMatchObject({ room, links });
    lock.renew("guest");
    expect(lock).toMatchObject({ room, links: { picture: links.picture, helper: links.helper } });
    expect(lock.links.guest).not.toBe(links.guest);
    expect(hostLock(7, { counts: { ...COUNTS, guest: 1 } }).links).toEqual(lock.links);
    const other = hostLock(8);
    for (const kind of Object.keys(links)) expect(other.links[kind].slice(0, 43)).not.toBe(links[kind].slice(0, 43));
  });

  it("survive being sent around: they end with a letter, and say what they are for", () => {
    for (let n = 0; n < 40; n++) {
      const { room, links } = hostLock(n);
      expect(room).toMatch(/^s[a-z2-7]{20}$/); // (no code that anybody could type)
      const { argument: stage } = createGuestLock(links.guest).picture();
      for (const [kind, link] of Object.entries({ ...links, stage })) {
        expect(link).toMatch(/^[\w-]{63}[A-Za-f]$/);
        expect(sealed(link)).toBe(true);
        expect(createGuestLock(link)).toMatchObject({ kind, room });
      }
    }
  });

  it("can be told from everything else, and nothing breaks if something only looks like one", () => {
    const { guest } = hostLock().links;
    for (const text of [undefined, null, 5, "", "TEST", guest.slice(1), `${guest}A`, `${guest.slice(1)}-`, `${guest}=`])
      expect([text, sealed(text), createGuestLock(text)]).toEqual([text, false, null]);
    // Only every other text is a key at all, …
    const isKey = () => createGuestLock(toText(randomBytes(47)) + "A") !== null;
    expect(new Set(Array.from({ length: 60 }, isKey))).toEqual(new Set([true, false]));
    // … and with some that are, everybody could work out the secret.
    for (const first of [0, 1]) expect(createGuestLock(toText(new Uint8Array(48).with(0, first)))).toBe(null);
  });

  it("make a browser somebody else in every room, and with every kind of link", () => {
    const links = [hostLock(7), hostLock(8)].flatMap((lock) => Object.values(lock.links));
    const secret = randomBytes(32);
    const ids = () => links.map((link) => createGuestLock(link, { secret }).id);
    expect(new Set(ids()).size).toBe(6);
    expect(ids()).toEqual(ids());
    expect(createGuestLock(links[0]).id).not.toBe(createGuestLock(links[0]).id); // (without a secret of its own)
  });
});

describe("the locks", () => {
  it("open every envelope once, and none that was cut off or changed on its way, without breaking", async () => {
    const { host, kim } = await together();
    const open = (channel, bytes) => (channel === "up" ? host.open(bytes) : kim.open(channel, bytes)[0]) ?? null;
    const hello = '{"type":"hello"}';
    const [state, beat] = [`{"_n":${++clock},"phase":"buzz"}`, `{"n":${++clock}}`];
    for (const [channel, bytes, text] of [
      ["up", kim.ask(hello), hello],
      ["up", kim.seal(hello), hello],
      ["state", host.seal("state", state), state],
      ["beat", host.seal("beat", beat), beat],
      ["beat", host.will(), ""],
    ]) {
      const damaged = Array.from(bytes, (byte, i) => [bytes.slice(0, i), bytes.with(i, byte ^ 1)]).flat();
      expect(damaged.map((one) => open(channel, one)).filter(Boolean)).toEqual([]);
      expect(open(channel, bytes)).toMatchObject({ text });
      expect(open(channel, bytes)).toBe(null);
    }
    expect(host.open(kim.seal("x".repeat(5000)))).toBe(null); // (nobody has that much to say)
  });

  it("keep what they don't believe until they do, and believe nobody any more when the host is gone", async () => {
    const { host, kim } = await together();
    const said = `{"_n":${++clock},"phase":"buzz"}`;
    const state = host.seal("state", said);
    kim.lose();
    expect(kim.open("state", state)).toEqual([]);
    host.open(kim.ask("{}"));
    const heard = kim.open("beat", host.seal("beat", `{"n":${++clock}}`));
    expect(heard).toEqual([expect.objectContaining({ channel: "beat" }), { channel: "state", text: said }]);
  });

  it("know whom every channel is for, and don't open a new one to everybody by mistake", () => {
    const host = hostLock();
    const channels = Object.keys(roomTopics(host.room)).filter((channel) => channel !== "up");
    for (const channel of channels) expect(() => host.seal(channel, "{}")).not.toThrow();
    const anybody = createGuestLock(host.links.guest);
    expect(channels.filter((channel) => anybody.reads(channel))).toEqual(["beat", "door"]);
    expect(() => host.seal("chat", "{}")).toThrow();
  });

  it("wonder once who is speaking, if that may be the host after a reload", async () => {
    const { kim } = await together();
    kim.open("beat", hostLock().seal("beat", `{"n":${++clock}}`));
    expect(kim.doubtful).toBe(true);
    kim.ask("{}");
    expect(kim.doubtful).toBe(false);
  });

  it("add little to what is said, however many people ask at once", async () => {
    const { host, kim } = await together();
    for (const text of ["{}", "x".repeat(3000)]) {
      expect(host.seal("state", text).length - text.length).toBeLessThan(150);
      expect(kim.seal(text).length - text.length).toBeLessThan(150 + 256); // (its length is nobody's business)
    }
    for (let i = 0; i < 1000; i++) host.open(kim.ask("{}"));
    expect(host.seal("beat", `{"n":${++clock}}`).length).toBeLessThan(2500);
  });

  it("are none the worse for more people than there is room for stamps on an envelope", () => {
    const anybody = () => ({ key: toText(randomBytes(32)), role: "guest", name: "?" });
    const host = hostLock(7, { seats: Array.from({ length: 260 }, anybody) });
    const kim = createGuestLock(host.links.guest);
    host.open(kim.ask("{}"));
    expect(kim.open("beat", host.seal("beat", `{"n":${++clock}}`))).toHaveLength(1);
  });

  it("know somebody again after a reload, and go by the same two words for them", async () => {
    const { host, kim, key } = await together();
    const seats = [{ key: "junk" }, { key, role: "guest", name: "Kim" }];
    const later = hostLock(7, { seats });
    acquaint(later, kim);
    expect(later.open(kim.seal("{}")).from).toEqual({ id: kim.id, kind: "guest", known: "guest", key });
    expect([later.word(kim.id), later.word("nobody")]).toEqual([host.word(kim.id), null]);
  });

  it("don't let anybody keep newcomers out with a recording from before the reload", async () => {
    const { host } = await together();
    const crowd = Array.from({ length: 10 }, () => createGuestLock(host.links.guest));
    crowd.forEach((one) => acquaint(host, one));
    const recording = crowd.map((one) => one.seal("{}"));
    const later = hostLock();
    const zoe = createGuestLock(host.links.guest);
    acquaint(later, zoe);
    expect(recording.map(later.open)).toEqual(crowd.map(() => null));
    expect(later.open(zoe.seal("{}"))).toMatchObject({ from: { id: zoe.id } });
  });

  it("open the door to a picture of a guest's own, but not with the ticket of another kind", async () => {
    const { host, kim, doors } = await together();
    const boxes = () => Object.keys(doors.at(-1).boxes).length;
    const before = [doors.length, boxes()];
    const tickets = Object.values(host.links).map((link) => toText(toBytes(link).slice(32)));
    for (const key of [...tickets, "", "junk"]) host.stage(kim.id, key);
    await null;
    expect([doors.length, boxes()]).toEqual(before);
    for (let i = 0; i < 2; i++) {
      host.stage(kim.id, kim.picture().key);
      await null;
      expect([doors.length, boxes()]).toEqual(before.map((n) => n + 1)); // (told once)
    }
  });
});
