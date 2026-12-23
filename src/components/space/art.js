/* ====================================================================
   SPACE ARTWORK — ships, rovers and their crews as pixel grids
   --------------------------------------------------------------------
   Framework-free data. Colours are the letters of COSMIC, a space is
   transparent. Rows of one drawing are all the same length.
   ==================================================================== */

export const COSMIC = {
  W: "#ffffff",
  w: "#cdd4f4", // light metal
  M: "#949cce", // metal
  m: "#565e92", // dark metal
  K: "#161433", // near-black
  N: "#2b2a5c", // dark blue
  R: "#ff5468",
  r: "#b3283f",
  O: "#ff9a3d",
  o: "#c9611c",
  Y: "#ffd75e",
  y: "#c98f1f",
  C: "#6fe9ff", // glass, plasma
  c: "#2a9fd0",
  B: "#4f7dff",
  b: "#2c4bb8",
  G: "#5dff9b", // aliens
  g: "#23a866",
  P: "#c77dff",
  p: "#7d3fd1",
  F: "#ff7ad9",
  S: "#f6c9a0", // skin
};

/** Small motifs: in the confetti, on the light rail, behind used tiles. */
// One row per line, so the drawings stay drawings:
// prettier-ignore
export const EMBLEMS = {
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
  rocket: [
    "    R    ",
    "   RRR   ",
    "   WWW   ",
    "  WWWWw  ",
    "  WCCcw  ",
    "  WCCcw  ",
    "  WWWWw  ",
    " RWWWWwr ",
    "RRWWWWwrr",
    "RR MMm rr",
    "   YOO   ",
    "    Y    ",
  ],
  saturn: [
    "   PPP    ",
    "  FFPPP  O",
    " FFFPPPPO ",
    " FFPPPPOO ",
    "FFFPPPOOp ",
    " FPPOOPPp ",
    " POOPPPp  ",
    "OOPPPPp   ",
    "O  ppp    ",
  ],
  ufo: [
    "    CCC    ",
    "   CWCcc   ",
    "   CCCcc   ",
    " MWWWWWWwM ",
    "MWYwwYwwYwM",
    " mmMMMMMmm ",
    "   m   m   ",
  ],
  comet: [
    "       YY ",
    "     OYWWY",
    "   OOYYWWY",
    "  o OOYYY ",
    " o  O OY  ",
    "o  o O    ",
    "  o       ",
  ],
  alien: [
    " C     C ",
    "  g   g  ",
    "  GGGGG  ",
    " GGGGGGG ",
    "GGKKGKKGG",
    "GGKKGKKGG",
    " GGGGGGG ",
    "  GKKKG  ",
    "   GGG   ",
  ],
  planet: [
    "   CCCC   ",
    " CCGGCCBB ",
    " CGGGGCBB ",
    "CCCGGCBBBb",
    "CCCCCBBGBb",
    "CCGCBBGGBb",
    "CCBBBBBGbb",
    " BBBBBBbb ",
    " BBBBbbbb ",
    "   bbbb   ",
  ],
  helmet: [
    "  WWWWW  ",
    " WWWWWWw ",
    "WWKKKKKww",
    "WKCCKKKKw",
    "WKCKKKKKw",
    "WKKKKKKKw",
    "WWKKKKKww",
    " WWWWWww ",
    "  OwwwO  ",
  ],
};

export const EMBLEM_KEYS = Object.keys(EMBLEMS);

/** A supply shuttle, flying to the right. */
export const SHUTTLE = [
  "      MM                          ",
  "      MWM                         ",
  "      MWWM                        ",
  "      MWRWM                       ",
  "  mMMMMWRRWMMMMMMMMMMMM           ",
  " mWWWWWWWWWWWWWWWWWWWWWWMM        ",
  "mWWWWWWWWWWWWWWWWWWWCCWWWWMM      ",
  "mWBBWWWWWWWWWWWWWWWWCccWWWWWWM    ",
  "mwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwM  ",
  " mKKmmmKKmmmmmmmmmmmmmmmmmmmmmm   ",
  "   MMMMMMMMMM                     ",
  "    mmmmmmm                       ",
];

