import { describe, expect, it, vi } from "vitest";
import { guestPage } from "../address.js";
import { openPicture } from "./pictureWindow.js";

const KEY = "k".repeat(64);
const WIDE = { width: 1920, height: 1080 };

/** A window that has been opened from the studio: it knows what the studio's tab knows. */
function opened(href = "about:blank") {
  const kept = new Map([["quiznight.viewers", "names"]]);
  return {
    kept,
    focus: vi.fn(),
    location: { href, replace: vi.fn(), reload: vi.fn(), hash: "#/live" },
    history: { replaceState: vi.fn() },
    sessionStorage: {
      clear: () => kept.clear(),
      setItem: (key, value) => kept.set(key, value),
      getItem: (key) => kept.get(key) ?? null,
    },
  };
}
const studio = (picture) => ({
  location: { origin: "https://quiz.example", pathname: "/app/" },
  open: vi.fn(() => picture),
});

describe("the picture in a window", () => {
  it("finds its link, which never stands in an address", () => {
    const picture = opened();
    const win = studio(picture);
    expect(openPicture(KEY, WIDE, win)).toBe(true);
    expect(picture.location.replace).toHaveBeenCalledWith("https://quiz.example/app/#/live");
    expect(JSON.stringify([win.open.mock.calls, picture.location.replace.mock.calls])).not.toContain(KEY);
    expect(guestPage(picture)).toEqual({ name: "live", code: KEY });
  });

  it("knows nothing else of the studio's", () => {
    const picture = opened();
    openPicture(KEY, WIDE, studio(picture));
    expect([...picture.kept.values()]).toEqual([KEY]);
  });

  it("has the shape of the picture", () => {
    const win = studio(opened());
    openPicture(KEY, WIDE, win);
    openPicture(KEY, { width: 1080, height: 1920 }, win);
    expect(win.open.mock.calls.map(([, , features]) => features)).toEqual([
      "popup,width=960,height=540",
      "popup,width=540,height=960",
    ]);
  });

  it("is loaded again when it is open already, since the link may be a new one", () => {
    const picture = opened("https://quiz.example/app/#/live");
    openPicture(KEY, WIDE, studio(picture));
    expect(picture.location.reload).toHaveBeenCalled();
    expect(picture.location.replace).not.toHaveBeenCalled();
  });

  it("says so when the browser doesn't let us", () => {
    expect(openPicture(KEY, WIDE, studio(null))).toBe(false);
  });
});
