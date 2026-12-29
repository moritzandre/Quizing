/* ====================================================================
   RAIDS
   --------------------------------------------------------------------
   A streamer ends their evening and sends everybody over: all of a sudden
   there are two hundred people in the chat who haven't read the question.
   What that means for the votes is up to question.js. Here is who has come,
   for as long as that is news, and whether the picture says hello to them.

   It only ever does that when somebody presses a button. Who raids to hurt
   somebody wants nothing more than their name on the screen, and a name
   that a viewer couldn't have there isn't for the picture either.

   Nothing of it is written down. Pure and framework-free.
   ==================================================================== */

import { MAX_NAME, cleanName } from "./names.js";

/** So long (ms) the panel speaks of a raid, … */
const NEWS = 120_000;
/** … and so long the picture greets those who have come. */
const HELLO = 10_000;

/**
 * @param {{now?: () => number, unwanted?: (name: string) => boolean}} [how] `unwanted` = names that aren't to be seen
 */
export function createRaids({ now = Date.now, unwanted = () => false } = {}) {
  let all = []; // { chat, user, login, name, many, at, greetedAt }, the latest at the end
  let shown = "[]"; // how they looked the last time

  /** Is that less than so many ms ago? (A clock can be put back.) */
  const isSince = (moment, ms) => moment != null && Math.abs(now() - moment) < ms;
  const isGreeted = (one) => isSince(one.greetedAt, HELLO) && !unwanted(one.name);
  const isNews = (one) => isSince(one.at, NEWS) || isGreeted(one);
  const latest = (chat) => all.findLast((one) => one.chat === chat && isNews(one));
  const look = (one) => {
    const greeting = unwanted(one.name) ? "no" : isGreeted(one) ? "now" : one.greetedAt == null ? "may" : "done";
    return { name: one.name, many: one.many, greeting };
  };

  return {
    /**
     * Somebody has sent their viewers into this chat.
     * @param {string} chat
     * @param {{user: string, login: string, name: string, many: number}} raid see `raidIn` (irc.js)
     * @returns {boolean} false = we know that already: for a while there may be two who read along
     */
    come(chat, { user, login, name, many }) {
      all = all.filter(isNews);
      if (all.some((one) => one.chat === chat && one.login === login)) return false;
      all.push({ chat, user, login, name: cleanName(name, MAX_NAME) || login, many, at: now(), greetedAt: null });
      return true;
    },
    /**
     * The last raid in this chat, as long as it is news.
     * @returns {?{name: string, many: number, greeting: "may"|"now"|"done"|"no"}} `greeting` = the picture hasn't greeted
     *   them yet, does it now, or has done it; "no" = it won't, because of the name
     */
    look(chat) {
      const one = latest(chat);
      return one ? look(one) : null;
    },
    /** The picture says hello to those who have come into this chat last. */
    greet(chat) {
      const one = latest(chat);
      if (one && look(one).greeting === "may") one.greetedAt = now();
    },
    /** Who is greeted right now, and in which chat. */
    get greeted() {
      return all.filter(isGreeted).map(({ chat, name }) => ({ channel: chat, name }));
    },
    /** Time has passed. @returns {boolean} is there something that isn't news any more, or not greeted any longer? */
    settle() {
      const before = shown;
      shown = JSON.stringify(all.filter(isNews).map(look));
      return shown !== before;
    },
    /** This person has been thrown out of a chat, or doesn't want to be part of it. */
    forget(user) {
      all = all.filter((one) => one.user !== user);
    },
    clear() {
      all = [];
    },
  };
}
