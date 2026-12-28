import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mend } from "../paperBrokers.js";
import { enterRoom, openRoom } from "../realtime.js";
import { createGuestLock, createHostLock } from "../seal.js";
import { createDoor } from "./door.js";
import { mayPass } from "./gate.js";

vi.mock("mqtt", () => import("../paperBrokers.js"));

/* From the link in somebody's messenger to a seat at the table: the door (door.js), its locks (../seal.js), the list of
   what may be said (gate.js) and the room (../realtime.js) together, over brokers made of paper. */

const settle = (ms = 300) => vi.advanceTimersByTimeAsync(ms);
const secretOf = (letter) => new Uint8Array(32).fill(letter.charCodeAt(0));

/** The host's page. What its browser remembers survives it. `game` = what gets as far as the game. */
async function openShow(browser = {}) {
  const game = [];
  const memory = { read: () => browser.kept, write: (value) => (browser.kept = structuredClone(value)) };
  const door = createDoor({ memory, onChange: () => {} }, { createHostLock, mayPass });
  const room = openRoom({
    lock: door.lock,
    onMessage(message, from) {
      const said = door.hear(message, from);
      if (said) game.push(said);
    },
  });
  await settle();
  const find = (name) => door.get().guests.find((one) => one.name === name);
  const act = async (what, ...args) => {
    door[what](...args);
    await settle();
  };
  return { ...room, door, game, find, act, browser };
}

/** Somebody's page. `now` = what they know, by channel. */
async function enter(link, letter, listen = ["state", "host"]) {
  const lock = createGuestLock(link, { secret: letter && secretOf(letter) });
  const now = {};
  const room = enterRoom({ lock, listen, onMessage: (channel, content) => (now[channel] = content) });
  await settle();
  const say = async (message) => {
    room.say(message);
    await settle();
  };
  return { ...room, say, lock, now, knock: (name) => say({ type: "knock", name }) };
}
async function seat(show, letter, kind = "guest") {
  const page = await enter(show.door.get().links[kind], letter);
  await page.knock(letter);
  await show.act("admit", page.lock.id);
  return page;
}

beforeEach(async () => {
  vi.useFakeTimers({ now: 1_800_000_000_000 });
  mend();
  await import("mqtt"); // so the transport's own import resolves within a few ticks
});
afterEach(() => vi.useRealTimers());

describe("the way into a show", () => {
  it("leads from the link over a knock to the buzzer", async () => {
    const show = await openShow();
    show.say("state", { phase: "buzz" });
    const mia = await enter(show.door.get().links.guest, "M");
    expect(mia.now).toEqual({ door: null });
    await mia.say({ type: "buzz", qKey: "0-0" }); // (not yet)
    await mia.knock("Mia");
    const seen = show.find("Mia");
    expect(seen).toMatchObject({ id: mia.lock.id, role: "guest", standing: "waiting" });
    expect(seen.word).toMatch(/^[A-Z]+ \d\d$/);
    expect(mia.lock.word()).toBe(seen.word); // (both read the same words, so they mean the same person)
    await show.act("admit", mia.lock.id);
    expect(mia.now).toEqual({ state: { phase: "buzz" }, door: expect.objectContaining({ in: true, name: "Mia" }) });
    expect(mia.now.door.row).toBe(show.find("Mia").row);
    await mia.say({ type: "buzz", qKey: "0-0", name: "Host", deviceId: "host" });
    expect(show.game).toEqual([{ type: "buzz", qKey: "0-0", deviceId: mia.lock.id, name: "Mia" }]);
  });

  it("isn't gone twice, however often a page is loaded", async () => {
    const show = await openShow();
    const mia = await seat(show, "Mia");
    show.close();
    await settle(2000);
    const again = await openShow(show.browser);
    again.say("state", { phase: "map" });
    await settle(5000);
    expect(again.door.get().links).toEqual(show.door.get().links);
    expect(mia.now).toMatchObject({ state: { phase: "map" }, door: { in: true } });
    await mia.say({ type: "pin", qKey: "0-0", lat: 1, lng: 2 });
    expect(again.game).toMatchObject([{ type: "pin", name: "Mia", lat: 1 }]);
    mia.close();
    const back = await enter(again.door.get().links.guest, "Mia");
    expect(back.now).toMatchObject({ state: { phase: "map" }, door: { in: true, name: "Mia" } });
  });

  it("gives somebody who comes with another device their place back, and takes it from the old one", async () => {
    const show = await openShow();
    const pc = await seat(show, "Mia");
    const picture = await enter(pc.lock.picture().argument);
    await pc.say({ type: "stage", key: pc.lock.picture().key });
    show.say("state", { round: 1 });
    await settle();
    const { row } = show.find("Mia");
    expect(picture.now).toMatchObject({ state: { round: 1 }, door: { in: true, role: "stage", row } });
    const phone = await enter(show.door.get().links.guest, "P");
    await phone.knock("Mia");
    await show.act("admit", phone.lock.id, pc.lock.id);
    show.say("state", { round: 2 });
    await settle(5000);
    expect(phone.now).toMatchObject({ state: { round: 2 }, door: { in: true, row } });
    for (const old of [pc, picture]) expect(old.now).toMatchObject({ state: { round: 1 }, door: { in: false } });
    // … after a reload of the host's page as well
    show.close();
    const again = await openShow(show.browser);
    again.say("state", { round: 3 });
    await settle(5000);
    expect(phone.now).toMatchObject({ state: { round: 3 }, door: { in: true, row } });
    expect(pc.now.state).not.toMatchObject({ round: 3 });
  });

  it("is closed for a minute after somebody was turned away", async () => {
    const show = await openShow();
    const tom = await enter(show.door.get().links.guest, "T");
    await tom.knock("Tom");
    await show.act("dismiss", tom.lock.id);
    expect(tom.now.door).toEqual({ in: false });
    await tom.knock("Tom");
    expect(show.door.get().guests).toEqual([]);
    await settle(61_000);
    expect(tom.now.door).toBe(null);
    await tom.knock("Tom, really");
    expect(show.find("Tom, really")).toMatchObject({ standing: "waiting" });
    await show.act("admit", tom.lock.id);
    expect(tom.now.door).toMatchObject({ in: true });
  });

  it("is another one as soon as there is a new link", async () => {
    const show = await openShow();
    const mia = await seat(show, "Mia");
    const { guest } = show.door.get().links;
    await show.act("renew", "guest");
    const late = await enter(guest, "L");
    expect(late.now.door).toEqual({ in: false, old: true });
    await late.knock("Lee");
    expect(show.find("Lee")).toBe(undefined);
    expect(mia.now.door).toMatchObject({ in: true });
    const lee = await enter(show.door.get().links.guest, "L");
    await lee.knock("Lee");
    expect(show.find("Lee")).toMatchObject({ standing: "waiting" });
  });

  it("shows the answers to helpers, and to nobody else", async () => {
    const show = await openShow();
    show.say("host", { answers: ["42"] });
    const mod = await enter(show.door.get().links.helper, "M");
    await mod.knock("Mod");
    expect(mod.now.host).toBe(undefined);
    await show.act("admit", mod.lock.id);
    const mia = await seat(show, "Mia");
    await settle(5000);
    expect([mod.now.host, mia.now.host]).toEqual([{ answers: ["42"] }, undefined]);
    for (const page of [mia, mod]) await page.say({ type: "ctrl", action: "reveal", args: {}, seen: "x" });
    expect(show.game).toMatchObject([{ type: "ctrl", action: "reveal", name: "Mod" }]);
  });
});
