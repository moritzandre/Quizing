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

   Of two answers with as many votes, the right one counts. In a chat where
   five people answer, nearly every answer has one vote: the right one would
   lose to any nonsense that was typed faster, and the chat most evenings.
   If both are wrong, it is the one that had its votes first.
   Where one thing is chosen, only the last word of a person counts; where
   words are typed, everybody has three tries. When votes count is not
   decided here (question.js), nor who may vote (viewers.js).

   In the middle of a question another streamer may send all their viewers
   over. Two hundred who haven't read it, and shout their battle cry, would
   outvote forty who know the answer. So in this one question they leave the
   chat as it is, but for a right word: nobody has that by chance, and who
   has it helps. Of four options, every fourth of them would have the right
   one, and the chat that was raided would get the point for that.

   A ballot can be written down, so that a reload of the page doesn't cost
   anybody their vote: ids and what they have said, no names.

   Pure and framework-free. Moments are ms after the question was put.
   ==================================================================== */

import { answerKey, isRight, readVote } from "./votes.js";
import { crowdSpot } from "./mapGrid.js";

/** So many different answers a person may type to one question. */
const TRIES = 3;
/** In a buzzer round a chat takes the buzzer when this share of its usual voters agrees, … */
const AGREE = 0.1;
/** … at least so many people, … */
const TOGETHER = 2;
/**
 * … and so many times as many as for any other answer. Wrong ones cost a chat nothing: if only the right one had to have
 * enough votes, a big chat that is just guessing would win nearly every question with a handful of likely answers.
 */
const CLEARLY = 2;
/** A chat with fewer voters than this never agrees in time: one right answer is enough there, and wrong ones don't hurt. */
export const SMALL_CHAT = 8;

/** All right answers are one answer. */
const RIGHT = "✓";

/**
 * How many votes everything has, the most first. Of two with as many, the right one, else the one that had them first.
 * @param {Array<{key: string|number, value: any, at: number}>} votes
 * @param {(one: {key: string|number}) => boolean} [isBetter] is this the right one?
 */
function count(votes, isBetter = () => false) {
  const found = new Map();
  for (const { key, value, at } of votes) {
    const one = found.get(key);
    if (!one) {
      found.set(key, { key, value, first: at, full: at, votes: 1 });
      continue;
    }
    one.votes += 1;
    one.full = Math.max(one.full, at); // when it got its last vote
    if (at < one.first) Object.assign(one, { first: at, value });
  }
  return [...found.values()].sort((a, b) => b.votes - a.votes || isBetter(b) - isBetter(a) || a.full - b.full);
}

/**
 * The guess in the middle. Of an even number there are two, and nobody has said what lies between two years: it is the one
 * that was there first. (If it was always the lower one, two people would always guess too low.)
 */
function middle(votes) {
  const all = [...votes].sort((a, b) => a.value - b.value);
  const [lower, upper] = [all[(all.length - 1) >> 1], all[all.length >> 1]];
  return (upper.at < lower.at ? upper : lower).value;
}

/** Nobody has the same answer twice. (Two spellings may turn out to be one.) */
const different = (votes) => votes.filter(({ key }, i) => votes.findIndex((v) => v.key === key) === i);

/**
 * @param {object} asked as for `readVote`, and `correct` = the right option, if there is one
 * @param {ReturnType<ReturnType<typeof openBallot>["dump"]>} [saved] what was in it before the page was loaded again
 */
