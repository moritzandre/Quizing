/* ====================================================================
   ONE QUESTION, PUT TO ALL CHATS
   --------------------------------------------------------------------
   Viewers see everything some seconds late, every channel by a delay of its
   own, and nobody waits for anybody: the table answers and presses, hints
   come, votes arrive that were sent long ago. So everything that happens to
   a question is held against one clock here. For each chat it goes like
   this:

     put → its viewers can have seen it → its time is up → the answer is out
           (from here on votes count)     (from here on they are late)

   - How long a chat has is a promise of the picture (chatClock.js).
   - At the buzzer nothing ends by itself, and only the right answer presses.
     A chat takes the buzzer once enough of its viewers have it (ballot.js)
     and they can see that the buzzer is free.
   - Whoever has the buzzer says their answer aloud. What is typed by viewers
     who can have heard it has to wait: if it was right, they have only
     repeated it.
   - While a card lies over the picture, or the host's page is gone, the
     clock stands still.
   - Whoever comes with a raid in the middle of it plays along, but doesn't
     outvote anybody (ballot.js). From the next question on, they are viewers
     like all the others.

   Pure and framework-free. Who is connected and who may vote is known to
   others (chats.js). Moments are ms after the question was put.
   ==================================================================== */

import { batchAnswerText, chatDevice, num, str } from "../model.js";
import { openBallot } from "./ballot.js";
import { CHAT_SECONDS, beforeHearing, chatClock, closesAfter, seenAfter, seenByMost } from "./chatClock.js";
import { chatAsked, chatTruth, optionSigns } from "./chatRound.js";
import { cellAt } from "./mapGrid.js";
import { rateViewers } from "./ranking.js";

/** Up to so long (ms) after the end somebody has voted too late. After that, they are only talking. */
const LATE = 15_000;
/** The buzzer wasn't free, although it looked like it: so long (ms) until a chat tries again. */
const AGAIN = 1000;
/** So many typed answers are listed, and so much of each. */
const LISTED = 8;
const LONGEST = 60;
/** A question that was over after this part of the time people need doesn't say how many of them usually answer. */
const HARDLY = 0.5;

/**
 * What `openQuestion` needs to know, from what the game says about a question.
 * @param {string} key `<game>/<question>`, always the same for the same question
 * @param {{round: object, q: object, qi?: number, options?: string[], timer?: ?number, points: number, lang?: string}}
 *   what `options` = as they stand on the screen, `timer` = the table's, in seconds
 * @param {boolean} byShare a chat earns as large a part of the points as of its votes were right
 * @returns {?object} plain data; null = a chat has nothing to do here
 */
export function toBePut(key, { round, q, qi, options, timer, points, lang }, byShare) {
  const asked = chatAsked(round, q, { options, lang });
  return (
    asked && {
      key,
      asked,
      signs: asked.phase === "choice" ? optionSigns(asked.options ?? [], num(qi, 0)) : null,
      truth: chatTruth(round, q),
      typed: str(round.type === "typeit" ? q.answer : batchAnswerText(round.type, q)), // (what the game takes for right)
      timer: num(timer, 0),
      points: num(points, 10),
      byShare,
    }
  );
}

/**
 * @param {ReturnType<typeof toBePut>} put
 * @param {Array<{login: string, delay: number}>} chats who is asked, and how many seconds they are behind
 * @param {object} [how]
 * @param {(login: string) => boolean} [how.isGone] can't this chat be heard at the moment?
 * @param {() => number} [how.now]
 * @param {?object} [how.saved] what `dump` has written before the page was loaded again
 */
