/* ====================================================================
   WHICH KEY DOES WHAT for whoever plays along at a computer
   --------------------------------------------------------------------
   They have ten windows open and look at none of them, so there is little to
   remember: space is the buzzer, 1 to 6 are the options (or the letters that
   stand in front of them), enter sends, and whatever is typed ends up in the
   field. And all the while they hold some key to talk in their call.
   Pure: what is done about it is up to ShowPad.jsx.
   ==================================================================== */

/** Many people hold a letter to talk in their voice call. So a letter only counts if it was let go within this time (ms). */
export const TAP = 300;

/** Whoever types on when the next question opens means the last one, until they pause for so long (ms). */
export const PAUSE = 600;

/** What stands in front of the options if nobody has said anything about it. */
export const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** Ours, but there is nothing to do: a key that is held down, or the buzzer for somebody who has it already. */
const NOTHING = { act: "none" };
/** Ours, but not now. Whoever has pressed it should see that it did arrive. */
const NO = { act: "no" };

/** Keys that write something, move a slider, or send it. */
const WRITES = /^(?:.|Enter|Backspace|Delete|Arrow\w+|Page\w+|Home|End)$/u;
const LETTER = /^\p{L}$/u;

/** Which option somebody means: figures by where they are on the keyboard, letters by what is written on them. */
function optionOf({ code = "", key = "" }, signs) {
  const figure = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  if (figure) return { at: +figure[1] - 1, tap: false };
  const at = /^[a-z]$/i.test(key) ? signs.indexOf(key.toUpperCase()) : -1;
  return at < 0 ? null : { at, tap: true };
}

/**
 * What a key is for right now.
 * @param {{code?: string, key?: string, repeat?: boolean, ctrlKey?: boolean, metaKey?: boolean, altKey?: boolean}} press
 * @param {object} pad
 * @param {string} pad.phase what is asked (lib/roomState.js); "idle" = nothing
 * @param {"free"|"mine"|"theirs"|"out"} pad.turn who has the buzzer
 * @param {number} pad.count how many options there are
 * @param {?string[]} pad.signs what stands in front of them
 * @param {boolean} pad.filled there is something to be sent
 * @param {boolean} pad.sent the answer is with the host already
 * @param {boolean} [pad.stale] what is typed still belongs to the last question (see PAUSE)
 * @param {"page"|"button"|"field"|"control"} pad.focus where the keys go without us: nowhere, to a button, to something
 *   that is typed into, or to something else that has keys of its own (a slider)
 * @returns {?{act: "buzz"|"pick"|"send"|"type"|"unsay"|"no"|"none", at?: number, tap?: boolean, shared?: boolean}} null =
 *   none of our business. `pick` = the option `at`; with `tap` only once the key has been let go, see TAP. `type` = it
 *   belongs into the field (or to the slider), so that is where the focus has to go; `unsay` = what this key has written
 *   there wasn't meant for it. `shared` = the browser needs it as well
 */
export function keyAct(press, { phase, turn, count, signs, filled, sent, stale = false, focus }) {
  const { code = "", key = "", repeat, ctrlKey, metaKey, altKey } = press;
  const chord = ctrlKey || altKey; // (many talk with one of these held down)
  if (metaKey) return null;
  if (stale && !chord && WRITES.test(key)) return repeat ? NOTHING : NO;
  // (in a field a space is a space; only a letter that is held isn't a word, but somebody who talks)
  if (focus === "field") return repeat && !chord && LETTER.test(key) ? { act: "unsay" } : null;

  if (phase === "buzz") {
    // (also while a button has the focus: whoever has just pressed "mute" still wants to buzz)
    if (code !== "Space" && key !== " ") return null;
    if (repeat || turn === "mine") return NOTHING;
    return turn === "free" ? { act: "buzz" } : NO;
  }
  if (phase === "choice") {
    const option = optionOf(press, signs || LETTERS);
    if (!option || (chord && option.tap)) return null;
    if (repeat) return NOTHING;
    if (chord) return { ...NO, shared: true }; // (Ctrl+2 goes to another tab)
    return option.at < count ? { act: "pick", ...option } : NO;
  }
  if (chord) return null; // (Ctrl+R loads the page again)

  if (["number", "text", "slider"].includes(phase)) {
    // An answer that is in is only opened again on purpose. (A second enter is for whatever else there is on the page.)
    if (key === "Enter") return focus === "button" || sent ? null : filled ? { act: "send" } : NO;
    if (key === "Backspace") return { act: "type" };
    if (phase === "slider") return /^(Arrow|Page|Home|End)/.test(key) && focus !== "control" ? { act: "type" } : null;
    return !sent && !repeat && key !== " " && [...key].length === 1 ? { act: "type" } : null;
  }
  return null;
}

/**
 * Where the keys go if we leave them alone.
 * @param {?Element} el what has the focus
 */
export function focusOf(el) {
  if (!el?.matches || el.matches("body, html")) return "page";
  if (el.matches("input[type=range]")) return "control";
  if (el.matches("input, textarea, select, [contenteditable]")) return "field";
  return el.matches("button, a, summary") ? "button" : "page";
}
