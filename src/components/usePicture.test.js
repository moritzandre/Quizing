import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { using } from "./noPage.js";
import { useSeen } from "./usePicture.js";

/* When a picture can be seen by whoever sits in front of the page. */

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const never = () => new Promise(() => {});
/** A picture that has loaded, and what the browser needs to paint it. */
const loaded = (decode) => ({ decode });

async function pictures(imgs, more = {}) {
  const [onThere, onFailed] = [vi.fn(), vi.fn()];
  let set;
  const page = await using(() => {
    const [now, setNow] = useState({ imgs, failed: false, onThere, onFailed, ...more });
    set = setNow;
    useSeen(now.imgs, now.failed, now);
  });
  return {
    ...{ onThere, onFailed, leave: page.leave },
    change: (patch) => page.act(() => set((was) => ({ ...was, ...patch }))),
    wait: (ms) => page.act(() => vi.advanceTimersByTimeAsync(ms)),
  };
}

it("a picture is there once it can be painted, and two of them when both can", async () => {
  let painted;
  const one = loaded(() => new Promise((done) => (painted = done)));
  const { change, wait, onThere } = await pictures([null, null]);
  await change({ imgs: [one, null] });
  await wait(5000);
  expect(onThere).not.toHaveBeenCalled();
  await change({ imgs: [one, loaded(() => Promise.reject(new Error("too large")))] });
  await wait(300);
  expect(onThere).not.toHaveBeenCalled();
  painted();
  await wait(0);
  expect(onThere).toHaveBeenCalled();
});

it("nobody waits for a page that nobody looks at, whose browser puts off the painting", async () => {
  const { wait, onThere } = await pictures([loaded(never)]);
  await wait(900);
  expect(onThere).not.toHaveBeenCalled();
  await wait(200);
  expect(onThere).toHaveBeenCalledTimes(1);
});

it("a broken picture never comes, and one that has gone meanwhile doesn't count", async () => {
  const { onThere, onFailed, wait } = await pictures([null], { failed: true });
  await wait(5000);
  expect([onThere.mock.calls, onFailed.mock.calls]).toEqual([[], [["picture"]]]);

  const gone = await pictures([loaded(never)]);
  await gone.leave();
  await gone.wait(5000);
  expect(gone.onThere).not.toHaveBeenCalled();
});

it("where nobody wants to know, a picture isn't asked to do anything", async () => {
  const decode = vi.fn(() => Promise.resolve());
  await pictures([loaded(decode)], { onThere: undefined, onFailed: undefined });
  expect(decode).not.toHaveBeenCalled();
});
