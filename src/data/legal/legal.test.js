/* The pages "Privacy" and "Imprint" against the app: what the code stores, loads and uses has to be on them. */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { legal } from "../../i18n/show/legal.js";
import { MEMORY, groupOf } from "../../lib/forget.js";
import { parseMarkup } from "../../lib/markup.js";
import { KEPT } from "../../lib/stream/leftover.js";
import { normalizeStudio } from "../../lib/stream/studio.js";
import { commandOf } from "../../lib/stream/viewers.js";
import { readOperator } from "../operator.js";
import { PARTS } from "./credits.js";
import { imprint as imprintDe } from "./imprint.de.js";
import { imprint as imprintEn } from "./imprint.en.js";
import { privacy as privacyDe } from "./privacy.de.js";
import { privacy as privacyEn } from "./privacy.en.js";

const NOBODY = readOperator({});
const SOMEBODY = readOperator({ name: "Erika Mustermann", address: "Weg 1|12345 Ort", email: "erika@example.org" });
/** Every kind of site these pages can be on. */
const SITES = [NOBODY, SOMEBODY].flatMap((operator) =>
  [false, true].flatMap((database) =>
    [false, true].flatMap((login) =>
      [null, "licenses.txt"].map((licences) => ({ operator, database, login, licences })),
    ),
  ),
);
/** One where there is everything. */
const FULL = SITES.at(-1);
const privacyOf = (site) => ({ de: privacyDe(site), en: privacyEn(site) });
const bothOf = (site) => ({
  de: [...privacyDe(site), ...imprintDe(site)],
  en: [...privacyEn(site), ...imprintEn(site)],
});

/** Everything that is written somewhere in a page, with its marks … */
const textsOf = (part) =>
  typeof part === "string" ? [part] : part && typeof part === "object" ? Object.values(part).flatMap(textsOf) : [];
const piecesOf = (part) => textsOf(part).flatMap(parseMarkup);
/** … and as it is read. */
const wordsOf = (part) => {
  const plain = (text) => parseMarkup(text).map((piece) => piece.text);
  return textsOf(part)
    .map((text) => plain(text).join(""))
    .join("\n");
};

/** What is kept on a device, line by line. */
const rowsOf = (page) => page.find(({ id }) => id === "device").body.find(({ table }) => table).table.rows;

/** What a page is made of, without its words. */
const shapeOf = (part, name) => {
  if (typeof part === "string") return ["id", "tone", "slot", "group"].includes(name) ? part : "…";
  if (Array.isArray(part)) return part.map((one) => shapeOf(one));
  if (!part || typeof part !== "object") return part;
  return Object.fromEntries(Object.entries(part).map(([key, value]) => [key, shapeOf(value, key)]));
};

/** The code itself and its data, without these texts and without the tests. */
const SOURCES = Object.entries(
  import.meta.glob(
    ["../../**/*.{js,jsx,css,json}", "../../../index.html", "!./**", "!../showTexts.js", "!**/*.test.{js,jsx}"],
    { query: "?raw", import: "default", eager: true },
  ),
);
/** Everything in the code that a pattern finds (its first group), and one place where it is. */
const found = (pattern) =>
  new Map(SOURCES.flatMap(([file, code]) => [...code.matchAll(pattern)].map(([, what]) => [what, file])));

