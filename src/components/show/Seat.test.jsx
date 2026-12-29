/* A guest's whole page, drawn at every moment there is. There is no browser here, so nothing moves and nobody can press
   anything: what somebody has answered is put on their pad by the test. The stage is a page of its own (StageFrame.jsx) and
   has its own tests. */

import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n/I18nProvider.jsx";
import { LANGS } from "../../i18n/strings.js";
import { onCue } from "../../lib/cues.js";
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
import { normalizeState } from "../../lib/roomState.js";
import { optionSigns } from "../../lib/stream/chatRound.js";
import { showLive, showState } from "../../lib/stream/payload.js";
import { EditionContext } from "../EditionProvider.jsx";
import Seat from "./Seat.jsx";
import { handsOf, readSeat } from "./seatSteps.js";

/** What this browser remembers, what has been answered on the pad, what the stage was given, and if all lasts already. */
const page = vi.hoisted(() => ({ kept: null, answered: null, stage: null, lasts: false }));
vi.mock("./useSeatMemory.js", () => ({ useSeatMemory: () => [page.kept, () => {}] }));
vi.mock("./useLong.js", () => ({ useLong: (what) => page.lasts || what === null })); // (as it is in the first moment)
vi.mock("../useAnswer.js", async (original) => {
  const { useAnswer } = await original();
  return { useAnswer: (props) => ({ ...useAnswer(props), ...page.answered }) };
});
vi.mock("./StageFrame.jsx", () => ({
  default(props) {
    page.stage = props;
    return <div data-stage={props.view} />;
  },
}));
vi.mock("../LeafletMap.jsx", () => ({ default: ({ answer }) => <div data-pin={JSON.stringify(answer)} /> }));
vi.mock("../pixelAvatar.jsx", () => ({ PixelSprite: () => null, Hat: () => null })); // (hundreds of little squares)

vi.setConfig({ testTimeout: 60_000 }); // (often there are other tests at the same time)

/* ---- a game with a question of every kind, once with this answer and once with that one ---- */

const truths = [
  { name: "Zitronenfalter", number: 4711, at: 0 },
  { name: "Quittengelee", number: 90417, at: 1 },
];
const questionOf = (type, { name, number, at }) => ({
  ...{ q: "What is it?", a: name, answer: name, note: name, correct: at, points: 10 },
  ...({
    hints: { hints: ["one", "two", name] },
    connect: { clues: ["one", "two", name] },
    choice: { options: ["red", "green", "blue"] },
    crowdsays: { options: ["red", "green", "blue"] },
    number: { answer: number, unit: "km" },
    map: { name, lat: 40 + at, lng: 11 + at },
    spectrum: { left: "cold", right: "hot", target: 20 + 50 * at },
    toplist: { entries: [name, `${name} two`].map((one) => ({ name: one, value: String(number) })) },
    whoknows: { answers: [name, `${name} two`] },
    anythingle: { target: { name }, pool: [] },
  }[type] ?? {}),
});
const roundOf = (type, truth) => {
  const round = { ...makeRound(type), title: `Round: ${type}`, timer: 25 };
  if (type !== "jeopardy") return { ...round, questions: [questionOf(type, truth)] };
  return { ...round, categories: [{ name: "Kitchen", questions: [{ clue: "What is it?", answer: truth.name }] }] };
};
const QUIZZES = truths.map((truth) =>
  normalizeQuiz({ id: "quiz", title: "The Friday Quiz", rounds: ROUND_TYPES.map((type) => roundOf(type, truth)) }),
);

const CHAT = { login: "mira_live", color: "#0ea5e9" };
const PLAYERS = [
  { id: "host", name: "Mara", score: 30, color: "#6366f1", emoji: "ghost", deviceIds: ["host"] },
  { id: "mira", name: "Mira", score: 20, color: "#0ea5e9", emoji: "robot", deviceIds: ["laptop"] },
  { id: "ole", name: "Ole", score: 10, color: "#a855f7", emoji: "alien", deviceIds: ["ole"] },
  { id: `chat:${CHAT.login}`, name: "Mira's chat", score: 5, color: CHAT.color, emoji: "chat", chat: CHAT.login },
];

