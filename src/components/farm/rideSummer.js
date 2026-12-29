/* ====================================================================
   RIDE SUMMER — sunflowers higher than the wagon, a pond, golden wheat
   --------------------------------------------------------------------
   Framework-free. What stands beside the road in summer, as things for
   rideAlong.js.
   ==================================================================== */

import { clamp, seeded, valueNoise } from "../scene/pixelTools.js";
import {
  bar,
  blend,
  chance,
  createSheet,
  dot,
  each,
  grid,
  ink,
  inks,
  lay,
  oval,
  put,
  tone,
  trace,
} from "./rideBrush.js";
import { beast, plant, prop } from "./rideProps.js";
import { clump, paintReeds } from "./rideSpring.js";
import { bigLeaf, broadTree, shade, sunflower } from "./rideTrees.js";

const INK = ink("#2b180e");
const THICKET = inks(["#5fa544", "#3f8640", "#2b6a3a", "#1e5235", "#17402e"]);
const WHEAT = inks(["#fff6bc", "#ffe07a", "#f3bd49", "#cf9034", "#96622a", "#64401f"]);
const POND = inks(["#dcfafa", "#92d8e6", "#51abca", "#2f7fa9", "#215f8a"]);
const BANK = inks(["#7fbb4a", "#4c8a3c", "#8c6a48", "#5f4632"]);

/** A wall of sunflowers from x0 to x1: leaves below, one row of faces above the other. */
function* paintSunflowers(s, x0, x1, line, scale) {
  // nobody can look through the leaves
  const noise = valueNoise(seeded(3), 32);
  const high = Math.ceil(39 * scale);
  for (let left = x0; left < x1; left += 48) {
    each(s, left, line((x0 + x1) / 2) - high - 14, Math.min(48, x1 - left), high + 6, (x, y) => {
      const up = line(x) - 11 - y;
      const edge = Math.min(1, (x - x0) / 14, (x1 - x) / 14);
      if (up < 0 || up > (22 + noise(x / 9, 2) * 17) * scale * edge) return 0;
      return tone(THICKET, clamp(0.72 - up / 60 + (noise(x / 4, y / 5) - 0.5) * 0.7, 0, 0.99), x, y, 0.3);
    });
    yield;
  }
  const flowers = [];
  for (const [d, gap, low, more] of [
    [-19, 14, 66, 13],
    [-15, 17, 54, 12],
    [-12, 21, 38, 12],
  ])
    for (let x = x0 + 8 + (d & 3) * 2, i = 0; x < x1 - 6; x += gap, i++) {
      const px = Math.round(x + (chance(i, d) - 0.5) * 6);
      if (px < s.x0 - 26 || px > s.x0 + s.w + 26) continue;
      const tall = Math.round((low + chance(i, d, 2) * more) * scale);
      flowers.push(sunflower(px, line(px) + d, tall, i * 7 - d));
    }
  for (const part of ["stalk", "petals", "face"])
    for (const [i, flower] of flowers.entries()) {
      flower[part](s);
      if (i % 3 === 2) yield;
    }
  for (let x = x0 + 4, i = 0; x < x1; x += 7, i++)
    bigLeaf(s, x, line(x) - 14 - chance(i, 4) * 8, i % 2 ? 1 : -1, 11, 3, i);
}

/** Wheat, as high as the wagon's floor: ear behind ear. */
function paintWheat(s, x0, x1, line) {
  const wave = valueNoise(seeded(6), 32);
  for (let row = 0; row < 5; row++)
    for (let x = x0 + row; x < x1; x += 2) {
      if (x < s.x0 - 6 || x > s.x0 + s.w + 6) continue;
      const end = Math.sin((Math.min(1, (x - x0 + 5) / 34, (x1 - x + 5) / 30) * Math.PI) / 2) ** 0.7;
      const foot = line(x) - 19 + row * 2;
      const high = Math.round((33 - row * 4.4 + wave(x / 15, row) * 5 + chance(x, row) * 3) * end);
      const lean = Math.round((wave(x / 22, 7) - 0.42) * 7);
      const dark = 3.2 - row * 0.45;
      for (let j = 0; j < high; j++) {
        const f = j / high;
        dot(
          s,
          x + lean * f * f,
          foot - j,
          WHEAT[clamp(Math.round(dark + 1.2 - f * 2 + (x % 6 === 0 ? 0.6 : 0)), 1, 5)],
        );
      }
      // the ear nods to one side
      const [ex, ey] = [x + lean, foot - high];
      const light = clamp(Math.round(dark - 2.4 + chance(x, row, 5) * 1.2), 0, 2);
      for (let j = 0; j < 6; j++) {
        dot(s, ex, ey + j, WHEAT[light + (j > 3 ? 1 : 0)]);
        dot(s, ex + (j & 1 ? 1 : -1), ey + j, WHEAT[light + 1]);
      }
      dot(s, ex, ey - 1, WHEAT[light]);
      if (chance(x, row, 8) < 0.5) dot(s, ex + 1, ey - 2, WHEAT[light + 1]);
      // poppies and cornflowers have got in between
      const guest = chance(x, row, 11);
      if (row > 0 && guest < 0.11 && high > 14) {
        const [light, mid, dark] = guest < 0.075 ? POPPY : BLUE;
        const [px, py] = [x, Math.round(foot - high * (0.45 + chance(x, 12) * 0.35))];
        bar(s, px - 1, py, 4, 3, (gx, gy) =>
          gy === py && gx > px - 1 && gx < px + 2 ? light : gy === py + 2 || gx === px + 2 ? dark : mid,
        );
      }
    }
}
const POPPY = inks(["#ff8a68", "#ef4336", "#a92430"]);
const BLUE = inks(["#9db4ff", "#5b78ea", "#364aa8"]);

