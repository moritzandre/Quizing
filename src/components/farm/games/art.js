/* ====================================================================
   WHO ELSE IS THERE — creatures and props of the farm's minigames
   --------------------------------------------------------------------
   Framework-free drawings as character grids; everybody looks to the right
   and is lit from the upper left. `sprite(name, frame)` is the painted
   picture, with a dark line around it.
   ==================================================================== */

import { rasterise, withOutline } from "../../scene/pixelTools.js";

const LINE = "#2b180e";
const PALETTE = {
  K: "#2b180e",
  W: "#fffaf0",
  w: "#d6cdbb",
  // green: frogs
  E: "#cfe978",
  G: "#7fc24a",
  g: "#4c8f3a",
  // warm: straw, gold, beaks
  Y: "#ffd34a",
  y: "#d9942a",
  L: "#fff3b8",
  O: "#ee7a34",
  o: "#b8501f",
  // red
  R: "#d3553a",
  r: "#8f3022",
  // pink: pigs, tongues, cheeks
  P: "#f9b4bd",
  p: "#d97f90",
  // brown: moles, wood
  B: "#a9713c",
  b: "#6f4a2c",
  // tin
  M: "#b9ccd0",
  m: "#7d949d",
  d: "#4d626d",
  // water-blue
  C: "#7fd3e0",
  c: "#3f93b4",
};

// prettier-ignore
const FROG = [
  // clinging to the rungs, one hand up
  [
    "  EGG GGG  ",
    " EWWG GWWg ",
    " GWKGGGWKg ",
    " GGGGGGGGg ",
    "GGPGGGGGPGg",
    "GGKKKKKKKgg",
    " GEEEEEEEg ",
    "gGGEEEEEgg ",
    "G GGGGGgggg",
    "gg       g ",
  ],
  [
    "  EGG GGG  ",
    " EWWG GWWg ",
    " GWKGGGWKg ",
    " GGGGGGGGg ",
    "GGPGGGGGPGg",
    "GGKKKKKKKgg",
    " GEEEEEEEg ",
    " GGEEEEEggg",
    "GGGGGGGgg g",
    " g       gg",
  ],
  // it croaks
  [
    "  EGG GGG  ",
    " EWWG GWWg ",
    " GWKGGGWKg ",
    " GGGGGGGGg ",
    "GGPGGGGGPGg",
    "GGKKKKKKKgg",
    " WLLLLLLLw ",
    " WWLLLLLWw ",
    "G WWWWWWwgg",
    "gg       g ",
  ],
];

// prettier-ignore
const CROWN = [
  "Y  Y  Y",
  "Yy YL Y",
  "YYYYYYy",
  "yRYcYRy",
];

// the farm's cat, as much of it as shows behind a basket
// prettier-ignore
const CAT = [
  [
    " O      O  ",
    " OO    OO  ",
    " OPOOOOPO  ",
    "OOOoOOoOOo ",
    "OGKOOOGKOo ",
    "OOOOOOOOOo ",
    "OWWWPWWWOo ",
    " WWKWKWWo  ",
    "  WWWWWo   ",
  ],
  // it chews with its eyes shut
  [
    " O      O  ",
    " OO    OO  ",
    " OPOOOOPO  ",
    "OOOoOOoOOo ",
    "OOOOOOOOOo ",
    "OKKOOOKKOo ",
    "OWWWPWWWOo ",
    " WWWKWWWo  ",
    "  WWWWWo   ",
  ],
];
// prettier-ignore
const PAW = [
  " OO",
  "OOo",
  "WWo",
  "WWw",
];

// a pelican on its raid: wings up, level, down
// prettier-ignore
const PELICAN = [
  [
    "      WWw             ",
    "     WWWw             ",
    "     WWWw             ",
    "      WWWw     WWW    ",
    "       WWWw   WWKWW   ",
    " WW     WWWWWWWWWWYYY ",
    "wWWWWWWWWWWWWWW wYOOOY",
    "  wwWWWWWWWWWw   YOOY ",
    "     wwwwwww      OY  ",
    "       y y            ",
  ],
  [
    "                      ",
    "                      ",
    "               WWW    ",
    " KKWWWWWWWWw  WWKWW   ",
    "  KKWWWWWWWWWWWWWWYYY ",
    "wWWWWWWWWWWWWWW wYOOOY",
    "  wwWWWWWWWWWw   YOOY ",
    "     wwwwwww      OY  ",
    "       y y            ",
    "                      ",
  ],
  [
    "                      ",
    "               WWW    ",
    "              WWKWW   ",
    " WW     WWWWWWWWWWYYY ",
    "wWWWWWWWWWWWWWW wYOOOY",
    "  wwWWWWWWWWWw   YOOY ",
    "     WWWWww       OY  ",
    "    WWWWw y           ",
    "   KWWWw              ",
    "   KKww               ",
  ],
];

