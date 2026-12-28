/**
 * Bakes src/data/unwantedWords.js, the words that the name filter of a show looks for (see src/lib/stream/names.js).
 *
 *   node scripts/unwanted-words.mjs <profane-words.js> <de.txt> <en.txt>
 *
 * - profane-words.js: dist/data/profane-words.js of the npm package @2toad/profanity (MIT)
 * - de.txt, en.txt: the files `de` and `en` of the List of Dirty, Naughty, Obscene and Otherwise Bad Words
 *   (github.com/LDNOOBW, CC BY 4.0)
 *
 * Those lists are made for whole words in a text. Names are something else: on Twitch nothing separates one word from
 * the next. So this adds the worst ones, which count in the middle of a name as well (they are chosen so that they don't
 * occur in ordinary ones), and leaves out what is a harmless word or somebody's name.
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

/** Encoded as well: words that both lists lack, … */
const MORE =
  "aGVpbCBra2sga3lzIG5hemlzIGFtayBpbnplc3Qga3Vyd2EgY3lrYSBibHlhdCBwdXRhIHB1dGFpbiBjb25uYXJkIHNhbG9wZSBlbmN1bGUgc2" +
  "lrdGltIHNob3RhY29uIGxvbGljb24gcGVkbyBwZWRvcyBwYWVkbyBzY2hlaXNlIGZ1Y2MgZnVlY2s=";
/** … and those that count wherever they stand. */
const ANYWHERE =
  "bmlnZ2VyIG5pZ2dhIG5pZ2xldCBmYWdnb3QgZnVjayBwaHVjayBmdmNrIGN1bnQgd2hvcmUgcmFwaXN0IHBlZG9waGlsIHBhZWRvcGhpbCBwZW" +
  "RvZmlsIHBhZWRvZmlsIGNoaWxkcG9ybiBraW5kZXJwb3JuIHZlcmdld2FsdGlnIGtpbmRlcmZpY2tlciBraW5kZXJzY2hhZW5kZXIgdGllcmZp" +
  "Y2tlciBtdXR0ZXJmaWNrZXIgZmlja2RpY2ggZm90emUgbWlzc2dlYnVydCBodXJlbnNvaG4gaHVyZW5raW5kIGh1cmVudG9jaHRlciBzY2h3dW" +
  "NodGVsIHNwYXN0IGthbmFrZSBqdWRlbnNhdSBqdWRlbnNjaHdlaW4ganVkZW52ZXJnYXMgc2NoZWlzc2p1ZGUgc2F1anVkZSBkcmVja3NqdWRl" +
  "IHVudGVybWVuc2NoIGhpdGxlciBzaWVnaGVpbCBoYWtlbmtyZXV6IHN3YXN0aWthIGF1c2Nod2l0eiBob2xvY2F1c3QgaG9sb2hvYXggaGltbW" +
  "xlciBnb2ViYmVscyB6eWtsb25iIGdhc2thbW1lciBnYXN0aGVqZXcgZ2FzamV3IGtpbGx0aGVqZXcga2lsbGpldyBkZWFkamV3IHdoaXRlcG93" +
  "ZXIgd2hpdGVwcmlkZSBuZW9uYXppIGt1a2x1eGtsYW4gbWVpbmthbXBmIHdhZmZlbnNzIG5zZGFwIGRlcmZ1ZWhyZXIga2lrZXMgZGllaHVyZS" +
  "BraWxseW91cnNlbGYga2lsbHVyc2VsZiBicmluZ2RpY2h1bSBvcm9zcHUgc2lrdGlyIGFtaW5ha295IHBlemV2ZW5rIGhpam9kZXB1dGEgdmFm" +
  "ZmFuY3VsbyBjaGluZ2Nob25nIHN1Y2tteWRpY2sg0L/QuNC00L7RgCDQv9C40LTQsNGA0LDRgSDQvdC40LPQs9C10YAg0LHQu9GP0LTRjA==";
const unpacked = (packed) => Buffer.from(packed, "base64").toString("utf8").split(" ").map(plain);

/** In those lists, but nothing that has to be kept off a screen: names, animals, food, and what is only a little rude. */
const LEFT_OUT =
  `ausleger baelle barenaked birdlock blasen bloody bonze buhn butt cok cox damn dink dinks doedel domination dord
  dvda ecchi eier esel eunuch fanny fanyy feck fehler flange flansch fratze geil geschlecht glocke guro hahnmacher
  hardcore hoar hoare hor huendchen huhn hunde idiot ische kimme knaufende knochen knopfkopf knueppel kock kokos kuemmel
  kugelbeutel kum kummer luemmel lust lustig metzger mist moepse mufti nuesse octopussy pawn pfoten phantasievoll playboy
  popel quim reudig rosette samen schabracke scherben schiesser schlitten schnackeln schrauben schwachsinn shank shota
  skeet snatch snowballing spac splitter stiche twink twinkie verdammt verzoegert vollpfosten wahnsinn wang willies willy
  ziegen`.split(/\s+/);

/** Harmless words that have a bad one in them, or look like one. */
const HARMLESS =
  `assess bonner fagott fagotte fagottist fagottistin fuchsschwanz loewenschwanz pferdeschwanz rattenschwanz
  nute rauschwitz schwanzer schwanzwedel scunthorpe spasst therapist whitier whittier`.split(/\s+/);

const sorted = (list) => [...new Set(list)].sort();
const words = sorted(
  [...profaneWords.get("de"), ...profaneWords.get("en"), ...lines(german), ...lines(english)]
    .map(plain)
    .filter((w) => !/\s/.test(w) && w.length > 2 && !LEFT_OUT.includes(w))
    .concat(unpacked(MORE)),
);
const pack = (list) =>
  Buffer.from(list.join("\n"), "utf8")
    .toString("base64")
    .match(/.{1,110}/g)
    .map((line) => `  "${line}"`)
    .join(" +\n");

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
const WORDS =
${pack(words)};
const ANYWHERE =
${pack(sorted(unpacked(ANYWHERE)))};

const unpacked = (packed) =>
  new TextDecoder().decode(Uint8Array.from(atob(packed), (c) => c.charCodeAt(0))).split("\\n");

/** Words that a name is not to be, nor to have as one of its parts. @returns {string[]} */
export const unwantedWords = () => unpacked(WORDS);

/** The worst ones: they count in the middle of a name as well, or in pieces. @returns {string[]} */
export const wordsAnywhere = () => unpacked(ANYWHERE);

/** Words of their own that look as if they were one of these. */
export const HARMLESS = [
${HARMLESS.map((word) => `  "${word}",`).join("\n")}
];
`,
);
console.log(`${words.length} words, and ${unpacked(ANYWHERE).length} that count anywhere`);
