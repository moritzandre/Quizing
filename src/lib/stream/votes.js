/* ====================================================================
   WHAT A MESSAGE MEANS AS AN ANSWER
   --------------------------------------------------------------------
   Viewers don't learn commands: they type the answer the way they would
   say it. "B", "b)", "!b", "2" and the option's own words are the same
   vote; "ca. 4k" is a number, "K7" a place on the map.

   Apart from emotes, the whole message has to be the answer. That is what
   keeps ordinary chatting out of the count (measured with 8,721 messages:
   0.2 % of them would have been votes), and it is why signs are only taken
   off where people put them around an answer: "<3" is no 3, ":D" no D.

   Pure and framework-free. Who may vote, how often and when: ballot.js.
   ==================================================================== */

import { foldTyped } from "../model.js";
import { readNumber } from "../guess.js";
import { readCell } from "./mapGrid.js";

/**
 * One spelling for what looks alike: small letters, keycaps and circled digits as digits, and nothing that nobody sees.
 * (Twitch refuses the same line twice within half a minute, so some programs put such a sign behind the second one.)
 */
export const tidy = (s) =>
  String(s ?? "")
    .normalize("NFKC")
    .replace(/[\p{C}\p{Default_Ignorable_Code_Point}\u20E3\u2800]/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Without what people put around an answer: "!b", "#2", "(b)", "b)", "b!!". */
const bare = (s) => tidy(s).replace(/^[!#("'[ ]+|[)\].,!?"' ]+$/g, "");

/** How something may be written: on some keyboards "Bäume" is "Baume", on others "Baeume". */
const spellings = (words) => [words, words.normalize("NFC").replace(/[äöü]/gi, "$&e")].map(foldTyped);

/** Worked out once for every list: thousands of messages are held against the same options, or the same answers. */
function once(work) {
  const done = new WeakMap();
  return (list) => {
    if (!done.has(list)) done.set(list, work(list));
    return done.get(list);
  };
}

/* ---- one of several options ---- */

/**
 * A letter or a digit, or the same one a few times: chats write "BBBB" and "b b b", not least because Twitch refuses
 * the same line twice within half a minute. (More than six are no answer but a scream.)
 */
const LETTER_OR_DIGIT = /^(?:(?:vote|antwort|answer|option)[ :]*)?([a-z]|\d)(?: ?\1){0,5}$/;

/**
 * How else people say true and false, up and down: the first option, then the second. No single letters besides A and B,
 * which stand on the screen: "W", "F" and "L" are what a chat cheers and mourns with all evening. And no "yes" or "no",
 * which people say to each other: of 7,389 messages, those two were 40 of the 47 that would have voted by mistake.
 */
const SAYINGS = {
  truefalse: [
    ["true", "right", "correct", "wahr", "richtig", "stimmt", "✅", "✔", "☑"],
    ["false", "wrong", "falsch", "stimmt nicht", "❌", "✖", "❎"],
  ],
  higherlower: [
    ["higher", "high", "up", "more", "over", "höher", "hoeher", "hoch", "mehr", "drüber", "⬆", "↑", "🔼", "🔺"],
    [
      "lower",
      "low",
      "down",
      "less",
      "under",
      "niedriger",
      "tiefer",
      "runter",
      "weniger",
      "drunter",
      "⬇",
      "↓",
      "🔽",
      "🔻",
    ],
  ],
};

/** What the options say, and which one it is. (Very short ones have to be written as they are: "C" isn't "C#".) */
const placesOf = once((options) => {
  const places = new Map();
  options.forEach((option, place) => {
    const words = bare(option);
    for (const way of [words, ...(words.length > 2 ? spellings(option) : [])])
      if (way && !places.has(way)) places.set(way, place);
  });
  return places;
});

function readOption(text, { options = [], type }) {
  const said = bare(text);
  if (!said) return null;
  const own = placesOf(options).get(said) ?? placesOf(options).get(foldTyped(said));
  if (own != null) return own; // the option's own words come first: "3" may be what stands at place 4
  const sign = LETTER_OR_DIGIT.exec(said)?.[1];
  const place = !sign ? -1 : /\d/.test(sign) ? Number(sign) - 1 : sign.charCodeAt(0) - 97;
  if (place >= 0 && place < options.length) return place;
  const saying = SAYINGS[type]?.findIndex((words) => words.includes(said));
  return saying >= 0 ? saying : null;
}

/* ---- numbers ---- */

const THOUSANDS = [
  [/^(?:k|tsd|tausend|thousands?)$/, 1e3],
  [/^(?:mio|mill?|millions?|millionen)$/, 1e6],
  [/^(?:mrd|milliarden?|bn|billions)$/, 1e9],
  [/^billionen$/, 1e12],
];
const timesOf = (word, lang) =>
  word === "billion" ? (lang === "de" ? 1e12 : 1e9) : THOUSANDS.find(([name]) => name.test(word))?.[1];

const UNITS = new Set(
  (
    "% prozent percent € eur euro euros $ usd dollar dollars £ cent ct ° °c °f grad degrees " +
    "km m cm mm kilometer kilometers kilometre kilometres meter meters metre metres zentimeter centimeters meilen miles mi ft feet " +
    "km² m² ha hektar t tonne tonnen tons kg g mg kilo kilos kilogramm gramm grams lbs pounds l ml liter liters litre litres " +
    "km/h kmh mph m/s jahr jahre jahren years year tag tage days day std h stunden stunde hours hour min minuten minutes sek s " +
    "sekunden seconds sec mal times stück pieces leute menschen people einwohner"
  ).split(" "),
);

const ROUGHLY =
  /^(?:(?:ca|circa|approx|approximately|about|around|roughly|etwa|ungefähr|ungefaehr|rund|knapp|fast|so|vielleicht|maybe|i guess|ich sag|ich sage|tippe)\b\.?|[~≈])\s*/;
const AMOUNT =
  /^([-−–+]?(?:\d{1,3}(?:[ '’]\d{3})+(?:[.,]\d+)?|\d[\d.,]*|[.,]\d+)) ?([\p{L}%€$£°][\p{L}%€$£°/²³]*)?\.?(?: ([\p{L}%€$£°][\p{L}%€$£°/²³]*))?$/u;

/**
 * An amount as people write it: "4.000", "ca. 4k", "4,5 Mio €", "1492!".
 * @param {string} text
 * @param {{unit?: string, lang?: string}} [asked] what the question counts in ("Mio. €": then "5 Mio" is 5)
 * @returns {number|null}
 */
export function readAmount(text, { unit = "", lang = "en" } = {}) {
  let said = tidy(text).replace(/^[!# ]+|[!? ]+$/g, "");
  for (let i = 0; i < 2; i++) said = said.replace(ROUGHLY, "");
  const [, digits, ...words] = AMOUNT.exec(said) ?? [];
  const value = digits && readNumber(digits, lang);
  if (typeof value !== "number") return null;
  const behind = words.filter(Boolean);
  const own = tidy(unit).split(/[ .]+/);
  const times = timesOf(behind[0], lang);
  if (times) behind.shift();
  if (behind.some((word) => !UNITS.has(word) && !own.includes(word))) return null; // "2 beers please"
  const inUnit = own.map((word) => timesOf(word, lang)).find(Boolean) ?? 1;
  // (0.1 × 3 isn't 0.3 for a computer)
  return times ? Number(((value * times) / inUnit).toPrecision(15)) : value;
}

const readScale = (text, asked) => {
  const n = readAmount(text, { ...asked, unit: "" });
  return n != null && n >= 0 && n <= 100 ? n : null;
};

/* ---- words ---- */

const COUNTING = [
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty",
  "null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn zwanzig",
];
const IN_DIGITS = new Map(
  COUNTING.flatMap((words) => words.split(" ").flatMap((word, n) => spellings(word).map((way) => [way, String(n)]))),
);
/** (Only in front of something longer: "The Who" and "Die Hard" are nothing without it.) */
const ARTICLE = /^(?:the|an?|der|die|das|den|dem|ein(?:e[mnrs]?)?) (?=.{5})/;
/** What is left of an answer without what people add or leave out: "the Eiffel Tower", "Six". */
const core = (s) => {
  const words = tidy(s).replace(ARTICLE, "");
  return IN_DIGITS.get(foldTyped(words)) ?? words;
};

const waysToWrite = once((answers) => new Set(answers.flatMap((a) => [...spellings(a), ...spellings(core(a))])));

/**
 * Is this one of the right answers? More generous than a phone's typed answers are: at the buzzer a host hears "Eiffel
 * Tower" and lets it pass, and nobody can ask a viewer what they meant.
 * @param {string} said
 * @param {string[]} [answers] (Every list is only read once: one more answer makes a new list.)
 */
export const isRight = (said, answers = []) =>
  [said, core(said)].map(foldTyped).some((way) => way && waysToWrite(answers).has(way));

/** Answers with the same key are the same answer, however they are written. */
export const answerKey = (said) => foldTyped(core(said));

/**
 * Nobody types more than this for an answer. (A message may have 500 characters, a single one of them may stand for
 * eighteen, and some messages are written to do harm.)
 */
const TOO_LONG = 200;
/** Longer than this, and it is a conversation. */
const LONGEST = 60;
const MOST_WORDS = 8;
/** "bit.ly/x" and "followers . com" as well. (But Dr.Pepper, St.Pauli and will.i.am are answers.) */
const LINK =
  /:\/\/|www\.|\w\.\w{2,}\/|\w(?:\.| \. ?)(?:com|net|org|info|biz|tv|gg|de|ly|io|ru|xyz|me|app|link|live|site|online|shop|store|top|club|cc|co|eu)\b/;
/**
 * What the emotes are called that Twitch doesn't mark, because they come from elsewhere: the families that every chat
 * knows. Only names that are no words. Peperoni, Kekse, Pogba and Omega are answers, and so is "Clueless", a film.
 */
export const EMOTES =
  /kek(?:[wl]\w*)?|omegalul\w*|pog(?:g\w*|champ\w*|slide|u)?|monka\w*|pepe(?!ro)\w+|pepo[gt]\w*|(?:wide)?peepo\w*|widehard\w*|feels\w+man|(?:sad|mad|bed|glad|sus|okay|dead|woke|pray|shru|smo|gay|weird)ge|(?:cat|rat|dog)(?:jam|kiss)|ayaya\w*|\dhead|[ch]opium|gigachad|hyper(?:s|clap)|modcheck|nodders|nopers|icant|yep|ez(?:clap)?|lethimcook|waytoodank|pagman|pausechamp|gachi(?:bass|hyper)/;
/**
 * What a chat says all the time, and what nobody means as an answer (unless it is the answer), "WWWWW" and "AAAAAH"
 * included.
 */
const NOISE = new RegExp(
  `^(?:${EMOTES.source}|${
    /l+o+l+|l+u+l+[wz]?|lma+o+|lmfao|rofl|x+d+|clap|based|cringe|gg+|ggwp|wp|nt|nice|wow|omg|wtf|wth|bruh|true|same|yes|no|nope|ja|nein|doch|ok|okay|idk|kp|ka|keine ahnung|no idea|no clue|weiß nicht|was|what|wie|hä+|huh|hm+|a+h+|o+h+|ach so|achso|first|last|skip|next|easy|leicht|schwer|hard|[fwl]+|(\p{L})(?: ?\1){2,}|a*(?:h+[aei]+|ja+){2,}h*|\d|[^\p{L}\p{N}]+/u
      .source
  })$`,
  "u",
);
const OPENING =
  /^(?:(?:ich (?:glaube?|denke?|sage?|tippe(?: auf)?|würde sagen)|i(?:'d| would)? (?:think|guess|say)|(?:das|es|dat) (?:ist|sind|war|is)|(?:ist|is|war) (?:es|das|it|that)|it'?s|that'?s|vielleicht|maybe|probably|bestimmt|sicher|definitely|safe|antwort|answer)\b[:,]? )+/;
/**
 * People come and go all evening, and sometimes a whole channel drops in and shouts its battle cry. Twenty who say "hi"
 * at the same time are more than any answer gets.
 */
const GREETING =
  /^(?:h+i+|he+y+o?|hello+|hallo+|hallöchen|huhu+|moin(?:sen)?|servus|gr[üu]ezi|gr(?:ü|ue)(?:ß|ss) (?:dich|euch|gott)|(?:(?:liebe|viele) )?gr(?:ü|ue)(?:ß|ss)e|greetings|yo+|hola|['’]?n?['’]?abend|guten? (?:morgen|tag|abend|nacht)|good (?:morning|evening|night)|gn8?|wb|welcome|willkommen|bye+|cya|ciao|tschüss?i?|o7)(?: (?:all|alle|an|to|chat|everyone|everybody|guys|there|back|leute|zusammen|zurück|hi|moin))*(?: (?:from|aus) .+)?$|(?:^| )raid(?: |$)/;

/** ":D" is no D and ":3" no 3, whatever is asked, unless it is exactly that: "C:" may be a drive. */
const FACE = /^(?:>?[:;=<]-?(?:[a-z]|3+)|[a-z][:;=])$/;
const isFace = (text, answers) => {
  const low = tidy(text);
  return FACE.test(low) && !answers.some((answer) => tidy(answer) === low);
};

/** The text without invisible characters, in one line. */
const inOneLine = (s) =>
  String(s ?? "")
    .replace(/[\p{Cf}\p{Cc}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
const isChatter = (low) =>
  !low || /^[!/]/.test(low) || low.includes("@") || [LINK, NOISE, GREETING].some((kind) => kind.test(low));

function readWords(text, { answers = [] }, whole) {
  if (isFace(text, answers) || (whole !== text && isFace(whole, answers))) return null;
  const said = inOneLine(text);
  // whatever else it looks like: an answer may be "LOL", or the name of an emote, or ten words long
  if (isRight(said, answers)) return said;
  if (whole !== text && isRight(inOneLine(whole), answers)) return inOneLine(whole);
  const low = tidy(said).replace(/[.!?, ]+$/, "");
  if (isChatter(low)) return null;
  const opening = OPENING.exec(low)?.[0].length ?? 0;
  const answer = said.slice(opening);
  return answer.length <= LONGEST && answer.split(" ").length <= MOST_WORDS ? answer : null;
}

/**
 * How the phones are asked is how a chat is asked, too (see `phase` in useRoom.js).
 */
const READ = new Map([
  ["choice", readOption],
  ["number", readAmount],
  ["slider", readScale],
  ["map", readCell],
  ["text", readWords],
  ["buzz", readWords],
]);

/**
 * What a message means as an answer to a question.
 * @param {{text: string, words?: string}} message as `chatMessage` makes it: `words` are without emotes
 * @param {{phase: string, type?: string, options?: string[], unit?: string, answers?: string[], lang?: string}} asked
 *   `type` = the round's (true/false and higher/lower have words of their own); `answers` = everything that would be
 *   right, so that no right answer is taken for chatting
 * @returns {number|string|null} the option's number, a number, a field of the map, or the words; null = it is no answer
 */
export function readVote({ text, words = text }, asked) {
  const read = READ.get(asked.phase);
  if (!read || text.normalize("NFKC").length > TOO_LONG) return null;
  if (read === readWords) return read(words, asked, text);
  // as it is first: an option may be called like an emote
  return read(text, asked) ?? (words === text ? null : read(words, asked));
}
