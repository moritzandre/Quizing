/* What there is to see of a game, drawn at every moment there is and for everybody who looks at it: a living room (Stage.jsx),
   a guest at a desk of their own (SeatStage.jsx), the viewers of a stream (big/BigStage.jsx). There is no browser here, so
   nothing moves, and how large it gets (useFit.js) is something only a real one can tell. */

import { Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prerender } from "react-dom/static";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n/I18nProvider.jsx";
import { LANGS } from "../../i18n/strings.js";
import "../../i18n/show/stage.js";
import { EDITIONS } from "../../lib/edition.js";
import {
  ROUND_TYPES,
  buildLive,
  buildPresentQ,
  currentQuestion,
  makeRound,
  normalizeGame,
  normalizeLive,
  normalizePresent,
  normalizeQuiz,
} from "../../lib/model.js";
import { chatAsked, optionSigns } from "../../lib/stream/chatRound.js";
import { showLive, showState } from "../../lib/stream/payload.js";
import { EditionContext } from "../EditionProvider.jsx";
import Stage from "../Stage.jsx";
import SeatStage from "./SeatStage.jsx";
import StagePage from "./StagePage.jsx";
import BigStage from "./big/BigStage.jsx";
import Fit from "./big/Fit.jsx";
import Monitor from "./big/Monitor.jsx";
import Plates from "./big/Plates.jsx";
import { createFeed, feedFrame } from "./stageFeed.js";

const page = vi.hoisted(() => ({ size: null }));
vi.mock("../useWindowSize.js", () => ({ useWindowSize: () => page.size }));
vi.mock("../useStore.js", () => ({ useStore: (store) => store?.get() ?? null }));
vi.mock("../pixelAvatar.jsx", () => ({ PixelSprite: () => null, Hat: () => null })); // (hundreds of little squares)
vi.mock("../LeafletMap.jsx", () => ({
  default: ({ answer, guesses, grid }) => <div data-map={JSON.stringify({ answer, guesses, grid })} />,
}));
vi.mock("react-dom", async (original) => ({
  ...(await original()),
  createPortal: (face, spot, key) => <Fragment key={key}>{face}</Fragment>, // (on the map)
}));

vi.setConfig({ testTimeout: 60_000 }); // (often there are other tests at the same time)

/* ---- a quiz with a question of every kind, once with this answer and once with that one ---- */

const TRUTHS = [
  { name: "Zitronenfalter", number: 4711, at: 0 },
  { name: "Quittengelee", number: 90417, at: 1 },
];
const URL = "https://example.org/a.png";
const questionOf = (type, { name, number, at }) => ({
  ...{ q: "What is it?", a: name, answer: name, note: name, correct: at, points: 10, url: URL, urlA: URL, urlB: URL },
  ...{
    hints: { q: "", hints: ["one", "two", name] },
    connect: { q: "", clues: ["one", "two", name] },
    choice: { options: ["red", "green", "blue"] },
    crowdsays: { options: ["red", "green", "blue"] },
    number: { answer: number, unit: "km" },
    map: { name, lat: 40 + at, lng: 11 + at },
    typeit: { letters: "KIWI" },
    spectrum: { left: "cold", right: "hot", target: 20 + 50 * at },
    toplist: { entries: [name, `${name} two`].map((one) => ({ name: one, value: String(number) })) },
    whoknows: { answers: [name, `${name} two`] },
    anythingle: { target: { name }, pool: [] },
  }[type],
});
const roundOf = (type, truth) => {
  const round = { ...makeRound(type), title: `Round: ${type}`, timer: 25 };
  if (type !== "jeopardy") return { ...round, questions: [questionOf(type, truth)] };
  return { ...round, categories: [{ name: "Kitchen", questions: [{ clue: "What is it?", answer: truth.name }] }] };
};
const QUIZZES = TRUTHS.map((truth) =>
  normalizeQuiz({ id: "quiz", title: "The Friday Quiz", rounds: ROUND_TYPES.map((type) => roundOf(type, truth)) }),
);

/* ---- who takes part ---- */

