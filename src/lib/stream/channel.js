/* ====================================================================
   A CHANNEL AND ITS CHAT, IN WORDS
   --------------------------------------------------------------------
   Streamers paste what they have: a name with capitals, an @ in front of it,
   the address of their channel or of their dashboard. And nobody wants to
   know which "mode" a chat is in, but whether its viewers can play along,
   and what to do if they can't.

   What comes out of here are the last parts of text keys and what goes into
   the texts (src/i18n/show/studio.js). Pure and framework-free.
   ==================================================================== */

import { ENOUGH } from "./delay.js";

const LOGIN = /^[a-z0-9_]{1,25}$/;
/** In some of Twitch's addresses the channel comes after one of these … */
const BEFORE = ["popout", "moderator", "embed", "u"];
/** … and these are no channels at all. */
const PLACES = ["videos", "directory", "settings", "search", "subscriptions", "wallet", "drops", "downloads", "p"];

/** The address somebody has pasted, or null if it is just a name. */
function addressIn(text) {
  if (!/[./]/.test(text)) return null;
  try {
    return new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
}

/**
 * The channel somebody means.
 * @param {unknown} raw whatever has been typed or pasted
 * @returns {{login: string, problem: null|"address"|"signs"}} `login` = "" if there is none; "address" = that leads
 *   somewhere else, "signs" = no channel can be called that
 */
export function readChannel(raw) {
  const text = String(raw ?? "")
    .normalize("NFKC")
    .replace(/[\p{Cf}\p{Cc}]/gu, "")
    .trim();
  const url = addressIn(text);
  let name = text;
  if (url) {
    if (!/(^|\.)twitch\.tv$/i.test(url.hostname)) return { login: "", problem: "address" };
    const [first = "", second = ""] = url.pathname.split("/").filter(Boolean);
    name = url.searchParams.get("channel") ?? (BEFORE.includes(first.toLowerCase()) ? second : first);
    if (!name || PLACES.includes(name.toLowerCase())) return { login: "", problem: "address" };
  }
  const login = name.replace(/^[@#]\s*/, "").toLowerCase();
  if (!login) return { login: "", problem: null };
  return LOGIN.test(login) ? { login, problem: null } : { login: "", problem: "signs" };
}

/**
 * How the chat of a channel is doing.
 * @param {string} login
 * @param {{link: string, rehearsal: boolean, channels: Record<string, {state: string}>}} now what the conductor knows
 *   (chats.js); of a chat that doesn't play it knows nothing, since nobody reads it
 * @param {{plays?: boolean, rests?: boolean, later?: boolean}} [part] `plays: false` = the chat has none in this show;
 *   `rests` = it has been told to sit out until further notice; `later` = it isn't in the game that is running, but it
 *   will be in the next one
 * @returns {{key: string, mood: "good"|"busy"|"bad"|"idle"}} "busy" = give it a moment
 */
export function chatNews(login, { link, rehearsal, channels }, { plays = true, rests = false, later = false } = {}) {
  if (login && !plays) return { key: "off", mood: "idle" };
  if (login && rests) return { key: "rests", mood: "idle" };
  if (rehearsal) return { key: "rehearsal", mood: "good" };
  if (!login) return { key: "none", mood: "idle" };
  if (later) return { key: "later", mood: "idle" };
  const state = channels[login]?.state;
  if (state === "missing" || state === "suspended") return { key: state, mood: "bad" };
  if (link === "lost" || link === "refused") return { key: link, mood: "bad" };
  return link === "on" && state === "on" ? { key: "on", mood: "good" } : { key: "joining", mood: "busy" };
}

/** From here on (seconds between two messages) slow mode is in a voter's way … */
const SLOW = 10;
/** … and from here on nobody can change their mind. */
const VERY_SLOW = 30;

/**
 * What keeps viewers from playing, the worst first. `command` = what the streamer types in the chat to end it.
 * @param {{emotesOnly?: boolean, subsOnly?: boolean, followers?: number, slow?: number, unique?: boolean}} [chat]
 * @returns {{key: string, n?: number, command: string, stops: boolean}[]} `stops` = most of them can't answer at all;
 *   `n` = minutes that somebody has to have followed, or seconds between two messages
 */
export function chatRules({ emotesOnly, subsOnly, followers = -1, slow = 0, unique } = {}) {
  return [
    emotesOnly && { key: "emotes", command: "/emoteonlyoff", stops: true },
    subsOnly && { key: "subs", command: "/subscribersoff", stops: true },
    followers > 0 && { key: "followers", n: followers, command: "/followersoff", stops: false },
    followers === 0 && { key: "anyFollower", command: "/followersoff", stops: false },
    slow >= SLOW && { key: slow < VERY_SLOW ? "slow" : "verySlow", n: slow, command: "/slowoff", stops: false },
    unique && { key: "unique", command: "/uniquechatoff", stops: false },
  ].filter(Boolean);
}

/** The largest unit that says it without a fraction: 1440 minutes are a day. */
export const timeSpan = (minutes) =>
  [
    ["day", 1440],
    ["hour", 60],
    ["minute", 1],
  ]
    .filter(([, long]) => minutes % long === 0)
    .map(([unit, long]) => ({ unit, n: minutes / long }))[0];

/** Further behind than this (seconds), and every question drags on. */
export const FAR_BEHIND = 15;

/**
 * How far a chat is behind.
 * @param {string} login
 * @param {{settings: {delays: Record<string, number>}, channels: Record<string, {delay: number, measured: number}>}} now
 * @returns {{how: "hand"|"measured"|"few"|"unknown", seconds: ?number, many?: number}} few = `many` people have said
 *   something, but it takes some more
 */
export function behindOf(login, { settings, channels }) {
  // (somebody may well be called "constructor")
  if (Object.hasOwn(settings.delays, login)) return { how: "hand", seconds: Math.round(settings.delays[login]) };
  const { delay, measured = 0 } = channels[login] ?? {};
  if (measured >= ENOUGH) return { how: "measured", seconds: Math.round(delay) };
  return measured > 0 ? { how: "few", seconds: null, many: measured } : { how: "unknown", seconds: null };
}