// prettier-ignore
const DUCK = [
  [
    "        GGG   ",
    "       GEGGG  ",
    "       GGGKYY ",
    "       GGGGYYy",
    "       WWW    ",
    "w     BBBBB   ",
    "ww WWWwwwBBb  ",
    " wWWWWWwwBBb  ",
    "  WWWWWwBBb   ",
  ],
];
// prettier-ignore
const DUCKLING = [
  [
    "   YY  ",
    "  YYKO ",
    "Y YYYy ",
    "YYYYYy ",
    " yYYy  ",
  ],
];

// a cow that has come for a swim
// prettier-ignore
const BATHER = [
  [
    "                Kw   wK   ",
    "                 WWWWW    ",
    "              PPWWWKKWPP  ",
    "                WWWKKWW   ",
    "    WWKKKWWWWWWWWKWWWKW   ",
    "  WWWKKKKKWWWWWWWWPPPPPP  ",
    " KWWWKKKKKWWWKKWWWPKPPKP  ",
    "K WWWWKKKWWWKKKKW wPPPPp  ",
    "RRRWWWRRRWWWRRRWWWRRRWWWR ",
    "RLRWWWRLRWWWRLRWWWRLRWWWr ",
    " rrrwwwrrrwwwrrrwwwrrrww  ",
  ],
  [
    "                Kw   wK   ",
    "                 WWWWW    ",
    "              PPWWWKKWPP  ",
    "                WWWKKWW   ",
    "    WWKKKWWWWWWWWKWWWKW   ",
    "  WWWKKKKKWWWWWWWWPPPPPP  ",
    " KWWWKKKKKWWWKKWWWPKPPKP  ",
    "K WWWWKKKWWWKKKKW wPKKKPp ",
    "RRRWWWRRRWWWRRRWWWRRRWWWR ",
    "RLRWWWRLRWWWRLRWWWRLRWWWr ",
    " rrrwwwrrrwwwrrrwwwrrrww  ",
  ],
];

// a heron: it stands there and waits, and once in a while it doesn't
// prettier-ignore
const HERON = [
  [
    "        KKK   ",
    "      KKWWWy  ",
    "       WWKWyyy",
    "       WW     ",
    "       WM     ",
    "       WM     ",
    "      WWM     ",
    "    MMWMm     ",
    "  MMMMMMm     ",
    " mMMMMMMm     ",
    "mmmMMMMm      ",
    "mm mmmm       ",
    "    y y       ",
    "    y y       ",
    "    y y       ",
    "    y y       ",
    "    y yy      ",
  ],
];

// the mole, which has come by washtub
// prettier-ignore
const MOLE = [
  [
    "      bbbb      ",
    "    bbBBBbb     ",
    "   bbBBBBBbb    ",
    "   bKWBBKWbb    ",
    "   bBBPPBBbb    ",
    "  PbBBPPBBbbP   ",
    "  PPbbWWbbbPP   ",
    "MMMMMMMMMMMMMMMM",
    " MWMMMMMMMMMMmd ",
    " mMMMMMMMMMMmmd ",
    "  mmmmmmmmmmdd  ",
  ],
];

// it has caught sight of something down there
// prettier-ignore
const HERON_DIPS = [
  "              ",
  "              ",
  "              ",
  "              ",
  "              ",
  "        WWWW  ",
  "      WWMMMWK ",
  "    MMWWm  KK ",
  "  MMMMMMm  WKW",
  " mMMMMMMm   yy",
  "mmmMMMMm    yy",
  "mm mmmm     y ",
  "    y y       ",
  "    y y       ",
  "    y y       ",
  "    y y       ",
  "    y yy      ",
];

