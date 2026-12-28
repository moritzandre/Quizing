/* ====================================================================
   THE VIEWERS OF A SHOW
   --------------------------------------------------------------------
   What a show has to know about the people in the chats, and no more: which
   chat somebody belongs to, how many points they have, and who doesn't want
   to be part of it. Nothing of what they have written is kept.

   - Whoever has voted in one chat belongs to it for the whole show. So
     nobody plays for two, and no crowd from next door outvotes a small
     chat after its own viewers are in.
   - "!out" (or "!raus", "!quizstop") takes a person out: their points are
     gone, and nothing they write is counted any more. "!in" (or "!dabei")
     brings them back.
   - Whoever is thrown out of a chat by its moderators is forgotten.
   - All of it ends with the show. What is written down in between, so that
     a reload doesn't cost anybody their points, has a date on it.

   Pure and framework-free. Moments are Date.now().
   ==================================================================== */

import { MAX_NAME, cleanName } from "./names.js";

const COMMANDS = [
  ["out", /^!(?:out|raus|quizstop)$/],
  ["in", /^!(?:in|dabei)$/],
  ["info", /^!(?:quiz|privacy|datenschutz)$/],
];

/** Who has written something in the last five minutes is there. */
const HERE = 5 * 60_000;
/** Whatever is left of a show that nobody has ended is thrown away after half a day. */
export const KEPT = 12 * 60 * 60_000;

/** What a message tells the game itself: "out", "in", "info", or nothing. */
export function commandOf(text) {
  const said = String(text ?? "")
    .trim()
    .toLowerCase();
  return COMMANDS.find(([, words]) => words.test(said))?.[0] ?? null;
}

/**
 * @param {{now?: () => number, unwanted?: (name: string) => boolean}} [how] `unwanted` = names that aren't shown
 */
