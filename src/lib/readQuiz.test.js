import { describe, expect, it } from "vitest";
import { NFL_QUIZ } from "../data/nflQuiz.js";
import { SAMPLE } from "../data/sampleQuiz.js";
import { XMAS_QUIZZES } from "../data/xmasQuiz.js";
import { translate } from "../i18n/strings.js";
import { makeQuestion, normalizeQuiz } from "./model.js";
import { newsOf, readQuiz } from "./readQuiz.js";

/** What everybody can see of it: the numbers that every import gives out anew don't count. */
const plain = (quiz) => JSON.parse(JSON.stringify(quiz, (key, value) => (key === "id" ? undefined : value)));

/** The same quiz, the way three assistants would send it. */
const ANSWERS = {
  "in a code block, with a friendly word after it": `\`\`\`json
{
  "title": "Retro-Abend",
  "rounds": [
    { "type": "choice", "title": "Wer kennt sie?", "timer": 25, "questions": [
      { "q": "Wie heißt der Igel von Sega?", "options": ["Tails", "Sonic", "Knuckles", "Eggman"], "correct": "Sonic", "points": 10, "note": "Er ist blau, damit er zum Logo passt." },
      { "q": "Was heißt „GG“ am Ende einer Runde?", "options": ["Good game", "Great goal", "Get going", "Game gone"], "correct": "Good game", "points": 10, "note": "Gern auch „ez“, aber das ist nicht nett." }
    ] },
    { "type": "truefalse", "title": "Stimmt das?", "timer": 20, "questions": [
      { "q": "In Tetris gibt es sieben verschiedene Steine.", "correct": "wahr", "points": 10, "note": "Jeder aus vier Kästchen." },
      { "q": "Der Game Boy von 1989 hatte einen Farbbildschirm.", "correct": "falsch", "points": 10, "note": "Den gab es erst 1998." }
    ] },
    { "type": "number", "title": "Zahlen", "timer": 25, "questions": [
      { "q": "Wie viele Pokémon gab es am Anfang?", "answer": 151, "unit": "Pokémon", "points": 10, "note": "Mew hat fast niemand bekommen." }
    ] },
    { "type": "higherlower", "title": "Mehr oder weniger", "timer": 20, "questions": [
      { "q": "Wog der erste Game Boy mehr oder weniger als 500 Gramm?", "correct": "weniger", "points": 10, "note": "Etwa 300 Gramm, mit Batterien." }
    ] },
    { "type": "spectrum", "title": "Prozente", "timer": 25, "questions": [
      { "q": "Wie viel Prozent der Felder eines Schachbretts sind dunkel?", "left": "0 %", "right": "100 %", "target": 50, "band": 7, "points": 10, "note": "Genau die Hälfte." }
    ] },
    { "type": "typeit", "title": "Finale", "timer": 40, "questions": [
      { "q": "Wie heißt der grüne Dino aus Super Mario World?", "answer": "Yoshi", "accept": ["Joshi", "Yoschi"], "points": 20, "note": "Er frisst fast alles." }
    ] }
  ]
}
\`\`\`

Viel Spaß im Stream! Soll ich noch eine Bonusrunde schreiben?`,

  // no code block, quotes that end too early („GG"), a remark, one comma too many and one too few, and its own idea of
  // names and types
  "after a sentence, with small mistakes": `Klar! Hier ist dein Quiz [7 Runden waren mir zu viel, es sind 6]:

{
  "title": "Retro-Abend",
  "rounds": [
    { "type": "Multiple Choice", "title": "Wer kennt sie?", "timer": "25", "questions": [
      { "q": "Wie heißt der Igel von Sega?", "options": ["Tails", "Sonic", "Knuckles", "Eggman"], "correct": 1, "points": 10, "note": "Er ist blau, damit er zum Logo passt.", },
      { "q": "Was heißt „GG" am Ende einer Runde?", "options": ["Good game", "Great goal", "Get going", "Game gone"], "correct": 0, "points": 10, "note": "Gern auch „ez", aber das ist nicht nett." },
    ] },
    // die Klassiker
    { "type": "True/False", "title": "Stimmt das?", "timer": 20, "questions": [
      { "q": "In Tetris gibt es sieben verschiedene Steine.", "correct": true, "points": 10, "note": "Jeder aus vier Kästchen." }
      { "q": "Der Game Boy von 1989 hatte einen Farbbildschirm.", "correct": false, "points": 10, "note": "Den gab es erst 1998." }
    ] },
    { "type": "number", "title": "Zahlen", "timer": 25, "questions": [
      { "q": "Wie viele Pokémon gab es am Anfang?", "answer": "151 Pokémon", "unit": "Pokémon", "points": "10", "note": "Mew hat fast niemand bekommen." }
    ] },
    { "type": "higher_lower", "title": "Mehr oder weniger", "timer": 20, "questions": [
      { "q": "Wog der erste Game Boy mehr oder weniger als 500 Gramm?", "correct": "lower", "points": 10, "note": "Etwa 300 Gramm, mit Batterien." }
    ] },
    { "type": "spectrum", "title": "Prozente", "timer": 25, "questions": [
      { "q": "Wie viel Prozent der Felder eines Schachbretts sind dunkel?", "left": "0 %", "right": "100 %", "target": "50 %", "band": 7, "points": 10, "note": "Genau die Hälfte." }
    ] },
    { "type": "Type it", "title": "Finale", "timer": 40, "questions": [
      { "q": "Wie heißt der grüne Dino aus Super Mario World?", "answer": "Yoshi", "accept": "Joshi, Yoschi", "points": 20, "note": "Er frisst fast alles." }
    ] }
  ]
}`,

  "round by round, with letters": `Ich schicke dir die Runden einzeln, damit nichts abgeschnitten wird.

**Runde 1 und 2**
\`\`\`json
{ "title": "Retro-Abend", "rounds": [
  { "type": "choice", "title": "Wer kennt sie?", "timer": 25, "questions": [
    { "question": "Wie heißt der Igel von Sega?", "options": ["A) Tails", "B) Sonic", "C) Knuckles", "D) Eggman"], "correct_answer": "B", "points": 10, "explanation": "Er ist blau, damit er zum Logo passt." },
    { "question": "Was heißt „GG“ am Ende einer Runde?", "options": ["A) Good game", "B) Great goal", "C) Get going", "D) Game gone"], "correct_answer": "A) Good game", "points": 10, "explanation": "Gern auch „ez“, aber das ist nicht nett." }
  ] },
  { "type": "truefalse", "title": "Stimmt das?", "timer": 20, "questions": [
    { "statement": "In Tetris gibt es sieben verschiedene Steine.", "answer": true, "points": 10, "explanation": "Jeder aus vier Kästchen." },
    { "statement": "Der Game Boy von 1989 hatte einen Farbbildschirm.", "answer": "Falsch", "points": 10, "explanation": "Den gab es erst 1998." }
  ] }
] }
\`\`\`

**Runde 3 und 4**
\`\`\`json
[
  { "type": "number", "title": "Zahlen", "timer": 25, "questions": [
    { "question": "Wie viele Pokémon gab es am Anfang?", "answer": "151", "unit": "Pokémon", "points": 10, "explanation": "Mew hat fast niemand bekommen." }
  ] },
  { "type": "higherlower", "title": "Mehr oder weniger", "timer": 20, "questions": [
    { "question": "Wog der erste Game Boy mehr oder weniger als 500 Gramm?", "answer": "Weniger", "points": 10, "explanation": "Etwa 300 Gramm, mit Batterien." }
  ] }
]
\`\`\`

**Runde 5**
\`\`\`json
{ "type": "spectrum", "title": "Prozente", "timer": 25, "questions": [
  { "question": "Wie viel Prozent der Felder eines Schachbretts sind dunkel?", "left": "0 %", "right": "100 %", "answer": 50, "band": 7, "points": 10, "explanation": "Genau die Hälfte." }
] }
\`\`\`

**Runde 6**
\`\`\`json
{ "type": "typeit", "title": "Finale", "timer": 40, "questions": [
  { "question": "Wie heißt der grüne Dino aus Super Mario World?", "answer": "Yoshi", "accept": ["Joshi", "Yoschi"], "points": 20, "explanation": "Er frisst fast alles." }
] }
\`\`\``,
};
const [FIRST] = Object.values(ANSWERS);