export const SATELLITE = [
  "             C             ",
  "BbBbBbBb    www    BbBbBbBb",
  "bBbBbBbB   wWWWM   bBbBbBbB",
  "BbBbBbBbmmmWYYWMmmmBbBbBbBb",
  "bBbBbBbB   wYYwM   bBbBbBbB",
  "BbBbBbBb   wwwMM   BbBbBbBb",
  "bBbBbBbB    MMM    bBbBbBbB",
  "             m             ",
  "           wWWWw           ",
  "            wWw            ",
];

export const UFO = [
  "         CCCCCCC         ",
  "       CCWWCCCCCcc       ",
  "      CWWCCGGGCCCcc      ",
  "      CWCCGKGKGCCcc      ",
  "      CCCCGGGGGCCcc      ",
  "   MMMMMMMMMMMMMMMMMMM   ",
  " MWWWWWWWWWWWWWWWWWWWwwM ",
  "MWWwwwwwwwwwwwwwwwwwwwwwM",
  " mmMMMMMMMMMMMMMMMMMMMmm ",
  "    mmmmmmmmmmmmmmmmm    ",
  "        mKKKKKKKm        ",
];

/** The lamps under a UFO's rim: columns of their row (UFO_LAMP_ROW). */
export const UFO_LAMPS = [3, 7, 11, 15, 19];
export const UFO_LAMP_ROW = 7;

/** A gentle giant between the stars, swimming to the right: two strokes of the tail. */
export const WHALE = [
  [
    "                 CCCCCCCCCCCC         ",
    "p             CCBBBBBBBBBBBBBCCC      ",
    "Bp          CCBBBBBBBBBBBBBBBBBBC     ",
    "BBp       CCBBBBBBWBBBBBBBBBBBBBBC    ",
    " BBp   CCCBBBBBBBBBBBBBBWBBBBBBBBBC   ",
    "  BBCCCBBBBBBBWBBBBBBBBBBBBBBBBKWBBC  ",
    "   BBBBBBBBBBBBBBBBBWBBBBBBBBBBKKBBB  ",
    " pBBBbbBBBBBBBBBBBBBBBBBBBBBBBBBBBBB  ",
    "pBBb   bbbbBBBBBBBBBBBBBBBBBBBBBBBB   ",
    "Bb         bbwwwwwwwwwwBBBBBBbbbbb    ",
    "              wwwwwwwwwwwwwwwww       ",
    "                 bBBb   bbbb          ",
    "                bBBb                  ",
    "                bBb                   ",
  ],
  [
    "                 CCCCCCCCCCCC         ",
    "              CCBBBBBBBBBBBBBCCC      ",
    "            CCBBBBBBBBBBBBBBBBBBC     ",
    "          CCBBBBBBWBBBBBBBBBBBBBBC    ",
    "       CCCBBBBBBBBBBBBBBWBBBBBBBBBC   ",
    "    CCCBBBBBBBWBBBBBBBBBBBBBBBBKWBBC  ",
    "pppBBBBBBBBBBBBBBBBBWBBBBBBBBBBKKBBB  ",
    "BBBBbbBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB  ",
    "bBBb   bbbbBBBBBBBBBBBBBBBBBBBBBBBB   ",
    " BBb       bbwwwwwwwwwwBBBBBBbbbbb    ",
    "  bBp         wwwwwwwwwwwwwwwww       ",
    "    p            bBBb   bbbb          ",
    "                 bBb                  ",
    "                bBb                   ",
  ],
];

/** Driving to the right, with someone at the wheel; the wheels are drawn by the scene. */
export const ROVER = [
  "  C                       ",
  "  m         wwwwww        ",
  "  m        wCCCCCCw       ",
  "  m       wCCWWWCCCw      ",
  "  m       wCWKKKWCCw      ",
  "  MMMMMMMMwCWKKKWCCwMMM   ",
  " MWWWWWWWWWwWWWWWwwWWWWMY ",
  " MWOOOOOOOOOOOOOOOOOWWWMY ",
  " MwwwwwwwwwwwwwwwwwwwwwM  ",
  "  mmmmmmmmmmmmmmmmmmmmm   ",
];

