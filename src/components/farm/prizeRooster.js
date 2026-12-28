/* ====================================================================
   PRIZE ROOSTER — the proudest bird on the farm, from up close
   --------------------------------------------------------------------
   Framework-free. He stands on the rosette (firstEngine.js) and crows for
   whoever was first to buzz. Body, tail, head and legs are drawings that
   lie on top of each other, the beating wings are made of single feathers.
   ==================================================================== */

import { lazily } from "../scene/journey.js";
import { box, makeCanvas, withOutline } from "../scene/pixelTools.js";
import { sculpt } from "../scene/sculpt.js";

// Each material from light to dark, and then the line around it.
const MATERIALS = [
  { letters: "Rr", tones: ["#f04a3a", "#bb2a26"], line: "#6e1a18" }, // comb and wattles
  { letters: "890", tones: ["#ffe08a", "#f0a93c", "#c87526"], line: "#6f3d12" }, // the neck
  { letters: "123", tones: ["#d9693a", "#b0472a", "#7f2f20"], line: "#3f1510" }, // the body
  { letters: "567", tones: ["#e07c48", "#a5452b", "#6f2b1d"], line: "#3f1510" }, // a wing
  { letters: "Aab", tones: ["#4fbf94", "#23755f", "#154a45"], line: "#0f2f30" }, // the tail shines like a beetle
  { letters: "Yy", tones: ["#ffd05a", "#e0922a"], line: "#8a4d12" }, // the beak
  { letters: "lm", tones: ["#f0a030", "#b8701c"], line: null }, // legs are too thin for a line
  { letters: "KETt", tones: ["#2b180e", "#ffffff", "#8e2a26", "#f08a7c"], line: "#6f3d12" }, // eye, mouth, tongue
];
const TONE = {};
const LINE = {};
for (const { letters, tones, line } of MATERIALS)
  [...letters].forEach((c, i) => {
    TONE[c] = tones[i];
    LINE[c] = line;
  });

// prettier-ignore
const TAIL = [
  "    aAAAa     ",
  "  aAAAAAAAa   ",
  " aAAaaaaaAAa  ",
  " AAabbbbaaAAa ",
  "aAa    bbaaAAa",
  "Aab aAAa bbaAA",
  "Aa aAAAAAa bba",
  "ab AAabbAAa bb",
  "a aAab  baAa b",
  "b Aab    baAab",
  "  ab  aA  baaA",
  "  a  aAab  baa",
  "  b  Aab    bb",
  "     ab       ",
];
// prettier-ignore
const BODY = [
  "    11                      ",
  "   1111      1              ",
  "   12111111111              ",
  "    122111111111111         ",
  "    22211111111111111       ",
  "     2222111111111111111    ",
  "     32222211111111111111   ",
  "      32222222111111111111  ",
  "      33222222222111111112  ",
  "       3332222222222222222  ",
  "        333322222222222222  ",
  "         33333322222222223  ",
  "           33333333333333   ",
  "             333333333      ",
  "             333  333       ",
  "             33    3        ",
];
// prettier-ignore
const WING = [
  "      55555   ",
  "   55555555555",
  "  555655565555",
  " 5555556555655",
  "5AaAAaAAaA5566",
  "6abaabaabaa666",
  " 6676676676667",
  "  77 667667667",
  "      77 66   ",
];
// prettier-ignore
const HEAD = [
  "       R         ",
  "    R  RR  R     ",
  "    RR RRr RR    ",
  "    RRRRRRRRr    ",
  "    rRRRRRRr     ",
  "     888888R     ",
  "    8888RRR8YY   ",
  "    888RREK8YYYY ",
  "    8888RKK9yyy  ",
  "    88889RR9y    ",
  "   888888899RR   ",
  "   8898898990RRr ",
  "  88988988990Rrr ",
  "  898898898900r  ",
  " 88988988989900  ",
  " 8988988989 900  ",
  "  98 98 98 90    ",
  "   0  0  0  0    ",
];
/** What is pushed in between when he stretches his neck. */
const LONGER = ["   888989899R    ", "   8898898990R   "];
const STRETCHED = [...HEAD.slice(0, 11), ...LONGER, ...HEAD.slice(11)];
// Eyes shut, beak open, comb flying.
// prettier-ignore
const CROWING = [
  "             Y   ",
  "            YY   ",
  "  RR       YYy   ",
  " RRRR RR  8YYt   ",
  "RRRRRRRR 88YTtYYY",
  "RRrRRRR8888TTYyy ",
  " rrRRr88KKK8yyR  ",
  "   rR88K8888RRR  ",
  "    8888888 9RRr ",
  "    88888899 Rr  ",
  "    8888899  r   ",
  "   88898899      ",
  "   8898889900    ",
  "  889889889900   ",
  "  898898899000   ",
  " 88988988990 0   ",
  " 898898 89900    ",
  "  98 98 9 90     ",
  "   0  0  0       ",
];
const LEGS = [
  " l   l ", //
  " l   l ",
  " l   l ",
  "ml  ml ",
  " l   l ",
  "lll lll",
];
// In the air.
const DANGLING = [
  " l   l ", //
  " l   l ",
  " ll  ll",
  "l  l   ",
];

/** The same head with its eye shut. */
const asleep = (rows) => rows.map((row) => row.replace("REK", "RRR").replace("RKK", "KKK"));

