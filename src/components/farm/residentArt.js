/* ====================================================================
   RESIDENT ART — the small things in the lives of the animals
   --------------------------------------------------------------------
   Framework-free. What the mole has brought along this time, hearts and
   notes, a cloud that rains on the scarecrow, bats, sparrows, somebody from
   very far away, and the sheep on the hills, of which there is not much more
   to be seen than that they are sheep. `bit("umbrella", 1)` is a canvas:
   painted once and then kept, so only ever copy from it.
   ==================================================================== */

import { makeCanvas } from "../scene/pixelTools.js";
import { LAMP, STRAW, TIN, WATER, WET_SOIL, WOOD, atNight } from "./palette.js";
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
const BAT = pens(["#8d7bb0", "#66548c", "#483a69"], "#2a2145");
const SPARROW = pens(["#c79463", "#96633a", "#663f22"], "#38200f");

/**
 * Pictures by name. `hangs` = nothing stands on the ground, so there is a line all around it; `plain` = no line at all;
 * `shines` = the letters that keep their colour at night.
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
    ink: inks("Kk", DARK.toReversed(), "W", GLINT),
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
  // dark with a light line, so that a stem of one pixel is still a stem
  note: {
    ink: inks("a", pens(["#6b3a17"], "#fff3d0")),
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
  surprise: {
    ink: inks("a", pens(["#fff3c4"], "#6e3f10")),
    hangs: true,
    art: [["aa", "aa", "aa", "  ", "aa"]],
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
  down: {
    ink: inks("ab", pens(["#ffffff", "#d9cbb4"])),
    plain: true,
    art: [["  aa", "aab ", "b   "], ["a   ", "aaa ", " bbb"]],
  },
  drop: { ink: inks("ab", pens([WATER[0], WATER[2]])), plain: true, art: [["a", "a", "b"]] },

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

  /* who flies */
  bat: {
    ink: inks("123", BAT, "E", pens(["#ffd873"])),
    hangs: true,
    shines: "E",
    art: [
      [
        "1           2",
        "11   1 1   22",
        "111  E1E  222",
        " 11111122222 ",
        "   112 223   ",
        "     1 3     ",
      ],
      [
        "     1 1     ",
        "  11 E1E 22  ",
        "1111111122222",
        "11 1112222 33",
        "1    2 3    3",
      ],
      [
        "     1 1     ",
        "     E1E     ",
        "   1111222   ",
        " 111112223 3 ",
        "111  2 3  333",
        "1           3",
      ],
    ],
  },
  sparrow: {
    ink: inks("123", SPARROW, "wW", pens(["#fff3dc", "#dcc39c"], "#38200f"), "y", GOLD, "K", pens(["#2b180e"])),
    hangs: true,
    art: [
      [
        "  2     ",
        "  22    ",
        "  222 11",
        "3 22211K",
        "33222www",
        "  WWww  ",
      ],
      [
        "      11",
        "3 11111K",
        "33222www",
        "  233w  ",
        "  23    ",
        "  2     ",
      ],
    ],
  },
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
    const { ink, art, hangs, plain, shines = "" } = ART[name];
    const drawing = sketch(ink, art[i]);
    const picture = plain
      ? { w: drawing.w, h: drawing.h, px: drawing.px.map((pen) => pen?.color ?? "") }
      : lined(drawing, !hangs);
    return toCanvas(night ? moonlit(picture, [...shines].map((letter) => ink[letter].color)) : picture); // prettier-ignore
  });
/** How many pictures there are of it. */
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

/** Straw that somebody has pulled out of the scarecrow. */
export const STRAWS = STRAW.slice(1, 4);
/** The wood of a perch. */
export const PERCH = WOOD;