export function openBallot(asked, saved = { votes: [], struck: [] }) {
  const words = asked.phase === "text" || asked.phase === "buzz";
  const people = new Map(); // user → { chat, newcomer, raider, votes: [{ value, key, at, message }] }
  const struck = new Set(saved.struck); // "<chat> <key>"

  const keyOf = (value) => (!words ? value : isRight(value, asked.answers) ? RIGHT : answerKey(value));
  /** How a typed answer is shown: as its first friend has written it, or as it is right. */
  const nameOf = ({ key, value }) => (key === RIGHT ? asked.answers[0] : value);
  const right = ({ key }) => (words ? key === RIGHT : key === asked.correct);
  const isStruck = (chat, key) => struck.has(`${chat} ${key}`);
  /** Everybody in a chat who has said something. @param {boolean} [strangers] also who has dropped in only just now? */
  const speakersOf = (chat, strangers = true) =>
    [...people.values()].filter((who) => who.chat === chat && (strangers || !who.newcomer));
  /**
   * What counts of it for the answer of their chat: a list of votes for each of those who have a say in it. (If those who
   * have come with a raid are the only ones, they are the chat.)
   */
  function voicesOf(chat) {
    const all = speakersOf(chat);
    const helps = (vote) => words && right(vote);
    const counted = all
      .map(({ raider, votes }) => (raider ? votes.filter(helps) : votes))
      .filter(({ length }) => length);
    return counted.length ? counted : all.map(({ votes }) => votes);
  }

  for (const [user, chat, newcomer, votes, raider = false] of saved.votes)
    people.set(user, {
      ...{ chat, newcomer, raider },
      votes: votes.map(([value, at]) => ({ value, key: keyOf(value), at, message: "" })),
    });

  return {
    /** What a message means here, see `readVote`; null = it is no answer to this question. */
    read: (message) => readVote(message, asked),
    /** @param {string} said typed words */
    isRight: (said) => words && keyOf(said) === RIGHT,
    /** Has this person said something? */
    has: (user) => people.has(user),

    /**
     * Somebody has written something.
     * @param {{user: string, text: string, words: string, key: string}} message see `chatMessage`
     * @param {string} chat the login of the channel this person belongs to
     * @param {number} at
     * @param {{value?: any, newcomer?: boolean, raider?: boolean}} [more] `value` = what it means, if somebody has read
     *   it already; `newcomer` = this person has turned up only after the question was put, and can't help to take the
     *   buzzer; `raider` = and has come over with a whole channel
     * @returns {"new"|"changed"|"same"|null} null = that was no answer; same = nothing is new: they have said that
     *   already, or have no tries left
     */
    take(message, chat, at, { value = readVote(message, asked), newcomer = false, raider = false } = {}) {
      if (value == null) return null;
      const key = keyOf(value);
      const vote = { value, key, at, message: message.key };
      const who = people.get(message.user);
      if (!who) {
        people.set(message.user, { chat, newcomer, raider, votes: [vote] });
        return "new";
      }
      // (whoever says it once more keeps the time of the first time)
      if (who.votes.some((v) => v.key === key) || (words && who.votes.length === TRIES)) return "same";
      who.votes = words ? [...who.votes, vote] : [vote];
      return "changed";
    },

    /** A moderator has taken something back: a person, one message, or everything a chat has written. */
    remove({ user, key, chat }) {
      if (user) return void people.delete(user);
      for (const [id, who] of people) {
        if (key) who.votes = who.votes.filter((v) => v.message !== key);
        if (who.chat === chat || !who.votes.length) people.delete(id);
      }
    },

    /** This is right as well: from now on, and for everybody who has said it already. */
    accept(answer) {
      if (!words) return;
      asked = { ...asked, answers: [...(asked.answers ?? []), answer] };
      for (const who of people.values())
        who.votes = different(who.votes.map((vote) => ({ ...vote, key: keyOf(vote.value) })));
    },

    /** That was wrong: with this answer a chat can't take the buzzer again, however it is written. */
    strike(chat, said) {
      struck.add(`${chat} ${keyOf(said)}`);
    },

    /** How many people of a chat have said something. @param {boolean} [strangers] false = newcomers don't count */
    voters: (chat, strangers) => speakersOf(chat, strangers).length,
    /** … without those who have come with a raid: how many of its own viewers were it? */
    locals: (chat, strangers) => speakersOf(chat, strangers).filter(({ raider }) => !raider).length,

    /**
     * What a chat says.
     * @param {string} chat
     * @returns {{voters: number, value: any, counts: number[]|null, share: number|null, top: Array<{said: string, votes:
     *   number, right: boolean, struck: boolean}>}} `voters` = those who have a say in it; `value` = its answer as a
     *   phone would send it (null: nobody has voted); `counts` = votes per option; `share` = how many of the voters are
     *   right (0…1; null: that can't be said here); `top` = typed answers
     */
    tally(chat) {
      const all = voicesOf(chat);
      const voters = all.length;
      const votes = all.flat();
      const found = count(votes, right);
      const nothing = { voters, value: null, counts: null, share: null, top: [] };
      if (asked.phase === "choice") {
        const counts = (asked.options ?? []).map((_, i) => found.find((f) => f.key === i)?.votes ?? 0);
        const share = voters && asked.correct != null ? counts[asked.correct] / voters : null;
        return { ...nothing, counts, share, value: found[0]?.key ?? null };
      }
      if (!voters) return nothing;
      if (words) {
        const top = found.map((f) => ({
          said: nameOf(f),
          votes: f.votes,
          right: f.key === RIGHT,
          struck: isStruck(chat, f.key),
        }));
        const share = asked.answers?.length ? (top.find((one) => one.right)?.votes ?? 0) / voters : null;
        return { ...nothing, value: top[0].said, share, top };
      }
      if (asked.phase === "map") {
        const spot = crowdSpot(Object.fromEntries(found.map((f) => [f.key, f.votes])));
        return { ...nothing, value: { lat: spot.lat, lng: spot.lng } };
      }
      return { ...nothing, value: middle(votes) };
    },

    /**
     * How far a chat is from taking the buzzer. What is struck counts for nothing. Neither do newcomers, who can't help,
     * and don't make more voices necessary: a whole channel may have dropped in just now.
     * @param {string} chat
     * @param {number} usual how many of its viewers usually answer (more of them have? Then it is so many)
     * @returns {{said: ?string, votes: number, need: number, agreed: boolean, right: boolean, since: ?number}} `since` =
     *   when there were enough of them
     */
    agreement(chat, usual) {
      const voters = speakersOf(chat, false);
      const many = Math.max(usual, voters.length);
      const small = many < SMALL_CHAT;
      const votes = voters.flatMap((who) => who.votes);
      const found = count(votes).filter(({ key }) => !isStruck(chat, key) && (!small || key === RIGHT));
      const [first, second] = found;
      const most = first?.votes ?? 0;
      const need = small ? 1 : Math.max(TOGETHER, Math.ceil(many * AGREE));
      const times = votes.filter(({ key }) => key === first?.key).map(({ at }) => at);
      return {
        said: first ? nameOf(first) : null,
        votes: most,
        need,
        agreed: most >= need && most >= CLEARLY * (second?.votes ?? 0),
        right: first?.key === RIGHT,
        since: times.sort((a, b) => a - b)[need - 1] ?? null,
      };
    },

    /**
     * Everybody who has said something: for the viewers' own points (ranking.js). Whoever has come with a raid gets theirs
     * for a right answer, but takes nobody's place where the closest guess wins.
     */
    people: () =>
      [...people]
        .filter(([, { raider, votes }]) => !raider || votes.some(right))
        .map(([user, { chat, votes }]) => ({
          user,
          chat,
          votes: votes.map((v) => ({ value: v.value, at: v.at, right: right(v) })),
        })),

    /** What `openBallot` needs to go on after a reload (along with `asked`, as it is now). */
    dump: () => ({
      votes: [...people].map(([user, { chat, newcomer, raider, votes }]) => [
        user,
        chat,
        newcomer,
        votes.map(({ value, at }) => [value, at]),
        raider,
      ]),
      struck: [...struck],
    }),
    /** What is asked, with everything that has been accepted since. */
    get asked() {
      return asked;
    },
  };
}
