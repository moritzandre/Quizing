/* A helper's whole page: in front of the door in every case there is, and behind it at every moment. There is no browser
   here, so nothing moves and nobody can press anything. How wide the window is and what the tab remembers is said by the
   test. */

import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n/I18nProvider.jsx";
import { LANGS } from "../../i18n/strings.js";
import { EDITIONS } from "../../lib/edition.js";
import {
  ROUND_TYPES,
  buildHostAux,
  buildLive,
  buildPresentQ,
  isBuzzRace,
  makeRound,
  normalizeGame,
  normalizeHostAux,
  normalizeLive,
  normalizePresent,
  normalizeQuiz,
} from "../../lib/model.js";
import { showHost, showLive } from "../../lib/stream/payload.js";
import { EditionContext } from "../EditionProvider.jsx";
import Helper from "./Helper.jsx";

const page = vi.hoisted(() => ({ wide: 390, kept: {} }));
vi.mock("../useWindowSize.js", () => ({ useWindowSize: () => ({ w: page.wide, h: 844 }) }));
vi.mock("./panel/useKept.js", () => ({ useKept: (name, first) => [page.kept[name] ?? first, () => {}] }));
vi.mock("../LeafletMap.jsx", () => ({ default: () => <div data-map="" /> }));
vi.mock("../pixelAvatar.jsx", () => ({ PixelSprite: () => null, Hat: () => null })); // (hundreds of little squares)
vi.setConfig({ testTimeout: 60_000 }); // (often there are other tests at the same time)

/* ---- a game with a question of every kind ---- */

const QUESTION = "What flies there?";
const ANSWER = "Zitronenfalter";
const questionOf = (type) => ({
  ...{ q: QUESTION, a: ANSWER, answer: ANSWER, note: ANSWER, correct: 1, points: 10 },
  ...({
    hints: { hints: ["one", "two", "three"] },
    connect: { clues: ["one", "two", "three"] },
    choice: { options: ["Hummel", ANSWER, "Drossel"] },
    crowdsays: { options: ["Hummel", ANSWER, "Drossel"] },
    number: { answer: 4711, unit: "km" },
    map: { name: ANSWER, lat: 40, lng: 11 },
    spectrum: { left: "cold", right: "hot", target: 70 },
    toplist: { entries: [ANSWER, "Hummel"].map((name) => ({ name, value: "7" })) },
    whoknows: { answers: [ANSWER, "Hummel"] },
    anythingle: { target: { name: ANSWER }, pool: [] },
  }[type] ?? {}),
});
const roundOf = (type) => {
  const round = { ...makeRound(type), title: `Round: ${type}`, timer: 25 };
  if (type !== "jeopardy") return { ...round, questions: [questionOf(type)] };
  return { ...round, categories: [{ name: "Garden", questions: [{ clue: QUESTION, answer: ANSWER }] }] };
};
const QUIZ = normalizeQuiz({ id: "quiz", title: "The Friday Quiz", rounds: ROUND_TYPES.map(roundOf) });
const PLAYERS = [
  { id: "host", name: "Mara", score: 30, color: "#6366f1", emoji: "ghost", deviceIds: ["host"] },
  { id: "mira", name: "Mira", score: 20, color: "#0ea5e9", emoji: "robot", deviceIds: ["laptop"] },
  { id: "chat:mara", name: "Mara's chat", score: 5, color: "#0ea5e9", emoji: "chat", chat: "mara" },
];

/* ---- the moments ---- */

const AROUND = ["soon", "lobby", "start", "launch", "board", "standings", "recap", "end", "break", "ads"];
const every = (what) => ROUND_TYPES.map((type) => `${what}:${type}`);
const ODD = ["closing", "review", "gone", "offline"].map((what) => `${what}:hints`);
const STAGES = { soon: "lobby", lobby: "lobby", start: "start", launch: "start", intro: "intro", board: "board" };
const sent = (message) => JSON.parse(JSON.stringify(message));

