import { describe, expect, it } from "vitest";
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