describe("privacy and imprint", () => {
  it("say the same in both languages, on every kind of site", () => {
    for (const site of SITES) {
      const { de, en } = bothOf(site);
      expect(shapeOf(de)).toEqual(shapeOf(en));
    }
  });

  it("only link to what is there, and leave no marks and no gaps in the text", () => {
    for (const site of SITES) {
      const privacyIds = privacyDe(site).map(({ id }) => id);
      const own = ["#/privacy", "#/imprint", ...privacyIds.map((id) => `#/privacy/${id}`), site.licences];
      for (const page of Object.values(bothOf(site))) {
        for (const { href } of piecesOf(page).filter(({ as }) => as === "link"))
          if (!href.startsWith("https://") && href !== `mailto:${site.operator.email}`) expect(own).toContain(href);
        expect(wordsOf(page)).not.toMatch(/\*\*|`|\]\(|undefined|null|NaN|\[object|\$\{/);
      }
    }
  });

  it("name the operator, or don't pretend to be complete", () => {
    for (const site of SITES)
      for (const page of Object.values(bothOf(site))) {
        const complete = site.operator === SOMEBODY;
        expect(/18 Abs\. 1|18\(1\)/.test(wordsOf(page))).toBe(complete);
        expect(piecesOf(page).some(({ href }) => href === "mailto:erika@example.org")).toBe(complete);
      }
  });

  it("only name commands that the chat knows, and the time after which viewers are forgotten", () => {
    for (const page of Object.values(privacyOf(FULL))) {
      const commands = piecesOf(page).filter(({ as, text }) => as === "typed" && text.startsWith("!"));
      expect(new Set(commands.map(({ text }) => commandOf(text)))).toEqual(new Set(["out", "in"]));
      const hours = [...wordsOf(page).matchAll(/(\d+) (?:Stunden|hours)/g)].map(([, n]) => n * 3_600_000);
      expect(new Set(hours)).toEqual(new Set([KEPT]));
    }
  });
});

describe("what the app does is on the privacy page", () => {
  it("everything it keeps on a device has a line there, and one in the question before it is deleted", () => {
    const names = new Map([
      ...found(/(?:loadJSON|saveJSON|removeKey|loadWithLegacy)\(\s*"([^"]+)"/g),
      ...found(/["'`]quiznight\.([\w.]*\w)/g),
      ...found(/_KEY = "(\w+)"/g),
    ]);
    expect(names.size).toBeGreaterThan(12);
    for (const [name, file] of names)
      expect(
        groupOf(`quiznight.${name}`),
        `"${name}" (${file}) belongs into a group of MEMORY, lib/forget.js`,
      ).not.toBe("other");

    for (const [lang, page] of Object.entries(privacyOf(FULL))) {
      expect(
        rowsOf(page)
          .map(({ group }) => group)
          .sort(),
      ).toEqual(Object.keys(MEMORY).sort());
      for (const group of Object.keys(MEMORY))
        expect(legal[lang][`legal.lost.${group}`] ?? legal[lang][`legal.lost.${group}.one`], group).toBeTruthy();
    }
  });

  it("what the studio writes down by itself is in its line, too: nobody has ever set that", () => {
    const WORDS = { played: { de: "welches Quiz du wann gespielt hast", en: "which quiz you have played when" } };
    for (const [field, words] of Object.entries(WORDS)) {
      expect(normalizeStudio({})).toHaveProperty(field);
      for (const [lang, page] of Object.entries(privacyOf(FULL)))
        expect(rowsOf(page).find(({ group }) => group === "studio").more).toContain(words[lang]);
    }
  });

  it("everybody whose server it asks for something is named there", () => {
    /** What the page calls them. null = nothing is ever loaded from there. */
    const SERVERS = {
      "arcgisonline.com": "Esri",
      "broker.emqx.io": "EMQ",
      "broker.hivemq.com": "HiveMQ",
      "espncdn.com": "ESPN",
      "flagcdn.com": "flagcdn.com",
      "leagueoflegends.com": "Riot Games",
      "mapillary.com": "Mapillary",
      "nfl.com": "NFL",
      "openstreetmap.org": "OpenStreetMap",
      "spotify.com": "Spotify",
      "twitch.tv": "Twitch",
      "vdo.ninja": "VDO.Ninja",
      "youtu.be": "YouTube",
      "youtube.com": "YouTube",
      "w3.org": null, // (the name of SVG is an address)
      "example.org": null, // (there is nothing: it is made for examples)
    };
    const hosts = found(/(?:https?|wss?):\/\/([\w.-]+\.[a-z]{2,})/g);
    expect(hosts.size).toBeGreaterThan(8);
    for (const [host, file] of hosts) {
      const known = Object.keys(SERVERS).find((name) => `.${host}`.endsWith(`.${name}`));
      expect(
        known,
        `${host} (${file}): who is that? The privacy page has to say so, or this list that it needn't`,
      ).toBeTruthy();
      for (const page of Object.values(privacyOf(FULL))) expect(wordsOf(page)).toContain(SERVERS[known] ?? "");
    }
  });

  it("a guest's camera doesn't give their address away to the others in the show", () => {
    for (const [file, code] of SOURCES.filter(([, code]) => code.includes("//vdo.ninja")))
      expect(code, `${file}: every link to VDO.Ninja needs &relay`).toMatch(/\brelay\b/);
  });

  it("everybody whose work is in it is thanked, with the licence that the work really has", () => {
    const read = (path) => JSON.parse(readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8"));
    const licences = new Map(PARTS.flatMap(({ packages, license }) => packages.map((name) => [name, license])));
    for (const name of Object.keys(read("package.json").dependencies)) expect([...licences.keys()]).toContain(name);
    for (const [name, license] of licences)
      expect(read(`node_modules/${name}/package.json`).license, name).toBe(license);
  });
});
