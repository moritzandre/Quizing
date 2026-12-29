/* ====================================================================
   DAYS: when something was, the way people write it
   --------------------------------------------------------------------
   Kept as "2026-12-22": a day on the calendar of whoever sits here. A
   moment in time would be another day somewhere else, and an evening show
   often is on both sides of that line.

   Pure and framework-free.
   ==================================================================== */

/** After so many days "22 Dec" could just as well be the next one. */
const LONG_AGO = 300;

const two = (n) => String(n).padStart(2, "0");

/** The day it is right now: "2026-12-29". */
export const today = (now = new Date()) => `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;

/** When that day begins, or null if there is no such day. */
function dateOf(day) {
  const [, y, m, d] = /^(20\d\d)-(\d\d)-(\d\d)$/.exec(day) ?? [];
  const date = new Date(+y, m - 1, +d);
  return y && today(date) === day ? date : null;
}

/** Is that a day, or has somebody else written into the storage? */
export const isDay = (day) => !!dateOf(day);

// (all texts here are in British English, and so are the dates)
const written = (day, lang, how) =>
  new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang, { day: "numeric", ...how }).format(dateOf(day));

/** "22.12." or "22 Dec", with its year only if it is long ago. */
export function shortDay(day, lang, now = new Date()) {
  const isOld = now - dateOf(day) > LONG_AGO * 86_400_000;
  return written(day, lang, { month: lang === "de" ? "numeric" : "short", ...(isOld ? { year: "numeric" } : {}) });
}

/** "29.12.2026" or "29 December 2026". */
export const wholeDay = (day, lang) =>
  written(day, lang, { month: lang === "de" ? "numeric" : "long", year: "numeric" });
