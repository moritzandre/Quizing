/* ====================================================================
   READ A QUIZ: out of a file, or out of what an AI has answered
   --------------------------------------------------------------------
   A file that this app has saved goes straight through. An AI puts a
   sentence in front of its JSON, wraps it in a code block, sends the rounds
   one by one, leaves out a comma, or writes "B" or "Paris" where a number
   was asked for. All of that has a clear meaning, so it is read the way a
   person would read it.

   Where it has none, nobody guesses: an answer that is taken for the right
   one by mistake is only noticed in the middle of the game. Such a question
   is left out, and whoever has brought the quiz hears where it was. Never
   what it said, because they may want to play along.

   Pure and framework-free.
   ==================================================================== */

import { readNumber } from "./guess.js";
import { ROUND_TYPES, foldTyped, matchTyped, normalizeQuiz, roundHasContent } from "./model.js";

/* ---- the JSON in a text ---- */

/** What lies between two things. A comma says nothing that isn't clear without it, so one too many or too few is fine. */
const GAP = /(?:[\s,]|\/\/.*|\/\*[^]*?\*\/)*/y;
const WORD = /(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?)\b/iy;
const QUOTES = { '"': '"', "“": "”", "„": "“" };
/** With this behind it, a quote ends the text. Any other belongs to it: „Moin" is how AIs like to quote in German. */
const OVER = /\s*(?:$|[}\]]|[,:]\s*(?:["“„{}[\]\-\d/]|true|false|null))|[^\S\n]*\n/y;

/** What is written between two quotes, also with signs that JSON doesn't allow there. */
const written = (raw) => {
  const plain = raw
    .replace(/„([^“"]*)"/g, "„$1“")
    .replace(/\\(?:["\\/bfnrt]|u[\da-fA-F]{4})|["\\\p{Cc}]/gu, (sign) =>
      sign.length > 1 ? sign : ({ '"': '\\"', "\\": "" }[sign] ?? " "),
    );
  return JSON.parse(`"${plain}"`);
};

/**
 * One value, from the place in the text where it begins.
 * @returns {{value: *, end: number}}
 * @throws {Error & {at: number, keys: number}} where it doesn't go on, and how much of it had looked like JSON until then
 */
function valueAt(text, begin) {
  let at = begin;
  let keys = 0;
  const take = (pattern) => {
    pattern.lastIndex = at;
    const [found] = pattern.exec(text) ?? [""];
    at += found.length;
    return found;
  };
  const stop = () => {
    throw Object.assign(new Error("This isn't JSON"), { at, keys });
  };
  const quoted = () => {
    const from = at + 1;
    const close = QUOTES[text[at]];
    for (at = text.indexOf(close, from); at >= 0; at = text.indexOf(close, at)) {
      let escaped = false;
      for (let i = at - 1; text[i] === "\\"; i--) escaped = !escaped;
      OVER.lastIndex = ++at;
      if (!escaped && OVER.test(text)) return written(text.slice(from, at - 1));
    }
    // It never ends: because the text does, or because there is something behind it that doesn't belong there.
    at = text.includes("}", from) ? from : text.length;
    return stop();
  };
  const object = () => {
    const fields = [];
    for (at++, take(GAP); text[at] !== "}"; take(GAP)) {
      if (!QUOTES[text[at]]) stop();
      const name = quoted();
      take(GAP);
      if (text[at] !== ":") stop();
      at++;
      keys++;
      fields.push([name, value()]);
    }
    at++;
    return Object.fromEntries(fields);
  };
  const list = () => {
    const items = [];
    for (at++, take(GAP); text[at] !== "]"; take(GAP)) items.push(value());
    at++;
    return items;
  };
  const value = () => {
    take(GAP);
    if (text[at] === "{") return object();
    if (text[at] === "[") return list();
    if (QUOTES[text[at]]) return quoted();
    const word = take(WORD);
    return word ? JSON.parse(word.toLowerCase()) : stop();
  };
  return { value: value(), end: at };
}

/** Everything in a text that is JSON, or what is wrong with it. */
function jsonIn(text) {
  try {
    return { found: [JSON.parse(text)] };
  } catch {
    // then there is something around it, or a small mistake in it
  }
  const found = [];
  const opening = /[{[]/g;
  for (let next = opening.exec(text); next; next = opening.exec(text)) {
    try {
      const { value, end } = valueAt(text, next.index);
      found.push(value);
      opening.lastIndex = end;
    } catch ({ at = next.index, keys = 1 }) {
      // (a remark in brackets is none, but with a name in it, it was meant to be)
      if (!keys) continue;
      const isCut = /^\s*\w*\s*(?:```|$)/.test(text.slice(at));
      return { found: [], wrong: isCut ? { why: "cut" } : { why: "broken", n: text.slice(0, at).split("\n").length } };
    }
  }
  return { found };
}

/* ---- the quiz in the JSON ---- */

/** The rounds of a quiz, of a file with one in it, of a list, or just this one. */
const roundsIn = (piece) => {
  if (Array.isArray(piece)) return piece.flatMap(roundsIn);
  if (Array.isArray(piece?.rounds)) return piece.rounds;
  if (piece?.quiz) return roundsIn(piece.quiz);
  return typeof piece?.type === "string" ? [piece] : [];
};

/** A name without anything that people write differently: "True/False", "correct_answer". */
const bare = (name) =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z]/g, "");

const KINDS = new Map([
  ...ROUND_TYPES.map((type) => [type, type]),
  ["multiplechoice", "choice"],
  ["trueorfalse", "truefalse"],
  ["higherorlower", "higherlower"],
]);

/** The first of these fields that says something. */
const said = (question, names) => {
  const fields = Object.entries(question).filter(([, value]) => value != null && value !== "");
  return names.map((name) => fields.find(([own]) => bare(own) === name)?.[1]).find((value) => value !== undefined);
};
const QUESTION = ["q", "question", "statement"];
const NOTE = ["note", "explanation", "fact"];
const SOLUTION = ["correct", "answer", "a", "correctanswer", "correctindex", "correctoption", "solution"];

/** "B) Paris": the app has signs of its own for the options. */
const LETTERED = /^\(?([a-f])[).:]\s*/i;
const LETTERS = "abcdef";

/** Which of the options is right: by its number, its text or its letter. */
function option(right, { options }, { from }) {
  if (!Array.isArray(options) || !options.every((one) => typeof one === "string" || Number.isFinite(one))) return null;
  const isLettered = options.every((one, i) => LETTERED.exec(one)?.[1].toLowerCase() === LETTERS[i]);
  const own = options.slice(0, LETTERS.length).map((one) => (isLettered ? one.replace(LETTERED, "") : String(one)));
  if (own.filter((one) => one.trim()).length < 2) return null;
  const word = String(right).trim();
  const same = (text) => own.findIndex((one) => matchTyped(text, one));
  const letter = /^\(?([a-f])\)?[.:]?$/i.exec(word)?.[1].toLowerCase();
  const correct = [
    typeof right === "number" ? right - from : -1,
    same(word),
    same(word.replace(LETTERED, "")),
    letter ? LETTERS.indexOf(letter) : -1,
    /^\d$/.test(word) ? +word - from : -1,
  ].find((i) => i in own);
  return correct === undefined ? null : { options: own, correct };
}

/** Which of two it is: 0 or 1, or a word for it. */
const either =
  (...words) =>
  (right) => {
    const word = foldTyped(String(right));
    const correct = words.findIndex((known, i) => word === String(i) || known.split(" ").includes(word));
    return correct < 0 ? null : { correct };
  };

const numberIn = (right, unit, lang) => {
  if (typeof right === "number") return right;
  const word = String(right).trim();
  return readNumber(unit && word.endsWith(unit) ? word.slice(0, -unit.length) : word, lang);
};

/**
 * Where a question says what is right, and the fields it needs for it: null if nobody could tell. (Those with pictures
 * and clips, and the big formats, have more to them than an answer. They have to come as they were asked for.)
 */
const RIGHT = {
  choice: ["correct", option],
  truefalse: ["correct", either("true wahr richtig stimmt yes ja", "false falsch stimmtnicht no nein")],
  higherlower: [
    "correct",
    either("higher more over above mehr hoher uber", "lower less fewer under below weniger niedriger tiefer unter"),
  ],
  number: [
    "answer",
    (right, { unit }, { lang }) => {
      const answer = numberIn(right, unit, lang);
      return answer === null ? null : { answer };
    },
  ],
  spectrum: [
    "target",
    (right, _, { lang }) => {
      const target = numberIn(right, "%", lang);
      return target === null || target < 0 || target > 100 ? null : { target };
    },
  ],
  typeit: [
    "answer",
    (answer, { accept }) => ({
      answer,
      accept: typeof accept === "string" ? accept.split(/[,;]/).map((one) => one.trim()) : accept,
    }),
  ],
};

/** A question the way the app wants it, or null. */
function question(type, raw, how) {
  if (!raw || typeof raw !== "object") return null;
  const q = said(raw, QUESTION);
  const [field, read] = RIGHT[type];
  const right = said(raw, [field, ...SOLUTION]);
  const solved = right === undefined ? null : read(right, raw, how);
  return solved && (q || raw.letters) ? { ...raw, q, note: said(raw, NOTE), ...solved } : null;
}

/** Some count the options from 1. One that is just too far says so for all of them, as long as none is 0. */
function startOf(rounds) {
  const all = rounds
    .filter((round) => KINDS.get(bare(round?.type)) === "choice" && Array.isArray(round.questions))
    .flatMap(({ questions }) => questions.filter(Boolean))
    .map((one) => [said(one, SOLUTION), one.options?.length])
    .filter(([right]) => Number.isInteger(right));
  return all.some(([right, many]) => right === many) && !all.some(([right]) => right === 0) ? 1 : 0;
}

/**
 * @param {string} text of a file, or whatever an AI has answered
 * @param {string} [lang] of the page: it says how numbers are written that come as a text ("8.849 m")
 * @returns {{quiz: ?object, wrong: ?{why: "none"|"cut"|"broken", n?: number}, missing: {round: number,
 *   questions?: number[]}[]}} a valid quiz, or what is wrong: there is none in it, it stops in the middle, or there is a
 *   mistake in line `n`. `missing` = what couldn't be read, as numbers from 1: a whole round, or some of its questions
 */
export function readQuiz(text, lang = "en") {
  const { found, wrong = { why: "none" } } = jsonIn(text);
  const none = { quiz: null, wrong, missing: [] };
  const mine = found.find((one) => one?.app === "quiz-night");
  if (mine) {
    const quiz = normalizeQuiz(mine.quiz);
    return quiz?.rounds.length ? { quiz, wrong: null, missing: [] } : none;
  }

  const raw = found.flatMap(roundsIn);
  const how = { lang, from: startOf(raw) };
  const missing = [];
  const rounds = raw.flatMap((round, r) => {
    const type = KINDS.get(bare(round?.type));
    const lost = [];
    const questions =
      RIGHT[type] && Array.isArray(round.questions)
        ? round.questions.flatMap((one, i) => question(type, one, how) ?? (lost.push(i + 1), []))
        : round?.questions;
    const [one] = normalizeQuiz({ rounds: [{ ...round, type, questions }] }).rounds;
    const isThere = !!one && roundHasContent(one);
    if (!isThere) missing.push({ round: r + 1 });
    else if (lost.length) missing.push({ round: r + 1, questions: lost });
    return isThere ? [one] : [];
  });
  if (!rounds.length) return none;
  const whole = found.map((one) => one?.quiz ?? one).find((one) => Array.isArray(one?.rounds) && one.title);
  return { quiz: normalizeQuiz({ title: whole?.title ?? rounds[0].title, rounds }), wrong: null, missing };
}

/**
 * What is wrong with it, or missing in it, in words. (Only where: see above.)
 * @param {ReturnType<typeof readQuiz>} read
 * @param {(key: string, vars?: object) => string} t
 * @param {string} lang
 * @returns {string} "" = everything is there
 */
export function newsOf({ wrong, missing }, t, lang) {
  if (wrong) return t(`import.${wrong.why}`, { n: wrong.n });
  if (!missing.length) return "";
  const list = new Intl.ListFormat(lang);
  const places = missing.map(({ round, questions }) =>
    t(`import.missing.${questions ? (questions.length > 1 ? "questions" : "question") : "round"}`, {
      r: round,
      q: list.format((questions ?? []).map(String)),
    }),
  );
  return t("import.missing", { where: list.format(places) });
}