const HERS = { color: "#6366f1", channel: "mara_plays", host: true };
const MARA = { id: "host", name: "Mara", emoji: "ghost", ...HERS };
const HIS = { color: "#0ea5e9", channel: "jonas_live" };
const JONAS = { id: "jonas", name: "Jonas", emoji: "robot", ...HIS };
const CHAT = { id: "chat:mara_plays", name: "Mara's chat", emoji: "chat", chat: "mara_plays", ...HERS };
const THEIRS = { id: "chat:jonas_live", name: "Jonas's chat", emoji: "chat", chat: "jonas_live", ...HIS };
const WAYS = { table: [MARA, JONAS], guests: [MARA, JONAS, CHAT], chat: [CHAT], others: [MARA, JONAS, THEIRS] };

/** What somebody has typed that wasn't right. */
const NONSENSE = "Kokolores";
const SAID = { number: 1980, spectrum: 30, typeit: NONSENSE, map: "" };

/* ---- the moments ---- */

const AROUND = ["board", "standings", "recap", "end"];
/** While a question is on, and nobody may know the answer yet. */
const ASKING = ["ask", "buzz", "wrong", "closing", "review"];
const MOMENTS = [
  ...AROUND,
  ...ROUND_TYPES.flatMap((type) => ["intro", ...ASKING, "revealed"].map((what) => `${what}:${type}`)),
];

const sent = (message) => JSON.parse(JSON.stringify(message));

/**
 * What usePresenterRoom returns at a moment. It is made with the functions that the host's page and the TV use themselves,
 * so it has no shape that the real one couldn't have.
 * @param {string} moment one of MOMENTS
 * @param {object} [more]
 * @param {0|1} [more.truth] which answer is the right one
 * @param {keyof typeof WAYS} [more.way]
 * @param {boolean} [more.show] it is a show, not a living room
 * @param {boolean} [more.leaky] the answer has arrived already, although it isn't out yet
 * @param {?number} [more.left] so many seconds are left to vote (null: the chats have no clock)
 * @param {object} [more.chat] what is different about each chat in `live.show`
 */
function roomAt(moment, { truth = 0, way = "guests", show = true, leaky = false, left, chat } = {}) {
  const [what, type = "choice"] = moment.split(":");
  if (left === undefined) left = { ask: 13, closing: 0 }[what] ?? null;
  const out = !ASKING.includes(what);
  const players = WAYS[way].map((one, i) => ({ ...one, score: 10 * i, deviceIds: [one.id] }));
  const { name, at } = TRUTHS[truth];
  const game = normalizeGame({
    ...{ id: "game", quiz: QUIZZES[truth], ri: ROUND_TYPES.indexOf(what === "board" ? "jeopardy" : type) },
    ...{ stage: ["intro", "board", "end"].includes(what) ? what : "question", tile: { ci: 0, qi: 0 }, hintsShown: 2 },
    ...{ revealed: out || leaky, players, guesses: { [players[0].id]: { lat: 1, lng: 2 } } },
  });
  const q = game.stage === "question" ? currentQuestion(game) : null;
  const options = { truefalse: ["True", "False"], higherlower: ["Higher", "Lower"] }[type] ?? q?.options;
  const signs = show && q && options?.length ? optionSigns(options, 0) : null;
  const present = normalizePresent(sent(buildPresentQ(game, { careful: show, signs })));

  const news = buildLive(game, {
    ...{ value: 10, closing: what === "closing", review: what === "review" },
    ...{ showStandings: what === "standings", recap: what === "recap", recapRound: 3, recapTotal: 20 },
    results: players.map(({ id }, i) => ({ id, said: SAID[type] ?? at, pts: 0, off: 7 + i + at, ms: 900 })),
    ...(out && type === "crowdsays" ? { tally: truth ? [1, 5, 2] : [5, 1, 2] } : {}),
    ...(type === "whoknows" && {
      whoknows: {
        ...{ winnerId: players[0].id, winner: players[0], claimed: 2, total: 2, per: 1, secsLeft: 9 },
        ...(out
          ? { phase: "done", result: "deliver", showAll: true, answers: [name, `${name} two`] }
          : { phase: "answering", answers: [name, `${name} two`] }),
        picked: [{ i: 0, text: "Kitchen salt" }],
      },
    }),
  });
  const votes = { value: SAID[type] ?? at, share: truth ? 0.7 : 0.2, counts: truth ? [10, 30, 0] : [30, 10, 0] };
  const chats = players
    .filter((one) => one.chat)
    .map((one) => ({ ...one, login: one.chat, voters: 40, sits: what === "wrong", ...(out || leaky ? votes : {}) }))
    .map((one) => ({ ...one, ...chat }));
  const asked = show && q && chats.length ? chatAsked(game.quiz.rounds[game.ri], q, { options }) : null;
  const live = {
    ...normalizeLive(sent({ ...news, revealed: out })),
    show:
      asked &&
      showLive({
        ask: { phase: asked.phase, type, signs },
        clock: left === null ? null : { secs: 20, left, run: left > 0 },
        ...{ chats, voters: 40 },
      }),
  };
  return {
    ...{ status: "open", alive: true, launching: false, edition: "classic", present, live },
    show: show
      ? showState({ title: "The Friday Show", cast: WAYS[way].map((one) => ({ ...one, chat: !!one.chat })) })
      : null,
    signs,
    buzzer: what === "buzz" ? players[0] : null,
    out: what === "wrong" ? [players[0].id] : [],
  };
}