export function createViewers({ now = Date.now, unwanted = () => false } = {}) {
  let people = new Map(); // id → { name, chat, points, right, regular, hidden, wants }
  let out = new Set(); // ids of those who don't want to be counted
  let hidden = new Set(); // ids whose names the host doesn't want to see on the screen
  const wrote = new Map(); // id → { chat, at }: only here, never written down
  const regulars = new Set(); // ids of those who have written something before the show began: their names don't matter
  let begun = false; // it runs: whoever turns up now is new
  let last = null; // what the last question has brought, to take it back

  const meet = ({ user, name, known }) => {
    let who = people.get(user);
    if (!who) {
      who = { name: "", chat: null, points: 0, right: 0, regular: !!known || regulars.has(user), wants: false };
      people.set(user, who);
    }
    who.name = cleanName(name, MAX_NAME) || who.name;
    return who;
  };

  const viewers = {
    /**
     * Somebody has written something, whatever it is.
     * @param {{user: string, name: string, text: string, bot: boolean, known?: boolean}} message see `chatMessage`
     * @param {string} chat
     * @returns {"out"|"in"|"info"|null} a command for us, which has been obeyed already
     */
    hear(message, chat) {
      if (message.bot || !message.user) return null;
      wrote.set(message.user, { chat, at: now() });
      if (!begun) regulars.add(message.user);
      const command = commandOf(message.text);
      if (command === "out") {
        people.delete(message.user);
        out.add(message.user);
      } else if (command === "in") {
        out.delete(message.user);
        meet(message).wants = true;
      }
      return command;
    },

    /**
     * May this person's vote count for this chat? (The first one they vote in is theirs.)
     * @param {{regulars?: boolean}} [only] only those who have written before the show, subscribers, VIPs and moderators
     */
    mayVote(message, chat, { regulars = false } = {}) {
      if (message.bot || !message.user || out.has(message.user)) return false;
      const who = meet(message);
      if (regulars && !who.regular) return false;
      who.chat ??= chat;
      return who.chat === chat;
    },

    /** The show begins: from now on, new names are new. */
    begin() {
      begun = true;
    },

    /** How many people have written in a chat in the last minutes. */
    here(chat) {
      const since = now() - HERE;
      let many = 0;
      for (const [user, one] of wrote) {
        if (one.at < since) wrote.delete(user);
        else if (one.chat === chat) many += 1;
      }
      return many;
    },

    /** What a question has brought (the rows of `rateViewers`). */
    credit(rows) {
      last = [];
      for (const { user, points, right } of rows) {
        const who = people.get(user);
        if (!who || out.has(user)) continue;
        who.points += points;
        who.right += right ? 1 : 0;
        last.push({ user, points, right });
      }
    },
    /** That question didn't count (or is paid once more). */
    takeBack() {
      for (const { user, points, right } of last ?? []) {
        const who = people.get(user);
        if (!who) continue;
        who.points -= points;
        who.right -= right ? 1 : 0;
      }
      last = null;
    },

    /**
     * Who has the most points. The same score is the same place.
     * @param {number} many
     * @param {{chat?: string, names?: "all"|"asked"|"none"}} [opts] `names` = whose names are shown: everybody's who
     *   plays, only of those who have said "!in", or nobody's
     * @returns {Array<{user: string, name: string, chat: string, points: number, right: number, place: number,
     *   shown: boolean}>} `shown` = the name may be on the screen
     */
    top(many, { chat, names = "all" } = {}) {
      const all = [...people]
        .filter(([, who]) => who.points > 0 && (!chat || who.chat === chat))
        .sort(([, a], [, b]) => b.points - a.points || b.right - a.right);
      let place = 0;
      return all.slice(0, many).map(([user, who], i) => {
        if (!i || who.points < all[i - 1][1].points) place = i + 1;
        return {
          user,
          place,
          name: who.name,
          chat: who.chat,
          points: who.points,
          right: who.right,
          shown: viewers.shown(user, names),
        };
      });
    },
    /** May the name of this person be on the screen? */
    shown(user, names = "all") {
      const who = people.get(user);
      if (!who?.name || names === "none" || hidden.has(user) || out.has(user)) return false;
      return (names !== "asked" || who.wants) && !unwanted(who.name);
    },
    /** How many people have points. */
    get many() {
      let n = 0;
      for (const who of people.values()) if (who.points > 0) n += 1;
      return n;
    },

    /** The host doesn't want this name on the screen (or does again). The points stay. */
    hide(user, yes = true) {
      if (yes) hidden.add(user);
      else hidden.delete(user);
    },
    isHidden: (user) => hidden.has(user),
    /** As if they had never been here. */
    forget(user) {
      for (const list of [people, hidden, wrote, regulars]) list.delete(user);
    },
    /** Everybody whose name has this in it: for somebody who asks what is known about them. */
    find(text) {
      const part = String(text ?? "")
        .trim()
        .toLowerCase();
      if (!part) return [];
      return [...people]
        .filter(([, who]) => who.name.toLowerCase().includes(part))
        .map(([user, who]) => ({ user, name: who.name, chat: who.chat, points: who.points, hidden: hidden.has(user) }));
    },

    /** What has to survive a reload: only those who have points, or have asked for something. */
    dump() {
      const kept = [...people].filter(([user, who]) => who.points > 0 || who.wants || hidden.has(user));
      return { at: now(), begun, people: kept, out: [...out], hidden: [...hidden] };
    },
    /** Take up what `dump` has written, if it is from this very evening. Anything else is left alone. */
    restore(raw) {
      if (!raw || !(now() - raw.at < KEPT) || !(now() >= raw.at)) return false;
      const ids = (list) => new Set((Array.isArray(list) ? list : []).filter((id) => typeof id === "string"));
      const number = (n) => (Number.isFinite(n) ? n : 0);
      people = new Map(
        (Array.isArray(raw.people) ? raw.people : [])
          .filter((one) => typeof one?.[0] === "string" && one[1])
          .map(([user, who]) => [
            user,
            {
              name: cleanName(who.name),
              chat: typeof who.chat === "string" ? who.chat : null,
              points: number(who.points),
              right: number(who.right),
              regular: !!who.regular,
              wants: !!who.wants,
            },
          ]),
      );
      out = ids(raw.out);
      hidden = ids(raw.hidden);
      begun = !!raw.begun;
      return true;
    },
    /** The show is over: everybody is forgotten, also that they didn't want to be counted. */
    clear() {
      people = new Map();
      out = new Set();
      hidden = new Set();
      wrote.clear();
      regulars.clear();
      begun = false;
      last = null;
    },
  };
  return viewers;
}
