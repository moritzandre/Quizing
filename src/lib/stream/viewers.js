/* ====================================================================
   THE VIEWERS OF A SHOW
   --------------------------------------------------------------------
   What a show has to know about the people in the chats, and no more: which
   chat somebody belongs to, how many points they have, and who doesn't want
   to be part of it. Nothing of what they have written is kept.

   - Whoever has voted in one chat belongs to it for the whole show. So
     nobody plays for two, and no crowd from next door outvotes a small
     chat after its own viewers are in.
   - "!out" (or "!raus", "!quizstop") takes a person out: everything about
     them is gone, and nothing they write is noted any more, except "!in"
     (or "!dabei"), which brings them back.
   - Whoever is thrown out of a chat by its moderators is forgotten.
   - A list of words decides which names aren't to be seen, and the host has
     the last word on every single one.
   - All of it ends with the show. What is written down in between, so that
     a reload doesn't cost anybody their points, has a date on it.

   Pure and framework-free. Moments are Date.now().
   ==================================================================== */

import { isFresh } from "./leftover.js";
import { MAX_NAME, cleanName } from "./names.js";
import { tidy } from "./votes.js";

const COMMANDS = [
  // Whoever wants out is out, also with "! out", "!raus bitte" or "!out!!". ("!raus @somebody" is meant for another bot.)
  ["out", /^! ?(?:out|raus|quizstop)(?![\p{L}\d]| ?@)/u],
  ["in", /^!(?:in|dabei)$/],
  ["info", /^!(?:quiz|privacy|datenschutz)$/],
];
/** Whatever is longer than this is none of them, so nobody has to look at it. */
const LONGEST = 30;

/** Who has written something in the last five minutes is there. */
const HERE = 5 * 60_000;
/** So many are found at the most. Whoever looks for somebody will write a little more of the name. */
const FOUND = 20;

/** What a message tells the game itself: "out", "in", "info", or nothing. */
export function commandOf(text) {
  const said = text.length > LONGEST ? "" : tidy(text);
  return COMMANDS.find(([, words]) => words.test(said))?.[0] ?? null;
}

/**
 * @param {{now?: () => number, unwanted?: (name: string) => boolean}} [how] `unwanted` = names that aren't shown
 */