/* ---- the pages ---- */

const VIEWS = { tv: Stage, seat: SeatStage, picture: BigStage };
const SIZES = [
  { w: 1176, h: 588 },
  { w: 1000, h: 708 },
  { w: 1728, h: 476 },
];

const within = (what, { lang = "en", edition = "classic" } = {}) => (
  <EditionContext value={{ edition, xmas: edition === "xmas", setEdition() {}, follow() {} }}>
    <I18nProvider lang={lang}>{what}</I18nProvider>
  </EditionContext>
);
/** One of VIEWS, as the page around it draws it. `more` is for roomAt, and for `within`. */
function draw(view, moment, more = {}) {
  const Drawn = VIEWS[view];
  const room = roomAt(moment, { ...more, show: view !== "tv" });
  return renderToStaticMarkup(within(<Drawn room={room} loud={false} scale={1} flying={false} instead={null} />, more));
}
/** Only what can be read, … */
const words = (html) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
/** … and that without gaps: a headline comes word by word. */
const letters = (html) => words(html).replaceAll(" ", "");

beforeEach(() => {
  page.size = SIZES[0];
  vi.stubGlobal("window", { innerWidth: 1920, innerHeight: 1080 });
  vi.stubGlobal("document", {
    createElement: () => ({}),
    documentElement: { classList: { contains: () => false, remove() {} } },
  });
  vi.stubGlobal("getComputedStyle", () => ({ fontSize: "16px" }));
});

