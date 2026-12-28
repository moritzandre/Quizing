import { expect, it } from "vitest";
import { parseMarkup } from "./markup.js";

it("finds what is marked in a text, in its order", () => {
  expect(parseMarkup("**Now.** Type `[Quiz-Bot]`, or [read on](#/privacy/home).")).toEqual([
    { text: "Now.", as: "strong" },
    { text: " Type " },
    { text: "[Quiz-Bot]", as: "typed" },
    { text: ", or " },
    { text: "read on", as: "link", href: "#/privacy/home" },
    { text: "." },
  ]);
});

it("leaves alone what only looks like it", () => {
  const text = "2 * 3 ** 4, a [note] (in brackets) and a lonely `";
  expect(parseMarkup(text)).toEqual([{ text }]);
  expect(parseMarkup("")).toEqual([]);
});
