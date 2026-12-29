/* ====================================================================
   AN AUDIENCE, AND WHAT IT IS ASKED
   --------------------------------------------------------------------
   The viewers of all chats (viewers.js), the questions that are put to them
   (question.js), the names that get into the picture for the answers
   (billboard.js), and what else they say (talk.js).

   Mostly there is one question at a time. But some viewers still have the
   last one on their screens when the next one is put, and a pub-quiz round
   asks a whole row of them before the first answer is out. So a question
   stays until nobody needs it any more, and every message is given to the
   one that it is meant for. Once the next one is over as well, what people
   have answered is nobody's business any more.

   A rehearsal has an audience of its own. So nothing of it is left in the
   evening, and nothing of the evening is lost while somebody tries it out.

   Framework-free.
   ==================================================================== */

import { createBillboard } from "./billboard.js";
import { openQuestion, questionFor } from "./question.js";
import { hostSits } from "./studio.js";
import { createTalk } from "./talk.js";
import { createViewers } from "./viewers.js";

/** So many of the last questions say how many of a chat usually type an answer. */
const RECENT = 5;

/** A key is `<game>/<question>`. */
const gameOf = (key) => key.slice(0, key.lastIndexOf("/"));
export const placeOf = (key) => key.slice(key.lastIndexOf("/") + 1);

/**
 * @param {object} how
 * @param {(name: string) => boolean} how.unwanted names that aren't to be seen
 * @param {(login: string) => boolean} how.isGone can't this chat be heard at the moment?
 * @param {() => number} how.now
 * @param {?object} [saved] what `dump` has written before the page was loaded again
 */
