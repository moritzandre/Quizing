/**
 * Bakes src/data/unwantedWords.js, the words that the name filter of a show looks for (see src/lib/stream/names.js).
 *
 *   node scripts/unwanted-words.mjs <profane-words.js> <de.txt> <en.txt>
 *
 * - profane-words.js: dist/data/profane-words.js of the npm package @2toad/profanity (MIT)
 * - de.txt, en.txt: the files `de` and `en` of the List of Dirty, Naughty, Obscene and Otherwise Bad Words
 *   (github.com/LDNOOBW, CC BY 4.0)
 *
 * The result is encoded, so that nobody stumbles over these words in the source. Same input, same output.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { plain } from "../src/lib/stream/names.js";

const [profanity, german, english] = process.argv.slice(2);
if (!profanity || !german || !english) {
  console.error("usage: node scripts/unwanted-words.mjs <profane-words.js> <de.txt> <en.txt>");
  process.exit(1);
}

const { profaneWords } = createRequire(import.meta.url)(path.resolve(profanity));
const lines = (file) =>
  fs
    .readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

const words = [...profaneWords.get("de"), ...profaneWords.get("en"), ...lines(german), ...lines(english)]
  .map(plain)
  .filter((w) => !/\s/.test(w) && w.length > 2);
const list = [...new Set(words)].sort().join("\n");
const packed = Buffer.from(list, "utf8")
  .toString("base64")
  .match(/.{1,110}/g);

const out = new URL("../src/data/unwantedWords.js", import.meta.url);
fs.writeFileSync(
  out,
  `/**
 * The words that no name in a show may contain. Baked by scripts/unwanted-words.mjs, don't edit by hand.
 * Encoded on purpose: nobody should stumble over them here.
 *
 * Sources: @2toad/profanity (MIT, Copyright (c) 2Toad) and the List of Dirty, Naughty, Obscene and Otherwise Bad Words
 * (github.com/LDNOOBW, CC BY 4.0), both joined and written without accents.
 */
const PACKED =
${packed.map((line) => `  "${line}"`).join(" +\n")};

/** @returns {string[]} */
export const unwantedWords = () =>
  new TextDecoder().decode(Uint8Array.from(atob(PACKED), (c) => c.charCodeAt(0))).split("\\n");
`,
);
console.log(`${new Set(words).size} words, ${Math.round(packed.join("").length / 1024)} kB`);
