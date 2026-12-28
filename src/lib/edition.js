/* ====================================================================
   EDITION — the versions of the app: the standard one, Christmas, a farm
   --------------------------------------------------------------------
   Pure logic, no DOM. Everyone starts in the standard version ("classic");
   the switch on the home screen changes it, and this device remembers the
   choice. The host's edition is broadcast on the room state, so every
   phone and TV in the room matches the host's screen
   (see components/EditionProvider.jsx).
   ==================================================================== */

/** The versions the app can wear; the first one is the default. */
export const EDITIONS = ["classic", "xmas", "farm"];

/** The class an edition puts on <html>: its stylesheet and the Tailwind variant of that name hang off it. */
export const EDITION_CLASS = { classic: "space", xmas: "xmas", farm: "farm" };

/** Coerce an untrusted value (from storage or the broker) to a valid edition. */
export const normalizeEdition = (v) => (EDITIONS.includes(v) ? v : EDITIONS[0]);

/**
 * A little seasonal greeting for the Christmas Edition's home screen, as an i18n
 * key + vars: the countdown to Christmas Eve, then the holidays themselves. Null
 * on plain days.
 * @param {Date} [date]
 * @returns {{key:string, vars?:object}|null}
 */
export function seasonGreeting(date = new Date()) {
  const day = date.getDate();
  if (date.getMonth() === 11) {
    if (day < 23) return { key: "xmas.daysLeft", vars: { n: 24 - day } };
    if (day === 23) return { key: "xmas.dayLeft" };
    if (day === 24) return { key: "xmas.eve" };
    if (day <= 26) return { key: "xmas.merry" };
    if (day === 31) return { key: "xmas.newYearsEve" };
    return null;
  }
  return date.getMonth() === 0 && day === 1 ? { key: "xmas.newYear" } : null;
}
