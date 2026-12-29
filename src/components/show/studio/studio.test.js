/* The studio in every state it can be in. Streamers show their screen by accident, so whatever is on this page may be on
   a stream: no link, no key, no answer and no word that is to be hidden, neither in its text nor in an attribute. */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { SAMPLE } from "../../../data/sampleQuiz.js";
import { EDITIONS } from "../../../lib/edition.js";
import { normalizeQuiz } from "../../../lib/model.js";
import { foreignMedia } from "../../../lib/stream/rights.js";
import { clear } from "../../../lib/stream/rundown.js";
import { MOST_EXTRA, WAYS, normalizeStudio } from "../../../lib/stream/studio.js";
import { storage } from "../../../lib/storage.js";
import { I18nProvider } from "../../../i18n/I18nProvider.jsx";
import { EditionContext } from "../../EditionProvider.jsx";
import CopyResult from "../CopyResult.jsx";
import StudioView from "../StudioView.jsx";
import AiQuiz from "./AiQuiz.jsx";
import EndShow from "./EndShow.jsx";
import WhichQuiz from "./WhichQuiz.jsx";

vi.hoisted(() => {
  const location = { origin: "https://quiz.example", pathname: "/", href: "https://quiz.example/#/studio" };
  const localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.window = { innerWidth: 1280, innerHeight: 680, location, localStorage, addEventListener: () => {} };
});
const sound = vi.hoisted(() => ({ muted: false }));
vi.mock("../../../lib/sound.js", async (original) => ({ ...(await original()), isMuted: () => sound.muted }));
// (React wants to know what a store says on a server; here it says the same as anywhere)
vi.mock("react", async (original) => ({ ...(await original()), useSyncExternalStore: (_, read) => read() }));
// (thousands of pixels, and nothing in them that could be read)
vi.mock("../../pixelAvatar.jsx", async (original) => ({ ...(await original()), PixelSprite: ({ name }) => name }));

const SECRET = "Verrat";
const LINKS = { picture: "P".repeat(64), guest: "G".repeat(64), helper: "H".repeat(64) };
const YOUTUBE = `https://www.youtube.com/watch?v=${SECRET}-1234`;
const SPOTIFY = `https://open.spotify.com/track/${SECRET}1234567890123456`;

const quiz = (id, title, rounds) => normalizeQuiz({ id, title, rounds });
const question = { q: `${SECRET}?`, a: SECRET, points: 100 };
const MIXED = quiz("mixed", "Quer durch den Garten", [
  { type: "choice", questions: [{ q: `${SECRET}?`, options: [`${SECRET} A`, `${SECRET} B`], correct: 1 }] },
  { type: "typeit", questions: [{ q: `${SECRET}?`, a: SECRET, accept: [`${SECRET}e`] }] },
  { type: "classic", questions: [question, question] },
  { type: "clip", questions: [{ ...question, url: SPOTIFY, start: 0, end: 20, steps: 2 }] },
  { type: "hints", questions: [{ ...question, hints: [SECRET, { type: "audio", url: YOUTUBE }] }] },
  { type: "image", questions: [{ ...question, url: `https://example.com/${SECRET}.jpg` }] },
  { type: "jeopardy", categories: [{ name: SECRET, clues: [question, { ...question, media: { url: YOUTUBE } }] }] },
  { type: "whoknows", questions: [{ q: `${SECRET}?`, answers: [`${SECRET} 1`, `${SECRET} 2`] }] },
]);
const SONGS = quiz("songs", "Nur Musik", [{ type: "video", questions: [{ ...question, url: YOUTUBE }] }]);
/** The ids of some rounds, by the numbers that people know them by. */
const idsOf = ({ rounds }, ...numbers) => numbers.map((n) => rounds[n - 1].id);

const guest = (id, more) => ({
  id,
  row: id,
  role: "guest",
  standing: "in",
  invited: true,
  left: false,
  name: id,
  channel: id.toLowerCase(),
  color: null,
  emoji: null,
  word: null,
  sound: true,
  ready: true,
  lag: 95,
  cam: null,
  ...more,
});
const KNOCKS = { standing: "waiting", row: null, word: "ZITRONE 42", sound: false, ready: false, lag: null };
const GUESTS = [
  guest("Jonas"),
  guest("Elif", { sound: false, lag: 0 }),
  guest("Tim", { standing: "away" }),
  guest("Zoe", { standing: "away", left: true }),
  guest("Kim", { invited: false, ready: false }),
  guest("Tim2", { name: "Tim", invited: false }),
  guest("Pia", KNOCKS),
  guest("Jonas2", { ...KNOCKS, name: "jonas", channel: null }),
  guest("Nora", { role: "helper" }),
  guest("Ben", { ...KNOCKS, role: "helper" }),
];
const GAME = {
  ri: 1,
  stage: "question",
  quiz: MIXED,
  players: [
    { id: "host", name: "Mara", score: 300 },
    { id: "chat_mara", name: "Maras Chat", score: 450, chat: "mara" },
  ],
};
const VIEWERS = [{ id: "1", name: "Zuschauerin7", points: 900, place: 1, hidden: false }];

