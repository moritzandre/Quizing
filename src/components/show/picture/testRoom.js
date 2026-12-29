/* ====================================================================
   THE ROOM OF A SHOW AT ANY MOMENT, for the tests of the picture
   --------------------------------------------------------------------
   What usePresenterRoom would return right then. It is made with the
   functions that the host's page and the picture use as well, so it has no
   shape that the real one couldn't have.

   Whatever is an answer can be recognized: it says SECRET, or is NUMBER.
   ==================================================================== */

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
} from "../../../lib/model.js";
import { chatAsked, optionSigns } from "../../../lib/stream/chatRound.js";
import { showLive, showNames, showState } from "../../../lib/stream/payload.js";

export const SECRET = "Quittengelee";
export const NUMBER = 90417;

/* ---- a round of every kind ---- */

const URL = "https://example.org/a.png";
const ANSWERS = {
  hints: { answer: SECRET, hints: ["one", "two", "three"] },
  connect: { answer: SECRET, clues: ["one", "two", "three"] },
  choice: { options: ["red", "green", "blue", "white"], correct: 1 },
  truefalse: { correct: 1, note: SECRET },
  higherlower: { correct: 1, note: SECRET },
  number: { answer: NUMBER, unit: "km" },
  map: { name: SECRET, lat: 48, lng: 11 },
  whoknows: { answers: [SECRET, `${SECRET} two`] },
  anythingle: { target: { name: SECRET }, pool: [] },
  crowdsays: { options: ["red", "green", "blue"] },
  typeit: { answer: SECRET },
  spectrum: { left: "cold", right: "hot", target: 71 },
  toplist: { entries: [{ name: SECRET, aliases: [], value: "1" }] },
};
const roundOf = (type) => {
  const round = { ...makeRound(type), title: `Round: ${type}`, timer: 25 };
  if (type === "jeopardy") {
    const questions = [100, 200].map((points) => ({ clue: "What is it?", answer: SECRET, points }));
    return { ...round, categories: [{ name: "Kitchen", questions }] };
  }
  const q = { q: "What is it?", a: SECRET, url: URL, urlA: URL, urlB: URL, points: 10, ...ANSWERS[type] };
  return { ...round, questions: [q, q] };
};
const QUIZ = normalizeQuiz({ id: "quiz", title: "The Friday Quiz", rounds: ROUND_TYPES.map(roundOf) });

/* ---- who takes part ---- */

const MARA = { id: "host", name: "Mara", channel: "mara_plays", color: "#6366f1", emoji: "ghost", host: true };
const JONAS = { id: "jonas", name: "Jonas", channel: "jonas_live", color: "#0ea5e9", emoji: "robot", cam: "jonasCam1" };
const ELIF = { id: "elif", name: "Elif", channel: "elif_live", color: "#f43f5e", emoji: "skull" };
const OLE = { id: "ole", name: "Ole", channel: null, color: "#a855f7", emoji: "alien" };
const chatOf = ({ name, channel, color, host }) => {
  return { id: `chat:${channel}`, name: `${name}'s chat`, channel, color, emoji: "chat", host, chat: true };
};

/** The ways to play, and who is at the table then. */
export const WAYS = {
  chat: [MARA, chatOf(MARA)],
  crowd: [{ ...MARA, asks: true }, chatOf(MARA)],
  guests: [{ ...MARA, asks: true }, chatOf(MARA), JONAS, chatOf(JONAS), ELIF, chatOf(ELIF), OLE],
  table: [MARA, JONAS, ELIF], // (no chat plays)
  others: [{ ...MARA, asks: true }, JONAS, chatOf(JONAS), OLE], // (the host's own chat only watches)
};

/* ---- the moments ---- */

const AROUND = ["soon", "lobby", "start", "launch", "board", "standings", "recap", "end", "break", "ads", "thanks"];
const INSIDE = ["intro", "ask", "closing", "review", "buzz", "chatbuzz", "wrong", "gone", "revealed"];
export const MOMENTS = [...AROUND, ...ROUND_TYPES.flatMap((type) => INSIDE.map((what) => `${what}:${type}`))];
/** After these, everybody knows the answer. */
export const isOut = (moment) => /^(revealed|standings|recap)/.test(moment);

const STAGES = { soon: "lobby", lobby: "lobby", start: "start", launch: "start", intro: "intro", board: "board" };
const COVERS = ["soon", "break", "ads", "thanks"];

