/* ====================================================================
   A SHOW'S CLOSED ROOM, FROM OUTSIDE
   --------------------------------------------------------------------
   What the pages of guests, helpers and pictures need besides that of an
   open room. It is loaded when somebody comes with a key.
   ==================================================================== */

import { toBytes, toText } from "../../lib/bytes.js";
import { memory } from "../../lib/memory.js";
import { createGuestLock } from "../../lib/seal.js";
import { showHost, showLive, showNames, showSigns, showState } from "../../lib/stream/payload.js";

/** What a show adds to what the host says, by channel. Checked, like everything that comes out of a room. */
const extras = {
  state: ({ show, signs }) => ({ show: showState(show), signs: signs ? showSigns(signs) : null }),
  live: ({ show }) => ({ show: showLive(show) }),
  host: ({ show }) => ({ show: showHost(show) }),
  names: showNames,
};

/**
 * By this the host knows somebody again whose page was loaded anew. A guest is this browser (and one who also helps is
 * two different people), but a picture is only this very page: there can be several in one OBS, and they are counted.
 */
function ownSecret(who) {
  const kept = memory(who === "picture" ? "sessionStorage" : "localStorage", `quiznight.showKey.${who}`);
  const known = kept.read();
  if (typeof known === "string" && /^[A-Za-z0-9_-]{43}$/.test(known)) return toBytes(known);
  const secret = crypto.getRandomValues(new Uint8Array(32));
  kept.write(toText(secret));
  return secret;
}

/** Whose links lead to a page. (With another one it would look as if everything were fine, but nobody would hear it.) */
const FITS = { seat: ["guest"], helper: ["helper"], picture: ["picture", "stage"] };

/**
 * @param {string} key out of the link
 * @param {?string} who see `useWay`
 * @returns {{code: ?string, lock?: object, extras?: object}}
 */
export function unlock(key, who) {
  const as = who ?? "picture";
  const lock = createGuestLock(key, { secret: ownSecret(as) });
  return lock && FITS[as].includes(lock.kind) ? { code: lock.room, lock, extras } : { code: null };
}