/** What the chat was asked, as a round. The guests are still to guess the answers. */
const asked = (id, more) => {
  const entries = [{ name: SECRET }, { name: `${SECRET} 2` }, { name: `${SECRET} 3` }];
  const questions = [{ q: `Was liegt in jeder Küche (${id})?`, points: 10, entries }];
  return { id, type: "toplist", title: "Was hat mein Chat gesagt?", questions, ...more };
};

const chat = (more, others = {}) => ({
  snapshot: { channels: { mara: { state: "on", here: 214, delay: 9.4, measured: 14, ...more }, ...others } },
});
const answered = (voters) => ({ snapshot: { aux: { chats: [{ login: "mara", voters }] } } });
const picture = (more) => ({ room: { picture: { there: false, onAir: false, seen: null, ...more } } });
const door = (state) => ({ room: { ...picture().room, show: { state, links: null } } }); // (nobody has come in yet)
const resting = (...logins) => ({ room: { hostShow: { chats: logins.map((login) => ({ login, state: "off" })) } } });
const now = Date.now();

/** What is different from an ordinary moment before a show. */
const STATES = {
  "with everything there": {},
  "for the first time": {
    settings: { channel: "", name: "", quizId: "" },
    snapshot: { link: "off", channels: {} },
    room: { guests: [] },
  },
  "while the chat is being joined": { snapshot: { link: "connecting", channels: {} } },
  "without such a channel": chat({ state: "missing" }),
  "with a suspended channel": chat({ state: "suspended" }),
  "without a way to the chat": { snapshot: { link: "lost" } },
  "when the chat's service says no": { snapshot: { link: "refused" } },
  "with every rule a chat can have": chat({
    emotesOnly: true,
    subsOnly: true,
    followers: 1440,
    slow: 30,
    unique: true,
  }),
  "with other rules": chat({ followers: 0, slow: 15 }),
  "with a chat where nobody writes": chat({ here: 0, measured: 0 }),
  "after I have written something myself": chat({ here: 0, tried: true }),
  "with one viewer": chat({ here: 1, measured: 0 }),
  "after a question that hardly anybody has answered": answered(3),
  "after a question that a single person has answered": answered(1),
  "with a slow chat": chat({ delay: 28 }),
  "in a rehearsal": { snapshot: { rehearsal: true } },
  "in the middle of a rehearsal": { snapshot: { rehearsal: true }, props: { game: GAME } },
  "while the show runs": { props: { game: GAME } },
  "in a break": { props: { game: GAME }, room: { cover: { card: "break" } } },
  "after the show": { props: { last: { ...GAME, stage: "end" } }, room: { cover: { card: "thanks", auto: true } } },
  "after a rehearsal": { props: { game: { ...GAME, show: { rehearsal: true } } } },
  "with a countdown": { room: { cover: { card: "soon", until: now + 5 * 60_000 } } },
  "when the time is up": { room: { cover: { card: "ads", until: now - 1000 } } },
  "while its room is being opened": door("opening"),
  "when another tab has it": door("elsewhere"),
  "when another tab plays it": { ...door("elsewhere"), props: { game: GAME } },
  "when its room can't be opened": door("failed"),
  "without a connection": { room: { status: "error" } },
  "with the picture on air": picture({ there: true, onAir: true, seen: now }),
  "with two pictures": picture({ there: true, seen: now, inObs: 2, loud: 2 }),
  "with two pictures that make a sound": {
    ...picture({ there: true, seen: now, inObs: 2, loud: 2 }),
    settings: { sound: "picture" },
  },
  "with a wide and an upright picture": {
    ...picture({ there: true, seen: now, inObs: 2, loud: 1 }),
    settings: { sound: "picture" },
  },
  "with the picture in a window": picture({ there: true, inObs: 0 }),
  "with an OBS that isn't allowed to change scenes": {
    ...picture({ there: true, seen: now, inObs: 1, lacks: "rights" }),
    settings: { scenes: { on: true, game: "Quiz", cover: "Pause" } },
  },
  "with an OBS that has other scenes": {
    ...picture({ there: true, seen: now, inObs: 1, lacks: "scenes" }),
    settings: { scenes: { on: true, game: "Quiz", cover: "Pause" } },
  },
  "with a picture that has never been anywhere": picture(),
  "just after the picture has gone": picture({ seen: now }),
  "a while after the picture has gone": picture({ seen: now - 5 * 60_000 }),
  "days after the picture has gone": picture({ seen: now - 3 * 86_400_000 }),
  "with all cameras": { settings: { cameras: "all", hostPlays: true } },
  "with cameras by VDO.Ninja": {
    settings: { cameras: "all", cams: "ninja" },
    room: { guests: [guest("Jonas", { cam: `${SECRET}Cam` })] },
  },
  "with my camera": { settings: { cameras: "mine" } },
  "with clips I may show": {
    settings: {
      rights: clear(
        MIXED,
        [],
        foreignMedia(MIXED).map(({ key }) => key),
        true,
      ),
    },
  },
  "with a server I know": { settings: { rights: ["example.com"] } },
  "with a quiz of which nothing is left": { settings: { quizId: "songs" } },
  "with rounds that are left out": { settings: { skip: { mixed: idsOf(MIXED, 1, 3) } } },
  "without any chat": { settings: { myChat: false, guestChats: "off" } },
  "with everything set differently": {
    settings: {
      myChat: false,
      hostPlays: true,
      guestChats: "team",
      seconds: 0,
      auto: false,
      pay: "share",
      names: "none",
      regulars: true,
      delays: { mara: 7 },
      scenes: { on: true, game: "Quiz", cover: "Pause" },
      open: true,
    },
  },
  "with more chats than fit on the board": {
    room: { guests: ["a", "b", "c", "d", "e", "f", "g"].map((id) => guest(`Gast_${id}`)) },
  },
  "with chats that sit out": resting("mara", "jonas"),
  "with guests' chats that can't play": chat(
    {},
    {
      jonas: { state: "missing" },
      elif: { state: "suspended" },
      gast: { state: "on", subsOnly: true, followers: 10, unique: true },
    },
  ),
  "when all guests are away": { room: { guests: [guest("Jonas", { standing: "away" })] } },
  "without a guest": { room: { guests: [] } },
  "with a crowd at the door": {
    room: { guests: ["a", "b", "c", "d"].map((id) => guest(`Gast_${id}`, KNOCKS)) },
  },
  "with a crowd in front of the mods' door": {
    room: { guests: ["a", "b", "c"].map((id) => guest(`Mod_${id}`, { ...KNOCKS, role: "helper" })) },
  },
  "with more people than places": { room: { guests: Array.from({ length: 12 }, (_, i) => guest(`Gast${i}`)) } },
  "with a round of my chat's answers": { settings: { extra: [asked("a")] } },
  "with as many of them as there can be": { settings: { extra: ["a", "b", "c", "d", "e"].map((id) => asked(id)) } },
  "with such a round in the middle of the show": {
    settings: { extra: [asked("a")] },
    props: { game: { ...GAME, show: { way: "guests" } } },
  },
  "with a card for the account": { props: { account: createElement("p", null, "Mein Konto") } },
};

