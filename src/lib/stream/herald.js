/* ====================================================================
   WHAT THE APP DOES ON TWITCH IN THE HOST'S NAME
   --------------------------------------------------------------------
   With the host's account (account.js) the app can post a few messages by
   itself during a show: how to play along, which round begins, who leads,
   who has won. And it can do some other things in the host's own channel.
   Here is what there is, which permission each of them needs, and what is
   said when; nothing here talks to Twitch (that is ownChannel.js).

   It is the host's name that stands in front of every message. So:

   - Everything is off until the host switches it on, and every text can be
     read and changed before anybody else sees it.
   - Every message begins with "[Quiz-Bot]", and so does a prediction: in
     Germany it has to be seen that a program writes with a person's account
     (§ 18 (3) MStV). Only what the host presses a button for does without.
   - One message in twenty seconds at the most, each thing once, and never
     one per question.
   - A message is never quicker than the picture. The viewers are some
     seconds behind, the chat isn't: who leads would be out before they
     have seen it.
   - Nothing about questions or answers, and no names of viewers. Players
     are named, nobody else.

   Pure and framework-free. Moments are Date.now().
   ==================================================================== */

import { leadersOf, rankStandings } from "../model.js";
import { MARK } from "./irc.js";
import { cleanName } from "./names.js";

/** Longer messages aren't taken by Twitch. */
const LONGEST = 500;
/** The app keeps quiet for so long (ms) after each message. */
const PAUSE = 20_000;
/** What couldn't be said by then isn't news any more. */
const STALE = 45_000;
/** How far (s) a stream is behind, as long as nobody has measured it. */
export const BEHIND = 10;
/** So many things that have been said are remembered. */
const MEMORY = 60;

const WRITE = "user:write:chat";

/**
 * All that can be switched on, in the order of the card.
 * `needs` = the permissions, as Twitch calls them. `words` = the {words} that its text may contain; what has none has no
 * text. `most` = so many characters. `posts` = a message in the chat, `pressed` = its text only appears when the host
 * presses a button, `of` = only counts with that one.
 */
export const EXTRAS = {
  start: { needs: [WRITE], words: ["quiz", "rounds"], most: LONGEST, posts: true },
  pin: { needs: [WRITE, "moderator:manage:chat_messages"], of: ["start"] },
  round: { needs: [WRITE], words: ["round", "rounds", "title", "quiz"], most: LONGEST, posts: true },
  result: { needs: [WRITE], words: ["leader", "points", "round", "rounds", "quiz"], most: LONGEST, posts: true },
  end: { needs: [WRITE], words: ["winner", "points", "quiz"], most: LONGEST, posts: true },
  loud: { needs: ["moderator:manage:announcements"], of: ["start", "round", "result", "end"] },
  clip: { needs: ["clips:edit"], words: ["quiz"], most: 100, pressed: true },
  ads: { needs: ["channel:read:ads"] },
  shout: { needs: ["moderator:manage:shoutouts"] },
  predict: { needs: ["channel:manage:predictions"], words: ["quiz"], most: 45 },
};
const ALL = Object.keys(EXTRAS);
/** The messages that are posted without anybody pressing a button. */
export const MESSAGES = ALL.filter((key) => EXTRAS[key].posts);

/** If a channel hasn't got one of these, it can be said why. */
const EXPLAINED = ["clip", "ads", "predict"];
/**
 * What there is to say when something has gone wrong with an extra: a key of i18n/show/account.js.
 * @param {string} key
 * @param {string} reason one of the TROUBLES in account.js
 */
export const troubleWith = (key, reason) =>
  reason === "unavailable" && EXPLAINED.includes(key) ? `account.not.${key}` : `account.trouble.${reason}`;

/**
 * What the host has chosen, as it is stored: which are on, and the texts that have been changed. (The others stay empty,
 * so that they follow the language of the page.)
 * @param {unknown} raw
 * @returns {{on: string[], texts: Record<string, string>}}
 */
export function normalizeExtras(raw) {
  const on = Array.isArray(raw?.on) ? raw.on : [];
  const texts = ALL.filter((key) => EXTRAS[key].words)
    .map((key) => [key, raw?.texts?.[key]])
    .filter(([, text]) => typeof text === "string" && text.trim())
    .map(([key, text]) => [key, text.slice(0, EXTRAS[key].most)]);
  return { on: ALL.filter((key) => on.includes(key)), texts: Object.fromEntries(texts) };
}

/** Is it switched on, and does that mean anything? (Nothing can be pinned if nothing is posted.) */
export const isOn = ({ on }, key) =>
  on.includes(key) && (!EXTRAS[key].of || EXTRAS[key].of.some((k) => on.includes(k)));

/** The permissions for all that is on. Never more than that: Twitch wants it, and so does the host. */
export const permissionsFor = (extras) => [
  ...new Set(ALL.filter((key) => isOn(extras, key)).flatMap((key) => EXTRAS[key].needs)),
];

/** At most so many characters, the way Twitch counts them, and no half emoji at the end. */
export const cut = (text, most) =>
  text.length <= most ? text : `${text.slice(0, most - 1).replace(/[\uD800-\uDBFF]$/, "")}…`;

const inOneLine = (text) =>
  String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();
/** Text as the app may post it: marked, in one line, not too long. "" = there is nothing to post. */
export function marked(text, most = LONGEST) {
  const line = inOneLine(text);
  if (!line || line === MARK) return "";
  return cut(line.startsWith(`${MARK} `) ? line : `${MARK} ${line}`, most);
}