const BOATS = [
  {
    rows: [
      "....m.....",
      "...wmr....",
      "...wmrr...",
      "..wwmrrr..",
      ".wwwmrrrr.",
      "....m.....",
      "lbbbbbbbbd",
      ".lbbbbbdd.",
      "..dddddd..",
    ],
    colors: ["#ff9a78", "#e4503c"],
  },
  {
    rows: [
      "....m.....",
      "....mw....",
      "...rmww...",
      "..rrmwww..",
      ".rrrmwwww.",
      "....m.....",
      "lbbbbbbbbd",
      ".lbbbbbdd.",
      "..dddddd..",
    ],
    colors: ["#8fc7ff", "#3f86d8"],
  },
  // one of paper
  {
    rows: [
      ".....w.....",
      "....www....",
      "...wwgw....",
      "...wwgg....",
      "w.wwwggg..g",
      "wwwwwgggggg",
      ".wwwwggggg.",
      "..wwwgggg..",
    ],
    colors: ["#ffffff", "#ffffff"],
  },
];

/** A toy boat; its keel is in the water. */
function paintBoat(s, x, y, kind) {
  const { rows, colors } = BOATS[kind % BOATS.length];
  const o = createSheet(14, 13, x - 6, y - 10);
  grid(o, rows, x - 5, y - rows.length + 1, {
    m: "#7a4d2c",
    w: "#fffdf4",
    g: "#cfd9e6",
    r: colors[1],
    l: "#f0b878",
    b: "#c98147",
    d: "#8a5230",
  });
  trace(o, blend(ink("#24506e"), INK, 0.3));
  lay(s, o, o.x0, o.y0);
  // it rocks a little, and the water shows it
  for (let i = -5; i <= 5; i++) if (chance(i + 9, kind) > 0.35) dot(s, x + i, y + 2, POND[0]);
}

/** A pond where the children let their boats sail. */
function paintPond(s, x, y, rx, ry) {
  oval(s, x, y + 1, rx + 3, ry + 2, (px, py, dx, dy) => BANK[dy < -0.1 ? 2 : (px + py) % 3 ? 1 : 0]);
  oval(s, x, y, rx, ry, (px, py, dx, dy) => {
    const far = dy < -0.55 && chance(px, py, 2) < 0.7;
    if (far) return POND[4];
    const wave = Math.sin(py * 1.7 + Math.sin(px / 7) * 1.4);
    const f = 0.44 + dy * -0.2 + dx * 0.12 - (wave > 0.7 ? 0.32 : 0) + (chance(px >> 3, py, 4) - 0.5) * 0.26;
    return tone(POND, clamp(f, 0, 0.99), px, py, 0.4);
  });
  const LILY = inks(["#b8e060", "#6bb640", "#3c8a3e"]);
  for (const [dx, dy] of [
    [-0.66, 0.2],
    [-0.5, 0.5],
    [0.72, -0.1],
    [0.58, 0.44],
  ]) {
    const [lx, ly] = [Math.round(x + dx * rx), Math.round(y + dy * ry)];
    bar(s, lx - 2, ly, 5, 1, LILY[0]);
    bar(s, lx - 2, ly + 1, 5, 1, LILY[2]);
    if (dx > 0) grid(s, ["p.p", ".y."], lx - 1, ly - 2, { p: "#ff9ac0", y: "#fff0a0" });
  }
}

