import { describe, expect, it, vi } from "vitest";
import { using } from "../../noPage.js";
import Fit from "./Fit.jsx";

const page = vi.hoisted(() => ({ measured: [], bringKit: null }));
vi.mock("../useFit.js", () => ({
  useFit(sizes, dress, again) {
    if (page.measured.at(-1) !== again) page.measured.push(again);
    return { size: sizes[0], settled: true };
  },
}));
vi.mock("../../space/kit.jsx", () => new Promise((ok) => (page.bringKit = () => ok({}))));

describe("a scene on the stage", () => {
  it("is measured once more when the edition's own pieces have come, since then there is more in it", async () => {
    const scene = await using(() => Fit({ sizes: [{ ask: 64, say: 48 }], again: "round 1" }));
    expect(page.measured.length).toBe(1);
    await vi.waitFor(() => expect(page.bringKit).toBeTruthy());
    await scene.act(async () => {
      page.bringKit();
      await vi.dynamicImportSettled();
    });
    expect(page.measured.length).toBe(2);
    await scene.leave();
  });
});
