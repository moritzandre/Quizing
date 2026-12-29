import { describe, expect, it } from "vitest";
import { EDITIONS } from "../../../lib/edition.js";
import { layoutOf } from "../../../lib/stream/layouts.js";
import { ART, shutterOf } from "./shutters.js";
import {
  CORNER,
  LINE,
  cardHeight,
  crownAt,
  crownOnCard,
  kindOf,
  narrowOn,
  plateHas,
  pointsSize,
  wideOn,
} from "./tiles.js";

const person = { name: "Mara" };
const chat = { name: "Mara's chat" };

/** Every picture there can be with somebody in it who has a chat of their own. */
const layouts = [false, true].flatMap((upright) =>
  ["none", "mine", "all"].flatMap((cameras) =>
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((people) =>
      [false, true].map((hostAsks) => layoutOf({ upright, cameras, people, hostAsks, mine: 0 })),
    ),
  ),
);

describe("what a tile looks like", () => {
  const place = (w, h, cam = null) => ({ box: { x: 0, y: 0, w, h }, plate: { w, h: 50 }, cam });

  it("goes by the room there is", () => {
    expect(kindOf({ person, chat }, place(1200, 112), true)).toBe("duel");
    expect(kindOf({ person, chat }, place(1200, 112), false)).toBe("wide");
    expect(kindOf({ person, chat: null }, place(1200, 112), true)).toBe("wide"); // (nobody to play against)
    expect(kindOf({ person, chat: null }, place(320, 112), false)).toBe("wide");
    expect(kindOf({ person, chat }, place(320, 112), false)).toBe("narrow");
    expect(kindOf({ person, chat: null }, place(170, 112), false)).toBe("narrow");
    expect(kindOf({ person, chat }, place(320, 300, { x: 0, y: 50, w: 320, h: 180 }), true)).toBe("plate");
  });

  it("has room for every score", () => {
    const wide = (scores, size) => scores.join("").length * 0.6 * size;
    for (const scores of [[5], [45, 60], [100, 85], [1250, 975], [12500]])
      for (const room of [110, 150, 200, 300]) {
        const size = pointsSize(scores, room, 44);
        expect(size).toBeLessThanOrEqual(44);
        if (size > 24) expect(wide(scores, size)).toBeLessThanOrEqual(room);
      }
    expect(pointsSize([null, 7], 200, 44)).toBe(44); // (somebody who only asks takes up no room)
    expect(pointsSize([null, null], 200, 44)).toBe(44);
  });

  it("uses the height there is for a name and the points below it", () => {
    const seen = new Set();
    for (const place of layouts.flatMap(({ people }) => people).filter(({ cam }) => !cam)) {
      const { h } = place.box;
      const kind = kindOf({ person, chat }, place);
      const { top, face, gap, name, points } = kind === "wide" ? wideOn(h) : narrowOn(h);
      const left = h - (kind === "wide" ? name * LINE : top + face) - gap - points;
      expect(left).toBeGreaterThanOrEqual(10); // (the coloured line needs some room, too)
      expect(left).toBeLessThan(h / 3);
      seen.add(`${kind} ${h}`);
    }
    expect(seen.size).toBeGreaterThan(4);
  });

  it("leaves the middle of a camera to the face in it, however small it is", () => {
    const places = layouts.flatMap((layout) => layout.people).filter(({ cam }) => cam);
    const cornered = places.filter(({ plate }) => !plateHas(plate.w, true).chat);
    expect(cornered.length).toBeGreaterThan(0);
    for (const { cam } of cornered) expect(CORNER.width).toBeLessThan(cam.w * 0.4);
  });
});

describe("a crown", () => {
  it("sits on the upper part of the tile of whoever wears it, in every picture", () => {
    for (const layout of layouts)
      for (const place of layout.people) {
        const { box, plate, cam } = place;
        const kind = kindOf({ person, chat }, place, layout.people.length === 1);
        const crowns = [false, true].map((right) => crownAt(kind, place, right));
        for (const { x, y, size } of crowns) {
          expect(x).toBeGreaterThan(box.x);
          expect(x).toBeLessThan(box.x + box.w);
          expect(y).toBeGreaterThanOrEqual(box.y);
          expect(y).toBeLessThan(box.y + (cam ? plate.h + 40 : box.h * 0.6));
          expect(size).toBeGreaterThanOrEqual(4); // (smaller pixels don't survive a stream)
        }
        // (the chat sits on the right, and there is no doubt whose it is)
        expect(crowns[1].x - crowns[0].x).toBeGreaterThan(50);
      }
  });

  it("finds the chat's head on a card of its own, too", () => {
    for (const { extra } of layouts.filter((layout) => layout.extra))
      for (const shared of [false, true]) {
        const { x, y } = crownOnCard(extra, shared);
        expect(cardHeight(extra, shared)).toBeLessThanOrEqual(extra.h);
        expect(x > extra.x && x < extra.x + extra.w / 2 && y >= extra.y && y < extra.y + extra.h / 2).toBe(true);
      }
  });
});

describe("the shutters of a camera", () => {
  it("cover it, two halves of them, in every edition and size", () => {
    const cams = layouts.flatMap((layout) => layout.people.map(({ cam }) => cam)).filter(Boolean);
    const seen = new Set();
    for (const edition of EDITIONS)
      for (const { w, h } of cams) {
        const image = decodeURIComponent(shutterOf(edition, w, h));
        const [, width, height] = image.match(/viewBox=["']0 0 (\d+) (\d+)["']/);
        expect(width * ART * 2).toBeGreaterThanOrEqual(w);
        expect(Math.abs(height * ART - h)).toBeLessThanOrEqual(ART / 2);
        expect(image).not.toMatch(/NaN|undefined/);
        seen.add(edition);
      }
    expect(seen.size).toBe(EDITIONS.length);
  });
});
