/* ====================================================================
   LETTER TILE — a letter on a piece of gingerbread
   --------------------------------------------------------------------
   Fresh from the oven, with a dotted line of icing around it. When the word
   is right, it turns to gold.
   ==================================================================== */

import { pixelUri } from "../pixelArt.js";

// o outline, l lit edge, b dough, d edge in the shade, w icing
// prettier-ignore
const COOKIE = [
  "  ooooooooo  ",
  " olllllllllo ",
  "olwbwbwbwbwdo",
  "olbbbbbbbbbdo",
  "olwbbbbbbbwdo",
  "olbbbbbbbbbdo",
  "olwbbbbbbbwdo",
  "olbbbbbbbbbdo",
  "olwbbbbbbbwdo",
  "olbbbbbbbbbdo",
  "olwbwbwbwbwdo",
  " odddddddddo ",
  "  ooooooooo  ",
];
const ICING = ["#fff7e6", "#ffc4dc", "#c9f3d6", "#fff7e6", "#ffe49a"];
const baked = (icing) => pixelUri(COOKIE, { o: "#4f240c", l: "#e4a763", b: "#c07c3d", d: "#8f501e", w: icing });
const GOLDEN = pixelUri(COOKIE, { o: "#6b3706", l: "#fff3b8", b: "#ffcb45", d: "#cf8a16", w: "#ffffff" });

/** @param {{letter: string, n: number, place: number, solved: boolean}} props See `LetterTile` in ../kit.jsx. */
export default function LetterTile({ letter, n, place, solved }) {
  const look = "absolute inset-[3%] h-[94%] w-[94%] max-w-none [image-rendering:pixelated]";
  const settled = { transitionDelay: solved ? `${0.55 + place * 0.05}s` : "0s" };
  return (
    <>
      <img
        src={baked(ICING[(n * 3) % ICING.length])}
        alt=""
        className={`${look} drop-shadow-[0_0.05em_0_rgb(0_0_0/0.35)]`}
      />
      <img
        src={GOLDEN}
        alt=""
        className={`${look} transition-opacity duration-400 ${solved ? "opacity-100" : "opacity-0"}`}
        style={settled}
      />
      <span
        className={`absolute inset-0 flex items-center justify-center pl-[0.06em] pt-[0.05em] font-pixel text-[0.56em] leading-none transition-colors duration-400 ${
          solved ? "text-[#7a1026]" : "text-[#fffaf0] [text-shadow:0_0.125em_0_#5b2c10]"
        }`}
        style={settled}
      >
        {letter}
      </span>
    </>
  );
}
