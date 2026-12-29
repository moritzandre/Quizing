/* ====================================================================
   HOW FAR A HELPER HAS GOT
   --------------------------------------------------------------------
   The host's door only knows whether somebody is in. Whether they have gone
   by themselves or were sent away, this tab has to remember, so that nobody
   reads the wrong thing after the page has been loaded again.
   Pure, so that every case can be tried without a room.
   ==================================================================== */

/** For so long (ms) the host can't hear somebody who was turned away, see lib/stream/door.js. */
export const PATIENCE = 60_000;

/** @typedef {"asked"|"in"|"left"|"refused"|"out"} Step How far somebody has got: they have knocked, … */

/**
 * What there is to remember, after what the door says now.
 * @param {?string} standing `me.standing` of usePresenterRoom
 * @param {?Step} was what we knew before; null = nothing
 * @returns {?Step}
 */
export function stepAfter(standing, was) {
  if (was === "left") return was; // (until they knock again, also if the host hasn't heard of it)
  if (standing === "in" || standing === "out") return standing;
  if (standing !== "refused") return was;
  return was === "in" || was === "out" ? "out" : "refused";
}

/** The show has been ended, and not only cut off: the last thing that was said is the goodbye. */
export const isOver = ({ alive, live, show }) =>
  !alive && show?.cover?.card === "thanks" && (live?.stage ?? "lobby") === "lobby";

function pageAt(standing, was) {
  if (standing === "waiting" || standing === "old") return standing;
  const step = stepAfter(standing, was);
  // (after a minute the door has forgotten whom it has turned away. This page still says so, until they knock again)
  if (standing === "in" || ["left", "refused", "out"].includes(step)) return step;
  if (step === "asked") return "connecting"; // (they have asked, and ask once more by themselves)
  if (standing === "new") return "form";
  return step === "in" ? "back" : "connecting";
}

/** On these pages, we wait for the host. */
const WAITS = ["connecting", "waiting", "back"];

/**
 * Which page there is to see.
 * @param {?object} room what usePresenterRoom returns; null = the link has lost its last part
 * @param {?Step} was how far we had got in this show
 * @returns {"link"|"connecting"|"form"|"waiting"|"back"|"in"|"left"|"refused"|"out"|"old"|"over"|"offline"}
 *   "connecting" = we don't know anything yet, "back" = we have been in, and wait for the host to say so once more,
 *   "offline" = that can take long, because our own line is down
 */
export function pageOf(room, was) {
  const isDead = room?.status === "error";
  if (!room || (isDead && !room.me.id)) return "link"; // (with a good link, we know at least who we are)
  const page = pageAt(room.me.standing, was);
  if (page === "in" && isOver(room)) return "over";
  return isDead && WAITS.includes(page) ? "offline" : page;
}