export function createAudience({ unwanted, isGone, now }, saved = null) {
  const viewers = createViewers({ now, unwanted });
  const billboard = createBillboard({ now });
  const talk = createTalk({ now });
  const questions = new Map(); // key → question, in the order they were put
  const here = new Map(); // login → how many have written something lately
  const usual = new Map(saved?.usual); // login → how many would have typed an answer, at each of the last questions
  const wasAsked = new Set(saved?.wasAsked); // logins of the chats that have had a question before, in this game
  let front = saved?.front ?? null; // the key of the question that everything on the screens is about
  let last = saved?.last ?? null; // … and of the one that was answered last

  if (saved) viewers.restore(saved.viewers);
  for (const one of saved?.questions ?? [])
    questions.set(one.put.key, openQuestion(one.put, [], { isGone, now, saved: one }));

  /**
   * How many of a chat usually type an answer: the second most of the last few times, because a crowd may have been there
   * for only one of them. (Before anybody has typed any: a third of those who write.)
   */
  const usualOf = (login) => {
    const all = [...(usual.get(login) ?? [audience.here(login) / 3])].sort((a, b) => b - a);
    return all[all.length > 2 ? 1 : 0];
  };
  /** A question is over: how many was it this time? (At the first one, everybody may be a stranger.) */
  function learn(login, one) {
    const { many, sure } = one.turnout(login, !usual.has(login)) ?? {};
    if (sure || many > usualOf(login)) usual.set(login, [...(usual.get(login) ?? []), many].slice(-RECENT));
  }
  /** Has the answer to this question not come out yet? */
  const isSecret = (key) => questions.get(key)?.over === false;

  /** Forget the questions that nobody needs any more: those that were over before the one with this key. */
  function tidyUp(key) {
    for (const [other, { over, atBuzzer }] of questions) {
      const isDone = over ? other !== front : atBuzzer && other !== key; // (at the buzzer nothing ends by itself)
      if (isDone || gameOf(other) !== gameOf(key)) questions.delete(other);
    }
  }

  const audience = {
    viewers,
    /** A game begins: whoever writes for the first time from now on is new, and nothing has been asked yet. */
    begin() {
      viewers.begin();
      questions.clear();
      wasAsked.clear();
      front = last = null;
    },

    /* ---- what they write ---- */

    /**
     * Somebody has written something.
     * @param {object} message see `chatMessage`
     * @param {string} login of the channel in whose chat it was
     * @param {{regulars: boolean}} only who may vote, see `mayVote` (viewers.js)
     * @returns {"out"|"in"|"info"|"hush"|"vote"|"talk"} a command (which has been obeyed); something that isn't to be
     *   noted; a vote; or anything else
     */
    hear(message, login, only) {
      const told = viewers.hear(message, login);
      if (told) return told;
      const one = questionFor(message, login, questions.values());
      const value = one?.read(message);
      // (who is only chatting doesn't belong to a chat yet)
      if (!one?.isVote(login, value)) return "talk";
      if (!viewers.mayVote(message, login, only)) return "hush";
      // (whoever has been there all evening and never said a word can't be told from somebody who comes with a raid)
      const raid = one.raidedAt(login);
      const raider = raid != null && !message.known && viewers.cameAfter(message.user, raid);
      // (hardly anybody writes before the start: at a chat's first question, all of them may be new)
      const newcomer = raider || (wasAsked.has(login) && viewers.isNew(message.user, one.since));
      one.take(message, login, { value, newcomer, raider });
      return "vote";
    },
    /** Another streamer's viewers have come into this chat. */
    raid: (login) => questions.forEach((one) => one.raid(login)),
    /** That was no vote: something for the host to read, see talk.js. */
    note: (message, login) => talk.add(message, login, isSecret(front) ? front : null),
    /** Gone: a person, one message, or all that a chat has written. (Once the answer is out, only a person can go.) */
    remove({ user, key, channel }) {
      if (user) viewers.forget(user);
      talk.remove({ user, key, channel });
      for (const one of questions.values()) if (user || !one.over) one.remove({ user, key, chat: channel });
    },
    /** Count who is there. @returns {boolean} has that changed? */
    count(logins) {
      const were = logins.map(audience.here);
      logins.forEach((login) => here.set(login, viewers.here(login)));
      return logins.some((login, i) => audience.here(login) !== were[i]);
    },
    here: (login) => here.get(login) ?? 0,

    /* ---- what they are asked ---- */

    question: (key) => questions.get(key),
    /**
     * Is this what is being asked anyway? A question that is over, or that others have come after, isn't: whoever asks it
     * once more has gone back to it.
     */
    isAsking: (key) => [...questions.keys()].at(-1) === key && !questions.get(key).over,
    /** The one that everything on the screens is about. */
    get front() {
      return questions.get(front) ?? null;
    },
    show(key) {
      front = key;
    },
    /** @param {(question: ReturnType<typeof openQuestion>) => void} act */
    each: (act) => questions.forEach((one) => act(one)),
    /** Everything that all chats are done with, by key. */
    get ready() {
      return Object.fromEntries([...questions].flatMap(([key, { ready }]) => (ready ? [[key, ready]] : [])));
    },

    /**
     * One more question. If it has been there before, it is a new one all the same.
     * @param {object} put see `toBePut` (question.js)
     * @param {Array<{login: string, delay: number}>} chats
     */
    put(put, chats) {
      tidyUp(put.key);
      questions.delete(put.key); // (the last one that was put has to be the last one in the list)
      const one = openQuestion(put, chats, { isGone, now });
      questions.set(put.key, one);
      return one;
    },
    drop: (key) => questions.delete(key),
    /**
     * A chat that has the right answer presses the buzzer, if it is free.
     * @param {string[]} logins
     * @param {(press: {id: string, login: string, said: string, worth: number, delay: number}) => boolean} onBuzz
     */
    press(logins, onBuzz) {
      const one = audience.front;
      const all = logins.map((login) => one?.press(login, usualOf(login))).filter(Boolean);
      if (!all.length) return;
      // (several may only have waited for it to be free: then it goes to the one that had the answer first)
      const [{ id, login, said, worth, delay }] = all.sort((a, b) => a.since - b.since);
      const press = { id, login, said, worth, delay };
      one.pressed(press, onBuzz(press));
    },
    /** This is right as well: everybody is counted, and paid, once more. */
    accept(key, said) {
      const one = questions.get(key);
      one?.accept(said);
      one?.pay(viewers);
    },
    /**
     * The answer is out.
     * @param {string} key
     * @param {boolean} counts do they get their points for it? After a "no" there is no "yes" any more
     * @param {string[]} logins
     */
    over(key, counts, logins) {
      const one = questions.get(key);
      if (!one || (one.over && counts)) return;
      const isNews = !one.over;
      one.end(counts);
      logins.forEach((login) => wasAsked.add(login));
      if (isNews && one.inWords) logins.forEach((login) => learn(login, one));
      one.pay(viewers);
      front = last = key;
      tidyUp(key);
    },

    /* ---- who is ahead ---- */

    /** Is it time for the picture to get other names? */
    get isDue() {
      return billboard.isDue;
    },
    /**
     * @param {ReturnType<typeof import("./studio.js").normalizeStudio>} settings
     * @returns {object} as `look` in billboard.js, and `talk`, see `list` in talk.js: a host who plays along doesn't get to
     *   read what was written during a question before its answer is out
     */
    names: (settings) => ({
      ...billboard.look(viewers, settings, {
        qKey: last ? placeOf(last) : "",
        rows: questions.get(last)?.paid ?? [],
      }),
      talk: talk.list(hostSits(settings) ? isSecret : () => false),
    }),

    /** What has to survive a reload: ids, votes and points, and names only as far as `dump` in viewers.js has them. */
    dump: () => ({
      ...{ front, last },
      usual: [...usual],
      wasAsked: [...wasAsked],
      viewers: viewers.dump(),
      questions: [...questions.values()].map((one) => one.dump()),
    }),
  };
  return audience;
}
