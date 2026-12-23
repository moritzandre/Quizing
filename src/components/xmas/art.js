/* ====================================================================
   CHRISTMAS ARTWORK — ornaments, sleigh and friends as pixel grids
   --------------------------------------------------------------------
   Framework-free data. Colours are the FESTIVE letters (pixelSprites.js),
   a space is transparent. Rows of one drawing are all the same length.
   ==================================================================== */

/** Small motifs: behind the calendar doors, in the little presents, in the confetti, on the tree. */
// One row per line, so the drawings stay drawings:
// prettier-ignore
export const ORNAMENTS = {
  star: [
    "    Y    ",
    "    Y    ",
    "   YYY   ",
    "YYYYWYYYY",
    " YYWYYYY ",
    "  YYYYY  ",
    "  YYYYY  ",
    " YYY YYY ",
    " y     y ",
  ],
  bell: [
    "    R    ",
    "   YYY   ",
    "  YWYYY  ",
    "  YWYYY  ",
    "  YWYYY  ",
    " YWYYYYY ",
    " YYYYYYY ",
    "YYYYYYYYY",
    "yyyyyyyyy",
    "    y    ",
  ],
  cane: [
    "  RWWR  ",
    " WWRRWW ",
    " RR  RR ",
    " r   WW ",
    "     RR ",
    "     WW ",
    "     RR ",
    "     WW ",
    "     RR ",
    "     WW ",
  ],
  gift: [
    " YY   YY ",
    "  YY YY  ",
    "   YYY   ",
    "RRRRYRRRR",
    "RRRRYRRRR",
    "rrrrYrrrr",
    "RRRRYRRRR",
    "RRRRYRRRR",
    "RRRRYRRRR",
  ],
  bauble: [
    "    Y    ",
    "   yYy   ",
    "  RRRRR  ",
    " RWWRRRR ",
    "RRWRRRRRr",
    "YYYYYYYYy",
    "RRRRRRRRr",
    " RRRRRRr ",
    "  RRRrr  ",
  ],
  flake: [
    "    W    ",
    " W  W  W ",
    "  W W W  ",
    "   WWW   ",
    "WWWWCWWWW",
    "   WWW   ",
    "  W W W  ",
    " W  W  W ",
    "    W    ",
  ],
  candle: [
    "   Y   ",
    "  YOY  ",
    "  YOY  ",
    "   O   ",
    "   K   ",
    "  WWW  ",
    "  WWw  ",
    "  WWw  ",
    "  WWw  ",
    " GWWwG ",
    "GGGRGGG",
  ],
  holly: [
    " GG    GG ",
    "GGGG  GGGG",
    "GgGGRRGGgG",
    "GGGRRRRGGG",
    " GGRRRRGG ",
    "  G RR G  ",
  ],
  stocking: [
    " WWWWW   ",
    " WWWWw   ",
    "  RRRR   ",
    "  RRRR   ",
    "  RRRR   ",
    "  RRRRR  ",
    " GRRRRRR ",
    " GGRRRRRR",
    "  GRRRRGG",
    "    RRRGG",
  ],
  mitten: [
    "  RRRR   ",
    " RRRRRR  ",
    " WRWRWR  ",
    " RWRWRW R",
    " RRRRRRRR",
    " YRYRYRRR",
    " RRRRRRR ",
    " WWWWWW  ",
    " wwwwww  ",
  ],
};

export const ORNAMENT_KEYS = Object.keys(ORNAMENTS);

/** Wooden boards (a CSS background layer), for the Advent doors. */
export const PLANKS = "repeating-linear-gradient(90deg, rgb(0 0 0 / 0.16) 0 2px, transparent 2px 25%)";

/** Inside a small open door (a CSS background): warm, but dark enough for every ornament to stand out. */
export const DOOR_INSIDE = "radial-gradient(circle at 50% 45%, #b45309, #4a1a08 85%)";

const DEER = [
  "           B B B ",
  "            BBB  ",
  "            Bbb  ",
  " w        bbbbKb ",
  " wbbbbbbbbbb bbbR",
  "  bbbbbbbbbb  bb ",
  "  bbbbbbbbbb     ",
];

/** A galloping reindeer (facing right), four frames. The leader's nose is red. */
export const REINDEER = [
  [...DEER, "  bbb    bbbb    ", " bb        bbb   ", "bB           bB  "],
  [...DEER, "  bbb    bbb     ", "  bb      bb     ", "  B       bB     "],
  [...DEER, "   bbb  bbb      ", "    bB  bb       ", "       bB        "],
  [...DEER, "  bbb   bbbb     ", "  bb      bB     ", "   bB            "],
];

/** Santa in his sleigh, sack in the back (facing right). */
export const SLEIGH = [
  "        WRRR     ",
  "         RRRR    ",
  "        WWWWW    ",
  "  bbb   WSKSS    ",
  " bbybb  WWWWS    ",
  " bbbbb  RRWRR    ",
  "Y bbbb RRRRRRRSS ",
  "Y RRRRRRRRRRR   Y",
  "RRRYRRYRRYRRRRRRY",
  "RRRRRRRRRRRRRRRR ",
  " rRRRRRRRRRRRRR  ",
  "   y    y    y  y",
  " yyyyyyyyyyyyyyy ",
];