/** What speaks of who is ahead. A chat that is the only player isn't ahead of anybody, so it is told in other words. */
const RANKS = ["result", "end"];
/**
 * The text that counts until the host has written another one: a key of i18n/show/account.js.
 * @param {string} key one of `EXTRAS` that has a text
 * @param {{chat?: string}[]} players `chat` = the channel whose chat it is, or whose chat plays together with this one
 */
export const usualText = (key, players) =>
  `account.text.${key}${RANKS.includes(key) && players.length === 1 && players[0].chat ? ".alone" : ""}`;
/** Does the chat of this channel play? Only then can it be asked to type its answers. */
export const playsAlong = (players, login) => players.some(({ chat }) => chat === login);

/**
 * What the texts can speak of, out of a game as the app keeps it. (Or out of a quiz and whoever will play it.)
 * @param {{id?: string, quiz: {title: string, rounds: {title: string, type: string}[]}, ri?: number,
 *   players: {name: string, score: number}[]}} game
 * @param {(type: string) => string} label what a round is called that has no title of its own
 */
export function factsOf({ id, quiz, ri = 0, players }, label) {
  const { title, type } = quiz.rounds[ri] ?? {};
  return {
    show: id,
    quiz: quiz.title,
    round: ri + 1,
    rounds: quiz.rounds.length,
    title: title || label(type),
    players,
  };
}

/**
 * The exact words. The host reads them beforehand, and the same ones are posted.
 * @param {string} key one of `EXTRAS` that has a text
 * @param {string} text with {words} in it; those that don't belong there are left out
 * @param {{quiz?: string, round?: number, rounds?: number, title?: string, players?: {name: string, score: number}[]}} facts
 *   `round` counts from 1, `title` is that round's
 * @param {string} [lang] how several names are joined
 * @returns {string|null} null: something the text speaks of doesn't exist (nobody leads), so there is nothing to say
 */
export function compose(key, text, facts, lang = "en") {
  const { words, most, pressed } = EXTRAS[key];
  const first = leadersOf(rankStandings(facts.players));
  const names = first.map(({ name }) => cleanName(name)).filter(Boolean);
  const leader = names.length ? new Intl.ListFormat(lang).format(names) : null;
  const known = { ...facts, leader, winner: leader, points: first[0]?.score };
  let hole = false;
  const said = text.replace(/\{(\w+)\}/g, (_, word) => {
    if (!words.includes(word)) return "";
    hole ||= known[word] == null || known[word] === "";
    return known[word];
  });
  if (hole) return null;
  return (pressed ? cut(inOneLine(said), most) : marked(said, most)) || null;
}

/**
 * Decides what is said, and when. One for the whole show; `due` has to be asked about once a second.
 * @param {object} [how]
 * @param {() => number} [how.now]
 * @param {{read: () => unknown, write: (value: object) => void}} [how.memory] so that nothing is said twice when the page
 *   is loaded anew in the middle of a show
 */
export function createHerald({ now = Date.now, memory } = {}) {
  const before = memory?.read();
  const said = Array.isArray(before?.said) ? before.said : [];
  let last = Number(before?.last) || -Infinity; // when the last message went out
  const waiting = new Map(); // kind → {once, text, at}
  const remember = (once) => {
    said.push(once);
    memory?.write({ said: said.slice(-MEMORY), last });
  };

  return {
    /**
     * A show begins. When the page is loaded anew in the middle of it, that may be said once more.
     * @param {string} [show] its id
     * @returns {boolean} it really does
     */
    begins(show = "") {
      if (said.includes(show)) return false;
      remember(show);
      return true;
    },

    /**
     * Something is to be seen in the picture now.
     * @param {string} kind one of `MESSAGES`
     * @param {string} text the host's, or the usual one
     * @param {ReturnType<typeof factsOf>} facts
     * @param {{lang?: string, behind?: number}} [how] `behind` = how many seconds the viewers are behind
     * @returns {boolean} it will be said
     */
    tell(kind, text, facts, { lang, behind = BEHIND } = {}) {
      const { show = "", round, rounds } = facts;
      const once = `${show}|${kind}|${kind === "round" || kind === "result" ? round : ""}`;
      if (!MESSAGES.includes(kind) || said.includes(once) || waiting.get(kind)?.once === once) return false;
      // (who leads after the last round has won, and that is what the last message says)
      if (kind === "result" && round >= rounds) return false;
      const message = compose(kind, text, facts, lang);
      if (!message) return false;
      const at = now() + (kind === "start" ? 0 : behind * 1000);
      if (kind === "end") waiting.clear();
      // (what comes first in the picture is said first, also when the host was quicker than expected)
      for (const one of waiting.values()) one.at = Math.min(one.at, at);
      waiting.delete(kind);
      waiting.set(kind, { once, text: message, at });
      return true;
    },

    /** @returns {{kind: string, text: string}|null} what has to be posted right now; it is handed out once */
    due() {
      const time = now();
      for (const [kind, { at }] of waiting) if (time > at + STALE) waiting.delete(kind);
      if (time < last + PAUSE) return null;
      const [next] = [...waiting].filter(([, { at }]) => at <= time).sort(([, a], [, b]) => a.at - b.at);
      if (!next) return null;
      const [kind, { once, text }] = next;
      waiting.delete(kind);
      last = time;
      remember(once);
      return { kind, text };
    },

    /** Is there anything left to say? */
    busy: () => waiting.size > 0,
    /** The show is over before its time: what hasn't been said yet doesn't matter any more. */
    hush: () => waiting.clear(),
  };
}
