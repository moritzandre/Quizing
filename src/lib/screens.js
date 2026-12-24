/* ====================================================================
   SCREENS — the TVs and remotes that are looking at a room
   --------------------------------------------------------------------
   They introduce themselves to the host, say how they are doing whenever
   that changes, and every few seconds that they are still there. So the
   host sees on the start screen whether everything is set up, and passes
   it on to the remote. Pure; the two sides are in components/useRoom.js.
   ==================================================================== */

/** So often (ms) a screen says that it is still there … */
export const SCREEN_BEAT = 10_000;
/** … and when it hasn't for so long, it has gone without a goodbye. */
export const SCREEN_LIFE = 34_000;

/** More of them than anybody has. */
const MOST = 20;

/**
 * What a screen says about itself (untrusted).
 * @returns {{role: "tv"|"remote", full: boolean, can: boolean, sound: boolean}} `full` = it fills its
 *   display, `can` = it knows how to, `sound` = its browser lets it make a sound.
 */
export const normalizeScreen = (raw) => ({
  role: raw?.role === "remote" ? "remote" : "tv",
  full: !!raw?.full,
  can: raw?.can !== false,
  sound: !!raw?.sound,
});

/** The list of them as it travels to the remote (untrusted). */
export const normalizeScreens = (raw) =>
  (Array.isArray(raw) ? raw : [])
    .filter((s) => s && typeof s === "object")
    .slice(0, MOST)
    .map(normalizeScreen);

/**
 * A screen has spoken up. The same list comes back when there is nothing new in it.
 * @param {Record<string, object>} screens By their ids.
 * @param {string} id
 * @param {?object} raw What it says, or null when it is gone.
 */
export function withScreen(screens, id, raw) {
  if (!raw) {
    if (!(id in screens)) return screens;
    const rest = { ...screens };
    delete rest[id];
    return rest;
  }
  const next = normalizeScreen(raw);
  const was = screens[id];
  if (!was && Object.keys(screens).length >= MOST) return screens;
  return was && Object.keys(next).every((k) => was[k] === next[k]) ? screens : { ...screens, [id]: next };
}

/**
 * What everybody wants to know about them: how many there are, and whether the TV is as it should be.
 * (With several TVs, all of them have to fill their display, and one has to make the sound.)
 * @param {Array<object>} list
 */
export function aboutScreens(list) {
  const tvs = list.filter((s) => s.role === "tv");
  const able = tvs.filter((s) => s.can);
  return {
    tvs: tvs.length,
    remotes: list.length - tvs.length,
    can: able.length > 0,
    full: able.length > 0 && able.every((s) => s.full),
    sound: tvs.some((s) => s.sound),
  };
}

/**
 * What there is to say about the TV, as the last part of a text's key (`devices.…`).
 * @param {{tvs: number, can: boolean, full: boolean, sound: boolean}} screens From `aboutScreens`.
 * @param {{asked?: boolean, loud?: boolean}} [now] `asked` = it is to fill its display and doesn't yet, `loud` =
 *   the clips are to be heard there.
 */
export function tvNews({ tvs, can, full, sound }, { asked = false, loud = false } = {}) {
  if (!tvs) return "tvHow";
  if (asked) return "tvPress";
  if (loud && !sound) return "tvTap";
  if (full) return "tvReady";
  return can ? "tvSmall" : "tvCant";
}