/** What usePresenterRoom returns to a helper, made with the functions that the host's page and the room use themselves. */
function roomAt(moment, { me, host, ...more } = {}) {
  const [what, type = "choice"] = moment.split(":");
  const stage = STAGES[what] ?? (what === "end" ? "end" : "question");
  const game = {
    ...normalizeGame({
      ...{ id: "game", quiz: QUIZ, ri: ROUND_TYPES.indexOf(what === "board" ? "jeopardy" : type), players: PLAYERS },
      ...{ tile: { ci: 0, qi: 0 }, revealed: ["revealed", "standings", "recap"].includes(what), stage },
    }),
    stage, // (in the lobby, there is no game yet that could be saved)
  };
  const asks = stage === "question" && !game.revealed;
  const chat = { id: "chat:mara", login: "mara", name: "Mara's chat", color: "#0ea5e9", voters: 31 };
  const show = showHost({
    ...{ answer: asks || game.revealed ? ANSWER : "", link: "on", picture: { there: true, onAir: true, seen: 1 } },
    ...{ chats: [{ ...chat, state: "on", delay: 8, left: asks ? 9000 : 0, top: [{ said: "Hummel", votes: 9 }] }] },
    cover: ["soon", "break", "ads"].includes(what) ? { card: what, until: Date.now() + 90_000 } : null,
    ...host,
  });
  return {
    ...{ status: what === "offline" ? "error" : "connected", alive: what !== "gone", sealed: true, edition: "classic" },
    ...{ launching: what === "launch", show: { title: "The Friday Show", lang: "en", cover: null }, signs: null },
    present: normalizePresent(sent(buildPresentQ(game))),
    live: {
      ...normalizeLive(
        sent(
          buildLive(game, {
            ...{ value: 10, launch: what === "launch", closing: what === "closing", review: what === "review" },
            ...{ showStandings: what === "standings", recap: what === "recap" },
            clock: { secs: 25, left: 9, run: true },
            whoknows: type === "whoknows" && { phase: "answering", winnerId: "mira", claimed: 2, picked: [] },
          }),
        ),
      ),
      show: stage === "question" ? showLive({ ask: { phase: "text" }, chats: [chat], voters: 31 }) : null,
    },
    hostAux: { ...normalizeHostAux(sent(buildHostAux(game))), show },
    ...{ buzzer: what === "buzz" ? { id: "laptop", name: "Mira" } : null, lockedBy: null, out: [], misses: 0 },
    ...{ screens: [], tvWish: null, tvTest: null, names: null, mine: null },
    me: { id: "nora", row: null, name: "Nora", role: "helper", word: "KIWI 42", standing: "in", ...me },
    ...{ hostNow: Date.now, sendCtrl() {}, tellHost() {}, knock() {}, leave() {} },
    ...more,
  };
}

/* ---- the page ---- */

const draw = (room, { lang = "en", edition = "classic", dock = false } = {}) =>
  renderToStaticMarkup(
    <EditionContext value={{ edition, xmas: edition === "xmas", setEdition() {}, follow() {} }}>
      <I18nProvider lang={lang}>
        <Helper room={room} dock={dock} />
      </I18nProvider>
    </EditionContext>,
  );