export function createViewers({ now = Date.now, unwanted = () => false } = {}) {
  const people = new Map(); // id → { name, chat, points, right, wants }
  const out = new Set(); // ids of those who don't want to be part of it
  const decided = new Map(); // id → is the name to be hidden? What the host has said about it
  const wrote = new Map(); // id → { chat, first, last }: when they have written something this evening
  const listening = now(); // since when we know who writes
  let begun = null; // since when the show runs: whoever turns up later is new

  const meet = ({ user, name }) => {
    let who = people.get(user);
    if (!who) people.set(user, (who = { name: "", chat: null, points: 0, right: 0, wants: false }));
    who.name = cleanName(name, MAX_NAME) || who.name;
    return who;
  };
  /** Would this person be named, if nobody had anything against their name? */
  const mayBeNamed = (who, names) => !!who?.name && names !== "none" && (names !== "asked" || who.wants);
  const isHidden = (user, { name }) => decided.get(user) ?? unwanted(name);
  const wasThereBefore = (user) => begun == null || wrote.get(user)?.first <= begun;
  const card = ([user, who]) => ({
    user,
    name: who.name,
    chat: who.chat,
    points: who.points,
    hidden: isHidden(user, who),
  });

  const viewers = {
    /**
     * Somebody has written something, whatever it is.
     * @param {{user: string, name: string, text: string, bot: boolean}} message see `chatMessage`
     * @param {string} chat
     * @returns {"out"|"in"|"info"|"hush"|null} a command for us, which has been obeyed already; hush = this person isn't
     *   part of it, so nothing of what they write may be noted
     */
    hear(message, chat) {
      const { user } = message;
      if (message.bot || !user) return "hush";
      const command = commandOf(message.text);
      if (command === "out") {
        viewers.forget(user);
        out.add(user);
      } else if (command === "in") {
        out.delete(user);
        viewers.wish(message);
      }
      if (out.has(user)) return command ?? "hush";
      wrote.set(user, { first: now(), ...wrote.get(user), chat, last: now() });
      return command;
    },
    /** This person has given a sign that they want to be part of it, so their name may be shown. */
    wish(message) {
      if (!out.has(message.user)) meet(message).wants = true;
    },

    /**
     * May this person's vote count for this chat? (The first one they vote in is theirs.)
     * @param {{user: string, name: string, bot: boolean, known?: boolean}} message
     * @param {string} chat
     * @param {{regulars?: boolean}} [only] only those who have written before the show, subscribers, VIPs and moderators
     */
    mayVote(message, chat, { regulars = false } = {}) {
      if (message.bot || !message.user || out.has(message.user)) return false;
      if (regulars && !message.known && !wasThereBefore(message.user)) return false;
      const who = meet(message);
      who.chat ??= chat;
      return who.chat === chat;
    },

    /** The show begins: from now on, new names are new. */
    begin() {
      begun ??= now();
    },
    /** Has this person turned up only after that moment? (Nobody has, as far as we know, if we came later ourselves.) */
    isNew: (user, moment) => moment >= listening && wrote.get(user)?.first > moment,
    /** The same for a moment that we have seen ourselves: did they write for the first time from then on? */
    cameAfter: (user, moment) => wrote.get(user)?.first >= moment,

    /** How many people have written in a chat in the last minutes. */
    here(chat) {
      const since = now() - HERE;
      let many = 0;
      for (const one of wrote.values()) if (one.last >= since && one.chat === chat) many += 1;
      return many;
    },

    /** What a question has brought (the rows of `rateViewers`), to everybody who is still part of it. */
    credit(rows) {
      for (const { user, points, right } of rows) {
        const who = people.get(user);
        if (!who) continue;
        who.points += points;
        who.right += right ? 1 : 0;
      }
    },
    /** That question didn't count, or is paid once more: the same rows again. */
    takeBack(rows) {
      for (const { user, points, right } of rows) {
        const who = people.get(user);
        if (!who) continue;
        who.points = Math.max(0, who.points - points); // (they may have left and come back in between)
        who.right = Math.max(0, who.right - (right ? 1 : 0));
      }
    },

    /** The name of this person, if it may be on the screen. `names` as for `top`. */
    nameOf(user, names = "all") {
      const who = people.get(user);
      return mayBeNamed(who, names) && !isHidden(user, who) ? who.name : null;
    },
    /**
     * Who has the most points. The same score is the same place. Whose name is hidden is in the list, too, so that the
     * host sees who it is and can let them be seen, but doesn't take a place from anybody.
     * @param {number} many
     * @param {"all"|"asked"|"none"} [names] whose names are shown: everybody's who plays, only of those who have asked
     *   for it, or nobody's
     * @returns {Array<{user: string, name: string, chat: string, points: number, place: number, hidden: boolean}>}
     */
    top(many, names = "all") {
      const best = [...people]
        .filter(([, who]) => who.points > 0)
        .sort(([, a], [, b]) => b.points - a.points || b.right - a.right);
      const rows = [];
      let ahead = 0;
      for (const one of best) {
        if (rows.length === many) break;
        if (!mayBeNamed(one[1], names)) continue;
        const row = card(one);
        const before = rows.at(-1);
        rows.push({ ...row, place: before?.points === row.points ? before.place : ahead + 1 });
        if (!row.hidden) ahead += 1;
      }
      return rows;
    },

    /**
     * The host has the last word on a name. The points stay.
     * @param {string} user
     * @param {?boolean} yes hidden, or shown whatever the list of words says; null = nobody has said anything about it
     */
    hide(user, yes = true) {
      if (yes == null) decided.delete(user);
      else decided.set(user, yes);
    },
    /** As if they had never been here. (But whoever was hidden stays it: they may come back.) */
    forget(user) {
      for (const list of [people, wrote]) list.delete(user);
    },
    /**
     * Everybody whose name has this in it, the shortest first: for somebody who asks what is known about them. (So whoever
     * is called exactly this comes before all who have only added something to it.)
     * @returns {Array<{user: string, name: string, chat: ?string, points: number, hidden: boolean}>}
     */
    find(text) {
      const part = String(text ?? "")
        .trim()
        .toLowerCase();
      if (!part) return [];
      const found = [...people]
        .filter(([, who]) => who.name.toLowerCase().includes(part))
        .sort(([, a], [, b]) => a.name.length - b.name.length);
      return found.slice(0, FOUND).map(card);
    },

    /**
     * What has to survive a reload: names only of those who have points, or have asked for something. Of the others it is
     * known which chat they belong to.
     */
    dump() {
      const kept = [...people].map(([user, who]) => [user, who.points > 0 || who.wants ? who : { chat: who.chat }]);
      const all = [...wrote.keys()];
      const regulars = all.filter(wasThereBefore);
      const others = all.filter((user) => !wasThereBefore(user)); // (at the next question they aren't new any more, either)
      return { at: now(), begun, people: kept, out: [...out], decided: [...decided], regulars, others };
    },
    /** Take up what `dump` has written, if it is from this very evening. Anything else is left alone. */
    restore(raw) {
      if (!raw || !isFresh(raw.at, now())) return false;
      const list = (one) => (Array.isArray(one) ? one : []);
      const ids = (one) => list(one).filter((id) => typeof id === "string");
      const pairs = (one) => list(one).filter((pair) => typeof pair?.[0] === "string");
      const number = (n) => (Number.isFinite(n) ? n : 0);
      viewers.clear();
      for (const [user, who] of pairs(raw.people).filter(([, who]) => who))
        people.set(user, {
          name: cleanName(who.name),
          chat: typeof who.chat === "string" ? who.chat : null,
          points: number(who.points),
          right: number(who.right),
          wants: !!who.wants,
        });
      ids(raw.out).forEach((user) => out.add(user));
      pairs(raw.decided).forEach(([user, yes]) => decided.set(user, !!yes));
      begun = Number.isFinite(raw.begun) ? raw.begun : null;
      const met = (first) => (user) => wrote.set(user, { chat: null, first, last: 0 });
      ids(raw.regulars).forEach(met(0));
      ids(raw.others).forEach(met(begun + 1));
      return true;
    },
    /** The show is over: everybody is forgotten, also that they didn't want to be counted. */
    clear() {
      for (const list of [people, out, decided, wrote]) list.clear();
      begun = null;
    },
  };
  return viewers;
}
