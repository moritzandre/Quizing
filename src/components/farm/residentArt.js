/* ====================================================================
   RESIDENT ART — the small things in the lives of the animals
   --------------------------------------------------------------------
   Framework-free. What the mole has brought along this time, hearts and
   notes, a cloud that rains on the scarecrow, somebody from very far away,
   and the sheep on the hills, of which there is not much more to be seen than
   that they are sheep. `bit("umbrella", 1)` is a canvas: painted once and then
   kept, so only ever copy from it.
   ==================================================================== */

import { makeCanvas } from "../scene/pixelTools.js";
import { LAMP, SOIL, STRAW, TIN, WATER, WET_SOIL, atNight } from "./palette.js";
import { inks, lined, moonlit, pens, remember, sketch, toCanvas } from "./stencil.js";

const BRASS = pens(["#ffe9a0", "#f2bf45", "#c68526", "#8a5514"], "#4a2a0c");
const LEATHER = pens(["#c98350", "#9a5a30", "#6d3b1d"], "#3a1c0d");
const RED = pens(["#ff8a6c", "#e2503c", "#ac2f2c"], "#5c1719");
const CREAM = pens(["#fffaf0", "#f0e2c4", "#cfb990"], "#6b5133");
const STICK = pens(["#8a5a35", "#5f3a20"], "#33190c");
const GREEN = pens(["#8fcf4d", "#4f9a3a"], "#22502a");
const GOLD = pens(["#ffe27a", "#f7b733"], "#8a5214");
const DARK = pens(["#5a6b8f", "#2c3350"]);
const GLINT = pens(["#e6f4ff"]);
const HULL = pens([...TIN, "#435a68"], "#22333f");
const DOME = pens(["#effcff", "#bfe9f2", "#86c5d8"], "#2f5f74");
const PILOT = pens(["#b7f07a", "#7cc64a", "#3f8a35"]);
const GLOOM = pens(["#dbe4ee", "#a9b8ca", "#7b8ca6"], "#3a4763");

/**
 * Pictures by name. `hangs` = nothing stands on the ground, so there is a line all around it; `plain` = no line at all;
 * `shines` = the letters that keep their colour at night; `byNight` = other colours at night, just as they are.
 */
