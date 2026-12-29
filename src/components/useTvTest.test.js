import { useState } from "react";
import { expect, it } from "vitest";
import { using } from "./noPage.js";
import { useTvTest } from "./useTvTest.js";

it("rings once for every press on the host's page, but not for one from before this page was there", async () => {
  const did = [];
  let set;
  const page = await using(() => {
    const [room, setRoom] = useState({ present: null, tvTest: "" });
    set = (more) => page.act(() => setRoom((was) => ({ ...was, ...more })));
    useTvTest(room, () => {
      did.push(`ring ${room.tvTest}`);
      return () => void did.push("over");
    });
  });
  /** What has happened since the last time. */
  const after = async (more) => {
    await set(more);
    return did.splice(0);
  };
  expect(await after({ tvTest: "one" })).toEqual([]);
  expect(await after({ present: {} })).toEqual([]); // (that was pressed before we knew the host)
  expect(await after({ tvTest: "two" })).toEqual(["ring two"]);
  expect(await after({ present: {} })).toEqual([]); // (another question)
  expect(await after({ tvTest: "three" })).toEqual(["over", "ring three"]);
  await page.leave();
  expect(did).toEqual(["over"]);
});