describe.each(Object.keys(VIEWS))("the stage (%s)", (view) => {
  it("can be drawn at every moment, whoever takes part", () => {
    let n = 0;
    for (const way of Object.keys(WAYS))
      for (const moment of MOMENTS) {
        page.size = SIZES[n % SIZES.length];
        const html = draw(view, moment, { way, lang: LANGS[n % LANGS.length], edition: EDITIONS[n % EDITIONS.length] });
        const where = `${moment}, ${way}`;
        n++;
        expect(html, where).not.toMatch(/undefined|NaN|\[object/);
        expect(words(html), where).not.toMatch(/\b(?:show|play|round|present)\.\w/); // (a text that nobody has written)
      }
  });

  it.each(ROUND_TYPES)("shows nothing of an answer before it is out, and then it does: %s", (type) => {
    for (const what of ["intro", ...ASKING]) {
      if (what === "review" && ["hints", "connect"].includes(type)) continue; // (all of them are open then)
      const [one, other] = [0, 1].map((truth) => draw(view, `${what}:${type}`, { truth }));
      expect(other, what).toBe(one);
      if (view !== "tv") expect(draw(view, `${what}:${type}`, { truth: 1, leaky: true }), what).toBe(one);
    }
    const [one, other] = [0, 1].map((truth) => draw(view, `revealed:${type}`, { truth }));
    expect(other).not.toBe(one);
    if (/Zitronenfalter/.test(JSON.stringify(roomAt(`revealed:${type}`).live.reveal))) {
      expect(letters(one) + one.match(/data-map="[^"]*"/)).toContain("Zitronenfalter");
      expect(letters(other) + other.match(/data-map="[^"]*"/)).toContain("Quittengelee");
    }
  });
});

describe("the stage in the picture of a stream", () => {
  it("leaves out what the page around it has: scores, a clock, who has the buzzer", () => {
    for (const type of ROUND_TYPES) {
      const html = draw("picture", `buzz:${type}`);
      expect(html, type).not.toMatch(/data-entity|<button|<input/);
      expect(html, type).toBe(draw("picture", `ask:${type}`));
    }
  });

  it("says that votes are being counted once there is no time left to vote, and the question stays", () => {
    for (const type of ["choice", "number", "typeit", "spectrum", "map"]) {
      const text = (what, left) => letters(draw("picture", `${what}:${type}`, { left }));
      for (const over of [text("closing"), text("closing", null), text("ask", 0)]) {
        expect(over, type).toContain("Whatisit?");
        expect(over, type).toMatch(/counting/i);
      }
      // (nobody has voted, or nothing arrives from there: then there is nothing to count)
      for (const chat of [{ voters: 0 }, { gone: true }])
        expect(letters(draw("picture", `closing:${type}`, { chat })), type).not.toMatch(/counting/i);
      // (the table is done, and whoever types something now still has a say)
      for (const open of [text("ask"), text("closing", 4), text("review", 0)])
        expect(open, type).not.toMatch(/counting/i);
    }
  });

  it("tells the viewers of a guest what a chat does only if theirs is in the show", () => {
    const intro = (mine) => {
      const room = { ...roomAt("intro:choice"), mine };
      return letters(
        renderToStaticMarkup(within(<BigStage room={room} loud={false} scale={1} flying={false} instead={null} />)),
      );
    };
    expect(intro("host")).toContain("Thechattypes");
    expect(intro("jonas")).not.toContain("Thechattypes");
  });

  it("breaks a word only when there is no smaller type left", () => {
    const [large, small] = [64, 24].map((px) => ({ ask: px, say: px }));
    const fit = (...sizes) => renderToStaticMarkup(within(<Fit sizes={sizes} again="" />));
    expect(fit(large, small)).not.toContain("data-broken");
    expect(fit(small)).toContain("data-broken");
  });

  it("puts in front of an option what a viewer types for it", () => {
    const { signs } = roomAt("ask:choice");
    expect(letters(draw("picture", "ask:choice"))).toContain(`${signs[0]}red${signs[1]}green${signs[2]}blue`);
  });

  it("shows how a chat has voted, but not what it has typed", () => {
    expect(draw("picture", "revealed:choice", { way: "chat" })).toMatch(/width:75%.*width:25%.*width:0%/);
    expect(letters(draw("picture", "revealed:typeit", { way: "chat" }))).toMatch(/20%/);
    for (const way of Object.keys(WAYS))
      expect(letters(draw("picture", "revealed:typeit", { way }))).not.toContain(NONSENSE);
  });

  it("puts a ruler around the map only where somebody has to write where it is", () => {
    const ruler = /ABCDEFGHIJKLMNOPQRSTUVWX/;
    expect(letters(draw("picture", "ask:map"))).toMatch(ruler);
    expect(letters(draw("picture", "ask:map", { way: "table" }))).not.toMatch(ruler);
    expect(draw("picture", "ask:map")).toContain("&quot;grid&quot;:true");
    expect(draw("picture", "revealed:map")).toContain("&quot;grid&quot;:false");
  });

  it("says whose chats have answered in fewer words, if one of their names is too long for a plate", () => {
    const plates = (...streamers) => {
      const voices = streamers.map((streamer) => ({ ...CHAT, id: streamer, name: `Chat of ${streamer}`, streamer }));
      return letters(renderToStaticMarkup(within(<Plates voices={voices} says={() => null} />)));
    };
    expect(plates("Ada", "Jo")).toBe("ChatofAdaChatofJo");
    expect(plates("Ada", "Maximiliane")).toBe("AdaMaximiliane");
  });

  it("plays a minigame in a frame, or in the housing that an edition brings for it", () => {
    const play = (cabinet) => {
      const entities = [MARA, JONAS].map((one, i) => ({ ...one, from: 0, to: 10 * i }));
      const game = { variant: "invaders", entities, round: 3, caption: null, clock: () => 0, space: SIZES[1] };
      return renderToStaticMarkup(
        within(<Monitor cabinet={{ games: { invaders: {} }, ink: "ink", ...cabinet }} {...game} />),
      );
    };
    const framed = play({ frame: "of-tin" });
    expect(framed).toMatch(/<div class="[^"]*of-tin[^"]*">.*<canvas/);
    expect(words(framed)).toContain("★ INVASION CLEARED ★ Jonas 0 Mara 0");
    const housed = play({
      Case: ({ title, names, won, children }) => (
        <section data-won={won}>
          {[title, children, names].map((part, i) => (
            <Fragment key={i}>{part}</Fragment>
          ))}
        </section>
      ),
    });
    expect(housed).toMatch(/<section data-won="true">.*<canvas/);
    expect(housed).not.toContain("undefined");
    expect(words(housed)).toContain(" INVASION CLEARED Jonas 0 Mara 0"); // (its sign is too small for the stars)
  });
});

describe("the stage at a guest's desk", () => {
  it("begins a round with what everybody does in it, and that a chat has a say", () => {
    for (const [type, said] of Object.entries({ truefalse: "types TRUE or FALSE", map: "names a field" })) {
      for (const way of ["guests", "others"])
        expect(words(draw("seat", `intro:${type}`, { way })), type).toContain(`The chat ${said}`);
      expect(words(draw("seat", `intro:${type}`, { way: "table" })), type).not.toContain("The chat");
      expect(words(draw("tv", `intro:${type}`)), type).not.toContain("The chat");
      // (the viewers of a host whose own chat only watches would take that for themselves)
      expect(words(draw("picture", `intro:${type}`, { way: "others" })), type).not.toContain("The chat");
    }
    // (viewers can see the rules at work, a guest had better know them)
    const [guest, viewer] = ["seat", "picture"].map((view) => words(draw(view, "intro:hints")));
    expect(guest).toMatch(/easier/);
    expect(viewer).not.toMatch(/easier/);
  });

  it("has a round's results as large as the viewers, or only the scores where nothing may move", () => {
    const moving = draw("seat", "recap");
    expect(moving).toContain("qn-picture");
    expect(letters(moving)).toContain("ROUND3/20");
    vi.stubGlobal("document", {
      ...document,
      documentElement: { classList: { contains: (name) => name === "still", remove() {} } },
    });
    const still = letters(draw("seat", "recap")).replaceAll("&#x27;", "'");
    expect(still).not.toContain("ROUND3/20");
    for (const { name } of WAYS.guests) expect(still).toContain(name.replaceAll(" ", ""));
  });

  it("has everybody's name at the end, and that of the streamer for a chat", () => {
    for (const way of Object.keys(WAYS)) {
      const text = letters(draw("seat", "end", { way })).replaceAll("&#x27;", "'");
      for (const { name } of WAYS[way]) expect(text, way).toContain(name.replace(/'s chat$/, "").replaceAll(" ", ""));
    }
  });
});

describe("the page inside of the frame", () => {
  /** With everything that is only loaded when it is needed. */
  async function open(feed) {
    const frame = {};
    const parent = {};
    vi.stubGlobal("window", { innerWidth: 1176, innerHeight: 588, frameElement: feed ? frame : null, parent });
    if (feed) {
      const own = globalThis.window;
      vi.stubGlobal("window", parent);
      feedFrame(frame, feed);
      vi.stubGlobal("window", own);
    }
    const { prelude } = await prerender(within(<StagePage />));
    return new Response(prelude).text();
  }
  const feedOf = (room, view) =>
    createFeed(
      { room, view, scale: 1, loud: false, dark: true, lang: "en", edition: "classic" },
      { cue() {}, ready() {}, rain() {} },
    );

  it("is empty when there is no page around it", async () => {
    expect(await open(null)).toBe("");
  });

  it("shows nothing before the first round, and then what is asked", async () => {
    for (const view of ["seat", "picture"]) {
      const room = roomAt("ask:choice");
      const before = (stage) => ({ ...room.present, stage, q: undefined });
      for (const present of [null, before("lobby"), before("start")])
        expect(words(await open(feedOf({ ...room, present }, view))).trim(), view).not.toMatch(/red|What/);
      expect(letters(await open(feedOf(room, view))), view).toContain("Whatisit?");
    }
  });
});
