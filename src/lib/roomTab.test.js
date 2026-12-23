import { afterEach, describe, expect, it, vi } from "vitest";
import { holdRoom, isRoomHeld } from "./roomTab.js";

describe("a room in several tabs", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("belongs to the tab that has it open, until it lets go of it", async () => {
    expect(await isRoomHeld("ABCD")).toBe(false);
    const letGo = holdRoom("ABCD");
    expect(await isRoomHeld("ABCD")).toBe(true);
    expect(await isRoomHeld("WXYZ")).toBe(false);
    letGo();
    expect(await isRoomHeld("ABCD")).toBe(false);
  });

  it("is free where the tabs can't talk to each other", async () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    const letGo = holdRoom("ABCD");
    expect(await isRoomHeld("ABCD")).toBe(false);
    letGo();
  });
});
