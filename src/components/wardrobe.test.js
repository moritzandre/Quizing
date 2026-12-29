import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { using } from "./noPage.js";

vi.mock("../farm.css?url", () => ({ default: "farm-sheet.css" }));

/** A page's head, as far as style sheets hang in it: the app's own one, and one that a single page has brought along. */
const makeHead = () => {
  const head = ["own.css", "big.css"];
  const links = [];
  const document = {
    createElement: () => {
      const link = {
        remove: () => head.splice(head.indexOf(link.href), 1),
      };
      links.push(link);
      return link;
    },
    querySelector: () => ({ after: ({ href }) => head.splice(1, 0, href) }),
  };
  return { document, head, links };
};

describe("the wardrobe", () => {
  let page;
  let wardrobe;
  let useWorn;
  beforeEach(async () => {
    vi.useFakeTimers();
    page = makeHead();
    vi.stubGlobal("document", page.document);
    vi.resetModules();
    wardrobe = await import("./wardrobe.js");
    ({ useWorn } = await import("./EditionProvider.jsx"));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("holds nothing back for the editions that everybody has", async () => {
    expect(wardrobe.isReady("classic")).toBe(true);
    expect(wardrobe.isReady("xmas")).toBe(true);
    await wardrobe.fetchClothes("xmas");
    expect(page.links).toHaveLength(0);
  });

  it("fetches the farm's sheet once and hangs it up behind the app's own, before those of single pages", async () => {
    expect(wardrobe.isReady("farm")).toBe(false);
    const both = [wardrobe.fetchClothes("farm"), wardrobe.fetchClothes("farm")];
    expect(page.head).toEqual(["own.css", "farm-sheet.css", "big.css"]);
    expect(wardrobe.isReady("farm")).toBe(false);
    page.links[0].onload();
    await Promise.all(both);
    expect(wardrobe.isReady("farm")).toBe(true);
    expect(page.links).toHaveLength(1);
  });

  it("lets nobody wait for a sheet that can't be loaded, but asks for it again until it comes", async () => {
    const fetched = wardrobe.fetchClothes("farm");
    page.links[0].onerror();
    await fetched;
    expect(wardrobe.isReady("farm")).toBe(true);
    expect(page.head).toEqual(["own.css", "big.css"]);
    vi.advanceTimersByTime(5000);
    expect(page.links).toHaveLength(2);
    page.links[1].onerror();
    vi.advanceTimersByTime(5000);
    expect(page.links).toHaveLength(2);
    vi.advanceTimersByTime(5000);
    expect(page.links).toHaveLength(3);
    page.links[2].onload();
    vi.advanceTimersByTime(100_000);
    expect(page.links).toHaveLength(3);
    expect(page.head).toEqual(["own.css", "farm-sheet.css", "big.css"]);
  });

  it("lets nobody wait for ever either", async () => {
    const fetched = wardrobe.fetchClothes("farm");
    vi.advanceTimersByTime(wardrobe.PATIENCE);
    await fetched;
    expect(wardrobe.isReady("farm")).toBe(true);
  });

  it("an edition is put on when its clothes are there; until then the one before stays on", async () => {
    const phone = await using(() => {
      const [wanted, want] = useState("xmas");
      return { worn: useWorn(wanted), want };
    });
    expect(phone.now.worn).toBe("xmas");
    await phone.act(() => phone.now.want("farm"));
    expect(phone.now.worn).toBe("xmas");
    await phone.act(() => page.links[0].onload());
    expect(phone.now.worn).toBe("farm");
    await phone.act(() => phone.now.want("classic"));
    expect(phone.now.worn).toBe("classic");
    await phone.act(() => phone.now.want("farm")); // (now it has them)
    expect(phone.now.worn).toBe("farm");
    await phone.leave();
  });

  it("whoever changes their mind in the meantime wears what they want by then", async () => {
    const phone = await using(() => {
      const [wanted, want] = useState("farm");
      return { worn: useWorn(wanted), want };
    });
    expect(phone.now.worn).toBe("classic"); // (at the very beginning there is nothing before it)
    await phone.act(() => phone.now.want("xmas"));
    expect(phone.now.worn).toBe("xmas");
    await phone.act(() => page.links[0].onload());
    expect(phone.now.worn).toBe("xmas");
    await phone.leave();
  });
});
