import { describe, expect, it } from "vitest";
import { APART, LABEL, PLACE, WORLD, crewOf, gather } from "./cards.js";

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

describe("who waits for the end of a break", () => {
  const wide = { width: 1728, height: 566 };
  const tall = { width: 1000, height: 756 };
  /** What is left for a name, next to a streamer's points and their chat's. */
  const forName = ({ each, lines }) => each - 30 - (lines === 1 ? 180 : 0);
  const pairs = (n) => long(n).map((one) => ({ ...one, chat: { name: "chat" } }));

  it("has room for a world and a name, however many there are", () => {
    for (const room of [wide, tall])
      for (let n = 1; n <= 9; n++) {
        const { across, each, lines, zoom } = gather(pairs(n), room, true);
        const rows = Math.ceil(n / across);
        expect(across * (each + APART) - APART).toBeLessThanOrEqual(room.width);
        expect(zoom * 2 * WORLD.two).toBeLessThanOrEqual(each);
        expect(rows * (zoom * WORLD.high + LABEL[lines - 1] + APART) - APART).toBeLessThanOrEqual(room.height);
        expect(forName({ each, lines }), `${n} in ${room.width}`).toBeGreaterThan(110); // (six letters)
      }
  });

  it("takes a second line for the points only where one is too short", () => {
    expect(gather(pairs(2), wide, true)).toMatchObject({ across: 2, lines: 1, zoom: 4 });
    expect(gather(pairs(9), tall, true)).toMatchObject({ across: 3, lines: 2 });
    expect(gather(pairs(9), tall, false).lines).toBe(1); // (nobody has points yet)
  });
});
