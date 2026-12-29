import { afterEach, describe, expect, it, vi } from "vitest";
import { createGuestLock, createHostLock } from "../../lib/seal.js";
import { unlock } from "./closed.js";

const NOBODY_YET = { picture: 0, guest: 0, helper: 0 };
const { room, links } = createHostLock({ seed: new Uint8Array(32).fill(7), counts: NOBODY_YET, seats: [] });
/** The picture that a guest has for the own stream. */
const guestsPicture = createGuestLock(links.guest, { secret: new Uint8Array(32).fill(1) }).picture().argument;

describe("the links of a show", () => {
  it("open the page they are for", () => {
    expect(unlock(links.guest, "seat").code).toBe(room);
    expect(unlock(links.helper, "helper").code).toBe(room);
    expect(unlock(links.picture, null).code).toBe(room);
    expect(unlock(guestsPicture, null).code).toBe(room);
  });

  it("open no other one, where nothing would work and nobody would know why", () => {
    for (const link of [links.helper, links.picture, guestsPicture])
      expect(unlock(link, "seat")).toEqual({ code: null });
    for (const link of [links.guest, links.picture]) expect(unlock(link, "helper")).toEqual({ code: null });
    for (const link of [links.guest, links.helper]) expect(unlock(link, null)).toEqual({ code: null });
    expect(unlock("x".repeat(64), "seat")).toEqual({ code: null });
  });
});

describe("whoever comes with a link", () => {
  afterEach(() => vi.unstubAllGlobals());

  const storage = () => {
    const kept = new Map();
    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) };
  };
  /** A tab, or a source in OBS: something with a memory of its own. → who the host sees in it, whenever it is loaded */
  const tab = () => {
    const own = storage();
    return (link, who) => {
      vi.stubGlobal("sessionStorage", own);
      return unlock(link, who).lock.id;
    };
  };

  it("is known again after a reload, a guest in every tab, a picture only in its own", () => {
    vi.stubGlobal("localStorage", storage());
    const [one, other] = [tab(), tab()];
    const guest = one(links.guest, "seat");
    expect(one(links.guest, "seat")).toBe(guest);
    expect(other(links.guest, "seat")).toBe(guest);
    const picture = one(links.picture, null);
    expect(one(links.picture, null)).toBe(picture);
    expect(other(links.picture, null)).not.toBe(picture); // (two sources in one OBS: the studio counts them)
  });

  it("comes in all the same if the browser remembers nothing", () => {
    vi.stubGlobal("sessionStorage", undefined);
    const [one, again] = [0, 1].map(() => unlock(links.picture, null));
    expect(one.code).toBe(room);
    expect(again.lock.id).not.toBe(one.lock.id);
  });
});
