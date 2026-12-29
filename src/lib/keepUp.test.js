import { describe, expect, it, vi } from "vitest";
import { keepUp } from "./keepUp.js";

const page = (version) => `<!doctype html><script>/* the look */</script>
<script type="module" crossorigin src="./assets/index-${version}.js"></script>`;

/** A page of version A that has been open for a minute; `online` = what its address leads to now. */
function open(online, { age = 60_000 } = {}) {
  let missing;
  const win = {
    document: { querySelector: () => ({ getAttribute: () => "./assets/index-A.js" }) },
    addEventListener: (what, hear) => what === "vite:preloadError" && (missing = hear),
    location: { pathname: "/quiz/", search: "?stage", hash: "#/stage", reload: vi.fn() },
    fetch: vi.fn(async () => online()),
    setTimeout: vi.fn((act, ms) => ms || act()),
    performance: { now: () => age },
  };
  keepUp(win);
  return { win, missing, again: win.location.reload };
}
const answer = (text, ok = true) => ({ ok, text: async () => text });

describe("a picture that misses a part of itself", () => {
  it("is loaded again if a newer version is online", async () => {
    const { win, missing, again } = open(() => answer(page("B")));
    expect(again).not.toHaveBeenCalled();
    await missing();
    expect(again).toHaveBeenCalledTimes(1);
    expect(win.fetch).toHaveBeenCalledWith("/quiz/?stage", { cache: "no-cache" }); // (not what the browser remembers)
  });

  it("stays if that isn't why: nobody would load it a second time if this went wrong", async () => {
    const offline = () => {
      throw new TypeError("Failed to fetch");
    };
    for (const online of [() => answer(page("A")), () => answer("Not found", false), () => answer("Log in"), offline]) {
      const { missing, again } = open(online);
      await missing();
      expect(again).not.toHaveBeenCalled();
    }
  });

  it("isn't loaded over and over while the new version is on its way", async () => {
    const { win, missing, again } = open(() => answer(page("B")), { age: 1500 });
    await missing();
    expect(again).not.toHaveBeenCalled();
    expect(win.setTimeout).toHaveBeenCalledWith(expect.any(Function), 8500);
  });
});
