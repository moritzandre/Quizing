import { describe, expect, it, vi } from "vitest";
import { commandOf } from "../lib/stream/viewers.js";
import { MAX_NAME } from "../lib/stream/names.js";
import { privacy as privacyDe } from "./legal/privacy.de.js";
import { privacy as privacyEn } from "./legal/privacy.en.js";
import { botText, guestText, panelText, pinText, rulesText } from "./showTexts.js";

const site = "https://beispiel-streamerin.github.io/quizabend/";
const show = { names: "asked", chats: ["marlene"], lang: "de", host: "Marlene", privacy: `${site}#/privacy` };
const TEXTS = { panelText, pinText, botText, guestText, rulesText };

/** Every show there can be, with the longest names and links. */
const all = ["de", "en"].flatMap((lang) =>
  ["none", "asked", "all"].flatMap((names) =>
    [["marlene"], ["marlene", "ben"]].flatMap((chats) =>
      [false, true].flatMap((guestChats) =>
        [false, true].flatMap((regulars) =>
          [undefined, `${site}#/join/${"x".repeat(64)}`].map((invitation) => {
            return { ...show, lang, names, chats, guestChats, regulars, invitation, host: "W".repeat(MAX_NAME) };
          }),
        ),
      ),
    ),
  ),
);
/** All texts of all of them. */
const each = (look) => {
  for (const one of all) for (const [name, make] of Object.entries(TEXTS)) look(make(one), one, name);
};

describe("texts to copy", () => {
  it("fit where they are pasted", () => {
    for (const one of all) {
      expect(pinText(one).length).toBeLessThan(200);
      expect(botText(one).length).toBeLessThan(470); // a message in a chat has 500, and a bot may put a name in front
      expect(guestText(one).length).toBeLessThan(2000); // a message on Discord
      for (const oneLine of [pinText(one), botText(one)]) expect(oneLine).not.toContain("\n");
    }
  });

  it("have no gaps, and nothing left over", () => {
    each((text) => {
      expect(text).not.toMatch(/undefined|null|false|true|\[object|\$\{|[ \t]\n| {2}|\n{3}|[*`]/);
      expect(text).toBe(text.trim());
    });
    expect(panelText({ ...show, host: "" })).toContain("im Browser des Hosts,");
    expect(botText({ ...show, host: "" })).toContain("verantwortlich ist der Streamer.");
  });

  it("lead to the privacy page of this very site", () => {
    vi.stubGlobal("window", { location: { origin: "https://example.org", pathname: "/quiz/" } });
    const { privacy: _, ...here } = show;
    for (const make of [panelText, pinText, botText])
      expect(make(here)).toMatch(/ https:\/\/example\.org\/quiz\/#\/privacy\/viewers$/);
    expect(guestText(here)).toContain("https://example.org/quiz/#/privacy/shows");
    vi.unstubAllGlobals();
  });

  it("only name commands that the game knows and the privacy page explains", () => {
    const pages = { de: privacyDe, en: privacyEn };
    each((text, { lang }) => {
      const page = JSON.stringify(pages[lang]({ operator: {} }));
      for (const [command] of text.matchAll(/![a-z]+/g)) {
        expect(commandOf(command)).toBeTruthy();
        expect(page).toContain(`\`${command}\``);
      }
    });
    for (const make of [panelText, pinText, botText, rulesText]) {
      expect(make(show)).toContain("!raus");
      expect(make({ ...show, lang: "en" })).toContain("!out");
    }
  });

  it("say about names what is true for this show", () => {
    each((text, { names, guestChats }, name) => {
      if (name === "guestText" && !guestChats) return; // (there, only the panel's text speaks of viewers)
      expect(/!dabei|!in\b/.test(text)).toBe(names === "asked");
      expect(/nicht ins Bild|aren't shown|isn't shown/.test(text)).toBe(names === "none");
      expect(/im Bild stehen|show up on screen\./.test(text)).toBe(names === "all");
    });
  });

  it("only speak of other chats, regulars and the guests' own panels where there are any", () => {
    const alone = Object.values(TEXTS).map((make) => make(show));
    expect(alone.join("\n")).not.toMatch(/Chat gegen Chat|zuerst antworte|Abos|Stammgäste|Panel/);
    expect(pinText({ ...show, chats: ["marlene", "ben"] })).toMatch("Chat gegen Chat");
    expect(rulesText({ ...show, guestChats: true })).toMatch("zuerst antwortet");
    for (const make of [panelText, botText, rulesText])
      expect(make({ ...show, regulars: true })).toMatch("Abos, VIPs, Mods");
    expect(pinText({ ...show, regulars: true })).toMatch("Stammgäste");
    const theirs = { ...show, guestChats: true };
    expect(guestText(theirs)).toContain(panelText(theirs));
  });
});