const nothing = () => {};
const PROPS = {
  quizzes: [MIXED, SONGS],
  game: null,
  onImport: nothing,
  onStart: nothing,
  onResume: nothing,
  onBack: nothing,
  onEnd: nothing,
};

/** The props of StudioView in one of these states. */
function setUp({ settings, snapshot, room, props }, way) {
  const said = normalizeStudio({ way, channel: "mara", name: "Mara", quizId: "mixed", words: SECRET, ...settings });
  const { channels } = chat().snapshot;
  const now = {
    settings: said,
    link: "on",
    rehearsal: false,
    channels,
    names: { mine: VIEWERS, first: [], picture: null },
    ...snapshot,
  };
  return {
    ...PROPS,
    show: { get: () => now, subscribe: () => nothing },
    room: {
      sealed: true,
      status: "open",
      cover: null,
      guests: GUESTS,
      picture: { there: true, onAir: false, seen: 1 },
      show: { state: "open", links: LINKS },
      ...room,
    },
    ...props,
  };
}

/** The HTML of a part of the studio, or of all of it. */
function render(part, props, { lang = "de", edition = "classic" } = {}) {
  const wears = { edition, xmas: edition === "xmas", setEdition: nothing, follow: nothing };
  const page = createElement(I18nProvider, { lang }, createElement(part, props));
  return renderToStaticMarkup(createElement(EditionContext.Provider, { value: wears }, page));
}

