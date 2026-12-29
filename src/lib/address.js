/* ====================================================================
   ADDRESSES
   --------------------------------------------------------------------
   Which page an address leads to, and which address a page has. The part
   behind the # is ours alone: no server ever gets to see it.

   A show's links carry a key. It is taken out of the address bar as soon
   as the page is there, since that bar is in the picture whenever somebody
   shows their screen, and kept in this tab, so that a reload still finds
   its way. Such a page never leads home without its key either: to a guest,
   the host's front door would say nothing at all.

   Links are copied by hand. One with something glued to its end still works,
   and what is left of one that was cut off is treated like a key as well:
   it is nearly one.
   Framework-free.
   ==================================================================== */

/** Pages for other devices. They can be open in this very browser (the TV has a window), but are never the host. */
export const GUESTS = ["join", "present", "host", "live", "stage"];

/** The same address leads to another page if it carries a key: the guests' and helpers' ones of a show. */
const KEYED = { join: "seat", host: "helper", live: "live" };
const SEGMENT = { seat: "join", helper: "host" };

/** The key in a show's link (lib/seal.js makes them), and maybe a full stop behind it, or a bracket. */
const KEY = /^[A-Za-z0-9_-]{64}/;
/** No open room has a code that is longer than this (they have four letters), so that was to be a key. */
const LONGEST_CODE = 8;

export const isKey = (arg) => typeof arg === "string" && arg.length === 64 && KEY.test(arg);

/** An address behind its #, taken apart: "#/join/ABC123" → {seg: "join", arg: "ABC123"} */
export function parseHash(hash) {
  const [seg, arg] = hash.replace(/^#\/?/, "").split("/");
  return { seg, arg };
}

/** @param {{name: string, code?: string, quiz?: {id: string}}} view */
export function hashFor(view) {
  const { name } = view;
  if (name === "home") return "#/";
  if (name === "setup") return `#/setup/${view.quiz.id}`;
  if (["join", "present", "host"].includes(name)) return `#/${name}/${view.code}`;
  return `#/${SEGMENT[name] ?? name}`; // (a key isn't written into the address bar)
}

const kept = (seg) => `quiznight.link.${seg}`;
/** The same for as long as this page lives: a browser may not want to remember anything. */
const here = {};

/**
 * The pages that stand alone, for whoever isn't the host. A key is moved from the address into this tab's memory.
 * @param {Window} [win]
 * @returns {?{name: string, code?: ?string, at?: string}} null = it is one of the host's pages; `code` = null: the link
 *   has lost its key, or a part of it; `at` = the section of a page
 */
export function guestPage(win = window) {
  const { seg, arg } = parseHash(win.location.hash);
  const name = KEYED[seg];
  if (name && (!arg || arg.length > LONGEST_CODE)) {
    let code = null;
    if (arg) here[seg] = code = KEY.exec(arg)?.[0] ?? null;
    try {
      if (code) win.sessionStorage.setItem(kept(seg), code);
      else if (arg)
        win.sessionStorage.removeItem(kept(seg)); // (or it would lead to the show of another evening)
      else code = win.sessionStorage.getItem(kept(seg));
    } catch {
      code = here[seg] ?? null; // (without a memory the page works until it is loaded again)
    }
    // (that is no `hashchange`, so nobody takes it for a way somewhere else)
    if (arg) win.history.replaceState(null, "", `#/${seg}`);
    return { name, code: isKey(code) ? code : null };
  }
  const air = airPage(win);
  if (air === "stage") return { name: air };
  // (its link was cut off when it was copied: the host's front door has no business in a stream)
  if (air === "live") return { name: air, code: null };
  if (["join", "present", "host"].includes(seg) && arg) return { name: seg, code: arg };
  if (["privacy", "imprint"].includes(seg)) return { name: seg, at: arg };
  return seg === "me" ? { name: "me" } : null;
}

/**
 * Is this page a part of somebody's picture? Only looks at the address, and leaves everything as it is.
 * @param {Window} [win]
 * @returns {?("live"|"stage")} "live" = the one that OBS shows; "stage" = the TV's page without a room of its own, in the
 *   frame that another page has for it
 */
export function airPage(win = window) {
  const { seg } = parseHash(win.location.hash);
  return seg === "live" || (seg === "stage" && win.parent !== win) ? seg : null;
}

/**
 * Let a script that isn't ours do something without seeing what stands behind the #. YouTube's reads the page's whole
 * address and sends it home with every player, and on the TV the code of the room is in it. (Nobody takes this for a way
 * somewhere else: it is no `hashchange`, neither there nor back.)
 * @template T
 * @param {() => T} act has to read the address right away: afterwards it is as it was
 * @param {Window} [win]
 * @returns {T}
 */
export function withoutHash(act, win = window) {
  const { href, pathname, search } = win.location;
  const go = (address) => {
    try {
      win.history.replaceState(win.history.state, "", address);
    } catch {} // (some browsers have enough of it after a hundred times)
  };
  go(pathname + search);
  try {
    return act();
  } finally {
    go(href);
  }
}

/** The whole address that leads to a page of this app. */
export const linkTo = (hash, { origin, pathname } = window.location) => `${origin}${pathname}${hash}`;