/** The only round of a quiz with these questions, and what isn't in it. */
const round = (type, questions) => {
  const { quiz, missing } = readQuiz(JSON.stringify({ title: "Q", rounds: [{ type, questions }] }));
  return [quiz && plain(quiz).rounds[0].questions, missing];
};

describe("what an AI answers", () => {
  const asked = JSON.parse(FIRST.slice(FIRST.indexOf("{"), FIRST.lastIndexOf("}") + 1));
  const wanted = normalizeQuiz({
    ...asked,
    rounds: asked.rounds.map((one, r) => ({
      ...one,
      questions: one.questions.map((q, i) => ({ ...q, correct: [[1, 0], [0, 1], [], [1]][r]?.[i] })),
    })),
  });

  it.each(Object.entries(ANSWERS))("%s: it is the same quiz", (_, answer) => {
    const { quiz, wrong, missing } = readQuiz(answer, "de");
    expect({ wrong, missing }).toEqual({ wrong: null, missing: [] });
    expect(plain(quiz)).toEqual(plain(wanted));
  });

  it("some count the options from 1, and one of them gives that away", () => {
    const [options, q] = [["Rot", "Blau", "Grün"], "Welche?"];
    const [counted] = round(
      "choice",
      [3, 1, 2].map((correct) => ({ q, options, correct })),
    );
    expect(counted.map(({ correct }) => correct)).toEqual([2, 0, 1]);
    const [asWanted] = round(
      "choice",
      [2, 1, 1].map((correct) => ({ q, options, correct })),
    );
    expect(asWanted.map(({ correct }) => correct)).toEqual([2, 1, 1]);
  });

  it("years as options are found by what they say", () => {
    const [[one, two]] = round("choice", [
      { q: "Wann?", options: [1985, 1989, 1993], correct: 1989 },
      { q: "Wann?", options: ["1985", "1989", "1993"], correct: "1993" },
    ]);
    expect([one, two]).toMatchObject([{ options: ["1985", "1989", "1993"], correct: 1 }, { correct: 2 }]);
  });

  it("numbers are read the way the language writes them", () => {
    const height = (answer, lang) =>
      readQuiz(JSON.stringify({ rounds: [{ type: "number", questions: [{ q: "?", answer, unit: "m" }] }] }), lang).quiz
        ?.rounds[0].questions[0].answer;
    expect([height("8.849 m", "de"), height("8,849", "en"), height("2,5 m", "de")]).toEqual([8849, 8849, 2.5]);
    expect(height("1,5 Millionen", "de")).toBeUndefined(); // (and not one and a half)
  });

  it("nobody guesses what is right: such a question is left out, and it is said where", () => {
    const options = ["Rom", "Paris"];
    const [kept, missing] = round("choice", [
      { q: "Hauptstadt von Frankreich?", options, correct: "Lyon" },
      { q: "Hauptstadt von Italien?", options, correct: "Rom" },
      { q: "Und jetzt?", options },
      { q: "Und jetzt?", options, correct: 2 },
      { q: "Und jetzt?", options: ["Rom"], correct: 0 },
      { options, correct: 0 },
    ]);
    expect(kept.map(({ q }) => q)).toEqual(["Hauptstadt von Italien?"]);
    expect(missing).toEqual([{ round: 1, questions: [1, 3, 4, 5, 6] }]);
    expect(round("spectrum", [{ q: "Wie weit?", target: 350 }])).toEqual([null, []]);

    const { quiz, missing: rest } = readQuiz(
      JSON.stringify({
        title: "Q",
        rounds: [
          { type: "truefalse", questions: [{ q: "Ja?", correct: "vielleicht" }] },
          { type: "Bonusrunde", questions: [{ q: "Ja?" }] },
          { type: "truefalse", questions: [{ q: "Ja?", correct: "ja" }, "und noch eine", { q: "Ja?", correct: 7 }] },
          { type: "number", items: [{ q: "Wie viele?", answer: 3 }] },
        ],
      }),
    );
    expect(quiz.rounds.map(({ type }) => type)).toEqual(["truefalse"]);
    expect(rest).toEqual([{ round: 1 }, { round: 2 }, { round: 3, questions: [2, 3] }, { round: 4 }]);
  });
});

