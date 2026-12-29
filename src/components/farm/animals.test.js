import { afterEach, describe, expect, it, vi } from "vitest";
import { AFAR } from "./afar.js";
import { PACE, POSES, TAIL_BELOW, animal, figure } from "./animals.js";
import { HERD } from "./herd.js";
import { FACE, FLIP, LETTERS, STEP, compose, shut, tilt, walk } from "./puppet.js";
import { WILD } from "./wild.js";
import { YARD } from "./yard.js";

const KINDS = { ...HERD, ...YARD, ...WILD, ...AFAR };

// what the other pieces of the farm count on: at least so many pictures, in at least so many coats
const PROMISED = {
  cow: { stand: 1, look: 1, graze: 2, chew: 2, walk: 4, tail: 2, moo: 1, jump: 1, dance: 4, lie: 1, cud: 2, sleep: 2 },
  sheep: { stand: 1, look: 1, graze: 2, walk: 4, jump: 1, dance: 4, lie: 1, cud: 2, sleep: 2, bleat: 1 },
  sheepInFleece: { stand: 1, look: 1, graze: 2, walk: 4, jump: 1, dance: 4, lie: 1, cud: 2, sleep: 2, bleat: 1 },
  pig: { stand: 1, look: 1, root: 2, walk: 4, jump: 1, sit: 1, doze: 1, roll: 2, sleep: 2 },
  hen: { stand: 1, look: 1, peck: 2, scratch: 2, walk: 4, run: 4, flap: 2, sit: 1, sleep: 2 },
  rooster: { stand: 1, walk: 4, crow: 3, flap: 2 },
  chick: { stand: 1, hop: 2, peck: 1, egg: 4 },
  duck: { stand: 1, waddle: 4, swim: 2, dive: 1, flap: 2, slide: 1, sleep: 2 },
  dog: { stand: 1, sit: 1, wag: 2, run: 6, spin: 4, bark: 2, lie: 1, doze: 1, sleep: 2 },
  cat: { sit: 1, walk: 4, stretch: 1, wash: 2, sleep: 2, lie: 3, sing: 2 },
  crow: { stand: 1, hop: 2, fly: 3, caw: 1, peck: 1 },
  mole: { rise: 3, look: 2, grab: 1, duck: 1, heap: 1 },
  owl: { sit: 1, blink: 1, turn: 1, fly: 3 },
  frog: { sit: 1, croak: 1, jump: 2 },
  mouse: { sit: 1, nibble: 2, run: 2 },
  donkey: { stand: 1, look: 1, walk: 4, bray: 2 },
  sparrow: { sit: 1, peck: 2, hop: 1, fly: 2 },
  bat: { fly: 3 },
  bee: { fly: 2 },
  butterfly: { fly: 3, sit: 1 },
  snail: { crawl: 3, hide: 1 },
  worm: { peek: 1, wriggle: 3 },
  cowAfar: { look: 1, graze: 2, chew: 2, walk: 8, tail: 2, moo: 1, jump: 1, dance: 4, float: 2, cud: 2, sleep: 2 },
  sheepAfar: { stand: 1, look: 1, graze: 2, walk: 8, jump: 1, dance: 4, bleat: 1, cud: 2, sleep: 2 },
  sheepInWool: { stand: 1, look: 1, graze: 2, walk: 8, jump: 1, dance: 4, bleat: 1, cud: 2, sleep: 2 },
};
// prettier-ignore
const COATS = {
  cow: 3, sheep: 3, pig: 2, hen: 3, chick: 2, duck: 2, dog: 3, cat: 3, butterfly: 4,
  sheepInFleece: 3, cowAfar: 3, sheepAfar: 3, sheepInWool: 3,
};

/** Every picture there is: [name, kind, pose, number]. */
const PICTURES = Object.entries(POSES).flatMap(([kind, poses]) =>
  Object.entries(poses).flatMap(([pose, n]) =>
    Array.from({ length: n }, (_, i) => [`${kind} ${pose} ${i}`, kind, pose, i]),
  ),
);
const lettersOf = (kind, pose, i) => compose(KINDS[kind].build(KINDS[kind].poses[pose][i]), KINDS[kind].w);
const brightness = (color) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114;
};