/** Where the rover's wheels go (their middles, in the drawing's pixels). */
export const ROVER_WHEELS = [
  [5, 11],
  [13, 11],
  [20, 11],
];

export const WHEELS = [
  [" KKK ", "KKMKK", "KMWMK", "KKMKK", " KKK "],
  [" KKK ", "KMKMK", "KKWKK", "KMKMK", " KKK "],
];

/** An astronaut: standing, jumping, and walking in two steps. */
export const ASTRONAUT = {
  stand: [
    "   WWWWW   ",
    "  WWWWWWw  ",
    "  WKKKKKw  ",
    "  WKCKKKw  ",
    "  WKKKKKw  ",
    "  WWWWWWw  ",
    " wWWWWWWww ",
    "WWWWRCWWwWW",
    "WW WWWWw WW",
    "MM WWWWw MM",
    "   WWWww   ",
    "   WW ww   ",
    "   WW ww   ",
    "  MMM MMM  ",
  ],
  jump: [
    "WW WWWWW WW",
    "WWWWWWWWwWW",
    " WWKKKKKww ",
    "  WKCKKKw  ",
    "  WKKKKKw  ",
    "  WWWWWWw  ",
    "  WWWWWWw  ",
    "  WWRCWWw  ",
    "  WWWWWWw  ",
    "  WWWWWww  ",
    "  WWW www  ",
    " WWW   www ",
    " MM     MM ",
    "           ",
  ],
  step1: [
    "   WWWWW   ",
    "  WWWWWWw  ",
    "  WWKKKKK  ",
    "  WWKCKKK  ",
    "  WWKKKKK  ",
    "  WWWWWWw  ",
    "  WWWWWWw  ",
    " WWWRCWWww ",
    " WW WWWw ww",
    " MM WWWw MM",
    "   WWWWw   ",
    "  WWW www  ",
    " MWW   ww  ",
    " MM    MMM ",
  ],
  step2: [
    "   WWWWW   ",
    "  WWWWWWw  ",
    "  WWKKKKK  ",
    "  WWKCKKK  ",
    "  WWKKKKK  ",
    "  WWWWWWw  ",
    "  WWWWWWw  ",
    "  WWRCWWw  ",
    "  wWWWWWw  ",
    "  wWWWWww  ",
    "   WWWww   ",
    "   WWww    ",
    "   WWww    ",
    "   MMMMM   ",
  ],
};

/** Lives in one of the craters and is curious. */
export const PEEKER = [
  " C       C ",
  "  g     g  ",
  "   g   g   ",
  "  GGGGGGG  ",
  " GGGGGGGGG ",
  "GGWWGGGWWGG",
  "GGWKGGGWKGG",
  "GGWWGGGWWGG",
  " GGGGGGGGg ",
  " GGgKKKgGg ",
  "  GGGGGGg  ",
];

/** Has seen things. */
export const COW = [
  "K  K          ",
  "WWWW          ",
  "WKWKWWWWWWWWK ",
  "WWWWWWKKWWWW K",
  "FFWWWWKKKWWKW ",
  "  WWWWWWWWKKW ",
  "  WWWWWWWWWWW ",
  "  WW W FF W W ",
  "  W  W    W W ",
  "  K  K    K K ",
];

/** The quiz's own flag, waving in a wind that isn't there. */
export const FLAG = [
  [
    "PPPPPP      ",
    "PWWPPPpPPPPP",
    "PPPWPPpPPPPP",
    "PPWPPPpPPPPP",
    "PPPPPPpPPPPP",
    "PPWPPPpPPPPP",
    "PPPPPPpPPPPP",
    "      pPPPPP",
  ],
  [
    "      PPPP  ",
    "PPPPPPPPPPpP",
    "PWWPPPPPPPpP",
    "PPPWPPPPPPpP",
    "PPWPPPPPPPpP",
    "PPPPPPPPPPpP",
    "PPWPPPPPPPpP",
    "PPPPPP    pP",
  ],
];