// it sits on the rod of whoever catches nothing
// prettier-ignore
const KINGFISHER = [
  [
    "   CC     ",
    "  CCCCc   ",
    "  CCKWyyyy",
    "  CWOOW   ",
    " cCCOO    ",
    "ccCCOO    ",
    "cc cOo    ",
    "c   y     ",
  ],
];

// somebody looks out of the water and wonders why nobody catches anything
// prettier-ignore
const CARPER = [
  [
    "       OO       ",
    "      OOOO      ",
    "     YYYYYY     ",
    "  WWWYLLYYYWWW  ",
    " WWWWYYYYYYWWWW ",
    " WKKWYYYYYYWKKW ",
    " WKKWYYYYYYWKKW ",
    "  WWYYPPPPYYWW  ",
    "   YYPPKKPPYY   ",
    "O  YYPKKKKPYY  O",
    "OO YYPPKKPPYY OO",
    "OOOYYYPPPPYYYOOO",
    " OOYYLLLLLLYYOO ",
    "  OYLLLLLLLLYO  ",
    "   YYLLLLLLYy   ",
  ],
];

// what stands about on a jetty: a sign that nobody has read, and a tin with bait
// prettier-ignore
const SIGN = [
  [
    " BBBBBBBBBBBBBBB ",
    "BLLLLLLLLLLLLLLLb",
    "BLLLLLLLLLLRRLLLb",
    "BLcLLCCCCCRRLLLLb",
    "BLccCCCCCRRCCLLLb",
    "BLcCCCCCRRCWKCLLb",
    "BLccCCCRRCCCCLLLb",
    "BLcLLCRRCCCLLLLLb",
    "BLLLLRRLLLLLLLLLb",
    "BLLLLLLLLLLLLLLLb",
    " bbbbbbbbbbbbbbb ",
    "       BBb       ",
    "       BBb       ",
    "       BBb       ",
    "       BBb       ",
    "       BBb       ",
    "       BBb       ",
  ],
];
// prettier-ignore
const BAIT = [
  [
    "           ",
    "   PPP     ",
    "  PKPKP    ",
    "  PPPPp    ",
    "   PPp     ",
    "MMMMMMMMMMd",
    " mKKPPKKKm ",
    " MMWMMMMmd ",
    " RRWRRRRrr ",
    " MMWMMMMmd ",
    " MMMMMMMmd ",
  ],
  [
    "    PPP    ",
    "   PKPKP   ",
    "   PPPPp   ",
    "    PPp    ",
    "    PPp    ",
    "MMMMMMMMMMd",
    " mKKKPPKKm ",
    " MMWMMMMmd ",
    " RRWRRRRrr ",
    " MMWMMMMmd ",
    " MMMMMMMmd ",
  ],
];
// hangs below the jetty; by day it is out
// prettier-ignore
const LANTERN = [
  [
    "   y   ",
    "  yYy  ",
    " BBBBb ",
    " BCCWb ",
    " BCCCb ",
    " BCCCb ",
    " BBBBb ",
    "  bbb  ",
  ],
  [
    "   y   ",
    "  yYy  ",
    " BBBBb ",
    " BYLYb ",
    " BLWLb ",
    " BYLYb ",
    " BBBBb ",
    "  bbb  ",
  ],
];
// where the catch goes: behind it the rim and what is in it, in front of it the wickerwork
// prettier-ignore
const CREEL = [
  [
    "  yyyyyyyyy  ",
    " yKKKKKKKKKy ",
  ],
  [
    "LLYYYYYYYYYyy",
    " ByByByByByb ",
    " yByByByByBb ",
    " ByByByByByb ",
    " yByByByByBb ",
    "  bBbBbBbBb  ",
  ],
];

/* ---- on the way up (beanstalk.js) ---- */

