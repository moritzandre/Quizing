/* ====================================================================
   FORGETTING EVERYTHING
   --------------------------------------------------------------------
   What this app has put on this device, and how all of it goes at once.

   - Only what is ours goes: the keys that begin with "quiznight.", two of
     the very first version, and the session of the player database. Other
     pages of the same GitHub account share this storage, and what they
     have put there is none of our business.
   - Whoever still holds something in memory would write it down again a
     moment later. So an open room lets go first, and the other tabs of
     this browser do the same.

   The app has no cookies, databases or caches of its own, so there is
   nowhere else to look. Framework-free.
   ==================================================================== */

import { normalizeGame, normalizeQuiz } from "./model.js";
import { STORAGE_PREFIX, loadJSON, loadWithLegacy, storage } from "./storage.js";
import { SESSION_KEY } from "./supabase.js";

/**
 * Everything the app remembers on a device, sorted by what it is good for, the dearest first: the names of the keys
 * without their prefix. Each also stands for the longer ones that go on with a dot after it. The privacy page has a line
 * for every group, and so has the question before everything is deleted (`legal.lost.…`).
 */
export const MEMORY = {
  quizzes: ["quizzes"],
  game: ["game", "players"],
  evenings: ["leaderboard"],
  show: ["viewers", "cover", "showHere"],
  studio: ["studio", "show"],
  guest: ["link", "showKey", "seat", "camera"],
  twitch: ["twitch"],
  room: ["roomCode", "roomPass"],
  phone: ["deviceId", "lastJoin"],
  database: ["player", "unlocked"],
  looks: ["lang", "theme", "edition", "muted", "offlineHost", "panel"],
};
/** The keys of the first version, which are still read if there are no newer ones. */
const LEGACY = { "quiznight-quizzes": "quizzes", "quiznight-players": "game" };

const NAME = "quiznight-forget";
/** (A channel also reaches the other ears of its own page.) */
const TAB = Math.random();
const dial = () => (typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(NAME));

/** The storage of all tabs, and that of this one, unless the browser keeps them to itself. */
const shelves = () =>
  ["localStorage", "sessionStorage"].flatMap((name) => {
    try {
      return window[name] ?? [];
    } catch {
      return [];
    }
  });

/**
 * Which group of MEMORY a key belongs to.
 * @param {string} key as it stands in the storage
 * @returns {?string} "other" = ours, but nobody has said what for; null = not ours
 */
export function groupOf(key) {
  if (SESSION_KEY && key.startsWith(SESSION_KEY)) return "database";
  if (LEGACY[key]) return LEGACY[key];
  if (!key.startsWith(STORAGE_PREFIX)) return null;
  const name = key.slice(STORAGE_PREFIX.length);
  const mine = (known) => name === known || name.startsWith(`${known}.`);
  return Object.keys(MEMORY).find((group) => MEMORY[group].some(mine)) ?? "other";
}

const read = (key) => {
  try {
    return JSON.parse(window.localStorage.getItem(key));
  } catch {
    return null;
  }
};
/** Is a host signed in on this device? (Phones have a session as well, but an anonymous one.) */
const hostIsSignedIn = () => !!read(SESSION_KEY)?.user?.email;

/** An open show says once a minute that it still is (lib/stream/door.js). With a bit of patience (ms): */
const STILL_ON = 130_000;
/** Is a show open in this browser? (What it knows about the viewers is in the storage of its own tab, which no other can
    look into. But it goes as well when everything is deleted.) */
function showIsOn() {
  const { at, over } = read(`${STORAGE_PREFIX}show`) ?? {};
  return !over && Math.abs(Date.now() - at) < STILL_ON;
}

/**
 * What there is on this device right now.
 * @returns {Promise<{groups: Set<string>, quizzes: object[], game: ?object, evenings: number, host: boolean}>}
 *   `quizzes` = the user's own, `game` = the one in progress, `evenings` = how many the leaderboard knows, `host` = a
 *   host is signed in here
 */
export async function whatIsStored() {
  const quizzes = await loadWithLegacy("quizzes", "quiznight-quizzes", []);
  const evenings = await loadJSON("leaderboard", []);
  const groups = new Set(shelves().flatMap((shelf) => Object.keys(shelf).map(groupOf).filter(Boolean)));
  if (showIsOn()) groups.add("show");
  return {
    groups,
    quizzes: (Array.isArray(quizzes) ? quizzes : []).map(normalizeQuiz).filter(Boolean),
    game: normalizeGame(await loadJSON("game", null)),
    evenings: Array.isArray(evenings) ? evenings.length : 0,
    host: hostIsSignedIn(),
  };
}

const holders = new Set();

/**
 * For whoever holds something in memory that they would write down again: they are asked to let go of it before
 * everything is deleted.
 * @param {() => (void | Promise<void>)} letGo
 * @returns {() => void} There is nothing to let go of any more.
 */
export function beforeForgetting(letGo) {
  holders.add(letGo);
  return () => holders.delete(letGo);
}

async function sweep() {
  // (by name, for the backends that can't be looked through)
  for (const name of Object.values(MEMORY).flat()) await storage.del(STORAGE_PREFIX + name);
  for (const key of Object.keys(LEGACY)) await storage.del(key);
  for (const shelf of shelves()) for (const key of Object.keys(shelf)) if (groupOf(key)) shelf.removeItem(key);
}

/** All of it goes at once, and again when everybody has let go: a show says goodbye first, which takes a second. */
async function wipe() {
  const free = Promise.allSettled([...holders].map(async (letGo) => letGo()));
  await sweep();
  await free;
  await sweep();
}

/** Delete everything of ours on this device, here and in the other tabs. The page has to be loaded anew afterwards. */
export async function forgetEverything() {
  await wipe();
  const line = dial();
  line?.postMessage(TAB);
  line?.close();
}

/**
 * Another tab has deleted everything. This one has done the same when `act` is called, and has to start anew, because
 * it still knows the old quizzes.
 * @param {() => void} act
 * @returns {() => void} Stop listening.
 */
export function onForgotten(act) {
  const line = dial();
  if (!line) return () => {};
  line.onmessage = async ({ data }) => {
    if (data === TAB) return;
    await wipe();
    act();
  };
  return () => line.close();
}