// prettier-ignore
const ART = {
  /* the mole's luggage */
  telescope: {
    ink: inks("123", LEATHER, "ABCD", BRASS, "Ww", pens(["#ffffff", "#9fd6ea"], "#4a2a0c")),
    hangs: true,
    art: [[
      "     ABBBC ",
      "11122ABBBCW",
      "22233ABBCCw",
      "     BCCCD ",
    ]],
  },
  shades: {
    ink: inks("kK", DARK, "W", GLINT),
    plain: true,
    art: [[
      "KKKKKKKKK",
      " KWK KWK ",
      " KKK KKK ",
    ]],
  },
  umbrella: {
    ink: inks("hH", STICK, "rRd", RED, "wWx", CREAM),
    art: [
      [
        " h ",
        " r ",
        "rwR",
        "rwR",
        "rwR",
        "rWR",
        "rWd",
        "RWd",
        " x ",
        " h ",
        " h ",
        " H ",
        " H ",
      ],
      [
        "        h        ",
        "      rrwRR      ",
        "    rrrwwwRRR    ",
        "   rrrwwwwwRRR   ",
        "  rrrrwwwwwRRRd  ",
        " rrrrwwwwwwwRRRd ",
        " rrRRwwwWWWWRRdd ",
        "rRR RRwWhWWRR ddd",
        "        h        ",
        "        h        ",
        "        h        ",
        "        h        ",
        "        h        ",
        "        H        ",
        "        H        ",
      ],
    ],
  },
  flower: {
    ink: inks("wW", CREAM, "yY", GOLD, "gG", GREEN),
    art: [[
      " w w ",
      "wwyww",
      " yYY ",
      "wWYwW",
      " W W ",
      "  g  ",
      " gg  ",
      "  gG ",
      "  G  ",
    ]],
  },
  lamp: {
    ink: inks("AB", pens(TIN.slice(1), "#33464f"), "yYo", pens(LAMP.slice(0, 3), "#6e4313")),
    shines: "yYo",
    art: [[
      " A ",
      "AAB",
      "yYY",
      "yYo",
      "YYo",
      "AAB",
    ]],
  },

  /* what one can see them feel */
  heart: {
    ink: inks("abc", pens(["#ffb3bd", "#f04a66", "#bb2343"], "#6b1230")),
    hangs: true,
    art: [
      [
        " a bb ",
        "aabbbc",
        "abbbbc",
        " bbbc ",
        "  bc  ",
      ],
      [
        "a bb",
        "abbc",
        "bbbc",
        " bc ",
      ],
    ],
  },
  // dark with a light line, so that a stem of one pixel is still a stem; at night it is the other way round
  note: {
    ink: inks("a", pens(["#6b3a17"], "#fff3d0")),
    byNight: inks("a", pens(["#ffefbe"], "#2c2a47")),
    hangs: true,
    art: [
      [
        "  a  ",
        "  aa ",
        "  a a",
        "  a  ",
        " aa  ",
        "aaa  ",
        "aa   ",
      ],
      [
        "  aaaaa",
        "  aaaaa",
        "  a   a",
        "  a   a",
        " aa  aa",
        "aaa aaa",
        "aa  aa ",
      ],
    ],
  },
  zzz: {
    ink: inks("ab", pens(["#ffffff", "#8fb0d4"])),
    plain: true,
    art: [
      [
        "aaa ",
        " ab ",
        "aaa ",
        " bbb",
      ],
      [
        "aaaa ",
        "  ab ",
        " ab  ",
        "aaaa ",
        " bbbb",
      ],
    ],
  },

  puff: {
    ink: inks("ab", pens(["#fbf1da", "#dcc59b"])),
    plain: true,
    art: [
      [" aa ", "aaab", " bb "],
      ["  aa  ", " aaaab", "aa  bb", " b  b "],
      ["a   b", "     ", " b  a"],
    ],
  },
  // somebody breathes on a cold day
  breath: {
    ink: inks("ab", pens(["#ffffff", "#e3eef8"])),
    plain: true,
    art: [
      ["ab", " a"],
      [" aa ", "aaab", " b  "],
      [" a a ", "a   b", "  a  "],
    ],
  },
  down: {
    ink: inks("ab", pens(["#ffffff", "#d9cbb4"])),
    plain: true,
    art: [["  aa", "aab ", "b   "], ["a   ", "aaa ", " bbb"]],
  },
  drop: { ink: inks("ab", pens([WATER[0], WATER[2]])), plain: true, art: [["a", "a", "b"]] },
  // from the cloud over the scarecrow, and what jumps off its hat
  rain: { ink: inks("ab", pens(["#e6f6fd", "#93cbe6"])), plain: true, shines: "ab", art: [["b", "a", "a", "a"], ["a"]] },
  crumb: { ink: inks("ab", pens([SOIL[1], SOIL[2]])), plain: true, art: [["a"], ["ab"]] },
  straw: { ink: inks("ab", pens([STRAW[0], STRAW[2]])), plain: true, art: [["a  ", " ab", "  b"], ["aab ", "   b"]] },
  // what one sees after chasing one's own tail
  star: {
    ink: inks("ab", pens(["#fff6c9", "#ffd23f"], "#a8661a")),
    hangs: true,
    art: [[" a ", "aab", " b "]],
  },

  /* weather for one */
  cloud: {
    ink: inks("abc", GLOOM, "K", pens(["#2c3650"])),
    hangs: true,
    art: [[
      "        aaaa          ",
      "      aaaabbb  aab    ",
      "  aaa aaabbbbbaabbb   ",
      " aaabbbbbbbbbbbbbbbb  ",
      "aabbbKKbbbbbbKKbbbbbb ",
      "abbbbbKKbbbbKKbbbbbbcc",
      "bbbbbbbbbKKbbbbbbbbccc",
      " cbbbbbbKbbKbbbbbbccc ",
      "  cccccccccccccccccc  ",
    ]],
  },

  /* from very far away */
  saucer: {
    ink: inks("abc", DOME, "ABCDE", HULL, "123", PILOT, "K", pens(["#20301c"]), "p", pens(["#ff9db4"]),
      "x", pens(["#ffcf6b"]), "y", pens(["#ff8fb0"]), "z", pens(["#8be8ff"])),
    hangs: true,
    shines: "abcxyz123pK",
    art: ["plain", "blush"].flatMap((face) => [0, 1, 2].map((on) => saucer(face, on))),
  },

  /* on the hills, one is a few pixels tall */
  sheepDot: {
    ink: inks("w", pens(["#fffaf0"]), "s", pens(["#d8cdbd"]), "k", pens(["#574540"])),
    plain: true,
    art: [[" ww  ", "wwwwk", "sssk ", " k k "], [" ww  ", "wwww ", "ssskk", " k k "]],
  },
  cowDot: {
    ink: inks("w", pens(["#fff8ea"]), "s", pens(["#d9c5a8"]), "b", pens(["#a3622f"]), "k", pens(["#5b3a22"])),
    plain: true,
    art: [[" wbbww ", "wwbbwbb", "ssssswk", " k  k  "], [" wbbw  ", "wwbbwb ", "sssswbb", " k  k  "]],
  },
  // and behind them even less than that
  sheepSpeck: { ink: inks("wk", pens(["#fffdf6", "#8d8580"])), plain: true, art: [["wwk", "ww "], ["ww ", "wwk"]] },
  cowSpeck: { ink: inks("wbk", pens(["#fff8ea", "#b07a4c", "#8a6a50"])), plain: true, art: [["wbbk", "wwb "], ["wbb ", "wwbk"]] },
};