/** What stands beside the road in summer. */
export function laySummer({ u }, { road, line, dressed }) {
  const { at, upright } = road;
  const span = at.autumn - at.summer;
  const place = (f) => Math.round(at.summer + span * f);
  const big = clamp(u / 270, 0.9, 1.2);
  const things = [];

  for (const [f, tall, wide, dress, d] of upright
    ? [[0.02, 96, 70, "linden", -15]]
    : [
        [0.075, 88, 72, "linden", -17],
        [0.585, 74, 60, "summer", -18],
      ])
    things.push({
      x: place(f),
      half: 44,
      d,
      *paint(s, x, foot) {
        shade(s, x + 7, foot + 1, 25, 3, (c) => blend(c, ink("#1d4a38"), 0.45));
        yield* broadTree(s, x, foot, {
          tall: tall * big,
          wide: wide * big,
          seed: Math.round(f * 100) + 3,
          lean: 2,
          wear: dressed({ spring: "cherry", summer: dress, autumn: "gold" }),
        });
      },
    });

  // bees live between the trees, right beside the lavender (and are to be heard there: `bees` in lib/farmSounds.js)
  const hives = (upright ? [] : [0.155, 0.2, 0.245]).map((f, i) => ({
    x: place(f),
    y: line(place(f)) - 13 - (i % 2) * 2,
  }));
  if (upright)
    for (const [f, d] of [
      [0.2, 34],
      [0.33, 40],
    ])
      hives.push({ x: place(f), y: line(place(f)) + d });
  hives.forEach(({ x, y }, i) =>
    things.push({
      x,
      half: 26,
      d: y - line(x),
      paint(s, px, foot) {
        for (const dx of [-13, 12]) put(s, plant("lavender", 4), px + dx, foot + 1 - (i % 2));
        shade(s, px + 3, foot + 1, 12, 2, (c) => blend(c, ink("#1d4a38"), 0.45));
        put(s, prop("hive"), px, foot);
      },
    }),
  );

  // sunflowers, higher than the wagon
  const wall = upright ? [0.17, 0.5] : [0.285, 0.545];
  const [from, to] = wall.map(place);
  things.push({
    x: (from + to) / 2,
    half: (to - from) / 2 + 24,
    d: -18,
    paint: (s) => paintSunflowers(s, from, to, line, big),
  });

  // the pond
  const pond = upright ? { x: place(0.68), d: 40, rx: 38, ry: 11 } : { x: place(0.69), d: -14, rx: 40, ry: 5 };
  things.push({
    x: pond.x,
    half: pond.rx + 20,
    d: pond.d,
    paint(s, x, y) {
      paintPond(s, x, y, pond.rx, pond.ry);
      for (const [i, [dx, dy]] of [
        [-0.42, -0.1],
        [0.06, 0.3],
        [0.44, -0.2],
      ].entries())
        paintBoat(s, Math.round(x + dx * pond.rx), Math.round(y + dy * pond.ry), i);
      put(s, beast("duck", "swim", 0), Math.round(x - pond.rx * 0.78), y + 2, { flip: true });
      paintReeds(s, x + pond.rx + 3, y + 2, 4, undefined, "");
      paintReeds(s, x - pond.rx - 4, y + 3, 6, undefined, "");
      paintReeds(s, x + pond.rx - 8, y - pond.ry + 1, 9, undefined, "");
    },
  });

  // the wheat, with poppies and cornflowers in front of it
  const [w0, w1] = [place(upright ? 0.56 : 0.81), place(1.02)];
  things.push({
    x: (w0 + w1) / 2,
    half: (w1 - w0) / 2 + 8,
    d: -17,
    paint(s) {
      paintWheat(s, w0, w1, line);
      for (const [f, n] of [
        [0.1, 3],
        [0.44, 4],
        [0.86, 3],
      ]) {
        const x = Math.round(w0 + (w1 - w0) * f);
        clump(s, x, line(x) - 9, ["poppy", "poppy", "cornflower"], n, x);
      }
    },
  });

  // the lower edge
  const edge = upright ? [30, 42, 56, 68] : [15];
  for (const d of edge)
    for (let x = at.summer - 20, i = d; x < at.autumn; x += (upright ? 34 : 52) + chance(i, 9) * 46, i++) {
      if (upright && Math.abs(x - pond.x) < pond.rx + 18 && d < 60) continue;
      if (hives.some((hive) => Math.abs(hive.x - x) < 30 && upright)) continue;
      const kinds = [["poppy", "cornflower"], ["daisy"], ["poppy", "poppy", "daisy"]][Math.floor(chance(i, d) * 3)];
      const n = 2 + Math.floor(chance(i, d, 4) * 3);
      things.push({
        x: Math.round(x),
        half: 22,
        d: d + Math.round(chance(i, 2) * 3),
        paint: (s, px, foot) => clump(s, px, foot, kinds, n, i),
      });
    }

  return { things, hives, pond: { ...pond, y: line(pond.x) + pond.d } };
}