describe("a text that is no quiz", () => {
  const why = (text) => readQuiz(text).wrong;

  it("says so if there is none in it, whatever else there is", () => {
    for (const text of [
      "",
      "Gern! Worum soll es gehen?",
      "Siehe [1] und {später}.",
      '{"title":"Leer","rounds":[]}',
      "42",
    ])
      expect(why(text), text).toEqual({ why: "none" });
  });

  it("knows an answer that stops in the middle, wherever that is", () => {
    const end = FIRST.lastIndexOf("}");
    for (const share of [0.1, 0.37, 0.5, 0.73, 0.99]) {
      const cut = FIRST.slice(0, Math.round(end * share));
      expect(why(cut), cut.slice(-30)).toEqual({ why: "cut" });
      expect(why(`${cut}\n\`\`\``), cut.slice(-30)).toEqual({ why: "cut" });
    }
  });

  it("knows the line in which a mistake is", () => {
    expect(why(FIRST.replace('"title": "Zahlen",', '"title" "Zahlen",'))).toEqual({ why: "broken", n: 13 });
    expect(why(`${"[".repeat(200_000)}`).why).toBe("broken"); // (nobody writes that, but it mustn't stop the page)
  });
});

describe("a file that this app has saved", () => {
  const saved = (quiz) => JSON.stringify({ app: "quiz-night", v: 1, quiz }, null, 2);

  it.each([
    ["the sampler", SAMPLE],
    ["the NFL night", NFL_QUIZ],
    ["the Christmas quiz", XMAS_QUIZZES.de],
  ])("%s comes back as it was", (_, quiz) => {
    expect(readQuiz(saved(quiz))).toEqual({ quiz: normalizeQuiz(quiz), wrong: null, missing: [] });
  });

  it("so does one that is only half written", () => {
    const types = ["choice", "truefalse", "number", "typeit", "spectrum", "classic"];
    const draft = normalizeQuiz({
      id: "draft",
      title: "Noch nicht fertig",
      rounds: types.map((type) => ({ id: type, type, questions: [{ ...makeQuestion(type), id: "q", q: "Was?" }] })),
    });
    expect(readQuiz(saved(draft)).quiz).toEqual(draft);
  });
});

describe("in words", () => {
  const says = (text, lang) => newsOf(readQuiz(text), (key, vars) => translate(lang, key, vars), lang);

  it("says what to do about it, and where something is missing, but never what", () => {
    expect(says(FIRST, "de")).toBe("");
    expect(says("", "de")).toMatch(/kein Quiz/);
    expect(says(FIRST.slice(0, 900), "de")).toMatch(/hört mittendrin auf.*einzeln/);
    expect(says("[1]", "en")).toMatch(/no quiz/);
    expect(says('{"title": "Q",\n"rounds" 5}', "en")).toMatch(/line 2/);
    const some = FIRST.replace('"Sonic", "points"', '"Mario", "points"').replace(
      '"type": "spectrum"',
      '"type": "Quiz"',
    );
    expect(says(some, "de")).toMatch(/Runde 1 \(Frage 1\) und Runde 5\b/);
    expect(says(some, "en")).toMatch(/round 1 \(question 1\) and round 5\b/);
    expect(says(some, "de")).not.toMatch(/Mario|Igel|Schach/);
  });
});
