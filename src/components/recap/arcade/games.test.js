/* Every minigame of every edition, played from beginning to end on a canvas that shows nothing: with one player and with
   ten, with points lost, and after a round without any. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RECAP_VARIANTS } from "../../../lib/model.js";
import { CABINET as farm } from "../../farm/games/index.js";
import { CABINET as classic } from "../../space/games/index.js";
import { CABINET as xmas } from "../../xmas/games/index.js";
import { playGame } from "./machine.js";

const CABINETS = { classic, xmas, farm };
const GAMES = Object.entries(CABINETS).flatMap(([edition, { games }]) =>
  Object.keys(games).map((name) => [edition, name]),
);

const TV = { clientWidth: 1500, clientHeight: 700 };
const PHONE = { clientWidth: 330, clientHeight: 520 };

let now; // ms on the simulated clock
let next; // what wants to be drawn next
let resized; // tells the game that its window has another size
let odd; // calls with a number that isn't one: a browser just draws nothing then, and nobody notices

class BlankCanvas {
  width = 0;
  height = 0;
  style = {};
  getContext() {
    const empty = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
    const known = {
      canvas: this,
      getImageData: (x, y, w, h) => empty(w, h),
      createImageData: empty,
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      createPattern: () => ({ setTransform() {} }),
      getTransform: () => ({ a: 1 }),
      measureText: () => ({ width: 8 }),
    };
    const call =
      (name) =>
      (...args) => {
        if (args.some((v) => typeof v === "number" && !Number.isFinite(v))) odd.push(`${name}(${args.join()})`);
      };
    return new Proxy(known, { get: (_, name) => (name in known ? known[name] : call(name)) });
  }
}

beforeEach(() => {
  [now, next, odd] = [1000, null, []];
  const html = { dataset: {}, classList: { contains: () => false } };
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(look) {
        resized = look;
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("devicePixelRatio", 1);
  vi.stubGlobal("HTMLCanvasElement", BlankCanvas);
  vi.stubGlobal("document", { createElement: () => new BlankCanvas(), documentElement: html });
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (draw) => ((next = draw), 1));
  vi.stubGlobal("cancelAnimationFrame", () => (next = null));
});
afterEach(() => vi.unstubAllGlobals());

const FACES = ["fox", "cow", "ghost", "cat"];
/** Players by their final scores, from the points they had before the round and what came of it. */
const people = (...rows) =>
  rows
    .map(([from, won], i) => ({ id: `p${i}`, emoji: FACES[i % FACES.length], color: "#ef4444", from, to: from + won }))
    .sort((a, b) => b.to - a.to);

const CROWDS = {
  "one player": people([10, 25]),
  "one player who has got nothing": people([10, 0]),
  "two players, one of whom has lost points": people([0, 40], [30, -10]),
  "ten players": people(...Array.from({ length: 10 }, (_, i) => [i * 15, (i * 37) % 60])),
};

/** @returns {number[]} the scores that were to be read at the end. (Halfway, the window may get `another` size.) */
function play([edition, name], players, size, another = null) {
  const cabinet = CABINETS[edition];
  const scores = players.map((one) => one.from);
  const FRAMES = 90;
  let frame = 0;
  const parentElement = { ...size };
  const stop = playGame(Object.assign(new BlankCanvas(), { parentElement }), cabinet.games[name], players, {
    cabinet,
    clock: () => Math.min(1, frame / (FRAMES - 15)), // (and the fireworks after that)
    round: 3,
    onScore: (i, score) => (scores[i] = score),
    onSound() {},
  });
  for (; frame < FRAMES && next; frame++) {
    now += 80;
    if (another && frame === FRAMES / 2) resized(Object.assign(parentElement, another));
    const draw = next;
    next = null;
    draw(now);
  }
  stop();
  return scores;
}

it("knows all games there are", () => {
  for (const [edition, { games }] of Object.entries(CABINETS))
    expect(Object.keys(games).sort()).toEqual([...RECAP_VARIANTS[edition]].sort());
});

// (some of them paint a whole landscape first, and on a busy machine that takes its time)
describe.each(GAMES)("%s: %s", { timeout: 60_000 }, (...game) => {
  it.each(Object.keys(CROWDS))("goes well with %s", (who) => {
    for (const size of [TV, PHONE]) {
      const players = CROWDS[who];
      expect(play(game, players, size)).toEqual(players.map((one) => one.to));
      expect(odd.slice(0, 3)).toEqual([]);
    }
  });

  it("goes on when somebody turns their phone in the middle of it", () => {
    const players = CROWDS["ten players"];
    expect(play(game, players, PHONE, TV)).toEqual(players.map((one) => one.to));
    expect(odd.slice(0, 3)).toEqual([]);
  });

  it("waits until its window has any size to speak of, and goes well in the smallest one", () => {
    const players = CROWDS["two players, one of whom has lost points"];
    const [no, hardly] = [2, 64].map((px) => ({ clientWidth: px, clientHeight: px }));
    expect(play(game, players, no)).toEqual(players.map((one) => one.from));
    expect(play(game, players, no, PHONE)).toEqual(players.map((one) => one.to));
    expect(play(game, players, hardly)).toEqual(players.map((one) => one.to));
    expect(odd.slice(0, 3)).toEqual([]);
  });
});