const sent = (message) => JSON.parse(JSON.stringify(message));

/**
 * @param {string} moment one of MOMENTS: `ask:choice` = a question has been put, `closing:choice` = the table is done, the
 *   chats aren't, `wrong:choice` = the first chat sits out
 * @param {object} [more]
 * @param {keyof typeof WAYS} [more.way]
 * @param {boolean} [more.leaky] what the chats have said arrives before it may be shown
 * @param {object} [more.votes] what differs in `live.show`: `{left, voters, late, moment, ask}`
 * @param {object[]} [more.said] what the chats have said, one after the other
 * @param {object} [more.live] what differs in `live`, and `more.show` in `state.show`
 * @returns {object}
 */
export function roomAt(moment, { way = "chat", leaky = false, votes = {}, said = [], live, show, ...more } = {}) {
  const [what, type = "choice"] = moment.split(":");
  const cast = WAYS[way];
  const chats = cast.filter((one) => one.chat);
  const stage = STAGES[what] ?? (["end", "thanks"].includes(what) ? "end" : "question");
  const revealed = isOut(moment);
  const ri = ROUND_TYPES.indexOf(what === "board" ? "jeopardy" : type);
  const saved = normalizeGame({
    id: "game",
    quiz: QUIZ,
    ri,
    qi: 0,
    stage,
    revealed,
    hintsShown: 2,
    tile: type === "jeopardy" && stage === "question" ? { ci: 0, qi: 0 } : null,
    players: cast
      .filter((one) => !one.asks)
      .map(({ chat, channel, ...one }, i) => ({ ...one, score: 10 * (i + 1), ...(chat ? { chat: channel } : {}) })),
  });
  const game = { ...saved, stage }; // (in the lobby, there is no game yet that could be saved)
  const q = stage === "question" ? currentQuestion(game) : null;
  const options = { truefalse: ["True", "False"], higherlower: ["Higher", "Lower"] }[type] ?? q?.options;
  const signs = q && options?.length ? optionSigns(options, 0) : null;
  const asked = q && chats.length ? chatAsked(QUIZ.rounds[ri], q, { options }) : null;

  const theirs = (i) => ({ value: 1, share: 0.6, counts: [20, 60, 20], right: true, ...said[i] });
  const ballot = asked && {
    ask: { phase: asked.phase, type, signs, unit: q.unit ?? "" },
    clock:
      revealed || asked.phase === "buzz"
        ? null
        : { secs: 20, left: votes.left ?? (what === "closing" ? 4 : 13), run: true },
    chats: chats.map((one, i) => ({
      ...one,
      login: one.channel,
      voters: 100 - 20 * i,
      sits: what === "wrong" && i === 0,
      ...(revealed || leaky ? theirs(i) : {}),
    })),
    voters: 100,
    late: revealed ? 2 : 0,
    ...votes,
  };

  const present = normalizePresent(sent(buildPresentQ(game, { careful: true, signs })));
  const news = normalizeLive(
    sent(
      buildLive(game, {
        value: 10,
        showStandings: what === "standings",
        recap: what === "recap",
        recapRound: 3,
        recapTotal: 20,
        review: what === "review",
        closing: what === "closing",
        launch: what === "launch",
        answered: what === "ask" ? ["jonas"] : [],
        clock: { secs: 25, left: 17, run: true },
      }),
    ),
  );
  const holder = { buzz: cast.find((one) => !one.chat && !one.asks), chatbuzz: chats[0] }[what] ?? null;
  return {
    status: "open",
    alive: what !== "gone",
    launching: what === "launch",
    edition: "classic",
    present,
    live: { ...news, show: ballot || votes.moment ? showLive(sent({ ...ballot, ...votes })) : null, ...live },
    show: showState(
      sent({
        title: "The Friday Show",
        lang: "en",
        dark: true,
        cover: COVERS.includes(what) ? { card: what, until: null } : null,
        sound: "host",
        cameras: "none",
        cast,
        ...show,
      }),
    ),
    signs,
    names: showNames({ qKey: present.qKey, first: [], top: [] }),
    buzzer: holder,
    out: what === "wrong" ? [(chats[0] ?? cast[0]).id] : [],
    misses: 0,
    mine: "host",
    me: { id: "picture", row: null, name: "", role: null, word: "KIWI 42", standing: null },
    hostNow: Date.now,
    tellHost() {},
    ...more,
  };
}