/* ---- the moments ---- */

const AROUND = [
  ...["hello", "soon", "lobby", "launch", "board", "standings", "recap", "end", "break", "ads", "thanks"],
  ...["survey", "surveyBefore"], // (the chat is asked something, in the middle of a game or before it)
];
/** While a question is asked, and nobody may know the answer yet. */
const ASKING = ["ask", "mine", "theirs", "wrong", "sits", "closing", "review", "gone", "offline"];
const MOMENTS = [
  ...AROUND,
  ...ROUND_TYPES.flatMap((type) => ["intro", ...ASKING, "revealed"].map((what) => `${what}:${type}`)),
];
const STAGES = {
  ...{ soon: "lobby", lobby: "lobby", surveyBefore: "lobby", launch: "start" },
  ...{ intro: "intro", board: "board" },
};
/** What lies over the picture, if it isn't a card of the same name. */
const SURVEY = { card: "survey", question: "Which game?", seconds: 60, people: 3 };
const COVERS = { survey: SURVEY, surveyBefore: SURVEY };
for (const card of ["soon", "break", "ads", "thanks"]) COVERS[card] = { card };
const LOCKED = { mine: "laptop", theirs: "ole" };
/** The key of the picture for the guest's own stream. */
const KEY = `P${"k3Y".repeat(21)}`;

const sent = (message) => JSON.parse(JSON.stringify(message));

/** What useSeat returns at a moment, made with the functions that the host's page and useSeat use themselves. */
function roomAt(moment, { truth = 0, me, ...more } = {}) {
  const [what, type = "choice"] = moment.split(":");
  const stage = STAGES[what] ?? (["end", "thanks"].includes(what) ? "end" : "question");
  const saved = normalizeGame({
    ...{ id: "game", quiz: QUIZZES[truth], ri: ROUND_TYPES.indexOf(what === "board" ? "jeopardy" : type), stage },
    ...{ tile: { ci: 0, qi: 0 }, revealed: ["revealed", "standings", "recap"].includes(what), players: PLAYERS },
  });
  const game = { ...saved, stage }; // (in the lobby, there is no game yet that could be saved)
  const q = stage === "question" ? currentQuestion(game) : null;
  const options = { truefalse: ["True", "False"], higherlower: ["Higher", "Lower"] }[type] ?? q?.options;
  const signs = options ? optionSigns(options, 0) : null;
  const present = normalizePresent(sent(buildPresentQ(game, { careful: true, signs })));
  const live = normalizeLive(
    sent(
      buildLive(game, {
        ...{ value: 10, review: what === "review", closing: what === "closing", launch: what === "launch" },
        ...{ showStandings: what === "standings", recap: what === "recap", volume: 80 },
        results: [{ id: "mira", pts: 12, said: 1, off: 0, ms: 900 }],
      }),
    ),
  );
  const chat = { ...CHAT, id: `chat:${CHAT.login}`, name: "Mira's chat", voters: 17, sits: what === "sits" };
  const show = showState({
    ...{ title: "The Friday Show", lang: "en", sound: "host", cameras: "none" },
    cover: COVERS[what] ? { ...COVERS[what], until: Date.now() + 90_000 } : null,
    cast: PLAYERS.map(({ id, chat, ...one }) => ({
      ...{ ...one, id, host: id === "host", chat: !!chat },
      channel: ["mira", chat && id].includes(id) ? CHAT.login : null,
    })),
  });
  const hand = handsOf({ roundType: type });
  const open = ["ask", "mine", "theirs", "wrong", "sits", "gone", "offline"].includes(what) && hand !== "talk";
  const state = normalizeState({
    ...{ phase: open ? hand : "idle", qKey: present.qKey, asked: "1", quick: true, misses: what === "wrong" ? 1 : 0 },
    options: type === "spectrum" ? ["cold", "hot"] : options,
    ...{ lockedBy: LOCKED[what], out: what === "wrong" ? ["laptop"] : [], scores: PLAYERS },
  });
  return {
    ...{ status: what === "offline" ? "connecting" : "connected", alive: what !== "gone", sealed: true },
    ...{ launching: what === "launch", edition: "classic", show, signs, late: false, scores: state.scores },
    present: what === "hello" ? null : present,
    live: { ...live, show: q && showLive({ ask: { phase: "choice" }, chats: [chat], voters: 17 }) },
    state,
    ...{ qKey: state.qKey, opened: "", opens: null }, // (it has opened already)
    deviceId: "laptop",
    me: { id: "laptop", row: "mira", name: "Mira", role: "guest", word: "KIWI 42", standing: "in", ...me },
    ...{ hostNow: Date.now, buzz() {}, sendPin() {}, sendAnswer() {}, knock() {}, leave() {}, tell() {} },
    pictureLink: () => `#/live/${KEY}`,
    ...more,
  };
}

