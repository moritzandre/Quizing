import { describe, it, expect } from "vitest";
import { LANGS } from "../i18n/strings.js";
import { loadNameFilter } from "../lib/stream/names.js";
import { openSurvey } from "../lib/stream/survey.js";
import { madeUpAnswers, surveyIdeas } from "./surveyIdeas.js";

const unwanted = await loadNameFilter();
/** What becomes of it when everybody in a chat says one of these. */
const boardOf = (answers) => {
  const survey = openSurvey({ unwanted });
  answers.forEach((text, i) => survey.take({ user: `u${i}`, key: `k${i}`, text, words: text }, i));
  return survey;
};

describe.each(LANGS)("the ideas for a chat (%s)", (lang) => {
  it("are there in every language, and fit into the picture", () => {
    expect(surveyIdeas(lang)).toHaveLength(6);
    for (const question of surveyIdeas(lang)) expect(question.length).toBeLessThan(45);
  });

  it.each(surveyIdeas(lang))("%s: makes a full board of answers that are all different", (question) => {
    const survey = boardOf(madeUpAnswers(question, lang));
    expect(survey.groups().filter((g) => !g.hidden).length).toBeGreaterThanOrEqual(14);
    expect(survey.groups().filter((g) => g.hidden)).toEqual([]);
    expect(survey.suggestions()).toEqual([]);
  });

  it("aren't all that a rehearsal has an answer to", () => {
    expect(boardOf(madeUpAnswers("Something else?", lang)).groups().length).toBeGreaterThanOrEqual(10);
  });
});
