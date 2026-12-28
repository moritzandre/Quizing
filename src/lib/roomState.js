/* ====================================================================
   WHAT THE HOST SAYS TO EVERYBODY (the channel "state")
   --------------------------------------------------------------------
   What there is to do right now, who has the buzzer, how the scores are.
   Phones, TVs, remotes and the guests of a show all read it, each of them
   other parts of it, so it is checked in one place: here.
   Pure and framework-free.
   ==================================================================== */

import { EDITIONS } from "./edition.js";
import { DEPARTURE } from "./launch.js";
import { isReserved, normalizePhoneScores, num, numOrNull, str, strings } from "./model.js";
import { normalizeScreens } from "./screens.js";

/** Phases in which a phone hands in an `answer` … */
export const ANSWER_PHASES = ["choice", "number", "text", "slider"];
/** … and all of those in which it has something to do. */
const PHASES = ["buzz", "map", ...ANSWER_PHASES];

/** The id of somebody's device, as they send it. (Some ids are the host's to give, and never come from outside.) */
export const isDevice = (id) => typeof id === "string" && !!id && id.length <= 64 && !isReserved(id);

/** The teams to pick from; null = everybody plays alone. */
const teamsOf = (raw) =>
  Array.isArray(raw)
    ? raw
        .filter((tm) => str(tm?.id) && str(tm.name))
        .map(({ id, name, color }) => ({ id, name, color: str(color) || null }))
    : null;

/**
 * An (untrusted) state message.
 * @param {?object} raw
 * @returns {?object} null = there is nothing, or the host has left. `edition` is null when it says nothing valid,
 *   `here` when the host doesn't list whom it knows, `screens` = the TVs and remotes, `known` = their ids. When people
 *   play from home, the question is to stay covered until `opens` (by the host's clock; null = not yet known), and `opened`
 *   is another one every time it is put or its buzzer opens again (lib/stream/buzzer.js).
 */
export function normalizeState(raw) {
  if (!raw) return null;
  const wish = raw.tvWish;
  return {
    phase: PHASES.includes(raw.phase) ? raw.phase : "idle",
    here: Array.isArray(raw.here) ? strings(raw.here) : null,
    round: Number.isInteger(raw.round) && raw.round >= DEPARTURE ? raw.round : 0,
    launch: !!raw.launch,
    qKey: str(raw.qKey) || null,
    asked: str(raw.asked),
    opened: str(raw.opened),
    opens: numOrNull(raw.opens),
    quick: !!raw.quick,
    lockedBy: str(raw.lockedBy) || null,
    out: strings(raw.out),
    misses: num(raw.misses, 0),
    retry: !!raw.retry,
    teams: teamsOf(raw.teams),
    options: strings(raw.options),
    mapTile: raw.mapTile === "satellite" ? "satellite" : "map",
    scores: normalizePhoneScores(raw.scores),
    ended: !!raw.ended,
    gameId: str(raw.gameId),
    quizTitle: str(raw.quizTitle),
    mode: raw.mode === "teams" ? "teams" : "solo",
    needsPass: !!raw.needsPass,
    admitted: strings(raw.admitted),
    rejected: strings(raw.rejected),
    edition: EDITIONS.includes(raw.edition) ? raw.edition : null,
    screens: normalizeScreens(raw.screens),
    known: Array.isArray(raw.screens) ? raw.screens.map((s) => str(s?.id)) : [],
    tvWish: wish && str(wish.id) ? { id: str(wish.id), on: !!wish.on } : null,
    tvTest: str(raw.tvTest),
  };
}

/**
 * What somebody answers, if it can be an answer to what is being asked.
 * @param {{phase: string, options?: ?string[]}} asked
 * @param {unknown} value (untrusted)
 * @returns {number|string|null} which option, a number, a point between 0 and 100, or a short text; null = none of these
 */
export function answerTo({ phase, options }, value) {
  if (phase === "text") return typeof value === "string" ? value.slice(0, 200) : null;
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (phase === "choice") return Number.isInteger(value) && value >= 0 && value < (options?.length || 8) ? value : null;
  if (phase === "slider") return Math.max(0, Math.min(100, value));
  return value; // (however large: the number of atoms may be asked for)
}

/** A place on the map (untrusted), or null. (Whoever has pushed the map all around the world is a lap ahead.) */
export function placeOf(raw) {
  const { lat, lng } = raw ?? {};
  const real = Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 540;
  return real ? { lat, lng } : null;
}

/**
 * Who has the buzzer and who has to let the others try first, as players or teams instead of phones.
 * @param {?ReturnType<typeof normalizeState>} state
 * @returns {{buzzer: ?object, out: string[]}} the entry of the standings, and ids of others
 */
export function atBuzzer(state) {
  if (!state) return { buzzer: null, out: [] };
  const { lockedBy, scores, out } = state;
  return {
    buzzer: (lockedBy && scores.find((s) => s.deviceIds.includes(lockedBy))) || null,
    out: scores.filter((s) => s.deviceIds.some((d) => out.includes(d))).map((s) => s.id),
  };
}