// they look out of the balloon's basket
// prettier-ignore
const SHEEP = [
  [
    "   WWWWW   ",
    "  WWWWWWW  ",
    "  WWWWWWWw ",
    "bbWbbbbbWbb",
    "  bWKbWKb  ",
    "  bbbbbbb  ",
    "   bPbPb   ",
    "   bbbbb   ",
    "  WWWWWWw  ",
    " WWWWWWWWw ",
  ],
  [
    "   WWWWW   ",
    "  WWWWWWW  ",
    "  WWWWWWWw ",
    "bbWbbbbbWbb",
    "  bbbbbbb  ",
    "  bKKbKKb  ",
    "   bPbPb   ",
    "   bbbbb   ",
    "  WWWWWWw  ",
    " WWWWWWWWw ",
  ],
];
// prettier-ignore
const PIGLET = [
  [
    " Pp     pP ",
    " PPp   pPP ",
    "  PPPPPPP  ",
    " PPPPPPPPP ",
    " PWKPPPWKP ",
    " PPpppppPP ",
    "  PpKpKpP  ",
    "  PPpppPP  ",
    "   PPPPP   ",
    "  PPPPPPP  ",
  ],
  [
    " Pp     pP ",
    " PPp   pPP ",
    "  PPPPPPP  ",
    " PPPPPPPPP ",
    " PPPPPPPPP ",
    " PKKpppKKP ",
    "  PpKpKpP  ",
    "  PPpppPP  ",
    "   PPPPP   ",
    "  PPPPPPP  ",
  ],
];
// a cow that jumps
// prettier-ignore
const COW = [
  [
    "                 y  y    ",
    "                 yWWy    ",
    "   W            PWWWWP   ",
    "  K  WWWWWWWWWWWWWKWWWW  ",
    " KK WWKKKWWWWWWKWWWWWWPP ",
    " K WWKKKKKWWWWKKKWWWWPPKP",
    " K WWWKKKWWWWWKKKWWWPPPPP",
    "   WWWWWWWWWWWWWWWW PPPP ",
    "   WWWWWWKKWWWWWWWw      ",
    "   wWWWWWKKKWWWWWww      ",
    "  WWwwwPPPwwwwwwWWW      ",
    " WWw   PP       wWWW     ",
    "KK              wwKKK    ",
  ],
];
// a goose: wings up, wings down
// prettier-ignore
const GOOSE = [
  [
    "   WWw         ",
    "    WWw        ",
    "     WWw   WW  ",
    "KWWWWWWWWWWWKOO",
    " wwWWWWwww     ",
    "    ww         ",
    "               ",
  ],
  [
    "               ",
    "               ",
    "           WW  ",
    "KWWWWWWWWWWWKOO",
    " wwWWWWwww     ",
    "   WWw         ",
    "   Kw          ",
  ],
];
// prettier-ignore
const BELL = [
  [
    "    yYy    ",
    "   YYYYy   ",
    "  YLYYYYy  ",
    "  YLYYYYy  ",
    "  YLYYYYy  ",
    "  YLYYYYy  ",
    " YYLYYYYYy ",
    " YLYYYYYYy ",
    "YYYYYYYYYYy",
    "yyyyyyyyyyy",
  ],
];
// goats climb everything, and eat everything
// prettier-ignore
const GOAT = [
  [
    "        BB         ",
    "       BB BB       ",
    "      Bb BB        ",
    "      b Bb WWW     ",
    "        bWWWWWW    ",
    "      wwwWWWKWWW   ",
    " W      wWWWWWWWPP ",
    " WW     WWWWWWWPKP ",
    "  WWWWWWWWWWWwWWw  ",
    "  WWWWBBWWWWww ww  ",
    "  WWWBBBBWWWw  w   ",
    "  WWWWBBBWWWw      ",
    "  wWWWWWWWWww      ",
    "   Wwwww wWwWw     ",
    "   Ww     WwWw     ",
    "   Ww     Ww w     ",
    "   bb     bb b     ",
  ],
  // it chews
  [
    "                   ",
    "         BB        ",
    "        BB BB      ",
    "       Bb BB       ",
    "       b Bb WWW    ",
    "         bWWWWWW   ",
    " W     wwwWWWKWWWEG",
    " WW      wWWWWWWPPG",
    "  WWWWWWWWWWWWWWKKE",
    "  WWWWBBWWWWwwWWwG ",
    "  WWWBBBBWWWw ww   ",
    "  WWWWBBBWWWw w    ",
    "  wWWWWWWWWww      ",
    "   Wwwww wWwWw     ",
    "   Ww     WwWw     ",
    "   Ww     Ww w     ",
    "   bb     bb b     ",
  ],
]; // a hen: it stands, it pecks, it looks up
// prettier-ignore
const HEN = [
  [
    "        RR  ",
    "       RWWR ",
    "W      WWKWY",
    "WW     WWWRR",
    "WWW   WWWWR ",
    " WWWWWWWWW  ",
    " WWwwwWWWW  ",
    "  WWWWWWW   ",
    "   wWWWw    ",
    "    Y Y     ",
    "    YY YY   ",
  ],
  [
    "            ",
    "W           ",
    "WW          ",
    "WWW         ",
    " WWWWWWW    ",
    " WWwwwWWWW  ",
    "  WWWWWWWWR ",
    "   wWWWwWWKR",
    "    Y Y WWWR",
    "    Y Y  YY ",
    "    YY YY   ",
  ],
  [
    "       R  Y ",
    "      RWKW  ",
    "W     RWWW  ",
    "WW     WWW  ",
    "WWW   WWWWR ",
    " WWWWWWWWW  ",
    " WWwwwWWWW  ",
    "  WWWWWWW   ",
    "   wWWWw    ",
    "    Y Y     ",
    "    YY YY   ",
  ],
];
const brown = (rows) => rows.map((row) => row.replaceAll("W", "O").replaceAll("w", "o"));