describe("who lives on the farm", () => {
  it("is everybody who was promised, with all their poses and coats", () => {
    expect(Object.keys(POSES).sort()).toEqual(Object.keys(PROMISED).sort());
    for (const [kind, poses] of Object.entries(PROMISED)) {
      for (const [pose, n] of Object.entries(poses))
        expect(POSES[kind][pose], `${kind} ${pose}`).toBeGreaterThanOrEqual(n);
      expect(KINDS[kind].coats.length, kind).toBe(COATS[kind] ?? 1);
    }
  });

  it("has a pace only for gaits that exist", () => {
    expect(PACE.cow.walk).toBe(1);
    for (const [kind, gaits] of Object.entries(PACE))
      for (const [pose, way] of Object.entries(gaits)) {
        expect(POSES[kind][pose], `${kind} ${pose}`).toBeGreaterThan(1);
        expect(way).toBeGreaterThan(0);
      }
  });
});

describe("the drawings", () => {
  it.each(PICTURES)("%s is made of rectangles in letters that every coat has a colour for", (_, kind, pose, i) => {
    for (const layer of KINDS[kind].build(KINDS[kind].poses[pose][i])) {
      if (!layer) continue;
      const [rows] = layer;
      expect(new Set(rows.map((row) => row.length)).size, rows.join("\n")).toBe(1);
      for (const c of new Set(rows.join("").replaceAll(" ", ""))) {
        if (c in FACE) continue;
        const [material, letters] = Object.entries(LETTERS).find(([, tones]) => tones.includes(c)) ?? [];
        expect(material, `letter ${c}`).toBeDefined();
        for (const coat of KINDS[kind].coats)
          expect(coat[material]?.length, `${material} of a ${kind}`).toBeGreaterThanOrEqual(letters.length);
      }
    }
  });

  it.each(PICTURES)("%s fits into its picture, with room for the line around it", (_, kind, pose, i) => {
    const { w } = KINDS[kind];
    expect(w % 2).toBe(0);
    for (const [rows, x, , how] of KINDS[kind].build(KINDS[kind].poses[pose][i]).filter(Boolean)) {
      const wide = Math.max(...rows.map((row) => row.trimEnd().length));
      const from = Math.min(...rows.map((row) => row.length - row.trimStart().length));
      // (a mirrored drawing starts where its right end was)
      const [left, right] = how & FLIP ? [x + rows[0].length - wide, x + rows[0].length - from] : [x + from, x + wide];
      expect(left).toBeGreaterThanOrEqual(1);
      expect(right).toBeLessThanOrEqual(w - 1);
    }
    expect(lettersOf(kind, pose, i)[0].every((c) => c === " ")).toBe(true);
  });

  it("stand with their feet on the bottom row, in the middle of the picture", () => {
    for (const [kind, poses] of Object.entries(POSES)) {
      const rows = figure(kind, Object.keys(poses)[0]);
      if (kind !== "bee" && kind !== "butterfly") expect(rows.at(-1).some(Boolean), kind).toBe(true);
      const columns = rows[0].map((_, x) => rows.some((row) => row[x]));
      const middle = (columns.indexOf(true) + columns.lastIndexOf(true) + 1) / 2;
      expect(Math.abs(middle - rows[0].length / 2), kind).toBeLessThanOrEqual(1);
    }
  });

  it("have a cat whose tail hangs down below the edge it lies on", () => {
    const rows = figure("cat", "lie");
    const wide = (row) => row.filter(Boolean).length;
    // (right below the edge runs the line around its belly)
    expect(rows.slice(1 - TAIL_BELOW).every((row) => wide(row) <= 4)).toBe(true);
    expect(wide(rows.at(-TAIL_BELOW - 1))).toBeGreaterThan(8);
  });
});

