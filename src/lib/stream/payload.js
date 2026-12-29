/* ====================================================================
   WHAT A SHOW ADDS TO THE MESSAGES OF ITS ROOM
   --------------------------------------------------------------------
   A show is played in a room like any other game, and has a little more to
   say: how the picture is to look, what the chats are asked and how they
   are doing, what helpers have to know, and, to the host's own picture
   alone, which viewers are ahead.

   Each of these messages is a list of its fields here. The same list makes
   it on the host's side and checks it on the other one, so nothing gets out
   that isn't meant to, and nothing gets in that somebody has made up.

   Pure and framework-free.
   ==================================================================== */

import { num, numOrNull, str } from "../model.js";
import { MAX_NAME, cleanName } from "./names.js";

/** The most that take part and score: more rows can't be read on a phone. */
export const MOST_PLAYERS = 10;

/** What can lie over the picture while nothing is asked: before the show, in a break, during ads, and at the end. */
export const COVERS = ["soon", "break", "ads", "thanks"];

/* ---- fields ---- */

/** Exactly these fields, each of them checked. Whatever isn't an object is null. */
const form = (fields) => (raw) =>
  raw && typeof raw === "object" && !Array.isArray(raw)
    ? Object.fromEntries(Object.entries(fields).map(([name, read]) => [name, read(raw[name])]))
    : null;
const listOf = (most, read) => (raw) =>
  (Array.isArray(raw) ? raw : [])
    .slice(0, most)
    .map(read)
    .filter((one) => one !== null);
/** One of these words; otherwise the first of them. */
const oneOf =
  (...words) =>
  (raw) =>
    words.includes(raw) ? raw : words[0];
/** A text of this kind, or nothing at all. */
const like = (pattern) => (raw) => (typeof raw === "string" && pattern.test(raw) ? raw : null);