/** A bow tie, for the frog that shows somebody's score. */
export const BOW = ["TT TT", "TLTLT", "TT TT"];
/** Good grief! */
export const ALAS = ["RR", "RR", "RR", "  ", "RR"];

/* ---- what whoever leads the quiz gets on the hook in the end ---- */

// a treasure chest: shut, on its way, open
// prettier-ignore
const CHEST = [
  [
    "                                ",
    "                                ",
    "                                ",
    "                                ",
    "      yYYyyyyyyyyyyyyyYYy       ",
    "    yyBBYYBBBBBBBBBBBBYYbyy     ",
    "   yBBBBYYBBBBBBBBBBBBYYbbby    ",
    "  yBBBBBYYBBBBBBBBBBBBYYbbbby   ",
    "  YBbbbbYYbbbbbbbbbbbbYYbbbbY   ",
    "  YBBBBBYYBBBBYLYBBBBBYYbbbbY   ",
    "  YYYYYYYYYYYYYKYYYYYYYYYyyyy   ",
    "  yYYYYYYYYYYYYKYYYYYYYYYyyyy   ",
    "  YBBBBBYYBBBBYYYBBBBBYYbbbbY   ",
    "  YBbbbbYYbbbbbbbbbbbbYYbbbbY   ",
    "  YBBBBBYYBBBBBBBBBBBBYYbbbbY   ",
    "  YBBBBBYYBBBBBBBBBBBBYYbbbbY   ",
    "  YBbbbbYYbbbbbbbbbbbbYYbbbbY   ",
    "  YBBBBBYYBBBBBBBBBBBBYYbbbbY   ",
    "  yYYYYYYYYYYYYYYYYYYYYYYyyyy   ",
    "   yy                    yyy    ",
  ],
  [
    "     yyyyyyyyyyyyyyyyyyyyy      ",
    "   yyBBYYBBBBBBBBBBBBYYbbyy     ",
    "  yBBBBYYBBBBBBBBBBBBYYbbbby    ",
    "  YbbbbYYbbbbbbbbbbbbYYbbbbY    ",
    "  YKKKKKKKKKKKKKKKKKKKKKKKKY    ",
    "  YKKKKKKKKYLKKKKKLYKKKKKKKY    ",
    "  YKKKYLYKYYYYKYLYYYYKLYKKKY    ",
    "  YYKYYYYYYLYYYYYYYYYLYYYYKY    ",
    "  YYYLYYYYYYYYLYYYYYYYYYYLYY    ",
    "  YyYYYYyYYYYYYYyYYYYYYyYYYy    ",
    "  YYYYYYYYYYYYYKYYYYYYYYYyyyy   ",
    "  yYYYYYYYYYYYYKYYYYYYYYYyyyy   ",
    "  YBBBBBYYBBBBYYYBBBBBYYbbbbY   ",
    "  YBbbbbYYbbbbbbbbbbbbYYbbbbY   ",
    "  YBBBBBYYBBBBBBBBBBBBYYbbbbY   ",
    "  YBBBBBYYBBBBBBBBBBBBYYbbbbY   ",
    "  YBbbbbYYbbbbbbbbbbbbYYbbbbY   ",
    "  YBBBBBYYBBBBBBBBBBBBYYbbbbY   ",
    "  yYYYYYYYYYYYYYYYYYYYYYYyyyy   ",
    "   yy                    yyy    ",
  ],
];