/** What must not be on the page. (An address that anybody may know is one without a key.) */
function givesAway(page) {
  const html = page.replaceAll('href="#/privacy/viewers"', "");
  return [
    ...Object.values(LINKS).filter((key) => html.includes(key.slice(0, 20))),
    ...["#/live", "#/join", "#/host", "vdo.ninja/"].filter((part) => html.toLowerCase().includes(part)),
    ...(html.match(/\bhref=|@[\w-]+\.\w+/g) ?? []),
    ...(html.match(new RegExp(`${SECRET}.{0,40}`, "gi")) ?? []),
  ];
}
/** What of it somebody can see and press: all but what is in something `inert`. */
function live(html) {
  let depth = 0; // (in there)
  return html.replace(/<(\/?)[^>]*?(\/?)>|[^<]+/g, (part, ends, alone) => {
    const goesIn = !ends && !alone && part[0] === "<" && (depth > 0 || part.includes(' inert=""'));
    const hidden = goesIn || depth > 0;
    if (goesIn) depth++;
    else if (ends && depth) depth--;
    return hidden ? "" : part;
  });
}
/** The buttons that somebody can press. */
function buttonsOf(html) {
  const name = (attributes, inside) => attributes.match(/aria-label="([^"]*)"/)?.[1] ?? inside.replace(/<.*?>/g, "");
  const all = live(html).matchAll(/<button([^>]*)>(.*?)<\/button>/g);
  return [...all].map(([, how, inside]) => name(how, inside).trim());
}
const textOf = (html) => live(html).replace(/<.*?>/g, "");
/** What nobody wants to read: the key of a text that is missing, or something that isn't there. */
const nonsense = (html) => html.match(/\bshow\.\w+[\w.]*|\{\w+\}|\bundefined\b|\bNaN\b|\[object/g) ?? [];

// (it is rendered hundreds of times, and a computer may be busy with something else)
describe("the studio", { timeout: 60_000 }, () => {
  beforeAll(() => {
    vi.setSystemTime(now - 60_000); // (its room is open since then)
    render(StudioView, setUp({}, "chat"));
    vi.useRealTimers();
  });

  it("is tried with a quiz that has something to give away", () => {
    expect(foreignMedia(MIXED).length).toBeGreaterThanOrEqual(3);
    expect(givesAway(JSON.stringify([MIXED, LINKS])).length).toBeGreaterThan(10);
  });

  it.each(Object.keys(STATES))("gives nothing away %s", (state) => {
    // (with guests all of its cards are there)
    for (const [way, lang] of [...WAYS.map((way) => [way, "de"]), ["guests", "en"]]) {
      const html = render(StudioView, setUp(STATES[state], way), { lang });
      expect(html).toContain(lang === "de" ? "Mein Kanal" : "My channel");
      expect(givesAway(html)).toEqual([]);
      expect(nonsense(html)).toEqual([]);
      expect(html).not.toContain(VIEWERS[0].name);
    }
  });

  it("tells a screen reader which language it speaks", () => {
    for (const lang of ["de", "en"]) {
      expect(render(StudioView, setUp({}, "chat"), { lang })).toContain(`<div lang="${lang}"`);
    }
  });

  it("wears every edition", () => {
    for (const edition of EDITIONS) expect(render(StudioView, setUp({}, "guests"), { edition })).toContain("Jonas");
  });

  it("only says that everything is ready if there is nothing to be said against it", () => {
    const calm = { guests: [], picture: { there: true, onAir: false, seen: now, inObs: 1 } };
    const isReady = (state = {}, way = "chat") => {
      const given = setUp({ ...state, room: { ...calm, ...state.room } }, way);
      return textOf(render(StudioView, given)).includes("Alles bereit.");
    };
    for (const way of ["chat", "host"]) expect(isReady({}, way)).toBe(true);
    expect(isReady(STATES["with a wide and an upright picture"])).toBe(true);
    expect(isReady({ room: { guests: [guest("Jonas", { channel: null })] } }, "guests")).toBe(true);
    const wrong = [
      "without such a channel",
      "with a suspended channel",
      "without a way to the chat",
      "when the chat's service says no",
      "while the chat is being joined",
      "with every rule a chat can have",
      "with other rules",
      "without a connection",
      "when its room can't be opened",
      "with two pictures",
      "with two pictures that make a sound",
      "with the picture in a window",
      "with a picture that has never been anywhere",
      "with an OBS that isn't allowed to change scenes",
      "just after the picture has gone",
      "days after the picture has gone",
      "while its room is being opened",
      "with a quiz of which nothing is left",
      "with a crowd at the door",
      "with a crowd in front of the mods' door",
    ];
    for (const state of wrong) expect([state, isReady(STATES[state])]).toEqual([state, false]);
    const wrongWithGuests = ["with guests' chats that can't play", "when all guests are away", "without a guest"];
    for (const state of wrongWithGuests) expect([state, isReady(STATES[state], "guests")]).toEqual([state, false]);
    sound.muted = true;
    expect(isReady()).toBe(false);
    expect(isReady({ settings: { sound: "picture" } })).toBe(true);
    sound.muted = false;
  });

  it("offers a stranger nobody's place without asking", () => {
    const says = (jonas, knocks) => {
      const guests = [guest("Jonas", jonas), guest("Jonas2", { ...KNOCKS, name: "jonas", ...knocks })];
      return render(StudioView, setUp({ room: { guests } }, "guests"));
    };
    const doubt = "Jonas (jonas) ist schon drin.";
    // the same channel, and the one they were is gone: the same person with another device
    expect(says({ standing: "away" }, { channel: "jonas" })).not.toContain("Ist das jemand anderes?");
    expect(says({ standing: "away" }, { channel: "fremd" })).toContain("Jonas (jonas) war vorhin schon da.");
    // whoever is still here would be thrown out
    for (const channel of ["fremd", "jonas"]) {
      expect(says({}, { channel })).toContain(doubt);
      expect(says({}, { channel })).toContain("Jonas rauswerfen?");
    }
  });

  it("asks the host to write something, and says when it has come through", () => {
    const says = (state) => textOf(render(StudioView, setUp(STATES[state], "chat")));
    expect(says("with a chat where nobody writes")).toContain("Kommt es hier an?");
    expect(says("after I have written something myself")).toContain("Deine Nachricht ist angekommen.");
  });

  it("only says that a chat of one has a hard time once it has answered, and only if it plays against the host", () => {
    const says = (state, way) => textOf(render(StudioView, setUp(state, way)));
    const alone = "eine allein verliert fast jedes Mal gegen dich";
    expect(says(answered(1), "chat")).toContain(alone);
    expect(says(answered(1), "host")).not.toContain(alone);
    expect(says(answered(2), "chat")).not.toContain(alone);
    expect(says(STATES["with one viewer"], "chat")).not.toContain(alone);
  });

  it("asks a host who plays along to hide the chat, in which the answers are", () => {
    const says = (state, way) => textOf(render(StudioView, setUp(state, way)));
    const hide = "Blende deinen Chat aus, solange eine Frage läuft";
    expect(says(answered(8), "chat")).toContain(hide);
    expect(says(answered(8), "host")).not.toContain(hide);
  });

  it("never says of YouTube or Spotify that they may be shown", () => {
    const html = render(StudioView, setUp({}, "guests"));
    expect(html).toContain("Auf eigenes Risiko zeigen");
    expect(html).not.toContain("Das darf ich zeigen");
    expect(html).not.toContain("Alles aus Runde"); // (there is only one of them in each round)
  });

  it("says that there are two pictures in OBS, unless they belong together", () => {
    const says = (state) => textOf(render(StudioView, setUp(STATES[state], "chat")));
    expect(says("with two pictures")).toContain("2-mal in OBS");
    expect(says("with two pictures that make a sound")).toContain("Sonst hört man jeden Ton doppelt");
    expect(says("with a wide and an upright picture")).not.toContain("2-mal in OBS");
  });

  it("calls a picture back that OBS already has, instead of asking for another one", () => {
    const says = (state) => textOf(render(StudioView, setUp(STATES[state], "chat")));
    expect(says("with a picture that has never been anywhere")).toContain("Zieh mich nach OBS");
    expect(says("with the picture in a window")).toContain("Zieh mich nach OBS");
    for (const state of ["a while after the picture has gone", "days after the picture has gone"]) {
      expect(says(state)).not.toContain("Zieh mich nach OBS");
      expect(says(state)).toContain("Öffne OBS");
    }
  });

  it("gives the picture a moment to speak up, before it says that it isn't there", () => {
    const says = (state) => textOf(render(StudioView, setUp(STATES[state], "chat")));
    const looksForIt = "Bild: Wird gesucht …";
    expect(says("while its room is being opened")).toContain(looksForIt);
    vi.setSystemTime(now - 55_000); // (the page has just been loaded again)
    expect(says("a while after the picture has gone")).toContain(looksForIt);
    expect(says("with a picture that has never been anywhere")).toContain("Zieh mich nach OBS");
    vi.useRealTimers();
    expect(says("a while after the picture has gone")).not.toContain(looksForIt);
  });

  it("says who knocks while the show runs as well, but nothing about starting it", () => {
    const says = (state, way) => textOf(render(StudioView, setUp({ ...STATES["while the show runs"], ...state }, way)));
    expect(says({}, "guests")).toContain("Pia (pia) klopft an.");
    const calm = says({ room: { ...picture().room, guests: [] } }, "guests");
    for (const word of ["Starten geht trotzdem", "Alles bereit", "Noch ist kein Gast da"])
      expect(calm).not.toContain(word);
  });

  it("takes a rehearsal's game for what it is", () => {
    const says = (state) => textOf(render(StudioView, setUp(STATES[state], "chat")));
    expect(says("in the middle of a rehearsal")).toContain("Zurück zur Probe");
    expect(says("after a rehearsal")).not.toContain("Zurück zur");
  });

  it("says which chats only play from the next start on", () => {
    const says = (state) => textOf(render(StudioView, setUp(state, "guests")));
    const text = says(STATES["while the show runs"]);
    expect(text).toContain("jonas · Chat spielt ab dem nächsten Start mit");
    expect(text).toContain("Chat verbunden"); // (mine is in the game)
    const other = says({ ...STATES["while the show runs"], settings: { channel: "mara_neu" } });
    expect(other).not.toContain("Chat verbunden");
    expect(other).not.toContain("Chat wird verbunden");
  });

  it("says which chats sit out, and who hasn't got a place", () => {
    const text = (state, way) => render(StudioView, setUp(STATES[state], way));
    const [rests, crowd] = ["with chats that sit out", "with more people than places"];
    expect(text(rests, "guests")).toContain("Dein Chat setzt gerade aus.");
    expect(text(rests, "guests")).toContain("jonas · Chat setzt aus");
    expect(text(rests, "host")).toContain("Dein Chat setzt aus, und sonst spielt niemand.");
    // ten of twelve have one
    expect(text(crowd, "guests").match(/hat keinen Platz am Tisch</g)).toHaveLength(2);
    expect(text(crowd, "chat")).not.toContain("hat keinen Platz am Tisch");
  });

  it("says why OBS doesn't change its scenes, where nobody would find out otherwise", () => {
    // (whoever knocks comes first)
    const page = ({ room, ...state }) => render(StudioView, setUp({ ...state, room: { ...room, guests: [] } }, "chat"));
    for (const [state, why] of [
      ["with an OBS that isn't allowed to change scenes", "OBS lässt das Bild noch keine Szenen wechseln"],
      ["with an OBS that has other scenes", "gibt es in OBS nicht"],
    ]) {
      const html = page(STATES[state]);
      expect(textOf(html)).toContain("wechseln noch nicht");
      expect(textOf(html)).toContain("OBS wechselt die Szenen noch nicht von allein.");
      expect(html).toContain(why);
    }
    expect(textOf(page(STATES["with everything set differently"]))).toContain("wechseln von allein");
  });

  it("leaves a show alone that another tab has", () => {
    const buttons = (state) => buttonsOf(render(StudioView, setUp(STATES[state], "chat")));
    // (what a button says after it has been pressed is in there as well)
    const has = (list, names) => names.filter((name) => list.some((one) => one.startsWith(name)));
    const there = buttons("when another tab plays it");
    expect(there).toContain("Hier weitermachen");
    expect(has(there, ["Show starten"])).toEqual(["Show starten"]); // (it only says why it can't)
    expect(there.length).toBeLessThan(8);
    const names = ["Zurück zur Show", "Von vorn anfangen", "Show beenden", "Link kopieren"];
    expect(has(there, names)).toEqual([]);
    expect(has(buttons("while the show runs"), [...names, "Proben"])).toEqual(names);
    // (nobody rehearses in the middle of a show)
    expect(buttons("with everything there")).toContain("Proben");
    expect(buttons("in the middle of a rehearsal")).toContain("Proben");
  });

  it("leaves out what may not be shown, and says how much that is", () => {
    const text = (state) => render(StudioView, setUp(STATES[state], "chat")).replace(/<.*?>/g, "");
    const usual = text("with everything there");
    expect(usual).toContain("Clips von anderswonicht dabei, eine Frage fehlt");
    expect(usual).toContain("Bilder von fremden Servernnicht dabei, eine Frage fehlt");
    expect(usual).toContain("Bilder von example.com zeigen");
    expect(text("with a server I know")).toContain("Bilder von fremden Servern1 von 1 dabei");
    expect(text("with clips I may show")).toMatch(/Clips von anderswo(\d+) von \1 dabei/);
  });

  it("lets rounds be left out this time, all but one, and none of a game that is running", () => {
    const rounds = (more, props) => {
      const html = live(render(StudioView, setUp({ settings: more, props }, "chat")));
      const all = html.matchAll(/<button type="button" aria-pressed="(\w+)" title="Runde (\d)"( disabled)?/g);
      return [...all].map(([, on, n, stays]) => `${n}${on === "true" ? "" : " out"}${stays ? " stays" : ""}`);
    };
    const facts = (skip) => textOf(render(StudioView, setUp({ settings: { skip } }, "chat")));
    expect(rounds()).toEqual(["1", "2", "3", "5", "7"]); // (the others have something in them that can't be shown, or played)
    expect(rounds({ skip: { mixed: idsOf(MIXED, 1, 3) } })).toEqual(["1 out", "2", "3 out", "5", "7"]);
    expect(rounds({ skip: { songs: idsOf(MIXED, 1, 3) } })).toEqual(rounds());
    expect(rounds({ skip: { mixed: idsOf(MIXED, 1, 2, 3, 7) } })).toEqual([
      "1 out",
      "2 out",
      "3 out",
      "5 stays",
      "7 out",
    ]);
    expect(facts({})).toContain("5 Runden, etwa");
    expect(facts({})).toContain("Tipp auf eine Runde, um sie diesmal wegzulassen.");
    expect(facts({ mixed: idsOf(MIXED, 1, 3) })).toContain("3 Runden, etwa");
    expect(facts({ mixed: idsOf(MIXED, 1, 2, 3, 7) })).toMatch(/Eine Runde, etwa.*Eine Runde muss bleiben\./);
    expect(rounds({ skip: { mixed: idsOf(MIXED, 1) } }, { game: GAME })).toEqual([]);
  });

  it("only offers something to say to chats that play", () => {
    const text = (settings, way = "guests") => render(StudioView, setUp({ settings }, way));
    expect(text({})).toContain("Chats, ihr spielt gegeneinander und gegen uns.");
    expect(text({ guestChats: "team" })).toContain("Jeder Chat spielt für seinen Streamer.");
    expect(text({ guestChats: "off" })).toContain("Ich frage, ihr antwortet im Chat.");
    expect(text({ guestChats: "off", myChat: false })).not.toContain("Zum Ansagen und Kopieren");
    expect(text({}, "chat")).toContain("Chat, ihr spielt gegen mich.");
  });

  it("warns whoever has a browser that keeps nothing", () => {
    const warns = () => live(render(StudioView, setUp({}, "chat"))).includes("lässt diese Seite nichts behalten");
    expect(warns()).toBe(false);
    const { name } = storage;
    storage.name = "memory";
    expect(warns()).toBe(true);
    storage.name = name;
  });

  it("lets the chat make a round for the guests, and only for them", () => {
    const page = (state, way = "guests") => render(StudioView, setUp(STATES[state], way));
    const row = /^Frag deinen Chat/;
    const calm = "with everything there";
    expect(buttonsOf(page(calm)).filter((name) => row.test(name))).toEqual([
      "Frag deinen Chateine Runde für deine Gäste",
    ]);
    for (const way of ["chat", "host"]) expect(buttonsOf(page(calm, way)).filter((name) => row.test(name))).toEqual([]);
    const isOff = (html) =>
      /<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*(Jetzt fragen|Noch eine Frage)/.test(html);
    expect(isOff(page(calm))).toBe(false);
    expect(isOff(page("without any chat"))).toBe(true);
    expect(page("without any chat")).toContain("Dafür muss ein Chat mitspielen.");
    expect(isOff(page("with chats that sit out"))).toBe(false); // (Elif's plays)

    const one = page("with a round of my chat's answers");
    expect(textOf(one)).toContain("eine Runde fertig");
    expect(one).toContain("Was liegt in jeder Küche (a)?");
    expect(one).toContain("3 Antworten zu erraten");
    expect(one).toContain('aria-label="„Was liegt in jeder Küche (a)?“ weglassen"');
    const joins = "Auch das Spiel, das gerade läuft, bekommt diese Runde.";
    expect(one).not.toContain(joins);
    expect(page("with such a round in the middle of the show")).toContain(joins);

    expect(STATES["with as many of them as there can be"].settings.extra).toHaveLength(MOST_EXTRA);
    const full = page("with as many of them as there can be");
    expect(textOf(full)).toContain("5 Runden fertig");
    expect(full).toContain("5 Runden reichen für einen Abend.");
    expect(isOff(full)).toBe(true);
  });

  it("shows the way to the account when nobody else may read the chat", () => {
    const { account } = STATES["with a card for the account"].props;
    const says = (props) =>
      buttonsOf(render(StudioView, setUp({ snapshot: { link: "refused", channels: {} }, props }, "chat")));
    expect(says({ account })).toContain("Zum Konto");
    expect(says({})).not.toContain("Zum Konto");
  });

  it("has quizzes to choose from that say what language they are in, and when they were played", () => {
    const says = (played, lang) => {
      const settings = normalizeStudio({ quizId: "mixed", played });
      const studio = { quizzes: [MIXED, SONGS, SAMPLE], quiz: MIXED, settings, set: nothing, take: nothing };
      const html = render(WhichQuiz, { studio, onAi: nothing, onClose: nothing }, { lang });
      expect([...givesAway(html), ...nonsense(html)]).toEqual([]);
      return textOf(html);
    };
    const german = says({ songs: "2020-02-05" }, "de");
    expect(german).toMatch(/Nur Musik.*gespielt am 5\.2\.2020.*Friday Night Sampler.*Englisch/);
    expect(german.match(/Englisch|gespielt/g)).toHaveLength(2);
    expect(german).toMatch(/Datei laden.*Mit KI machen/);
    expect(says({}, "en")).not.toMatch(/English|German|played/);

    // … and so does the one that is chosen, but for the one that is being played
    const card = (state) =>
      textOf(render(StudioView, setUp({ settings: { played: { mixed: "2020-02-05" } }, ...state }, "chat")));
    expect(card()).toContain("gespielt am 5.2.2020");
    expect(card({ props: { game: GAME } })).not.toContain("gespielt am");
  });

  it("lets somebody else ask an AI for a quiz if the host plays along", () => {
    const says = (settings, lang = "de") => {
      const studio = { settings: normalizeStudio(settings), take: nothing };
      const html = render(AiQuiz, { studio, onClose: nothing }, { lang });
      expect(nonsense(html)).toEqual([]);
      return textOf(html);
    };
    const [other, check] = ["Dann lass das jemand anders machen und lade die Datei.", "Auch eine KI irrt sich."];
    for (const way of [{ way: "chat" }, { way: "guests", hostPlays: true }]) {
      expect(says(way)).toContain(other);
      expect(says(way)).not.toContain(check);
    }
    for (const way of [{ way: "host" }, { way: "guests" }]) {
      expect(says(way)).not.toContain(other);
      expect(says(way)).toContain(check);
    }
    // (the prompt speaks the language of the page)
    expect(says({})).toContain("Schreib ein Quiz, das ein Streamer live mit seinem Chat spielt.");
    expect(says({}, "en")).toContain("Write a quiz that a streamer plays live with their chat.");
  });

  describe("at its end", () => {
    /** The dialog: after this game, with these guests, and in the state of `setUp`. */
    const dialog = ({ guests = [], ...more }, state, lang) => {
      const { show, room } = setUp(state ?? {}, "guests");
      const studio = { snapshot: show.get(), set: nothing, room, guests, game: null, last: null, ...more };
      const html = render(EndShow, { studio, onClose: nothing, onEnd: nothing }, { lang });
      expect([...givesAway(html), ...nonsense(html)]).toEqual([]);
      return textOf(html);
    };
    const copies = "Ergebnis kopieren";
    const withNames = "Mit den Top-Zuschauern";
    const alone = { ...GAME, players: [GAME.players[1]] };
    const rehearsed = { snapshot: { rehearsal: true } };

    it("names the top viewers if the host asks for them, or if there is hardly anything else to tell", () => {
      for (const game of [{ game: GAME }, { last: GAME }]) {
        const text = dialog(game);
        for (const part of ["1. Maras Chat: 450\n2. Mara: 300", copies, withNames]) expect(text).toContain(part);
        expect(text).not.toContain(VIEWERS[0].name);
      }
      expect(dialog({ game: alone })).toContain("1. Maras Chat: 450Top-Zuschauer\n1. Zuschauerin7: 900");
      expect(dialog({ game: alone })).toContain(withNames);
      const [only, nobody] = [dialog({}), dialog({}, { snapshot: { names: { mine: [] } } })];
      for (const part of ["1. Zuschauerin7: 900", copies]) expect(only).toContain(part);
      expect(only).not.toContain(withNames); // (without them there would be nothing left)
      for (const text of [nobody, dialog({ game: GAME }, rehearsed)]) expect(text).not.toContain(copies);
    });

    it("says when and where it was, in the language of the page", () => {
      const over = { last: { ...GAME, stage: "end" } };
      const settings = { played: { mixed: "2026-12-29" } };
      expect(dialog(over, { settings })).toContain("Quizabend am 29.12.2026 auf twitch.tv/mara\nQuer durch den Garten");
      expect(dialog(over, { settings }, "en")).toContain("Quiz night on 29 December 2026 at twitch.tv/mara\nQuer");
      expect(dialog(over, { settings: { ...settings, channel: "" } })).toContain("Quizabend am 29.12.2026\nQuer");
    });

    it("has a line to raid each guest who was at the table", () => {
      const raids = (more, state) => dialog({ guests: GUESTS, ...more }, state).match(/\/raid \w+?(?=Kopiert)/g) ?? [];
      const theirs = ["jonas", "elif", "tim", "zoe", "kim", "tim2"].map((login) => `/raid ${login}`);
      expect(raids()).toEqual(theirs); // (nobody who only knocks, no mod)
      expect(raids({ guests: [guest("Jonas"), guest("Jon", { channel: "jonas" }), guest("Mara")] })).toEqual([
        theirs[0],
      ]);
      expect(raids({ guests: [guest("Jonas", { channel: null })] })).toEqual([]);
      expect(raids({}, rehearsed)).toEqual([]);
    });

    it("offers new links to those who were there, the way the host wanted it the last time", () => {
      const titles = { guest: "Nächstes Mal ein neuer Link für Gäste", helper: "Auch für Mods ein neuer" };
      const switches = (roles, renew) => {
        const { show, room } = setUp({ settings: { renew } }, "guests");
        const studio = { snapshot: show.get(), room, guests: roles.map((role) => ({ role })), game: null, last: null };
        const html = render(EndShow, { studio, onClose: nothing, onEnd: nothing });
        const isOn = (title) =>
          html
            .split(title)[1]
            .match(/<input[^>]*>/)[0]
            .includes("checked");
        return Object.keys(titles).flatMap((kind) => (html.includes(titles[kind]) ? [kind, isOn(titles[kind])] : []));
      };
      expect([switches([]), switches(["guest"])]).toEqual([[], ["guest", true]]);
      expect(switches(["helper", "guest"])).toEqual(["guest", true, "helper", false]);
      expect(switches(["helper", "guest"], { guest: false, helper: true })).toEqual(["guest", false, "helper", true]);
    });

    it("has the same to copy below the podium", () => {
      const buttons = (game, state = {}, way = "chat") =>
        buttonsOf(render(CopyResult, { show: setUp(state, way).show, game })).map((name) =>
          name.replace(/Kopiert$/, ""),
        );
      expect(buttons(GAME)).toEqual([copies, "Mit Top-Zuschauern kopieren"]);
      expect(buttons(alone)).toEqual([copies]); // (they are in there already)
      expect(buttons(GAME, { snapshot: { names: { mine: [] } } })).toEqual([copies]);
      expect(buttons(GAME, rehearsed)).toEqual([]);
    });
  });
});
