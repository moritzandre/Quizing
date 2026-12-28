/* ====================================================================
   THE BALLOT
   --------------------------------------------------------------------
   One question, and what the viewers say to it: who has said what, and
   what that makes of a whole chat. A chat answers like a player does, with
   one answer:

   - options: the one with the most votes,
   - numbers and the scale: the middle one (half say less, half say more),
     which no joker with 999999999 can move,
   - the map: where most fingers point close together,
   - words: what most people have said.

   Of two answers with as many votes, the one that had them first counts.
   Where one thing is chosen, only the last word of a person counts; where
   words are typed, everybody has three tries. When votes count is not
   decided here (chatClock.js), nor who may vote (viewers.js).

   Pure and framework-free. Moments are ms after the question was put.
   ==================================================================== */

import { answerKey, isRight, readVote } from "./votes.js";
import { crowdSpot } from "./mapGrid.js";

/** So many different answers a person may type to one question. */
const TRIES = 3;
/** In a buzzer round a chat takes the buzzer when this share of its usual voters agrees, … */
const AGREE = 0.1;
/** … and at least so many people. */
const TOGETHER = 2;
/** A chat with fewer voters than this never agrees in time: one right answer is enough there, and wrong ones don't hurt. */
export const SMALL_CHAT = 8;

/** All right answers are one answer. */
const RIGHT = "✓";

/**
 * How many votes everything has, the most first. Of two with as many, the one that had them first.
 * @param {Array<{key: string|number, at: number}>} votes
 */
function count(votes) {
  const found = new Map();
  for (const vote of [...votes].sort((a, b) => a.at - b.at)) {
    const one = found.get(vote.key) ?? { ...vote, votes: 0 };
    one.votes += 1;
    one.full = vote.at; // when it got its last vote
    found.set(vote.key, one);
  }
  return [...found.values()].sort((a, b) => b.votes - a.votes || a.full - b.full);
}

/** The middle one. (Of an even number the lower one: nobody said what lies between two years.) */
const middle = (values) => [...values].sort((a, b) => a - b)[(values.length - 1) >> 1];

/**
 * @param {object} asked as for `readVote`, and `correct` = the right option, if there is one
 */
export function openBallot(asked) {
  const words = asked.phase === "text" || asked.phase === "buzz";
  let answers = asked.answers ?? [];
  const people = new Map(); // user → { chat, name, votes: [{ value, key, at, message }] }

  const keyOf = (value) => (!words ? value : isRight(value, answers) ? RIGHT : answerKey(value));
  /** How a typed answer is shown: as its first friend has written it, or as it is right. */
  const nameOf = ({ key, value }) => (key === RIGHT ? answers[0] : value);
  const right = ({ key }) => (words ? key === RIGHT : key === asked.correct);
  const votesOf = (chat) => [...people.values()].filter((p) => p.chat === chat).flatMap((p) => p.votes);

  return {
    /**
     * Somebody has written something.
     * @param {{user: string, name: string, text: string, words: string, key: string}} message see `chatMessage`
     * @param {string} chat the login of the channel this person belongs to
     * @param {number} at
     * @returns {"new"|"changed"|"same"|null} null = that was no answer; same = nothing is new: they have said that
     *   already, or have no tries left
     */
    take(message, chat, at) {
      const value = readVote(message, asked);
      if (value == null) return null;
      const key = keyOf(value);
      const vote = { value, key, at, message: message.key };
      const who = people.get(message.user);
      if (!who) {
        people.set(message.user, { chat, name: message.name, votes: [vote] });
        return "new";
      }
      // (whoever says it once more keeps the time of the first time)
      if (who.votes.some((v) => v.key === key) || (words && who.votes.length === TRIES)) return "same";
      who.votes = words ? [...who.votes, vote] : [vote];
      return "changed";
    },

    /** A moderator has taken something back: a person, one message, or everything a chat has written. */
    remove({ user, key, chat }) {
      if (user) people.delete(user);
      for (const [id, who] of people) {
        if (key) who.votes = who.votes.filter((v) => v.message !== key);
        if (who.chat === chat || !who.votes.length) people.delete(id);
      }
    },

    /** This is right as well: from now on, and for everybody who has said it already. */
    accept(answer) {
      answers = [...answers, answer];
      if (words) for (const who of people.values()) for (const v of who.votes) v.key = keyOf(v.value);
    },

    /**
     * What a chat says.
     * @param {string} chat
     * @returns {{voters: number, value: any, counts: number[]|null, share: number|null, top: Array<{said: string, votes:
     *   number, right: boolean}>}} `value` = its answer as a phone would send it (null: nobody has voted); `counts` = votes
     *   per option; `share` = how many of the voters are right (0…1; null: that can't be said here); `top` = typed answers
     */
    tally(chat) {
      const votes = votesOf(chat);
      const voters = [...people.values()].filter((p) => p.chat === chat).length;
      const found = count(votes);
      const nothing = { voters, value: null, counts: null, share: null, top: [] };
      if (asked.phase === "choice") {
        const counts = (asked.options ?? []).map((_, i) => found.find((f) => f.key === i)?.votes ?? 0);
        const share = voters && asked.correct != null ? counts[asked.correct] / voters : null;
        return { ...nothing, counts, share, value: found[0]?.key ?? null };
      }
      if (!voters) return nothing;
      if (words) {
        const right = found.find((f) => f.key === RIGHT);
        const top = found.map((f) => ({ said: nameOf(f), votes: f.votes, right: f === right }));
        return { ...nothing, value: top[0].said, share: answers.length ? (right?.votes ?? 0) / voters : null, top };
      }
      if (asked.phase === "map") {
        const spot = crowdSpot(Object.fromEntries(found.map((f) => [f.key, f.votes])));
        return { ...nothing, value: { lat: spot.lat, lng: spot.lng } };
      }
      return { ...nothing, value: middle(votes.map((v) => v.value)) };
    },

    /**
     * How far a chat is from taking the buzzer.
     * @param {string} chat
     * @param {number} usual how many of its viewers usually answer
     * @param {(said: string) => boolean} [struck] what counts for nothing: it was wrong, or the host has struck it out
     * @returns {{said: ?string, votes: number, need: number, agreed: boolean, right: boolean}}
     */
    agreement(chat, usual, struck = () => false) {
      const small = usual < SMALL_CHAT;
      const found = count(votesOf(chat)).filter((f) => !struck(nameOf(f)) && (!small || f.key === RIGHT));
      const [first, second] = found;
      const votes = first?.votes ?? 0;
      const need = small ? 1 : Math.max(TOGETHER, Math.ceil(usual * AGREE));
      return {
        said: first ? nameOf(first) : null,
        votes,
        need,
        agreed: votes >= need && votes >= 2 * (second?.votes ?? 0),
        right: first?.key === RIGHT,
      };
    },

    /** Everybody who has said something: for the viewers' own points (ranking.js). */
    people: () =>
      [...people].map(([user, { chat, name, votes }]) => ({
        user,
        chat,
        name,
        votes: votes.map((v) => ({ value: v.value, at: v.at, right: right(v) })),
      })),
  };
}
