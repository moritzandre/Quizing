/* When a guest reads something about their camera, and for how long: with a made-up clock, and with the real React. */

import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { using } from "../noPage.js";
import { useCameraNews } from "./useCameraNews.js";

beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
afterEach(() => vi.useRealTimers());

const camera = (at, more) => ({ at, live: at !== "off", ended: false, open: false, ...more });

/** A guest's page. What do they read after something has happened to the camera, or nothing for so many milliseconds? */
async function reading(start) {
  let set;
  const page = await using(() => {
    const [now, setNow] = useState(start);
    set = setNow;
    return useCameraNews(now);
  });
  const reads = async (what) => {
    await page.act(() => (typeof what === "number" ? vi.advanceTimersByTime(what) : set(what)));
    return page.now;
  };
  return { reads, leave: page.leave };
}

it("says for a while what has happened, and then nothing any more", async () => {
  const { reads, leave } = await reading(camera("on", { open: true }));
  expect(await reads(camera("on"))).toBeNull(); // (they have switched it on themselves)
  for (const news of [camera("stuck"), camera("on"), camera("off", { ended: true })]) {
    const says = news.ended ? "ended" : news.at;
    expect(await reads(news)).toBe(says);
    expect(await reads(7900)).toBe(says);
    expect(await reads(200)).toBeNull();
    expect(await reads(60_000)).toBeNull();
  }
  await leave();
});

it("is quiet about what they have done themselves, or have in front of them", async () => {
  const { reads, leave } = await reading(camera("off"));
  expect(await reads(camera("asking", { live: false, open: true }))).toBeNull();
  expect(await reads(camera("starting", { open: true }))).toBeNull();
  expect(await reads(camera("stuck", { open: true }))).toBeNull();
  expect(await reads(camera("stuck"))).toBeNull();
  expect(await reads(camera("off"))).toBeNull();
  await leave();
});

it("nobody has to read that it is gone for two seconds, only if it takes long", async () => {
  const { reads, leave } = await reading(camera("on", { open: true }));
  expect(await reads(camera("starting"))).toBeNull(); // (somebody has left, and everybody has got another id)
  expect(await reads(2000)).toBeNull();
  expect(await reads(camera("on"))).toBeNull();
  expect(await reads(camera("starting"))).toBeNull(); // (this time the browser asks them once more)
  expect(await reads(8100)).toBe("starting");
  expect(await reads(60_000)).toBe("starting");
  expect(await reads(camera("on"))).toBeNull();
  await leave();
});

it("a page that has been loaded again says that the camera is back", async () => {
  const { reads, leave } = await reading(camera("starting"));
  expect(await reads(2000)).toBeNull();
  expect(await reads(camera("on"))).toBe("on");
  await leave();
});
