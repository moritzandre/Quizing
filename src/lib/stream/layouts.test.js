import { describe, expect, it } from "vitest";
import { FRAME, PAD, SAFE, fitInto, isUpright, layoutOf, partiesOf } from "./layouts.js";

/** Every picture there can be: up to eleven tiles (ten who score, and a host who only asks). */
const ALL = [false, true].flatMap((upright) =>
  ["none", "mine", "all"].flatMap((cameras) =>
    [true, false].flatMap((hostAsks) =>
      Array.from({ length: 12 }, (_, people) => people).flatMap((people) =>
        (cameras === "mine" ? [0, 1, 4, 10] : [0])
          .filter((mine) => !mine || mine < people)
          .map((mine) => ({ upright, cameras, hostAsks, people, mine })),
      ),
    ),
  ),
);
const each = (check) => {
  for (const show of ALL) check(layoutOf(show), show, JSON.stringify(show));
};

const inside = (a, b) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
const areaOf = ({ upright }) => (upright ? SAFE.upright : SAFE.wide);
/** Everything that takes up room. */
const boxes = ({ stage, line, extra, people }) => [stage, line, ...(extra ? [extra] : []), ...people.map((p) => p.box)];

describe("where things lie in the broadcast picture", () => {
  it("nothing overlaps, and everything lies in the picture", () => {
    each((layout, _, name) => {
      const all = boxes(layout);
      const picture = { x: 0, y: 0, w: layout.width, h: layout.height };
      all.forEach((one, i) => {
        expect(inside(one, picture), name).toBe(true);
        for (const other of all.slice(i + 1)) expect(apart(one, other), name).toBe(true);
        expect(apart(one, layout.top), name).toBe(true);
      });
    });
  });

  it("whatever is read stays clear of the player's buttons and of the chat", () => {
    each(({ stage, line, extra, people }, show, name) => {
      const safe = areaOf(show);
      for (const one of [stage, line, ...(extra ? [extra] : [])]) expect(inside(one, safe), name).toBe(true);
      for (const { plate } of people)
        expect(inside({ ...plate, x: plate.x + PAD, w: plate.w - 2 * PAD }, safe), name).toBe(true);
    });
  });

  it("the stage never gets smaller than it can be read, nor does the line", () => {
    each(({ stage, line }, { upright, people }, name) => {
      if (upright) {
        expect(stage.w, name).toBe(1000);
        expect(stage.h, name).toBeGreaterThanOrEqual(588);
      } else {
        // either as wide as the picture, or high enough to put the answers one below the other
        const high = people > 9 ? 528 : 588;
        expect(stage.w >= 1728 ? stage.h >= 476 : stage.w >= 1152 && stage.h >= high, name).toBe(true);
      }
      expect(line.w * line.h, name).toBeGreaterThanOrEqual(1000 * 148);
      expect(line.y, name).toBeGreaterThan(stage.y + stage.h);
    });
  });

  it("everything lies on the grid of the scenery's pixels", () => {
    each((layout, _, name) => {
      for (const one of [
        layout.top,
        ...boxes(layout),
        ...layout.people.flatMap((p) => [p.plate, p.cam].filter(Boolean)),
      ])
        for (const n of Object.values(one)) expect(n % 4, name).toBe(0);
    });
  });

  it("a camera fits exactly, with its frame around it and its name above", () => {
    each(({ people }, { cameras, mine }, name) => {
      people.forEach(({ box, plate, cam }, i) => {
        const seen = cameras === "all" || (cameras === "mine" && i === mine);
        expect(!!cam, name).toBe(seen);
        if (!cam) return void expect(plate, name).toEqual(box);
        expect(cam.w * 9, name).toBe(cam.h * 16);
        expect(cam.w, name).toBeGreaterThanOrEqual(people.length > 10 ? 128 : 192);
        expect([box.x, box.w, plate.x, plate.w], name).toEqual([cam.x - FRAME, cam.w + 2 * FRAME, box.x, box.w]);
        expect([plate.y, cam.y, box.y + box.h], name).toEqual([
          box.y,
          plate.y + plate.h + FRAME,
          cam.y + cam.h + FRAME,
        ]);
      });
    });
  });

  it("nobody takes a name for the one of the camera above it", () => {
    each(({ people }, _, name) => {
      for (const { box, cam } of people.filter((one) => one.cam))
        for (const other of people)
          if (other.box.x < box.x + box.w && other.box.x + other.box.w > box.x && other.plate.y > cam.y)
            expect(other.plate.y - box.y - box.h, name).toBeGreaterThanOrEqual(12);
    });
  });

  it("everybody has a tile, in the order they sit in", () => {
    each(({ people }, show, name) => {
      expect(people.length, name).toBe(show.people);
      // from left to right and from top to bottom, or one column after the other
      const rows = [...people].sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
      const columns = [...people].sort((a, b) => a.box.x - b.box.x || a.box.y - b.box.y);
      const others = (list) => (show.cameras === "mine" ? list.filter((one) => !one.cam) : list);
      expect([others(rows), others(columns)], name).toContainEqual(others(people));
    });
  });

  it("whoever only asks sits a little apart", () => {
    const gapsOf = (hostAsks) => {
      const [a, b, c] = layoutOf({ cameras: "all", people: 5, hostAsks }).people.map(({ box }) => box);
      return [b.x - a.x - a.w, c.x - b.x - b.w];
    };
    const [same, asSame] = gapsOf(false);
    expect(same).toBe(asSame);
    const [further, close] = gapsOf(true);
    expect(further).toBeGreaterThan(close);
  });

  it("a guest who comes later doesn't move the line, unless the cameras need its place", () => {
    for (const cameras of ["none", "mine"]) {
      const lines = Array.from({ length: 9 }, (_, i) => layoutOf({ cameras, people: i + 1 }).line);
      for (const line of lines) expect(line).toEqual(lines[0]);
    }
  });

  it("doesn't stumble over numbers that can't be", () => {
    expect(layoutOf().people).toHaveLength(1);
    expect(layoutOf({ people: -3 }).people).toHaveLength(0);
    expect(layoutOf({ people: 50, cameras: "all" }).people).toHaveLength(11);
    expect(layoutOf({ people: 3, cameras: "mine", mine: 9 }).people[2].cam).not.toBeNull();
  });
});

