import { describe, expect, it } from "vitest";
import { NERD_QUIZ } from "../../data/nerdQuiz.js";
import { NFL_QUIZ } from "../../data/nflQuiz.js";
import { SAMPLE } from "../../data/sampleQuiz.js";
import { STREAM_QUIZZES } from "../../data/streamQuiz.js";
import { XMAS_QUIZZES } from "../../data/xmasQuiz.js";
import { languageOf } from "./language.js";

const asks = (type, ...questions) => ({ title: "", rounds: [{ type, questions: questions.map((q) => ({ q })) }] });

describe("the language of a quiz", () => {
  it("is known of all that come with the app", () => {
    for (const quiz of [SAMPLE, NERD_QUIZ, NFL_QUIZ])
      expect([quiz.title, languageOf(quiz)]).toEqual([quiz.title, "en"]);
    for (const lang of ["de", "en"])
      for (const quizzes of [STREAM_QUIZZES, XMAS_QUIZZES])
        for (const quiz of [quizzes[lang]].flat()) expect([quiz.title, languageOf(quiz)]).toEqual([quiz.title, lang]);
  });

  it("isn't taken from the names in it", () => {
    const films = asks(
      "typeit",
      "Wie heißt der Zauberer in „The Lord of the Rings“?",
      "Wer spielt in „What We Do in the Shadows“ mit?",
      "Welcher Film ist länger: „Gone with the Wind“ oder „Once Upon a Time in America“?",
      "Wie viele Oscars hat „Everything Everywhere All at Once“ gewonnen?",
    );
    expect(languageOf(films)).toBe("de");
  });

  it("isn't said if nobody could tell", () => {
    for (const quiz of [
      { title: "", rounds: [] },
      asks("image", "", ""),
      asks("typeit", "Hauptstadt?", "Fluss?", "Berg?"),
      asks(
        "choice",
        "Quel est le plus long fleuve de France ?",
        "Qui a peint la Joconde ?",
        "Combien de cordes a un violon ?",
      ),
      asks("choice", "Wat is de hoofdstad van Nederland?", "Hoeveel provincies zijn er?", "Is het waar of niet?"),
    ])
      expect(languageOf(quiz)).toBe(null);
  });
});