/** A drawing as two pictures: what is in it, and the line around that, in the dark tone of what it runs along. */
function cut(rows) {
  const [w, h] = [rows[0].length + 2, rows.length + 2];
  const [fill, line] = [makeCanvas(w, h), makeCanvas(w, h)];
  const [inside, around] = [fill.getContext("2d"), line.getContext("2d")];
  const at = (x, y) => rows[y - 1]?.[x - 1] ?? " ";
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const tone = TONE[at(x, y)];
      if (tone) box(inside, x, y, 1, 1, tone);
      const near = tone ? null : [[0, 1], [-1, 0], [1, 0], [0, -1]].map(([dx, dy]) => LINE[at(x + dx, y + dy)]); // prettier-ignore
      const dark = near?.find(Boolean);
      if (dark) box(around, x, y, 1, 1, dark);
    }
  return { fill, line };
}

// A raised wing shows its paler inside.
const WINGS = { inside: ["#f2bd80", "#d58a50", "#a4562f"], outside: MATERIALS[3].tones };
const SHINE = MATERIALS[4].tones;

/** [where it grows out of the arm, its tip], from the shoulder, with the wing straight up; from the back to the front. */
const FEATHERS = [
  [-1, 2, -11, 5.5],
  [-1, 3, -11, 9],
  [-1, 5, -9.5, 12.5],
  [-1, 6, -7.5, 16],
  [-1, 7, -4.5, 18.5],
  [0, 7, -1, 20],
  [0, 7, 2.5, 19.5],
];

const SPAN = 24; // a beating wing is painted around its shoulder, with this much room on every side

/**
 * A wing in the middle of a beat, seen from the side: up, on its edge, down.
 * @param {number} lift 1 = straight up, −1 = straight down.
 */
function beat(lift) {
  const canvas = makeCanvas(SPAN * 2, SPAN * 2);
  const ctx = canvas.getContext("2d");
  const tones = lift > 0 ? WINGS.inside : WINGS.outside;
  const at = (x, u, r) => [SPAN + x, SPAN - u * lift, r];
  const form = (limbs) => sculpt(SPAN * 2, SPAN * 2, limbs, { soft: 0.2 });
  const lay = (limbs) => ctx.drawImage(withOutline(form(limbs), MATERIALS[3].line), -1, -1);
  for (const [x, u, tx, tu] of FEATHERS) lay([{ from: at(x, u, 1.2), to: at(tx, tu, 1.55), tones }]);
  // the short ones that cover where they begin
  lay(FEATHERS.map(([x, u, tx, tu]) => ({ from: at(x, u, 1.6), to: at(x + (tx - x) * 0.38, u + (tu - u) * 0.38, 1.5), tones: SHINE }))); // prettier-ignore
  lay([{ from: at(0, 0, 2), to: at(0, 6.5, 1.8), tones }]);
  // … and the shoulder, which belongs to the body
  ctx.drawImage(form([{ from: at(-0.5, -1.5, 3), tones: MATERIALS[2].tones }]), 0, 0);
  return canvas;
}

/** How large a picture of him is, and where in it he stands. */
export const ROOSTER = { w: 40, h: 42, x: 20, y: 40 };

/**
 * How to paint each of his poses, for `lazily` in scene/journey.js. `look` = he has a closer look, `stretch` = he takes
 * a deep breath, `wings0` to `wings3` = in the air, with his wings up, half up, on their edge and down.
 * @returns {Object<string, () => HTMLCanvasElement>}
 */
export function roosterPoses() {
  const drawings = { tail: TAIL, body: BODY, wing: WING, legs: LEGS, dangling: DANGLING, head: HEAD, asleep: asleep(HEAD), stretched: STRETCHED, crowing: CROWING }; // prettier-ignore
  const parts = lazily(Object.fromEntries(Object.entries(drawings).map(([name, rows]) => [name, () => cut(rows)])));
  /** `tall` = on tiptoe, `hx`/`hy` = where he holds his head, `lift` = how high his wings are (null = folded). */
  const pose = (head, { tall = 0, hx = 0, hy = 0, lift = null } = {}) => {
    const canvas = makeCanvas(ROOSTER.w, ROOSTER.h);
    const ctx = canvas.getContext("2d");
    const flying = lift != null;
    const layers = [
      ["tail", 4, 14 - tall],
      flying ? ["dangling", 17, 36] : ["legs", 17, 33],
      ["body", 4, 21 - tall],
      !flying && ["wing", 8, 24 - tall],
      [head, 17 + hx, 11 + hy],
    ].filter(Boolean);
    // The lines come first: where two parts touch there is none, only the folded wing keeps its own.
    for (const [name, x, y] of layers) ctx.drawImage(parts.get(name).line, x - 1, y - 1);
    for (const [name, x, y] of layers) {
      const { fill, line } = parts.get(name);
      if (name === "wing") ctx.drawImage(line, x - 1, y - 1);
      ctx.drawImage(fill, x - 1, y - 1);
    }
    if (flying) ctx.drawImage(beat(lift), 18 - SPAN, 25 - SPAN);
    return canvas;
  };
  const wings = [1, 0.5, -0.15, -0.7].map((lift, i) => [`wings${i}`, () => pose("head", { lift })]);
  return {
    ...Object.fromEntries(wings),
    stand: () => pose("head"),
    stretch: () => pose("stretched", { hy: -2, tall: 1 }),
    crow: () => pose("crowing", { hy: -3, tall: 1 }),
    look: () => pose("head", { hx: 1 }),
    blink: () => pose("asleep"),
  };
}