const text = (most) => (raw) => str(raw).slice(0, most);
/** Somebody's name, or that of their chat: "The chat of" and a name. */
const name = (raw) => cleanName(raw, MAX_NAME + 15);
const id = text(64);
const yes = (raw) => raw === true;
const count = (raw) => Math.max(0, Math.round(num(raw, 0)));
const share = (raw) => (numOrNull(raw) === null ? null : Math.max(0, Math.min(1, +raw)));
const color = like(/^#[0-9a-f]{6}$/i);
const sprite = like(/^[a-z]{1,20}$/);
const login = (raw) => like(/^[a-z0-9_]{1,25}$/)(raw) ?? "";
/** What stands in front of the options: "A" or "1". */
const signs = (raw) => (Array.isArray(raw) ? raw.slice(0, 8).map((sign) => str(sign).slice(0, 2)) : null);
/** What a chat has answered: an option, a number, a field of the map, or words that were right. */
const answer = (raw) => (typeof raw === "number" && Number.isFinite(raw) ? raw : str(raw).slice(0, 60) || null);

/** What lies over the picture: one of the cards, or what the host asks the chat right now (components/show/SurveyCard.jsx). */
const cover = (raw) => {
  const until = numOrNull(raw?.until);
  if (raw?.card !== "survey") return COVERS.includes(raw?.card) ? { card: raw.card, until } : null;
  return {
    card: "survey",
    until,
    question: text(90)(raw.question),
    seconds: count(raw.seconds),
    people: count(raw.people),
  };
};

/**
 * What lies over the picture while the host asks the chat something. The picture hears once when that ends, and counts
 * down by itself.
 * @param {?object} was what came out of this the last time
 * @param {{question: ?string, left: number, seconds: number, people: number}} now how things stand, see `onAsk` of
 *   components/show/useSurvey.js. Without a question there is nothing to be seen any more
 * @param {number} at what the host's clock says
 */
export function surveyCover(was, { question, left, seconds, people }, at) {
  if (!question) return null;
  // (if the host has heard enough, it is over at once)
  const until = was?.question !== question ? at + left * 1000 : left > 0 ? was.until : Math.min(was.until, at);
  return { card: "survey", question, seconds, people, until };
}

/* ---- the messages ---- */

/** `state.show`: the frame of the show, for everybody in the room. */
export const showState = form({
  title: text(120),
  lang: oneOf("en", "de"),
  dark: yes,
  rehearsal: yes, // the chats are made up
  cover,
  sound: oneOf("host", "picture"),
  upright: yes, // there are only upright pictures in OBS, so they make the sounds
  cameras: oneOf("none", "mine", "all"),
  names: oneOf("none", "asked", "all"), // which viewers may be named: nobody, whoever has asked for it, or everybody
  regulars: yes, // only those count who have been in the chat before the start
  share: yes, // every right answer in a chat counts, and not only the one that is given most often
  // OBS changes to these scenes by itself
  scenes: (raw) => (raw?.game || raw?.cover ? { game: text(80)(raw.game), cover: text(80)(raw.cover) } : null),
  // whose viewers have come over, into the chat of this channel, and are greeted right now
  greets: listOf(MOST_PLAYERS, form({ channel: login, name })),
  cast: listOf(
    MOST_PLAYERS + 1,
    form({
      id,
      name,
      channel: (raw) => login(raw) || null,
      missing: yes, // … which doesn't exist: they have mistyped it
      color,
      emoji: sprite,
      host: yes, // the host, or the host's own chat
      asks: yes, // the host only asks, and isn't among those who score
      chat: yes, // nobody but a chat
      together: yes, // a streamer whose chat plays along, both in one row
      off: yes, // this chat sits out until further notice
      cam: like(/^[A-Za-z0-9_]{1,64}$/), // an id of VDO.Ninja, never an address: null = the camera lies under the page
      camOn: yes, // their own page says that it is on. Whatever else comes in under that id isn't theirs
      gap: yes, // a guest whose own picture leaves room for their camera
    }),
  ),
});

/** `state.signs` and `present.q.signs`: letters or digits, in turns. */
export const showSigns = signs;

const chatPhase = oneOf("choice", "number", "slider", "text", "map", "buzz");

/** `live.show`: what the chats are asked, and how they are doing. Nothing in it gives an answer away. */
export const showLive = form({
  ask: form({ phase: chatPhase, type: text(20), signs, unit: text(20) }),
  // their own clock: it rings no alarm, and goes on while the table's stands still
  clock: (raw) => {
    const secs = Math.min(600, num(raw?.secs, 0));
    return secs > 0 ? { secs, left: Math.max(0, Math.min(secs, num(raw.left, secs))), run: !!raw.run } : null;
  },
  chats: listOf(
    MOST_PLAYERS,
    form({
      id,
      login,
      name,
      color,
      voters: count,
      sits: yes, // it was wrong, and others may try first
      gone: yes, // it can't be heard: nothing that is typed there arrives
      // the host only fills these in once the answer is out
      value: answer,
      share,
      counts: (raw) => (Array.isArray(raw) ? raw.slice(0, 8).map(count) : null),
      right: (raw) => (typeof raw === "boolean" ? raw : null),
    }),
  ),
  voters: count,
  late: count,
  struck: yes, // it doesn't count: the points have been taken back
  moment: (raw) =>
    raw?.n > 0
      ? {
          n: count(raw.n),
          kind: oneOf("buzzer", "overtakes", "lead", "allWrong", "wins")(raw.kind),
          chat: id(raw.chat),
        }
      : null,
});

/** The channel `names`: the only place where names of viewers travel, and only the host's own picture can read it. */
export const showNames = form({
  qKey: text(40),
  first: listOf(5, form({ name, chat: id })),
  top: listOf(10, form({ place: count, name, chat: id, points: count })),
});

const link = oneOf("off", "connecting", "on", "lost", "refused");

/** `host.show`: what the host's helpers see. They know the answers, but no names of viewers. */
export const showHost = form({
  answer: text(300),
  plays: yes, // the host plays along, so the host's own page keeps the answer to itself
  away: yes, // the host has another page open than the game: whatever is pressed for that gets lost
  link,
  rehearsal: yes,
  qKey: text(40), // the question that all of this about the chats belongs to: the last one that they were asked …
  struck: yes, // … and it doesn't count, so nobody gets anything for it
  late: count, // so many votes came too late for it
  chats: listOf(
    MOST_PLAYERS,
    form({
      id,
      login,
      name,
      color,
      state: oneOf("joining", "on", "missing", "suspended", "off"), // off = it sits out until further notice
      emotesOnly: yes,
      subsOnly: yes,
      followers: (raw) => num(raw, -1),
      slow: count,
      unique: yes,
      delay: (raw) => Math.max(0, num(raw, 0)),
      byHand: yes, // somebody has said how far behind they are, whatever has been measured
      measured: count,
      here: count,
      voters: count,
      sits: yes,
      left: count,
      top: listOf(8, form({ said: text(60), votes: count, right: yes, struck: yes })),
      // Another streamer has sent `many` viewers over. `counts` = what they can do for the chat in this question ("right"
      // = only right answers of theirs count, null = whatever everybody can); `greeting` = the picture hasn't greeted them
      // yet but could, does it now, or has done it; "no" = their name isn't for the picture; null = there is no picture to
      // do it in; `whose` = it would be that of a guest, on their own stream
      raid: form({
        name,
        many: count,
        counts: oneOf(null, "right", "none"),
        greeting: oneOf(null, "may", "now", "done", "no"),
        whose: (raw) => name(raw) || null,
      }),
    }),
  ),
  guests: listOf(
    50, // (all that wait at the door, and those who are in)
    form({
      id,
      row: id, // their place at the table, whichever device they come with
      name,
      channel: (raw) => login(raw) || null,
      color,
      emoji: sprite,
      role: oneOf("guest", "helper"),
      standing: oneOf("waiting", "in", "away"),
      invited: yes, // the host has let them in in person; otherwise their chat doesn't play
      seated: yes, // they have a place at the table: there are no more than ten
      brings: yes, // they name a chat, and nobody has said yet whether it is to play
      left: yes, // they have said goodbye, and may come back: until then their place is kept for them
      word: (raw) => text(24)(raw) || null,
      sound: yes,
      ready: yes,
      lag: numOrNull,
    }),
  ),
  // `auto` = nobody has pressed anything: the app has put it up, and takes it away again
  cover: (raw) => {
    const it = cover(raw);
    return it && raw.auto === true ? { ...it, auto: true } : it;
  },
  // `there` = it is open somewhere, `inObs` = in so many OBS, `loud` = and so many of those make sounds, `lacks` = what it
  // takes to change their scenes, `seen` = when one of them last spoke up
  picture: (raw) => ({
    there: !!raw?.there,
    onAir: !!raw?.onAir,
    inObs: count(raw?.inObs),
    loud: count(raw?.loud),
    lacks: oneOf(null, "rights", "scenes")(raw?.lacks),
    seen: numOrNull(raw?.seen),
  }),
});
