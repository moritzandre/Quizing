/* ====================================================================
   LETTER TILE — a letter on a key of the base's console
   --------------------------------------------------------------------
   Every key has a neon light of its own. When the word is right, they all
   turn green.
   ==================================================================== */

import { pixelUri } from "../pixelArt.js";

// o outline, c its light, h/p/q the key from top to bottom, k the side of it
// prettier-ignore
const KEY = [
  "  ooooooooo  ",
  " occcccccccO ",
  "ochhhhhhhhhcO",
  "ochpppppppqcO",
  "ocpppppppppcO",
  "ocpppppppppcO",
  "ocpppppppppcO",
  "ocpppppppppcO",
  "ocppppppppqcO",
  "ocqqqqqqqqqcO",
  " occcccccccO ",
  " OkkkkkkkkkO ",
  "  OOOOOOOOO  ",
];
const NEON = ["#5ce1ff", "#9aa8ff", "#d08bff", "#ff8fdc", "#ffc766"];
const lit = (c) =>
  pixelUri(KEY, { o: "#0d0a26", O: "#0d0a26", c, h: "#4a55ad", p: "#262c6b", q: "#1b1f52", k: "#3a3f86" });
const RIGHT = pixelUri(KEY, {
  o: "#04231d",
  O: "#04231d",
  c: "#7dffb8",
  h: "#4fd8a0",
  p: "#148a68",
  q: "#0d6b52",
  k: "#0a4a3a",
});

/** @param {{letter: string, n: number, place: number, solved: boolean}} props See `LetterTile` in ../kit.jsx. */
export default function LetterTile({ letter, n, place, solved }) {
  const look = "absolute inset-[3%] h-[94%] w-[94%] max-w-none [image-rendering:pixelated]";
  const color = NEON[(n * 3) % NEON.length];
  const settled = { transitionDelay: solved ? `${0.55 + place * 0.05}s` : "0s" };
  return (
    <>
      <img
        src={lit(color)}
        alt=""
        className={look}
        style={{ filter: `drop-shadow(0 0 0.09em color-mix(in srgb, ${color} 70%, transparent))` }}
      />
      <img
        src={RIGHT}
        alt=""
        className={`${look} transition-opacity duration-400 [filter:drop-shadow(0_0_0.12em_#7dffb8)] ${solved ? "opacity-100" : "opacity-0"}`}
        style={settled}
      />
      <span
        className="absolute inset-0 flex items-center justify-center pb-[0.05em] pl-[0.06em] font-pixel text-[0.56em] leading-none text-white transition-[text-shadow] duration-400"
        style={{ ...settled, textShadow: `0 0 0.5em ${solved ? "#7dffb8" : color}, 0 0.125em 0 #0d0a26` }}
      >
        {letter}
      </span>
    </>
  );
}
