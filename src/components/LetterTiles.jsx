/* ====================================================================
   LETTER TILES — a word puzzle that solves itself (host + TV)
   --------------------------------------------------------------------
   The letters lie there as the quiz gives them, and now and then a shiver
   runs through them. Once the answer is out, every tile hops to where it
   belongs. What a tile looks like is up to the edition (`LetterTile` in
   its kit). Everything is measured in tiles: 1em is one of them.
   ==================================================================== */

import { letterTiles } from "../lib/model.js";
import { LetterTile } from "./kit.jsx";

const GAP = 0.55; // between two words
const LINE = 1.12; // from one line to the next

/** Where every tile lies, from the middle of the first line: whole words, in lines of at most `per` tiles. */
function layOut(words, per) {
  const lines = [];
  for (const word of words) {
    const line = lines.at(-1);
    if (line && line.wide + GAP + word.length <= per) {
      line.words.push(word);
      line.wide += GAP + word.length;
    } else lines.push({ words: [word], wide: word.length });
  }
  const spots = [];
  let n = 0;
  lines.forEach((line, i) => {
    let x = -line.wide / 2;
    for (const word of line.words) {
      for (const tile of word) spots[tile] = { x: x++, y: i * LINE, n: n++ };
      x += GAP;
    }
  });
  return { spots, wide: Math.max(1, ...lines.map((line) => line.wide)), high: lines.length * LINE };
}

/**
 * @param {object} props
 * @param {string} props.letters What the puzzle is made of.
 * @param {string|null} [props.answer] Once it may be seen.
 * @param {boolean} [props.compact] For the small mirror on the host's phone, and the builder.
 * @param {string} [props.className]
 */
export default function LetterTiles({ letters, answer = null, compact = false, className = "" }) {
  const { tiles, words, solved } = letterTiles(letters, answer);
  const { spots, wide, high } = layOut(words, compact ? 10 : 18);
  return (
    <div
      className={`w-full [container-type:inline-size] ${className}`}
      role="img"
      aria-label={words.map((word) => word.map((i) => tiles[i]).join("")).join(" ")}
    >
      <div
        className={`relative mx-auto ${compact ? "[--tile:2.1rem]" : "[--tile:min(3.75rem,8.5vh)] [.qn-present_&]:[--tile:min(9.6vh,6vw)]"}`}
        style={{ fontSize: `min(var(--tile), ${100 / wide}cqw)`, height: `${high}em` }}
      >
        {tiles.map((letter, i) => {
          const { x, y, n } = spots[i];
          return (
            <span
              key={i}
              className="absolute left-1/2 top-0 size-[1em] transition-[translate] duration-900 ease-glide motion-reduce:transition-none"
              style={{ translate: `${x}em ${y}em`, transitionDelay: `${n * 0.05}s` }}
            >
              <span className="qn-drop block size-full" style={{ "--i": i, "--after": "0.2s" }}>
                <span
                  className={`relative block size-full ${solved ? "qn-settle" : "qn-jumble"}`}
                  style={{ "--i": n }}
                  aria-hidden
                >
                  <LetterTile letter={letter} n={i} solved={solved} delay={0.55 + n * 0.05} />
                </span>
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
