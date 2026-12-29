import { describe, expect, it } from "vitest";
import { PLACE, crewOf } from "./cards.js";

const crew = (...names) => names.map((name) => ({ id: name, person: { name }, chat: null }));
/** As long as a name may be there. */
const long = (n) => crew(...Array.from({ length: n }, (_, i) => `${i}`.padEnd(25, "w")));
const beside = { width: PLACE.beside.width };
const upright = { width: PLACE.upright.width, upright: true };
const rowsOf = (all, place) => crewOf(all, place).rows.map((row) => row.length);

describe("who comes along, below the first card", () => {
  it("never needs more than two rows (upright three), however many there are and whatever they are called", () => {
    for (let n = 1; n <= 11; n++)
      for (const [place, most] of [
        [beside, 2],
        [upright, 3],
      ]) {
        const { rows } = crewOf(long(n), place);
        expect(rows.flat()).toEqual(long(n)); // (nobody is missing, and they stay in the order they sit in)
        expect(rows.length).toBeLessThanOrEqual(most);
      }
  });

  it("short names stay in one row for as long as they fit", () => {
    expect(rowsOf(crew("Mara", "Jonas", "Elif", "Tim & Struppi"), beside)).toEqual([4]);
    expect(rowsOf(crew("Mara", "Jonas", "Elif", "Tim & Struppi", "Frieda", "Ole", "Mia"), beside)).toEqual([4, 3]);
    expect(rowsOf(long(4), beside)).toEqual([2, 2]);
    expect(rowsOf(long(9), upright)).toEqual([3, 3, 3]);
  });

  it("a few of them are written larger", () => {
    expect(crewOf(crew("Mara", "Jonas"), beside).large).toBe(true);
    expect(crewOf(long(3), beside).large).toBe(false);
  });

  it("goes by the name of the chat where its streamer isn't there", () => {
    const own = { id: "chat:mara", person: null, chat: { name: "Der Chat von Mara" } };
    expect(crewOf([own], beside).rows).toEqual([[own]]);
  });
});