// a bathtub, and somebody who was just enjoying it
// prettier-ignore
const TUB = [
  [
    "              CCCCCC              ",
    "            CCCLCCCCCC            ",
    "           CCLCCCWCCCCc           ",
    "          PPCCCCCCCCCCcPP         ",
    "         PpPPPPPPPPPPPPPpP        ",
    "           PPPPPPPPPPPPp          ",
    "           PWKPPPPPPWKPp          ",
    "           PWWPppppPWWPp          ",
    "   yY      PPPpKppKpPPPp          ",
    "  yYYy     PPPPppppPPPPp       m  ",
    " YKYY   WW  PPPPKKPPPPp  WW   mm  ",
    "OYYYy  WWWW  PPPPPPPPp WWWWW  Mm  ",
    "  YYyWWWWWWWWWWWPPPWWWWWWWWWWWMm  ",
    " WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWw ",
    " wWWWWWWWWWWWWWWWWWWWWWWWWWWWWWww ",
    "  WWLWWWWWWWWWWWWWWWWWWWWWWWWWww  ",
    "  WWLWWWWWWWWWWWWWWWWWWWWWWWWWww  ",
    "   WWLWWWWWWWWWWWWWWWWWWWWWWWww   ",
    "    WWWWWWWWWWWWWWWWWWWWWWWwww    ",
    "     wwwwwwwwwwwwwwwwwwwwwwww     ",
    "     Yy                    Yy     ",
    "    YYy                    YYy    ",
  ],
  // it looks to the other side, and its mouth is a small round O
  [
    "              CCCCCC              ",
    "            CCCLCCCCCC            ",
    "           CCLCCCWCCCCc           ",
    "          PPCCCCCCCCCCcPP         ",
    "         PpPPPPPPPPPPPPPpP        ",
    "           PPPPPPPPPPPPp          ",
    "           PKWPPPPPPKWPp          ",
    "           PWWPppppPWWPp          ",
    "   yY      PPPpKppKpPPPp          ",
    "  yYYy     PPPPppppPPPPp       m  ",
    " YKYY   WW  PPPKKKPPPPp  WW   mm  ",
    "OYYYy  WWWW  PPKKKPPPp WWWWW  Mm  ",
    "  YYyWWWWWWWWWWWPPPWWWWWWWWWWWMm  ",
    " WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWw ",
    " wWWWWWWWWWWWWWWWWWWWWWWWWWWWWWww ",
    "  WWLWWWWWWWWWWWWWWWWWWWWWWWWWww  ",
    "  WWLWWWWWWWWWWWWWWWWWWWWWWWWWww  ",
    "   WWLWWWWWWWWWWWWWWWWWWWWWWWww   ",
    "    WWWWWWWWWWWWWWWWWWWWWWWwww    ",
    "     wwwwwwwwwwwwwwwwwwwwwwww     ",
    "     Yy                    Yy     ",
    "    YYy                    YYy    ",
  ],
];

// a very small submarine; its hatch opens
// prettier-ignore
const SUB = [
  [
    "             MMM                    ",
    "            MKCm                    ",
    "            MMMm                    ",
    "              Mm                    ",
    "              Mm                    ",
    "              Mm                    ",
    "         yYYYYYYYYYy                ",
    "          RRRRRRRRr                 ",
    "          RLRRRRRrr                 ",
    "   R      RRRRRRRrr                 ",
    "  RRr   RRRRRRRRRRRRRRRr            ",
    "  RRrRRRLLLLLLLRRRRRRRRRRRr         ",
    "Mm RrRRLRRRRRRRRRRRRRRRRRRRRr       ",
    "MMmrRRRRyYYyRRRyYYyRRRyYYyRRRr      ",
    " MMrRRRRYCWYRRRYCWYRRRYCWYRRRrr     ",
    "MMmrRRRRYCCYRRRYCCYRRRYCCYRRRrr     ",
    "Mm RrRRRyYYyRRRyYYyRRRyYYyRRrr      ",
    "  RRrWWWWWWWWWWWWWWWWWWWWWWWw       ",
    "  RRr rRRRRRRRRRRRRRRRRRRRrr        ",
    "   R    rrrrrrrrrrrrrrrrr           ",
  ],
];

