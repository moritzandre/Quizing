import { useState } from "react";
import { describe, expect, it } from "vitest";
import { using } from "./noPage.js";
import { useSteadyRows } from "./useSteadyRows.js";

/** Standings that change: "anna ben" = Anna is the first. What is drawn reads "anna 0/1" = at the top, came in after one other. */
async function standings(first) {
  const page = await using(() => {
    const [names, show] = useState(first);
    return { rows: useSteadyRows(names.split(" ").filter(Boolean), (name) => name), show };
  });
  const seen = () => page.now.rows.map(({ one, at, turn }) => `${one} ${at}/${turn}`).join(", ");
  const show = async (names) => {
    await page.act(() => page.now.show(names));
    return seen();
  };
  return { seen, show, leave: page.leave };
}

describe("rows that only change their places", () => {
  it("come in from the bottom up", async () => {
    const { seen, leave } = await standings("anna ben eva");
    expect(seen()).toBe("anna 0/2, ben 1/1, eva 2/0");
    await leave();
  });

  it("stay where they are in the document when somebody is overtaken, each with the turn it had", async () => {
    const { show, leave } = await standings("anna ben eva");
    expect(await show("eva anna ben")).toBe("anna 1/2, ben 2/1, eva 0/0");
    expect(await show("ben eva anna")).toBe("anna 2/2, ben 0/1, eva 1/0");
    await leave();
  });

  it("make room for somebody who comes later, without changing the order of the others", async () => {
    const { show, leave } = await standings("anna ben eva");
    expect(await show("eva tom anna ben")).toBe("anna 2/2, tom 1/2, ben 3/1, eva 0/0");
    expect(await show("tom ben eva anna")).toBe("anna 3/2, tom 0/2, ben 1/1, eva 2/0");
    await leave();
  });

  it("come in one after the other as well when there was nobody at first, whatever they are called", async () => {
    const { seen, show, leave } = await standings("");
    expect(seen()).toBe("");
    expect(await show("constructor __proto__")).toBe("constructor 0/1, __proto__ 1/0");
    await leave();
  });
});
