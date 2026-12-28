/* ====================================================================
   THE CHAT'S CLOCK
   --------------------------------------------------------------------
   Viewers see everything some seconds late, and need longer than somebody
   at the table: they read, find the keyboard, type. So a chat has a time of
   its own. The picture counts it down, and as long as that clock runs on a
   viewer's screen, their vote counts. That is a promise: nobody at the
   table can shut the chat out by being quick.

   What the picture says arrives late as well. When its clock is at 0, the
   votes are still coming in for as long as the slowest viewers are behind;
   then the answer may come out. If the table has a timer, the chat's clock
   is that much shorter, so that both end at the same real moment.

   Pure. Lengths are seconds, moments are ms after the question was put.
   The numbers are from a simulation with several thousand games.
   ==================================================================== */

/** What nine of ten viewers need, from seeing the question to sending an answer. */
export const CHAT_SECONDS = { choice: 12, number: 15, slider: 15, text: 15, map: 20 };

/** The slowest viewers of a channel are further behind than its middle … */
const SLOWEST = 1.4;
/** … and the quickest one can't have seen a question and answered it before this. */
const QUICKEST = 0.5;
const READING = 1;

/**
 * @param {string} phase how the question is answered, see `readVote`
 * @param {{timer?: ?number, delays?: number[]}} [table] `timer` = the players' time, if there is one; `delays` = how far
 *   the channels are behind that play along
 * @returns {{seconds: number, opens: (delay: number) => number, closes: (delay: number) => number, ends: number}}
 *   `seconds` = what the picture counts down; a chat votes from `opens` to `closes`; the last of them closes at `ends`
 */
export function chatClock(phase, { timer = 0, delays = [] } = {}) {
  const behind = Math.max(0, ...delays) * SLOWEST;
  const seconds = Math.max(CHAT_SECONDS[phase] ?? CHAT_SECONDS.text, Math.floor((timer || 0) - behind));
  return {
    seconds,
    opens: (delay) => (delay * QUICKEST + READING) * 1000,
    closes: (delay) => (seconds + delay * SLOWEST) * 1000,
    ends: (seconds + behind) * 1000,
  };
}

/**
 * Until when a vote counts that was sent while nobody could have heard it from the table: somebody there has the
 * buzzer and says their answer aloud.
 * @param {number} buzzed when they pressed
 * @param {number} delay of the channel
 */
export const beforeHearing = (buzzed, delay) => buzzed + (delay * QUICKEST + 2) * 1000;
