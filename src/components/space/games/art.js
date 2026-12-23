/* ====================================================================
   ARCADE ARTWORK — vehicles and creatures of the space minigames
   --------------------------------------------------------------------
   Framework-free data. The letters are those of COSMIC (../art.js),
   plus T, t and L for a player's colour, its shade and its light, and A
   and a for the colour of an invader and its light.
   ==================================================================== */

/** A racing rocket, flying to the right. Its pilot sits in the middle, sticking out a little. */
export const RACER = [
  "  TTTT                            ",
  "  TTTTT                           ",
  "   LTTTTWWWWWWWWWWWWWWWW          ",
  " MMtTTTWWWWWWWWWWWWWWWWWWLT       ",
  "MMMWWWWWWWWWWWWWWWWWWWWWWLTTT     ",
  "KKMWWWWWWWWWWWWWWWWWWWWWWLTTTTT   ",
  "KKMTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT ",
  "KKMwwwwwwwwwwwwwwwwwwwwwwtttttt   ",
  "mmmwwwwwwwwwwwwwwwwwwwwwwtttt     ",
  " mmtTTTwwwwwwwwwwwwwwwwwwtt       ",
  "   tttttmmmmmmmmmmmmmmmm          ",
  "  ttttt                           ",
  "  tttt                            ",
];

/** What a player's face sits on: a tank, … */
export const TANK = [
  "    MMMMMMMMMMMMM    ",
  "  MWWWWWWWWWWWWWWWM  ",
  " MWTTTTTTTTTTTTTTTwM ",
  "MWwwwwwwwwwwwwwwwwwwM",
  "mKKmKKmKKmKKmKKmKKmKm",
  " mmmmmmmmmmmmmmmmmmm ",
];

/** … a flying saucer (its lamps are drawn by the game), … */
export const SAUCER = [
  "     MMMMMMMMMMMMMMM     ",
  "  MWWWWWWWWWWWWWWWWWWWM  ",
  " MWTTTTTTTTTTTTTTTTTTTwM ",
  "MWWwwwwwwwwwwwwwwwwwwwwwM",
  " mmMMMMMMMMMMMMMMMMMMMmm ",
  "    mmmmmmmmmmmmmmmmm    ",
  "        mKKKKKKKm        ",
];

/** … or a flying crane. */
export const CRANE = [
  "MMMMMMMMMMMMMMMMMMMMM",
  "WTTTTTTTTTTTTTTTTTTTw",
  "mwwwwwwwwwwwwwwwwwwwm",
  " mKKm           mKKm ",
];

/** Three kinds of invaders, each in two steps of their march. */
export const FLEET = [
  [
    [
      "   AAAAA   ",
      "  AaaAAAA  ",
      " AAAAAAAAA ",
      " AKKAAAKKA ",
      " AKWAAAKWA ",
      " AAAAAAAAA ",
      " A  A A  A ",
      "A  A   A  A",
    ],
    [
      "   AAAAA   ",
      "  AaaAAAA  ",
      " AAAAAAAAA ",
      " AKKAAAKKA ",
      " AKWAAAKWA ",
      " AAAAAAAAA ",
      "  A A A A  ",
      "  A  A  A  ",
    ],
  ],
  [
    [
      " A       A ",
      "  A     A  ",
      "  AAAAAAA  ",
      " AaWWWWWAA ",
      " AWWKKWWWA ",
      " AAWWWWWAA ",
      "  AAAAAAA  ",
      " AA     AA ",
    ],
    [
      "A         A",
      " AA     AA ",
      "  AAAAAAA  ",
      " AaWWWWWAA ",
      " AWWWKKWWA ",
      " AAWWWWWAA ",
      "  AAAAAAA  ",
      "  AA   AA  ",
    ],
  ],
  [
    [
      "A  AAAAA  A",
      "A AaaAAAA A",
      "AAAAAAAAAAA",
      " AAKKAKKAA ",
      "  AAAAAAA  ",
      " AA KKK AA ",
      "A   A A   A",
      "    A A    ",
    ],
    [
      "   AAAAA   ",
      "  AaaAAAA  ",
      " AAAAAAAAA ",
      "AAAKKAKKAAA",
      "A AAAAAAA A",
      "A A KKK A A",
      "   A   A   ",
      "  A     A  ",
    ],
  ],
];
/** One colour per row of the fleet. */
export const FLEET_COLORS = ["#5dff9b", "#ff7ad9", "#6fe9ff", "#ffb04d", "#c99bff"];