describe("a picture in a window", () => {
  it("goes by the shape of the window", () => {
    expect(isUpright(1920, 1080)).toBe(false);
    expect(isUpright(1080, 1920)).toBe(true);
    expect(isUpright(900, 900)).toBe(false);
  });

  it("fills it, and stays in the middle if it has another shape", () => {
    expect(fitInto(layoutOf(), { width: 1920, height: 1080 })).toEqual({ scale: 1, x: 0, y: 0 });
    expect(fitInto(layoutOf(), { width: 2560, height: 1440 }).scale).toBeCloseTo(4 / 3);
    expect(fitInto(layoutOf(), { width: 960, height: 1080 })).toEqual({ scale: 0.5, x: 0, y: 270 });
  });
});

describe("who shares a tile", () => {
  const person = (id, channel = null, more = {}) => ({ id, name: id, channel, chat: false, ...more });
  const chat = (channel) => ({ id: `chat:${channel}`, name: `Chat von ${channel}`, channel, chat: true });

  it("a streamer and their chat, whichever comes first", () => {
    const [host, own, ben, bens] = [person("host", "mara"), chat("mara"), person("ben", "benkanal"), chat("benkanal")];
    expect(partiesOf([host, own, ben, bens])).toEqual([
      { id: "host", channel: "mara", person: host, chat: own },
      { id: "ben", channel: "benkanal", person: ben, chat: bens },
    ]);
    expect(partiesOf([own, host])).toEqual([{ id: "chat:mara", channel: "mara", person: host, chat: own }]);
  });

  it("whoever has no chat, and a chat without its streamer, sit alone", () => {
    const alone = [person("mia"), chat("mara"), person("kaan", "kaan")];
    expect(partiesOf(alone).map(({ person, chat }) => [!!person, !!chat])).toEqual([
      [true, false],
      [false, true],
      [true, false],
    ]);
  });

  it("two people never share one, even if both say that it is their channel", () => {
    const parties = partiesOf([person("host", "mara"), chat("mara"), person("ben", "mara")]);
    expect(parties.map(({ id, chat }) => [id, chat?.id])).toEqual([
      ["host", "chat:mara"],
      ["ben", undefined],
    ]);
  });
});