/** Its lights go round, and when it has been caught it blushes. */
function saucer(face, on) {
  const light = (i) => ((i + on) % 3 === 0 ? "x" : (i + on) % 3 === 1 ? "y" : "z");
  const cheeks = face === "blush" ? "p" : "2";
  return [
    "           aaaaaa           ",
    "         aabbbbbbcc         ",
    "        ab 1    2 bc        ",
    "       ab   1111   bc       ",
    "       b   1K11K2   c       ",
    `       b   ${cheeks}1112${cheeks}   c       `,
    "    AAAAAAAAAAAAAABBBBBB    ",
    "  AAABBBBBBBBBBBBBBBBCCCCC  ",
    ` AB${light(0)}BBBB${light(1)}BBBB${light(2)}BBBB${light(3)}BBBC${light(4)}CCD `,
    " CCCCCCCCCCCCCCCCCDDDDDDDDD ",
    "    DDDDDDDDDDDDDDDEEEEE    ",
    "         EEExxxxEEE         ",
  ];
}

const once = remember();

/**
 * One of the small things.
 * @param {string} name
 * @param {number} [i] Which of its pictures.
 * @param {boolean} [night]
 * @returns {HTMLCanvasElement}
 */
export const bit = (name, i = 0, night = false) =>
  once(`${name}${i}${night}`, () => {
    const { ink, byNight, art, hangs, plain, shines = "" } = ART[name];
    const drawing = sketch((night && byNight) || ink, art[i]);
    const picture = plain
      ? { w: drawing.w, h: drawing.h, px: drawing.px.map((pen) => pen?.color ?? "") }
      : lined(drawing, !hangs);
    if (!night || byNight) return toCanvas(picture);
    return toCanvas(moonlit(picture, [...shines].map((letter) => ink[letter].color))); // prettier-ignore
  });
/** How many pictures there are of each. */
export const BITS = Object.fromEntries(Object.entries(ART).map(([name, { art }]) => [name, art.length]));

/* ---- mud ---- */

/** A puddle of mud, just right for a pig. Its middle is where the pig lies. */
export const mud = (wide, night) =>
  once(`mud${wide}${night}`, () => {
    const high = Math.round(wide * 0.26);
    const c = makeCanvas(wide, high);
    const ctx = c.getContext("2d");
    const tones = [...WET_SOIL.slice(0, 3), "#8a6039", "#b99468"].map((color) => (night ? atNight(color) : color));
    const [rx, ry] = [wide / 2, high / 2];
    for (let y = 0; y < high; y++)
      for (let x = 0; x < wide; x++) {
        const [a, b] = [(x + 0.5 - rx) / rx, (y + 0.5 - ry) / ry];
        const edge = a * a + b * b + 0.1 * Math.sin(x * 0.9 + y * 1.7) + 0.06 * Math.sin(x * 2.3);
        if (edge > 0.94) continue;
        // a rim of dry crumbs, the bank in its own shade, and the light of the sky on it, in strokes
        const shiny = (y * 3 + Math.floor(x / 5)) % 4 === 0 && a < 0.4;
        ctx.fillStyle = edge > 0.76 ? tones[3] : b < -0.45 ? tones[2] : shiny ? tones[edge < 0.3 ? 4 : 3] : tones[1];
        ctx.fillRect(x, y, 1, 1);
      }
    return c;
  });