describe("the colours", () => {
  it("are never pure black, not even on a black cat", () => {
    for (const { coats } of Object.values(KINDS))
      for (const coat of coats)
        for (const color of [
          ...Object.entries(coat).flatMap(([k, tones]) => (k === "face" ? Object.values(tones) : tones)),
        ]) {
          expect(color).toMatch(/^#[0-9a-f]{6}$/);
          expect(brightness(color), color).toBeGreaterThan(24);
        }
  });

  it("differ from coat to coat", () => {
    for (const [kind, { coats }] of Object.entries(KINDS)) {
      const looks = coats.map((_, coat) => JSON.stringify(figure(kind, Object.keys(POSES[kind])[0], 0, { coat })));
      expect(new Set(looks).size, kind).toBe(coats.length);
    }
  });

  it("are darker by night, on the very same picture", () => {
    for (const kind of Object.keys(POSES)) {
      const pose = Object.keys(POSES[kind])[0];
      const day = figure(kind, pose).flat();
      const night = figure(kind, pose, 0, { night: true }).flat();
      expect(night.map(Boolean)).toEqual(day.map(Boolean));
      const light = (colors) => colors.filter(Boolean).reduce((sum, c) => sum + brightness(c), 0);
      expect(light(night) / light(day), kind).toBeLessThan(1);
    }
  });

  it("leave the eyes readable by night", () => {
    const rows = lettersOf("cow", "look", 0);
    const night = figure("cow", "look", 0, { night: true });
    const seen = { E: [], K: [] };
    rows.forEach((row, j) => row.forEach((c, i) => seen[c]?.push(brightness(night[j][i]))));
    expect(Math.min(...seen.E) - Math.max(...seen.K)).toBeGreaterThan(150);
  });
});

describe("puppet", () => {
  it("shuts eyes, lids and all, and leaves the rest of the face alone", () => {
    expect(shut(["111", "1EK", "1KK", "1N1"])).toEqual(["111", "111", "1kk", "1N1"]);
    expect(shut(["1kk", "1EK", "111"])).toEqual(["111", "1kk", "111"]);
  });

  it("tilts a drawing up or down without losing a pixel", () => {
    expect(tilt(["1234", "1234"], 1)).toEqual(["  34", "1234", "12  "]);
    expect(tilt(["1234", "1234"], -1)).toEqual(["12  ", "1234", "  34"]);
  });

  it.each(Object.keys(STEP))("lets no foot slide in the %s step", (name) => {
    const steps = STEP[name];
    const n = steps.length;
    const legs = [0, 0, 0, 0].map((x) => [["1", "1", "1"], x]);
    for (let i = 0; i < n; i++) {
      const now = walk(legs, i, steps);
      const next = walk(legs, (i + 1) % n, steps);
      const down = now.map(([, , up]) => up === 0);
      expect(down.filter(Boolean).length).toBeGreaterThanOrEqual(2);
      now.forEach(([rows, x], k) => {
        if (!down[k] || next[k][2] !== 0) return;
        const foot = ([r, at]) => at + r.at(-1).indexOf("1");
        // the body gets on by a pixel, and the foot stays behind by one
        if (foot(next[k]) < foot([rows, x])) expect(foot([rows, x]) - foot(next[k])).toBe(1);
      });
    }
  });
});

describe("animal", () => {
  const paper = () => {
    const made = [];
    vi.stubGlobal("document", {
      createElement: () => {
        const canvas = { width: 0, height: 0, dots: 0 };
        canvas.getContext = () => ({ fillRect: () => canvas.dots++ });
        made.push(canvas);
        return canvas;
      },
    });
    return made;
  };
  afterEach(() => vi.unstubAllGlobals());

  it("paints a picture once and hands out the same canvas from then on", () => {
    const made = paper();
    const first = animal("cow", "walk", 1);
    expect([first.width, first.height]).toEqual([figure("cow", "walk", 1)[0].length, figure("cow", "walk", 1).length]);
    expect(first.dots).toBe(figure("cow", "walk", 1).flat().filter(Boolean).length);
    expect(animal("cow", "walk", 1 + POSES.cow.walk)).toBe(first);
    expect(animal("cow", "walk", 1 - POSES.cow.walk)).toBe(first);
    expect(animal("cow", "walk", 1.7)).toBe(first);
    expect(animal("cow", "walk", 1, { coat: 3 })).toBe(first);
    expect(made).toHaveLength(1);
    expect(animal("cow", "walk", 1, { night: true })).not.toBe(first);
    expect(animal("cow", "walk", 1, { coat: 1 })).not.toBe(first);
    expect(animal("cow", "walk", 2)).not.toBe(first);
    expect(made).toHaveLength(4);
  });

  it("shows somebody who doesn't know a pose the way they usually are", () => {
    paper();
    const lost = animal("owl", "tapdance");
    expect(lost.dots).toBe(figure("owl", "sit").flat().filter(Boolean).length);
  });
});
