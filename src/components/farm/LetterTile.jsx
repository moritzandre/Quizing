/* ====================================================================
   LETTER TILE — a letter on a packet of seeds
   --------------------------------------------------------------------
   Printed on paper, with a crimped edge in the colour of what is in it. When
   the word is right, the packet turns over, and everything has come up: grass
   on the other side, and a flower that pops out at a corner.
   ==================================================================== */

import { pixelUri } from "../pixelArt.js";
import { LEAF, PARCHMENT, SOIL, WOOD } from "./palette.js";
import { ladder } from "./tones.js";

const SIZE = 13; // art pixels
const LETTER = 8 / (SIZE / 0.94); // em; so big that a pixel of the letter is as big as one of the tile

const CROPS = ["#d3553a", "#ec8a2b", "#5aa53e", "#8a55a8", "#e6b52e", "#4a88bd"];

/** The packet of tile `n`: its colour, its crimped edge, and the grain of its paper. */
function packet(n) {
  const [light, , base, shade, , line] = ladder(CROPS[(n * 5 + 2) % CROPS.length]);
  const rows = Array.from({ length: SIZE }, (_, y) =>
    Array.from({ length: SIZE }, (_, x) => {
      const edge = x === 0 || x === SIZE - 1;
      if (y === 0) return edge ? " " : (x + n) % 2 ? "l" : "z";
      if (y === SIZE - 1) return edge ? " " : "o";
      if (edge) return y < 3 ? "z" : "o";
      if (y === 1) return x === 1 ? "l" : x > 9 ? "d" : "c";
      if (y === 2) return "d";
      if (y === SIZE - 2 || x === SIZE - 2) return "q";
      if (y === 3) return "s";
      if (x === 1) return "w";
      return (x * 7 + y * 5 + n * 3) % 23 === 0 ? "s" : "p";
    }).join(""),
  );
  return pixelUri(rows, {
    o: WOOD[4],
    z: line,
    l: light,
    c: base,
    d: shade,
    w: PARCHMENT[0],
    p: PARCHMENT[1],
    s: PARCHMENT[2],
    q: PARCHMENT[3],
  });
}
const PACKETS = Array.from({ length: 12 }, (_, n) => packet(n));

// What has come up: b blades, g grass, s the soil it stands in. It is dark and quiet (d) behind the letter.
// prettier-ignore
const MEADOW = pixelUri(
  [
    "   b    b    ",
    "obobbobobbobo",
    "obbgbbgbbgbbo",
    "obggdgggdggdo",
    "obgdddddddgdo",
    "obgdddddddgdo",
    "obgdddddddgdo",
    "obgdddddddgdo",
    "obgdddddddgdo",
    "oggdddddddgdo",
    "ogdgddgddsddo",
    "osSsSSsSsSSso",
    " ooooooooooo ",
  ],
  { o: LEAF[4], b: LEAF[1], g: LEAF[2], d: LEAF[3], s: SOIL[1], S: SOIL[2] },
);

// prettier-ignore
const FLOWER = [
  "  ooo  ",
  " owwwo ",
  "owwYwwo",
  "owYYyvo",
  "owwyvvo",
  " ovvvo ",
  "  ooo  ",
];
const FLOWERS = [
  { w: "#fffaf0", v: "#d6cfe4" },
  { w: "#fffaf0", v: "#d6cfe4" },
  { w: "#ffb8cf", v: "#e67fa4" },
  { w: "#fffaf0", v: "#d6cfe4" },
  { w: "#ffe27a", v: "#eeb02f" },
].map((petals) => pixelUri(FLOWER, { o: LEAF[4], Y: "#ffd23f", y: "#e08c1a", ...petals }));

/** @param {{letter: string, n: number, solved: boolean, delay?: number}} props See `LetterTile` in ../kit.jsx. */
export default function LetterTile({ letter, n, solved, delay = 0 }) {
  const picture = "absolute inset-0 h-full w-full max-w-none [image-rendering:pixelated]";
  const text = "absolute inset-0 flex items-center justify-center pl-[0.125em] font-pixel leading-none";
  // it turns like a card that is seen from the front: first this side gets narrow, then the other one gets wide
  const side = "absolute left-[3%] size-[94%] motion-reduce:transition-none!";
  const turn = (shown) => ({
    scale: shown ? "1 1" : "0 1",
    transition: shown
      ? `scale 0.4s ${(solved ? delay : 0) + 0.14}s var(--ease-spring)`
      : `scale 0.14s ${solved ? delay : 0}s ease-in`,
  });
  const laid = { top: `${[3, 5.5, 0.5, 4][n % 4]}%` }; // by hand, so not quite in line
  return (
    <>
      <span className={`${side} drop-shadow-[0_0.05em_0_rgb(0_0_0/0.3)]`} style={{ ...turn(!solved), ...laid }}>
        <img src={PACKETS[n % PACKETS.length]} alt="" className={picture} />
        <span className={`${text} pt-[0.375em] text-[#2b180e]`} style={{ fontSize: `${LETTER}em` }}>
          {letter}
        </span>
      </span>
      <span className={`${side} top-[3%] drop-shadow-[0_0.05em_0_rgb(0_0_0/0.3)]`} style={turn(solved)}>
        <img src={MEADOW} alt="" className={picture} />
        <span
          className={`${text} pt-[0.125em] text-[#fffaf0] [text-shadow:0.125em_0_0_#1e5128,-0.125em_0_0_#1e5128,0_-0.125em_0_#1e5128,0_0.125em_0_#1e5128,0.125em_0.125em_0_#1e5128,-0.125em_0.125em_0_#1e5128]`}
          style={{ fontSize: `${LETTER}em` }}
        >
          {letter}
        </span>
      </span>
      <img
        src={FLOWERS[n % FLOWERS.length]}
        alt=""
        className={`absolute -top-[0.27em] w-[0.506em] max-w-none [image-rendering:pixelated] motion-reduce:transition-none! ${
          n % 2 ? "left-[0.02em]" : "right-[0.02em]"
        }`}
        style={{
          scale: solved ? "1" : "0",
          rotate: solved ? "0deg" : "-140deg",
          transition: solved ? `all 0.5s ${delay + 0.38}s var(--ease-spring)` : "none",
        }}
      />
    </>
  );
}
