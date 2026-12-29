import { afterEach, expect, it, vi } from "vitest";
import { takeSeat } from "./oneTab.js";

const open = [];
/** Another tab, which keeps in mind whether it still has its seat. */
const tab = (id) => {
  const one = { has: true };
  one.close = takeSeat(id, () => (one.has = false));
  open.push(one);
  return one;
};
afterEach(() => open.splice(0).forEach((one) => one.close()));

it("the tab that was opened last has the seat, and every other guest of this browser keeps theirs", async () => {
  const stranger = tab("ole");
  const first = tab("mira");
  const second = tab("mira");
  await vi.waitFor(() => expect(first.has).toBe(false));
  expect([second.has, stranger.has]).toEqual([true, true]);
  // "Go on here", in the first one
  first.close();
  const again = tab("mira");
  await vi.waitFor(() => expect(second.has).toBe(false));
  expect(again.has).toBe(true);
});
