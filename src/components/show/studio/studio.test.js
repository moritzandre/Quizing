/* The studio in every state it can be in. Streamers show their screen by accident, so whatever is on this page may be on
   a stream: no link, no key, no answer and no word that is to be hidden, neither in its text nor in an attribute. */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EDITIONS } from "../../../lib/edition.js";
import { normalizeQuiz } from "../../../lib/model.js";
import { foreignMedia } from "../../../lib/stream/rights.js";
import { clear } from "../../../lib/stream/rundown.js";
import { WAYS, normalizeStudio } from "../../../lib/stream/studio.js";
import { storage } from "../../../lib/storage.js";
import { I18nProvider } from "../../../i18n/I18nProvider.jsx";
import { EditionContext } from "../../EditionProvider.jsx";
import StudioView from "../StudioView.jsx";
import EndShow from "./EndShow.jsx";

vi.hoisted(() => {
  const location = { origin: "https://quiz.example", pathname: "/", href: "https://quiz.example/#/studio" };
  const localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.window = { innerWidth: 1280, innerHeight: 680, location, localStorage, addEventListener: () => {} };
});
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

const chat = (more) => ({
  snapshot: { channels: { mara: { state: "on", here: 214, delay: 9.4, measured: 14, ...more } } },
});
const picture = (more) => ({ room: { picture: { there: false, onAir: false, seen: null, ...more } } });
const door = (state) => ({ room: { show: { state, links: null } } });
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
  "with three viewers": chat({ here: 3, measured: 0 }),
  "with a slow chat": chat({ delay: 28 }),
  "in a rehearsal": { snapshot: { rehearsal: true } },
  "in the middle of a rehearsal": { snapshot: { rehearsal: true }, props: { game: GAME } },
  "while the show runs": { props: { game: GAME } },
  "in a break": { props: { game: GAME }, room: { cover: { card: "break" } } },
  "after the show": { props: { last: { ...GAME, stage: "end" } } },
  "while its room is being opened": door("opening"),
  "when another tab has it": door("elsewhere"),
  "when another tab plays it": { ...door("elsewhere"), props: { game: GAME } },
  "when its room can't be opened": door("failed"),
  "without a connection": { room: { status: "error" } },
  "with the picture on air": picture({ there: true, onAir: true, seen: now }),
  "with two pictures": { ...picture({ there: true, seen: now, inObs: 2 }), settings: { sound: "picture" } },
  "with the picture in a window": picture({ there: true, seen: now, inObs: 0 }),
  "with an OBS that isn't allowed to change scenes": {
    ...picture({ there: true, seen: now, inObs: 1, lacks: "rights" }),
    settings: { scenes: { on: true, game: "Quiz", cover: "Pause" } },
  },
  "with an OBS that has other scenes": {
    ...picture({ there: true, seen: now, inObs: 1, lacks: "scenes" }),
    settings: { scenes: { on: true, game: "Quiz", cover: "Pause" } },
  },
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
  "with more people than places": { room: { guests: Array.from({ length: 12 }, (_, i) => guest(`Gast${i}`)) } },
  "with a card for the account": { props: { account: createElement("p", null, "Mein Konto") } },
};

const nothing = () => {};
const PROPS = {
  quizzes: [MIXED, SONGS],
  game: null,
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
function givesAway(html) {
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
/** What nobody wants to read: the key of a text that is missing, or something that isn't there. */
const nonsense = (html) => html.match(/\bshow\.\w+[\w.]*|\{\w+\}|\bundefined\b|\bNaN\b|\[object/g) ?? [];

// (it is rendered hundreds of times, and a computer may be busy with something else)
describe("the studio", { timeout: 60_000 }, () => {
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

  it("wears every edition", () => {
    for (const edition of EDITIONS) expect(render(StudioView, setUp({}, "guests"), { edition })).toContain("Jonas");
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
    const text = (state) => live(render(StudioView, setUp(STATES[state], "chat")));
    const [forbidden, others] = [
      "with an OBS that isn't allowed to change scenes",
      "with an OBS that has other scenes",
    ];
    for (const state of [forbidden, others]) {
      expect(text(state)).toContain("wechseln noch nicht");
      expect(text(state)).toContain("OBS wechselt die Szenen noch nicht von allein.");
    }
    expect(text("with everything set differently")).toContain("wechseln von allein");
  });

  it("leaves a show alone that another tab has", () => {
    const buttons = (state) => buttonsOf(render(StudioView, setUp(STATES[state], "chat")));
    // (what a button says after it has been pressed is in there as well)
    const has = (list, names) => names.filter((name) => list.some((one) => one.startsWith(name)));
    const there = buttons("when another tab plays it");
    expect(there).toContain("Hier weitermachen");
    expect(there).toContain("Show starten"); // (it only says why it can't)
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

  it("only offers something to say to chats that play", () => {
    const text = (settings, way = "guests") => render(StudioView, setUp({ settings }, way));
    expect(text({})).toContain("Chats, ihr spielt gegeneinander und gegen uns.");
    expect(text({ guestChats: "team" })).toContain("Jeder Chat spielt für seinen Streamer.");
    expect(text({ guestChats: "off" })).toContain("Ich frage, ihr antwortet.");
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

  it("shows the way to the account when nobody else may read the chat", () => {
    const { account } = STATES["with a card for the account"].props;
    const says = (props) =>
      buttonsOf(render(StudioView, setUp({ snapshot: { link: "refused", channels: {} }, props }, "chat")));
    expect(says({ account })).toContain("Zum Konto");
    expect(says({})).not.toContain("Zum Konto");
  });

  it("only names the best viewers at the end if the host asks for them", () => {
    const { show, room } = setUp({}, "guests");
    const studio = { snapshot: show.get(), room, guests: room.guests };
    for (const last of [null, GAME]) {
      const html = render(EndShow, { studio, last, onClose: nothing, onEnd: nothing });
      expect(html.includes("Maras Chat: 450")).toBe(!!last);
      expect(html).not.toContain(VIEWERS[0].name);
      expect([...givesAway(html), ...nonsense(html)]).toEqual([]);
    }
  });
});