/* ---- the page ---- */

const draw = (room, { lang = "en", edition = "classic", ...props } = {}) =>
  renderToStaticMarkup(
    <EditionContext value={{ edition, xmas: edition === "xmas", setEdition() {}, follow() {} }}>
      <I18nProvider lang={lang}>
        <Seat room={room} {...props} />
      </I18nProvider>
    </EditionContext>,
  );
/** Only what can be read. */
const words = (html) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
/** The same without gaps: a headline comes word by word, and the two words of a guest letter by letter. */
const letters = (html) => words(html).replaceAll(" ", "");

const looks = { name: "Mira", channel: "mira_live", color: "#0ea5e9", emoji: "robot" };
const remembers = (more) => (page.kept = readSeat({ ...looks, ...more }));
const checked = () => ({ check: { id: "laptop", at: Date.now(), sound: true } });

beforeEach(() => {
  remembers(checked());
  Object.assign(page, { answered: null, lasts: false });
});

describe("a guest's page", () => {
  it("can be drawn at every moment, in both languages", () => {
    for (const lang of LANGS)
      for (const moment of MOMENTS) {
        page.lasts = moment === "hello"; // (or there is nothing to see of it, see below)
        const html = draw(roomAt(moment), { lang });
        expect(html, moment).not.toMatch(/undefined|NaN|\[object|\{\w+\}/);
        expect(words(html), moment).not.toMatch(/\b(?:show|start|toy)\.\w/); // (a text that nobody has written)
        expect(html, moment).not.toContain(KEY);
        expect(html, moment).toContain('data-stage="seat"'); // (it stays where it is, or it would load all over again)
      }
  });

  it("is the same whatever the answer is, until that is out", () => {
    for (const moment of ROUND_TYPES.flatMap((type) => ["intro", ...ASKING].map((what) => `${what}:${type}`)))
      expect(draw(roomAt(moment, { truth: 1 })), moment).toBe(draw(roomAt(moment)));
    const out = truths.map((_, truth) => JSON.stringify(roomAt("revealed:number", { truth }).live));
    expect(out[0]).not.toBe(out[1]); // (they are different answers)
  });

  it("is the same whatever this guest has picked, as long as they want it covered", () => {
    const picks = {
      choice: [0, 2],
      number: [7, 4711],
      typeit: ["yes", "Something rather long"],
      spectrum: [3, 98],
      map: [
        { lat: 1, lng: 2 },
        { lat: -33.8, lng: 151.2 },
      ],
    };
    for (const [type, both] of Object.entries(picks))
      for (const late of [false, true]) {
        const pages = (hide) =>
          both.map((pick) => {
            page.answered = { answer: pick, answerSent: true, myPin: type === "map" ? pick : null, pinSent: true };
            remembers({ ...checked(), hide });
            return draw(roomAt(`ask:${type}`, { late }));
          });
        const [one, another] = pages(true);
        expect(one, type).toBe(another);
        const [seen, other] = pages(false);
        expect(seen, type).not.toBe(other); // (otherwise this test would be looking at the wrong thing)
      }
  });

  it("says what to do, and who has the buzzer", () => {
    const says = (moment, more) => letters(draw(roomAt(moment, more)));
    expect(says("ask:classic")).toContain("Thebuzzerisopen");
    expect(says("mine:classic")).toContain("Youhavethebuzzer!");
    expect(says("theirs:classic")).toContain("Olewasfaster");
    expect(says("wrong:classic")).toContain("Notquite");
    expect(says("ask:choice")).toMatch(/Whatdoyoupick\?.*KeysAtoC,or1to3\..*red.*green.*blue/);
    page.answered = { answer: 1, answerSent: true };
    expect(says("ask:choice")).toContain("Youranswerisin");
    expect(says("ask:choice", { late: true })).toContain("Stillonitsway");
    expect(says("gone:choice")).toContain("Thehostisgoneforamoment");
    expect(says("offline:choice")).toContain("Yourconnectionisgone");
  });

  it("asks nobody what the chat is asked, only not to read it now, before the game as well", () => {
    for (const moment of ["survey", "surveyBefore"]) {
      const says = letters(draw(roomAt(moment)));
      expect(says, moment).toContain("Pleasedon&#x27;tpeek");
      expect(says, moment).not.toContain("Whichgame");
    }
    expect(letters(draw(roomAt("surveyBefore")))).not.toContain("Offwegoin"); // (nothing starts when it ends)
    expect(letters(draw(roomAt("lobby")))).not.toContain("peek");
  });

  it("knows that we have answered, even if it was loaded again since", () => {
    const after = (type, answered, live) => {
      const room = roomAt(`ask:${type}`);
      return letters(draw({ ...room, live: { ...room.live, answered, ...live } }));
    };
    for (const hide of [true, false]) {
      remembers({ ...checked(), hide });
      for (const type of ["choice", "number", "typeit", "spectrum", "map"]) {
        const ours = after(type, ["mira"]);
        expect(ours, type).toContain("Youranswerisin");
        // (what is written goes into a field: an empty one would look as if nothing had been said)
        expect(ours.includes("Changeit"), type).toBe(["number", "typeit", "spectrum"].includes(type));
        expect(after(type, ["ole"]), type).not.toContain("Youranswerisin");
        expect(after(type, ["mira"], { qKey: "the last one" }), type).not.toContain("Youranswerisin");
      }
    }
  });

  it("keeps a question to itself until it opens for everybody, and only the buzzer is there already", () => {
    const early = (moment) => letters(draw(roomAt(moment, { opened: "one", opens: null })));
    for (const type of ROUND_TYPES) {
      const talk = ["whoknows", "anythingle", "toplist"].includes(type);
      early(`ask:${type}`);
      expect(page.stage.covered, type).toBe(!talk);
      draw(roomAt(`ask:${type}`));
      expect(page.stage.covered, type).toBe(false);
    }
    expect(early("ask:classic")).toContain("Thebuzzerisabouttoopen");
    expect(early("ask:choice")).toContain("Getready");
    expect(early("ask:choice")).not.toContain("blue");
  });

  it("covers what they are typing as well, until they say otherwise", () => {
    page.answered = { answer: "Rudolph", begun: true };
    const field = () => draw(roomAt("ask:typeit")).match(/<input[^>]*value="Rudolph"[^>]*>/)[0];
    expect(field()).toContain("text-security:disc");
    for (const more of [{ veil: false }, { hide: false }]) {
      remembers({ ...checked(), ...more });
      expect(field()).not.toContain("text-security");
    }
  });

  it("begins with a check of buzzer and sound, once in an evening", () => {
    remembers();
    expect(letters(draw(roomAt("lobby")))).toContain("Pressspaceonce");
    remembers(checked());
    expect(letters(draw(roomAt("lobby")))).toContain("Allset!");
  });

  it("leaves room for their own camera in the picture for their stream, once they have taken that", () => {
    const lobby = () => words(draw(roomAt("lobby")));
    expect(lobby()).toContain("Do you stream, too?");
    expect(lobby()).not.toContain("Leave room for my camera");
    remembers({ ...checked(), gap: true });
    expect(lobby()).toMatch(/Leave room for my camera.*1304.*192.*512.*288/); // (where it belongs)
  });

  it("says so when there is no chair for them", () => {
    const room = roomAt("ask:choice");
    const live = { ...room.live, standings: room.live.standings.filter(({ id }) => id !== "mira") };
    expect(letters(draw({ ...room, live, me: { ...room.me, row: "nobody" } }))).toContain("Thetableisfull");
  });

  it("shows them which channel they have brought along, and says so if it doesn't exist", () => {
    const lobby = (missing) => {
      const room = roomAt("lobby");
      const cast = room.show.cast.map((one) => ({ ...one, missing: missing && one.channel === CHAT.login }));
      return draw({ ...room, show: { ...room.show, cast } });
    };
    expect(words(lobby(false))).toContain(CHAT.login);
    expect(words(lobby(false))).not.toContain("There is no channel");
    expect(lobby(false)).toContain("Their chat plays along");
    expect(words(lobby(true))).toContain(`There is no channel called ${CHAT.login}`);
    expect(lobby(true)).not.toContain("Their chat plays along");
  });

  it("speaks about their line only if it is slow, and stays so", () => {
    const says = (lag) => words(draw(roomAt("lobby", { lag })));
    expect(says(400)).not.toContain("Your connection"); // (the page has only just been loaded)
    page.lasts = true;
    expect(says(400)).toContain("Your connection is slow");
    for (const lag of [undefined, null, 90]) expect(says(lag)).not.toContain("Your connection");
  });

  it("tells the stage how loud it is, and keeps it quiet behind a break", () => {
    remembers({ ...checked(), volume: 0.5 });
    draw(roomAt("ask:video"));
    expect(page.stage).toMatchObject({ view: "seat", loud: true, room: { live: { volume: 40 } } });
    for (const moment of ["break", "ads", "thanks", "launch"]) {
      draw(roomAt(moment));
      expect(page.stage.loud, moment).toBe(false);
    }
  });

  it("has the settings at hand during a break, when there is time for them", () => {
    // (what stands behind a card can't be pressed: that is the first `inert` part of the page)
    const inFront = (moment) =>
      draw(roomAt(moment))
        .split(/<header[^>]* inert=""/)[1]
        ?.split("</header>")[1] ?? "";
    for (const moment of ["break", "ads", "survey"])
      expect(inFront(moment), moment).toMatch(/<\/svg>Settings<\/button>/);
    expect(inFront("thanks")).toContain("Thanks");
    expect(inFront("thanks")).not.toContain("Settings");
  });

  it("lets us hear what happens, but not twice what our own pad has played already", () => {
    const heard = [];
    const stop = onCue((kind) => heard.push(kind));
    for (const moment of ["mine:classic", "theirs:classic"]) {
      draw(roomAt(moment));
      heard.push(moment);
      for (const kind of ["buzz", "wrong", "wrong", "correct"]) page.stage.cues(kind);
    }
    stop();
    expect(heard.filter((kind) => kind !== "crew" && kind !== "here")).toEqual(
      ["mine:classic", "wrong", "correct", "theirs:classic", "buzz", "wrong", "wrong", "correct"], // (the first two were us)
    );
  });

  it("offers a camera only if the host gets ours that way, and loads nothing for it", () => {
    const withCam = (moment, whose) => {
      const room = roomAt(moment);
      const cast = room.show.cast.map((one) => (one.id === whose ? { ...one, cam: "Abc0123456789xyz" } : one));
      return draw({ ...room, show: { ...room.show, cast } });
    };
    expect(words(withCam("lobby", "mira"))).toContain("Show yourself in the show");
    for (const html of [withCam("lobby", "ole"), withCam("thanks", "mira"), draw(roomAt("lobby"))])
      expect(html).not.toMatch(/camera|VDO/i);
    for (const moment of ["lobby", "ask:choice", "break"])
      expect(withCam(moment, "mira"), moment).not.toMatch(/vdo\.ninja|Abc0123456789xyz|allow="/);
  });
});

describe("in front of the door", () => {
  const STANDINGS = [null, "new", "waiting", "refused", "out", "old"];
  const PLACES = [null, "asked", "in", "left", "refused", "out"];

  it("there is a page for every case, in both languages and every edition, and none of them shows a key", () => {
    for (const lang of LANGS)
      for (const edition of EDITIONS)
        for (const standing of STANDINGS)
          for (const was of PLACES) {
            remembers({ place: was && { id: "laptop", was, at: Date.now() } });
            const html = draw(roomAt("lobby", { me: { standing } }), { lang, edition });
            const where = `${standing}, after ${was}`;
            expect(html, where).not.toMatch(/undefined|NaN|\[object|\{\w+\}|data-stage/);
            expect(words(html), where).not.toMatch(/\b(?:show|start|toy)\.\w/);
            expect(html, where).not.toContain(KEY);
            expect(letters(html).includes("KIWI42"), where).toBe(standing === "waiting" && was !== "left");
          }
  });

  it("what they said the last time is there, and nobody is told that something is wrong before they have tried", () => {
    const door = () => draw(roomAt("lobby", { me: { standing: "new", word: null } }));
    expect(door()).toMatch(/value="Mira".*value="mira_live"/);
    page.kept = readSeat(null);
    expect(door()).not.toMatch(/aria-invalid="true"|disabled=""/);
  });

  it("whoever has mistyped something can put it right, once they are outside", () => {
    const says = (standing, was) => {
      remembers({ place: was && { id: "laptop", was, at: Date.now() } });
      return words(draw(roomAt("lobby", { me: { standing } })));
    };
    for (const [standing, was] of Object.entries({ waiting: "asked", in: "left", refused: "asked", out: "in" }))
      expect(says(standing, was), was).toContain("Change something");
    expect(says("in", "left")).toContain("Mira · mira_live"); // (they see what it was)
    expect(says("old", null)).not.toContain("Change something");
  });

  it("nobody knocks where nobody hears them", () => {
    const again = (ago) => {
      remembers({ place: { id: "laptop", was: "refused", at: Date.now() - ago } });
      return draw(roomAt("lobby", { me: { standing: "refused" } }));
    };
    expect(again(1000)).toContain('disabled=""');
    expect(again(61_000)).not.toContain('disabled=""');
  });

  it("is quiet once another tab has their seat, wherever they were, and can have it back", () => {
    for (const moment of ["lobby", "ask:choice", "break"]) {
      const html = draw(roomAt(moment), { onHere() {} });
      expect(letters(html), moment).toContain("Thispageisopeninanothertab");
      expect(words(html), moment).toContain("Go on here");
      expect(html, moment).not.toContain("data-stage"); // (that is what makes the sounds)
    }
  });

  it("whoever comes in stays where they are until everything is there, and reads nothing that isn't true", () => {
    for (const missing of ["state", "present", "live"]) {
      const html = draw(roomAt("ask:choice", { [missing]: null }));
      expect(words(html), missing).toContain("One moment");
      expect(html, missing).not.toContain("data-stage");
    }
  });

  it("shows nothing until it knows who they are: maybe they have been in already", () => {
    const html = draw(roomAt("lobby", { me: { id: null, standing: null } }));
    expect(letters(html)).not.toMatch(/[a-z]/i);
  });

  it("a link that has lost its last part is explained", () => {
    for (const room of [null, roomAt("lobby", { status: "error", me: { id: null, standing: null } })])
      expect(letters(draw(room))).toContain("Openyourinvitationoncemore");
  });

  it("there is room for what every page of the app has to say, until they are in", () => {
    const foot = <a href="#/privacy">Privacy</a>;
    expect(draw(roomAt("lobby", { me: { standing: "new" } }), { foot })).toContain("#/privacy");
    expect(draw(roomAt("lobby"), { foot })).not.toContain("#/privacy");
  });
});
