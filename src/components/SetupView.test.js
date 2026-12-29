/* The page on which the players of a living room are gathered, and what it says of a show that waits meanwhile. */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { SAMPLE } from "../data/sampleQuiz.js";
import { STRINGS } from "../i18n/strings.js";
import { I18nProvider } from "../i18n/I18nProvider.jsx";
import { EditionContext } from "./EditionProvider.jsx";
import SetupView from "./SetupView.jsx";

vi.hoisted(() => {
  globalThis.window = { localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, addEventListener() {} };
});

const says = (game) => {
  const page = createElement(SetupView, { quiz: SAMPLE, n: 0, game, defaults: [], room: null });
  const german = createElement(I18nProvider, { lang: "de" }, page);
  return renderToStaticMarkup(createElement(EditionContext.Provider, { value: { edition: "classic" } }, german));
};

it("says what becomes of a show, as long as there is one", () => {
  const show = { way: "chat" };
  for (const stage of ["start", "intro", "question"]) {
    const text = says({ stage, show });
    expect(text).toContain("Deine Show ruht, solange du hier bist.");
    // (it speaks of two buttons, and they have to be called that)
    for (const key of ["home.resume", "setup.startGame"]) expect(text).toContain(`„${STRINGS.de[key]}“`);
  }
  for (const game of [
    null,
    { stage: "question" },
    { stage: "end", show },
    { stage: "question", show: { rehearsal: true } },
  ])
    expect(says(game)).not.toContain("Deine Show");
});