export function openQuestion(put, chats, { isGone = () => false, now = Date.now, saved = null } = {}) {
  const { key, signs } = put;
  const { phase, type } = put.asked;
  const atBuzzer = phase === "buzz";
  const inWords = atBuzzer || phase === "text";
  const isPoll = type === "crowdsays"; // (nobody is right there)
  const ballot = openBallot(saved?.asked ?? put.asked, saved?.ballot);
  /** login → { delay, endedAt, tally }: `tally` = what it has said, once its time is up (null: it couldn't be heard) */
  const voting = new Map(chats.map(({ login, delay }) => [login, { delay, endedAt: null, tally: null }]));
  const seconds = saved?.seconds ?? chatClock(phase, { timer: put.timer, delays: chats.map((c) => c.delay) }).seconds;
  const prices = saved?.prices ?? [[0, put.points]]; // [since when, how much]
  const late = new Set(); // ids of people
  const raided = new Map(saved?.raided); // login → since when: a raid has come into this chat while it could vote

  let { askedAt, coveredAt, closed, overAt, counts, table, freeAt, buzzedAt, taken } = saved ?? {
    askedAt: now(), // (this one and the next are by the clock on the wall)
    coveredAt: null, // since when a card lies over the picture
    closed: false,
    overAt: null, // when the answer came out
    counts: true, // the viewers get their points for it
    table: { by: null, out: [], fresh: null, misses: 0 }, // what is known of the buzzer
    freeAt: 0, // since when it is free
    buzzedAt: 0,
    taken: null, // { login, said }: the chat that has it, and with what
  };
  let isTold = false; // has the table said who has the buzzer, since this page was loaded?
  let refusedAt = -Infinity;
  let waiting = []; // what may only be a repetition: { message, login, at, vote }
  let silent = ""; // the chats that couldn't be heard when we looked last
  let isStale = false; // do the chats that are done have to be counted once more?
  let ready = null;

  // (At the buzzer there is no clock, and the viewers have had the question in front of them all the time.)
  if (saved && !atBuzzer && coveredAt == null) askedAt += Math.max(0, now() - (saved.writtenAt ?? now()));

  for (const [login, delay, endedAt, heard] of saved?.chats ?? [])
    voting.set(login, { delay, endedAt, tally: heard ? ballot.tally(login) : null });

  const time = () => (coveredAt ?? now()) - askedAt;
  const endOf = ({ delay, endedAt }) => endedAt ?? (atBuzzer ? Infinity : closesAfter(seconds, delay));
  /** Until when nobody of a chat can have heard it from the table: somebody there who has the buzzer says it aloud. */
  const secretUntil = ({ delay }) => (table.by ? beforeHearing(buzzedAt, delay) : Infinity);
  const priceAt = (ms) => (prices.findLast(([since]) => since <= ms) ?? prices[0])[1];

  /** What the game needs to pay the chats (see `scoreAnswers`), and how many have voted and were right. */
  function result() {
    const all = [...voting].filter(([, { tally }]) => tally?.voters);
    const each = (pick) =>
      Object.fromEntries(
        all.map(([login, { tally }]) => [chatDevice(login), pick(tally)]).filter(([, value]) => value != null),
      );
    // (wrong words stay here: nobody has looked at what a chat has agreed on)
    const answerOf = ({ value, top }) => (inWords ? (top[0].right ? put.typed : null) : value);
    return {
      answers: isPoll || phase === "map" ? {} : each(answerOf),
      pins: phase === "map" ? each(({ value }) => value) : {},
      shares: put.byShare ? each(({ share }) => share) : {},
      crowd: isPoll
        ? put.asked.options.map((_, i) => all.reduce((sum, [, { tally }]) => sum + tally.counts[i], 0))
        : null,
      voters: each(({ voters }) => voters),
      right: each(({ share }) => share),
    };
  }

  /** Count those chats once more that are done already. */
  function recount() {
    for (const [login, chat] of voting) if (chat.tally) chat.tally = ballot.tally(login);
    if (ready) ready = result();
    isStale = false;
  }

  /** What every single viewer has earned with it. */
  function earned() {
    if (overAt == null || !counts) return [];
    const rows = rateViewers(ballot.people(), {
      phase,
      worth: priceAt,
      truth: put.truth,
      seconds: atBuzzer ? null : seconds,
      delayOf: (login) => voting.get(login).delay,
    });
    return rows.filter(({ points }) => points > 0);
  }
  let paid = earned(); // (if the answer was out before the reload, they have got it already)

  const question = {
    key,
    /** What the picture says about it. */
    ask: { phase, type, signs, unit: (put.asked.unit ?? "").slice(0, 20) },
    ...{ atBuzzer, inWords },
    /** What is asked, with everything that has been accepted since. */
    get asked() {
      return ballot.asked;
    },
    /** Since when it is there (by the clock on the wall). */
    get since() {
      return askedAt;
    },
    get over() {
      return overAt != null;
    },
    /** The answer is out, and nobody gets anything for it. */
    get struck() {
      return overAt != null && !counts;
    },
    /** What all chats have said, once there is none to wait for any more. null = there still is. */
    get ready() {
      return ready;
    },

    /* ---- votes ---- */

    read: ballot.read,
    voters: ballot.voters,
    has: ballot.has,
    /** Is this one of the right answers? (Only where words are typed. A "B" may be right anywhere.) */
    isRight(message) {
      const said = inWords ? ballot.read(message) : null;
      return said != null && ballot.isRight(said);
    },
    /**
     * Would anybody write this who has this question in front of them? In front of the options are letters at one question
     * and digits at the next, so a single "B" can only be meant for one of the two.
     */
    suits(message) {
      if (ballot.read(message) == null) return false;
      const { words = message.text } = message;
      const [sign, ...more] = new Set(words.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""));
      return !signs || !sign || more.length > 0 || /\d/.test(sign) === /\d/.test(signs[0]);
    },
    /** Who of a chat can have it on their screen by now? */
    reach(login) {
      const { delay } = voting.get(login) ?? { delay: 0 };
      return time() < seenAfter(delay) ? "nobody" : time() < seenByMost(delay) ? "some" : "most";
    },
    /** Does a vote of this chat count right now? (What has ended stays so, also if somebody puts the clock back.) */
    isOpen: (login) => voting.get(login)?.endedAt === null && time() < endOf(voting.get(login)),
    /** … or did it until just now? */
    isFresh: (login) => voting.has(login) && time() < endOf(voting.get(login)) + LATE,
    /**
     * Is this meant as an answer? Nobody can give one who hasn't seen the question yet, or sees a card instead. And once a
     * chat's time is up, whoever types a few words is only talking, unless they are right.
     * @param {string} login
     * @param {any} value what the message means, see `read`
     */
    isVote(login, value) {
      if (value == null || !question.isFresh(login)) return false;
      const { delay } = voting.get(login);
      const seesCard = coveredAt != null && now() - coveredAt > closesAfter(0, delay);
      if (seesCard || time() < seenAfter(delay)) return false;
      return question.isOpen(login) || (!atBuzzer && (!inWords || ballot.isRight(value)));
    },
    /**
     * Somebody has answered.
     * @param {object} message
     * @param {string} login
     * @param {{value: any, newcomer: boolean, raider: boolean}} vote a value that `isVote`, see `take` in ballot.js
     */
    take(message, login, vote) {
      const chat = voting.get(login);
      const at = time();
      if (!question.isOpen(login)) {
        const told = question.over && at >= overAt + seenAfter(chat.delay); // (now they only repeat the answer)
        if (!told && !ballot.has(message.user)) late.add(message.user);
      } else if (at > secretUntil(chat)) waiting.push({ message, login, at, vote });
      else ballot.take(message, login, at, vote);
    },
    /**
     * Somebody is to be forgotten, or a moderator has taken something back: see `remove` in ballot.js. Once the answer is
     * out, what a chat has said stays as it was. Before that it is counted once more, but only with the next beat: there
     * may be a hundred of them, one after the other.
     */
    remove(what) {
      ballot.remove(what);
      const stays = ({ message, login }) =>
        message.user !== what.user && message.key !== what.key && login !== what.chat;
      waiting = waiting.filter(stays);
      late.delete(what.user);
      paid = paid.filter(({ user }) => user !== what.user);
      isStale = !question.over;
    },
    /** This is right as well. */
    accept(said) {
      ballot.accept(said);
      recount();
    },
    /** Another streamer's viewers have come into this chat. Once its time is up, they can't change anything any more. */
    raid(login) {
      if (question.isOpen(login) && !raided.has(login)) raided.set(login, now());
    },
    /** Since when (by the clock on the wall) that is so. null = nobody has come. */
    raidedAt: (login) => raided.get(login) ?? null,
    /**
     * What those who have come with a raid can do for this chat in this question: "right" = only right words of theirs
     * count, "none" = nothing. null = there was none, so there is nothing to say about it
     */
    raidRule: (login) => (!raided.has(login) ? null : phase === "text" ? "right" : "none"),

    /* ---- time ---- */

    /** Is this chat asked? One that has come too late for this question isn't. */
    isAsked: (login) => voting.has(login),
    /** One chat more. As long as its viewers can't have seen the question, they haven't missed anything. */
    join({ login, delay }) {
      if (!voting.has(login) && time() < seenAfter(delay)) voting.set(login, { delay, endedAt: null, tally: null });
    },
    /** Time has passed, or a connection is gone, or back. @returns {boolean} does that change anything? */
    settle() {
      const lost = [...voting.keys()].filter((login) => isGone(login)).join();
      let news = isStale || lost !== silent;
      silent = lost;
      if (isStale) recount();
      for (const [login, chat] of voting) {
        if (chat.endedAt != null || (time() < endOf(chat) && !closed)) continue;
        chat.endedAt = time();
        chat.tally = isGone(login) ? null : ballot.tally(login);
        news = true;
      }
      const done = !atBuzzer && [...voting].every(([login, chat]) => chat.endedAt != null || isGone(login));
      if (!news && done === !!ready) return false;
      ready = done ? result() : null;
      return true;
    },
    /** How long (ms) there are votes to wait for. 0 = there is nothing to wait for, so everything is `ready`. */
    get left() {
      if (atBuzzer || ready) return 0;
      const open = [...voting].filter(([login, chat]) => chat.endedAt == null && !isGone(login));
      return Math.max(1, ...open.map(([, chat]) => Math.round(endOf(chat) - time())));
    },
    /** What the picture counts down, in seconds. */
    get clock() {
      if (atBuzzer || question.over) return null;
      const left = closed ? 0 : Math.max(0, Math.round(seconds * 10 - time() / 100) / 10);
      return { secs: seconds, left, run: left > 0 && coveredAt == null };
    },
    /** A card lies over the picture (or doesn't any more, but the viewers have to see that first). */
    cover(yes) {
      if (yes) coveredAt ??= now();
      if (yes || coveredAt == null) return;
      askedAt += now() - coveredAt;
      coveredAt = null;
      freeAt = time();
    },
    /** Nobody waits any longer: what has been said until now is what counts. */
    close() {
      closed = true;
      question.settle();
    },
    /** The answer is out. @param {boolean} pays do the viewers get their points for it? */
    end(pays) {
      overAt ??= time();
      counts = pays;
      waiting = [];
      question.close();
    },
    /**
     * Now that the answer is out: how many of a chat type something, if they have the time? Often it was over before that,
     * because somebody at the table was quick: after half of the time, half of them had answered.
     * @param {string} login
     * @param {boolean} strangers also those who have dropped in only just now?
     * @returns {?{many: number, sure: boolean}} not sure = it had hardly begun, so there are at least so many; null = the
     *   chat couldn't be heard
     */
    turnout(login, strangers) {
      const chat = voting.get(login);
      if (!chat?.tally) return null;
      const had = Math.min(chat.endedAt, secretUntil(chat)) / 1000 - chat.delay;
      const part = Math.min(1, had / CHAT_SECONDS.text);
      const many = Math.round(ballot.locals(login, strangers) / Math.max(HARDLY, part));
      return { many, sure: part > HARDLY };
    },

    /* ---- the buzzer ---- */

    /** What it is worth from now on. */
    worth(points) {
      if (points !== prices.at(-1)[1]) prices.push([time(), points]);
    },
    /**
     * What the table says about the buzzer.
     * @param {{by?: ?string, said?: ?string, out?: string[], fresh?: number, misses?: ?number}} state who has it (the id
     *   of a device) and, if it is a chat, with what answer; who has to sit out; a number that goes up with everything
     *   there is to go by, like another hint; and how often somebody was wrong, because the host may also just have made
     *   the buzzer free again (null = nobody says so: then whoever has lost the buzzer was wrong)
     * @returns {boolean} is there something new to go by?
     */
    buzzer({ by = null, said = null, out = [], fresh = 0, misses = null }) {
      const news = table.fresh != null && fresh > table.fresh;
      // (a page that was loaded again has only forgotten who had it: a chat that did gets it back at once)
      const isFree = table.by != null && by !== table.by && (isTold || !taken);
      const wasWrong = isFree && (misses == null || misses > table.misses);
      isTold = true;
      if (wasWrong && taken) ballot.strike(taken.login, taken.said);
      if (isFree && waiting.length) {
        for (const { message, login, at, vote } of waiting) ballot.take(message, login, at, vote);
        waiting = [];
        isStale = true;
      }
      if (isFree || news) freeAt = time();
      if (by !== table.by) {
        buzzedAt = time();
        const login = said && [...voting.keys()].find((one) => chatDevice(one) === by);
        taken = login ? { login, said } : null;
      }
      table = { by, out, fresh, misses: misses ?? 0 };
      return news;
    },
    /**
     * Does this chat take the buzzer now?
     * @param {string} login
     * @param {number} usual how many of its viewers usually answer
     * @returns {?{id: string, login: string, said: string, worth: number, delay: number, since: number}} its press. It is
     *   worth what its viewers had on their screens when they typed; `since` = when they had the answer, by their own clock
     */
    press(login, usual) {
      const chat = voting.get(login);
      const id = chatDevice(login);
      const at = time();
      if (!atBuzzer || closed || coveredAt != null || !chat || isGone(login)) return null;
      if (table.by || table.out.includes(id)) return null;
      if (at < Math.max(freeAt + seenAfter(chat.delay), refusedAt + AGAIN)) return null;
      const { said, agreed, right, since } = ballot.agreement(login, usual);
      const behind = chat.delay * 1000;
      return agreed && right
        ? { id, login, said, worth: priceAt(at - behind), delay: chat.delay, since: since - behind }
        : null;
    },
    /** What the game has said to that. */
    pressed({ id, said }, yes) {
      if (yes) question.buzzer({ ...table, by: id, said });
      else refusedAt = time();
    },

    /* ---- how it looks ---- */

    get late() {
      return late.size;
    },
    /**
     * How a chat is doing. What it has answered is only said once the answer is out. Until then, everybody is counted who
     * has said something: if a wrong word of somebody who has come with a raid wasn't, everybody could see that it is wrong.
     */
    look(login) {
      const chat = voting.get(login);
      const { voters, value, counts: votes, share, top } = chat?.tally ?? ballot.tally(login);
      const looks = {
        voters: question.over ? voters : ballot.voters(login),
        sits: table.out.includes(chatDevice(login)),
        gone: isGone(login),
        left: !chat || atBuzzer || chat.endedAt != null ? 0 : Math.max(0, Math.round(endOf(chat) - time())),
        top: top.slice(0, LISTED).map((one) => ({ ...one, said: one.said.slice(0, LONGEST) })),
      };
      if (!question.over || !chat?.tally || value == null)
        return { ...looks, value: null, share: null, counts: null, right: null };
      const out = { ...looks, share, counts: votes };
      if (inWords) {
        // (whoever has won the buzzer was right, even if others in that chat have said something else more often)
        const said = taken?.login === login ? taken.said : top[0].right ? value : null;
        return { ...out, value: said && said.slice(0, LONGEST), right: !!said };
      }
      const right = phase === "choice" && !isPoll ? value === put.asked.correct : null;
      return { ...out, value: phase === "map" ? cellAt(value.lat, value.lng) : value, right };
    },
    /** Which viewers have got something for it, the best first. */
    get paid() {
      return paid;
    },
    /** The viewers get their points. (Asked once more, they get what it is by now, instead of what they had got.) */
    pay(viewers) {
      viewers.takeBack(paid);
      paid = earned();
      viewers.credit(paid);
    },

    /** Everything that is needed to go on after a reload. No names, and nothing of what may only be a repetition. */
    dump: () => ({
      put,
      writtenAt: now(),
      asked: ballot.asked,
      ballot: ballot.dump(),
      chats: [...voting].map(([login, { delay, endedAt, tally }]) => [login, delay, endedAt, !!tally]),
      ...{ seconds, prices, askedAt, coveredAt, closed, overAt, counts, table, freeAt, buzzedAt, taken },
      raided: [...raided],
    }),
  };
  return question;
}

/**
 * Which question somebody means. Some viewers still have the last one on their screens when the next one is put, and in
 * a pub-quiz round even the one after that may be there before the last votes for the first have come in.
 * @param {{text: string, words: string, user: string}} message
 * @param {string} login
 * @param {Iterable<ReturnType<typeof openQuestion>>} questions in the order they were put
 */
export function questionFor(message, login, questions) {
  return [...questions].reduce((before, last) => {
    if (!before?.isFresh(login)) return last;
    const reach = last.reach(login);
    if (reach === "nobody") return before;
    const isRight = last.isRight(message);
    if (isRight !== before.isRight(message)) return isRight ? last : before;
    if (!before.suits(message)) return last;
    const isOpen = before.isOpen(login);
    if (!last.suits(message)) return isOpen || reach === "some" ? before : last;
    // (both would do: whoever has answered the older one has moved on, and so has everybody once most see the new one)
    return isOpen && reach === "some" && !before.has(message.user) ? before : last;
  }, null);
}