/** Only what can be read. */
const words = (html) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .replaceAll("&#x27;", "'");
/** The same without gaps: a headline comes word by word, and the two words of a helper letter by letter. */
const letters = (html) => words(html).replaceAll(" ", "");
const NONSENSE = /\b(?:show|play|round|host|start|rule)\.[a-z]\w*|\{\w+\}|undefined|\bNaN\b|\[object/;

/** The places where such a page stands: how wide they are, and whether OBS is around it. */
const PLACES = {
  "a phone": { wide: 390 },
  "a second monitor": { wide: 1400 },
  "a small window": { wide: 900 },
  "a dock": { wide: 320, dock: true },
};
const drawIn = (place, room, how) => {
  page.wide = PLACES[place].wide;
  return draw(room, { dock: !!PLACES[place].dock, ...how });
};

beforeEach(() => Object.assign(page, { wide: 390, kept: {} }));

describe("a helper who is in", () => {
  it("has a page at every moment, wherever it stands", () => {
    const some = [...AROUND, ...ODD, ...every("ask")];
    const all = [...some, ...every("intro"), ...every("buzz"), ...every("revealed")];
    for (const place of Object.keys(PLACES))
      for (const moment of place === "a phone" ? all : some) {
        const seen = words(drawIn(place, roomAt(moment)));
        expect(seen, `${place}, ${moment}`).not.toMatch(NONSENSE);
        // a break is always one tap away (only on a phone, there is nothing in front of those who fly)
        expect(seen.includes("Break"), `${place}, ${moment}`).toBe(place !== "a phone" || moment !== "launch");
      }
  });

  it("has it in the other language as well", () => {
    for (const moment of [...AROUND, ...ODD, ...every("ask")])
      expect(words(draw(roomAt(moment), { lang: "de" })), moment).not.toMatch(NONSENSE);
  });

  it("sees the question and the answer, and is told never to show them", () => {
    for (const place of Object.keys(PLACES)) {
      const seen = words(drawIn(place, roomAt("ask:classic")));
      expect(seen, place).toContain(QUESTION);
      expect(seen, place).toContain("knows the answers");
      // (in OBS, everything around the picture can get into the stream: there they have to hold it)
      expect([seen.includes(ANSWER), seen.includes("Hold to look")]).toEqual(
        PLACES[place].dock ? [false, true] : [true, false],
      );
    }
  });

  it("has the button that leads on, and it says what happens", () => {
    const lead = (moment) => letters(draw(roomAt(moment)));
    expect(lead("start")).toContain("Let'sgo!");
    // (when the time is up, the table closes by itself. The answer still takes a press)
    for (const moment of ["ask:typeit", "closing:typeit"])
      expect(lead(moment), moment).toContain("RevealanswerThechatstillhas9s");
    expect(lead("revealed:typeit")).toContain("Next");
  });

  it("only judges while somebody has the buzzer", () => {
    for (const type of ROUND_TYPES.filter((type) => isBuzzRace({ type })))
      for (const place of Object.keys(PLACES)) {
        const seen = words(drawIn(place, roomAt(`buzz:${type}`)));
        expect(seen, `${place}, ${type}`).toMatch(/Mira buzzed first!.*Right.*Wrong/);
        expect(seen, `${place}, ${type}`).not.toContain("Reveal answer");
      }
  });

  it("gets the list to tap on where answers are given one after the other", () => {
    for (const type of ["whoknows", "toplist"])
      for (const place of Object.keys(PLACES))
        expect(words(drawIn(place, roomAt(`ask:${type}`))), `${place}, ${type}`).toContain(ANSWER);
  });

  it("can press nothing while the line is cut, or the host's", () => {
    for (const place of Object.keys(PLACES)) {
      const inert = (moment) => drawIn(place, roomAt(moment)).split(' inert=""').length - 1;
      expect(inert("gone:choice"), place).toBeGreaterThan(inert("ask:choice"));
      expect(inert("offline:choice"), place).toBeGreaterThan(inert("ask:choice"));
    }
    expect(words(draw(roomAt("gone:choice")))).toContain("The host is out of reach.");
    expect(words(draw(roomAt("offline:choice")))).toContain("This page has lost the show.");
  });

  it("can't even look at the answer in a dock while the host plays along: that is the host's own OBS", () => {
    const seen = (dock) => words(draw(roomAt("ask:typeit", { host: { plays: true } }), { dock }));
    expect(seen(true)).toContain("You're playing along");
    expect(seen(true)).not.toMatch(new RegExp(`Hold to look|${ANSWER}|Hummel`));
    expect(seen(false)).toContain(ANSWER);
  });
});

describe("a helper in front of the door", () => {
  const STANDINGS = [null, "new", "waiting", "refused", "out", "old"];
  const STEPS = [null, "asked", "in", "left", "refused", "out"];
  const at = (standing, was, how, more) => {
    page.kept = { helper: { name: "Nora", id: "nora", was, at: Date.now() } };
    return draw(roomAt("revealed:choice", { me: { standing }, ...more }), how);
  };

  it("has a page for every case, and nothing of the game is on it", () => {
    for (const lang of LANGS)
      for (const dock of [false, true])
        for (const standing of STANDINGS)
          for (const was of STEPS) {
            const html = at(standing, was, { lang, dock });
            const where = `${standing}, after ${was}`;
            expect(words(html), where).not.toMatch(NONSENSE);
            for (const text of [QUESTION, ANSWER, "Hummel", "Mira"]) expect(html, where).not.toContain(text);
            expect(letters(html).includes("KIWI42"), where).toBe(standing === "waiting");
          }
  });

  it("has it in every edition", () => {
    for (const edition of EDITIONS)
      for (const standing of STANDINGS) expect(at(standing, null, { edition })).toBeTruthy();
  });

  it("is told what has happened, and what helps", () => {
    const says = (standing, was, more) => letters(at(standing, was, {}, more));
    expect(says("new", null)).toContain("Asktocomein");
    expect(says("waiting", "asked")).toContain("Thehostcanseeyounow");
    expect(says("waiting", "asked", { alive: false })).toContain("Assoonasthehostisthere");
    expect(says("refused", "asked")).toContain("Thehosthasn'tletyouin");
    expect(says("refused", "in")).toContain("You'renotinthisshowanymore");
    expect(says("refused", "left")).toContain("Youhaveleft");
    expect(says("old", null)).toContain("Thisinvitationhasexpired");
    expect(says("waiting", "asked", { status: "error" })).toContain("Noconnection");
    const over = { alive: false, live: null, show: { cover: { card: "thanks", until: null } } };
    expect(says("in", "in", over)).toContain("Theshowisover");
  });

  it("is told what to do about a link that has lost its last part", () => {
    for (const room of [null, roomAt("lobby", { status: "error", me: { id: null, standing: null } })])
      expect(letters(draw(room))).toContain("Openyourinvitationoncemore");
  });

  it("only has to say their name, once", () => {
    const button = /<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Ask to come in/;
    page.kept = {};
    expect(draw(roomAt("lobby", { me: { standing: "new" } }))).toMatch(button);
    expect(at("new", null)).not.toMatch(button);
    expect(at("new", null)).toContain('value="Nora"');
  });
});