// a cow that dives
// prettier-ignore
const DIVER = [
  [
    "                      OO ",
    "                      OO ",
    "    Kw           wK   WW ",
    "    KKw         wKK   OO ",
    "     wWWWWWWWWWWW     OO ",
    "  PPWWWWKKKKWWWWWWPP  OO ",
    " PPPWWWKKKKKKWWWWWPPP OO ",
    "   WWWWWKKKKWWWWWWWw  OO ",
    "  cccccccccccccccccccOOo ",
    " cCCCCCCCcccCCCCCCCccOo  ",
    " cCLWWKCCc cCLWWKCCc o   ",
    " cCCWWWCCc cCCWWWCCc     ",
    "  ccccccccccccccccc      ",
    "   WWWWWWWWWWWWWWw       ",
    "    WPPPPPPPPPPPp        ",
    "   PPPPPPPPPPPPPPp       ",
    "   PPKKPPPPPPKKPPp       ",
    "   PPPPPPPPPPPPPpp       ",
    "   PPPPKKKKKKPPPPp       ",
    "    pPPPPPPPPPPpp        ",
    "     ppppppppppp         ",
    "    WWWWWWWWWWWWw        ",
  ],
  [
    "                      OO ",
    "                      OO ",
    "    Kw           wK   WW ",
    "    KKw         wKK   OO ",
    "     wWWWWWWWWWWW     OO ",
    "  PPWWWWKKKKWWWWWWPP  OO ",
    " PPPWWWKKKKKKWWWWWPPP OO ",
    "   WWWWWKKKKWWWWWWWw  OO ",
    "  cccccccccccccccccccOOo ",
    " cCCCCCCCcccCCCCCCCccOo  ",
    " cCKWWLCCc cCKWWLCCc o   ",
    " cCCWWWCCc cCCWWWCCc     ",
    "  ccccccccccccccccc      ",
    "   WWWWWWWWWWWWWWw       ",
    "    WPPPPPPPPPPPp        ",
    "   PPPPPPPPPPPPPPp       ",
    "   PPKKPPPPPPKKPPp       ",
    "   PPPPPPPPPPPPPpp       ",
    "   PPKKPPPPPPKKPPp       ",
    "    pPPKKKKKKPPpp        ",
    "     ppppppppppp         ",
    "    WWWWWWWWWWWWw        ",
  ],
];

const DRAWINGS = {
  frog: FROG,
  crown: [CROWN],
  cat: CAT,
  paw: [PAW],
  pelican: PELICAN,
  duck: DUCK,
  duckling: DUCKLING,
  bather: BATHER,
  heron: [HERON[0], HERON_DIPS],
  kingfisher: KINGFISHER,
  carper: CARPER,
  lantern: LANTERN,
  creel: CREEL,
  sign: SIGN,
  bait: BAIT,
  mole: MOLE,
  chest: CHEST,
  tub: TUB,
  sub: SUB,
  diver: DIVER,
  sheep: SHEEP,
  piglet: PIGLET,
  cow: COW,
  goose: GOOSE,
  bell: BELL,
  goat: GOAT,
  hen: HEN,
  brownhen: HEN.map(brown),
};
/** What is far away has no line around it. */
const FARAWAY = new Set(["goose"]);
const made = {};

/** How many pictures there are of somebody. */
export const framesOf = (name) => DRAWINGS[name].length;

/**
 * @param {keyof typeof DRAWINGS} name
 * @param {number} [frame]
 * @returns {HTMLCanvasElement}
 */
export function sprite(name, frame = 0) {
  const at = frame % DRAWINGS[name].length;
  const paint = () => {
    const picture = rasterise(DRAWINGS[name][at], PALETTE);
    return FARAWAY.has(name) ? picture : withOutline(picture, LINE);
  };
  return (made[name + at] ??= paint());
}
