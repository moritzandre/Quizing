/* ====================================================================
   THE SAME MOMENT FOR EVERYBODY, AND WHO WAS FIRST
   --------------------------------------------------------------------
   Whoever lives nearer to the host gets a question earlier, and their press
   is there earlier, too: together up to half a second. So when people play
   from home, everybody gets a question covered at first, and it opens for
   all of them at the same moment (`opens`), as soon as all of them have it.
   A press says how long its player took, and the host, who waits a moment
   for the others, believes that as far as the way can explain it.

   In a living room, and while only chats play, there is no such referee: a
   question is simply there, the first message wins, and nobody loads this
   (show/useDoor.js sees to that). Framework-free.
   ==================================================================== */

import { uid } from "../model.js";
import { ticking } from "../ticker.js";

/** So long (ms) before it opens everybody is told when that will be: enough for the news to get there. */
export const NOTICE = 400;
/** Longer than this (ms) nobody is waited for who doesn't have the question yet. */
export const PATIENCE = 3000;
/** Whoever has it so much later (ms) than the first of them keeps all the others waiting … */
const SLOW = 1000;
/** … and after so many questions in a row nobody waits longer than that for them, until they have one in time again. (For
    somebody who hasn't even said that they have the last one, nobody waits at all.) */
const CHANCES = 2;
/** So long (ms) the host waits for others after the first press. */
export const RACE = 300;
/** Every way may take this much (ms) longer than it usually does: so far a press is believed. */
const LEEWAY = 100;
/** Nobody's way counts for more than this (ms, there and back). Whoever doesn't know theirs yet gets as much. */
const LONGEST = 500;

const fine = (n) => Number.isFinite(n) && n >= 0;
const wayOf = (trip) => (trip == null ? LONGEST : Math.min(LONGEST, fine(trip) ? trip : 0));

/** What a guest's page calls the question that it has: this one, in this opening, with so many of its hints or clues. */
export const readyFor = (qKey, opened, open = 0) => `${qKey}|${opened}|${open}`;

/**
 * How much there is to go by: the question itself, its open hints or clues, how often a clip got longer or a picture
 * easier, and how far one has cleared up (of which everybody hears in 50 parts).
 * @param {?{hintsShown?: number, step?: number, morphProgress?: number}} live as in the message `live`
 */
export const toGoBy = (live) =>
  1 + (live?.hintsShown || 0) + (live?.step || 0) + Math.round((live?.morphProgress || 0) * 50);

/** How it stands with a question. (`isOpen` = whoever may, can answer now.) Without a `key` there is none. */
const about = (question) => ({
  ...{ key: null, race: false, fresh: false, common: false, opened: "", put: 0, opens: null, from: 0, isOpen: true },
  // who has it, and how long (ms) the first of them took for that
  ...{ had: new Set(), first: null },
  // how much there is to go by, what the question is worth, and since when that has been so, one after the other
  ...{ step: 0, worth: 0, marks: [], taps: [], until: 0, taken: false },
  ...question,
});

/**
 * @param {object} room
 * @param {() => {id: string, ready: string|true, trip: ?number, out: boolean}[]} room.seats who plays from home, and with
 *   them the host who plays along. Nobody, as long as nobody is at home. `ready` = what they have said last (true: always,
 *   the host), `trip` = how long (ms) a message to them and back usually takes, `out` = they have to let the others try
 * @param {() => {id: string}[]} room.away who plays from home as well, but isn't there at the moment
 * @param {(id: string) => boolean} room.plays Are they in the game? (Somebody may be sent away right after their press.)
 * @param {(who: object) => void} room.onFirst somebody has the buzzer. `more` = by so much more was the question worth when
 *   they pressed than it is now
 * @param {() => void} room.onChange `told`, `covered`, `racing` or `seen` is new
 */
export function createBuzzer({ seats, away, plays, onFirst, onChange }) {
  const clock = () => performance.now();
  let on = about(); // the question that is on
  let seen = null; // … if everybody has it before their eyes: it isn't covered again
  let before = new Set(); // who had the last one, however late
  const late = new Map(); // id -> how many questions in a row the others had to wait for them

  /* It ticks only while something is to come: a seat, the moment, or the end of a race. */
  let stop = null;
  const run = (yes) => {
    if (yes) return void (stop ??= ticking(20, tick));
    stop?.();
    stop = null;
  };
  const tick = () => {
    if (on.taps.length) clock() >= on.until && decide();
    else if (on.opens == null) look();
    else if (clock() >= on.from) lift();
  };

  // (A hint that comes from here on isn't there for everybody when it opens.)
  const announce = () => {
    on.opens = Date.now() + NOTICE;
    on.from = clock() + NOTICE;
    on.marks = [{ step: on.step, worth: on.worth, at: on.from, arrives: false }];
  };
  const lift = () => {
    run(false);
    on.isOpen = true;
    seen = on.key;
    onChange();
  };
  const giveTo = (who) => {
    run(false);
    on.taken = true;
    on.taps = [];
    onFirst(who);
    onChange();
    return true;
  };
  /* First is who had less to go by, among those who took less time, and if all else is the same, who was here first. */
  const decide = () => {
    const taps = on.taps.filter(({ who }) => plays(who.deviceId));
    if (taps.length) {
      const { who, worth } = taps.reduce((a, b) => (b.nth < a.nth || (b.nth === a.nth && b.took < a.took) ? b : a));
      return giveTo({ ...who, more: Math.max(0, worth - on.worth) });
    }
    on.taps = [];
    run(false);
    onChange();
    return false;
  };

  /* A press: what was the newest thing there was to go by (`nth` = which of the marks), and how long it took from then on.
     Without a word of its own that can be true, it counts as it arrives. */
  const file = (who, saw) => {
    const at = clock();
    const says = saw.opened === on.opened && fine(saw.step) && fine(saw.ms);
    const way = says ? wayOf(seats().find(({ id }) => id === who.deviceId)?.trip) / 2 + LEEWAY : 0;
    // (somebody may not have had the newest yet, but only for as long as it takes to get there, and their press back here)
    const isBefore = ({ step, at: since, arrives }) =>
      at < since || (says && saw.step < step && at - since < (arrives ? 2 * way : way));
    let nth = on.marks.length - 1;
    while (nth > 0 && isBefore(on.marks[nth])) nth--;
    const { at: since, arrives, worth } = on.marks[nth];
    // (a hint had to get there first; and if the buzzer or a clip was still about to begin by then, it counts from there)
    const begun = on.marks.slice(0, nth).findLast((mark) => !mark.arrives);
    const from = arrives ? Math.max(since + way, begun.at) : since;
    return { who, nth, worth, took: Math.max(says ? saw.ms : 0, at - from - way) };
  };

  const open = (key, { race = false, again = false } = {}) => {
    if (key != null && key === on.key && !on.isOpen) return; // (it is on its way already)
    const known = key != null && (again || key === seen);
    // (this page was loaded anew: everybody is about to come back, but not at the same time)
    const returning = known && key !== seen && away().length > 0;
    // (where everybody answers, somebody may have done so already: they don't have to do it again)
    const common = key != null && (returning || seats().length > 0) && (race || !known);
    if (on.common && on.fresh) before = on.had;
    const { step, worth } = key === on.key ? on : about();
    on = about({
      ...{ key, race, common, fresh: !known, put: clock(), isOpen: !common },
      ...{ opened: common ? uid() : "", step, worth },
    });
    seen = known || !common ? key : null;
    if (common && known && !returning) announce();
    run(common);
    onChange();
  };

  const isLate = ({ id }) => void late.set(id, (late.get(id) ?? 0) + 1);
  /* So long (ms, since it was put) a question waits for somebody who doesn't have it. */
  const patience = ({ id }) => {
    if ((late.get(id) ?? 0) < CHANCES) return PATIENCE;
    return before.has(id) ? Math.min(PATIENCE, (on.first ?? PATIENCE) + SLOW) : 0;
  };
  /* Somebody has come or gone, or says what they have. */
  const look = () => {
    const home = seats();
    // (nobody was there when it was put, and now somebody is: from here on it is a fair race)
    if (on.race && !on.common && !on.taken && home.length) return open(on.key, { race: true, again: true });
    if (!on.common) return;
    const waited = clock() - on.put;
    const has = ({ ready }) => ready === true || `${ready}|`.startsWith(`${on.key}|${on.opened}|`);
    if (on.fresh && waited < PATIENCE)
      for (const one of home) {
        if (one.ready === true || !has(one) || on.had.has(one.id)) continue;
        on.had.add(one.id);
        on.first ??= waited;
        if (waited - on.first > SLOW) isLate(one);
        else late.delete(one.id);
      }
    if (on.opens != null) return;
    const missing = on.fresh ? home.filter((one) => !has(one)) : away();
    if (missing.some((one) => waited < patience(one))) return;
    if (waited >= PATIENCE) missing.forEach(isLate);
    announce();
    onChange();
  };

  /* (The moment may have come without anybody having noticed it: this page may just have been busy.) */
  const isOpen = () => {
    if (!on.isOpen && on.opens != null && clock() >= on.from) lift();
    return on.isOpen;
  };

  return {
    /** What everybody has to know (it goes into `state`): nothing, when nobody has to be waited for. */
    get told() {
      return on.common ? { opened: on.opened, opens: on.opens } : {};
    },
    /** Nobody can answer yet: the question is still on its way to somebody, or its buzzer opens again in a moment. */
    get covered() {
      return !on.isOpen;
    },
    /** Somebody has pressed, and somebody else may have been quicker. */
    get racing() {
      return on.taps.length > 0;
    },
    /** The question that everybody has before their eyes. */
    get seen() {
      return seen;
    },
    isOpen,
    look,

    /**
     * A question is put, or its buzzer opens again.
     * @param {?string} key null = there is nothing to answer
     * @param {{race?: boolean, again?: boolean}} [how] `race` = for whoever is first at the buzzer, `again` = it was on
     *   already, and so nobody gets it covered: the host's page has been loaded anew. (Its buzzer opens when everybody has
     *   found their way back: until then they can't hear when that will be)
     */
    open,

    /**
     * There is something new to go by.
     * @param {?object} [now] How things stand, as `toGoBy` wants to know it: a hint, say, that is there when it arrives. null:
     *   a clip begins
     * @param {number} [ms] … in so many ms, for everybody at once
     * @param {number} [worth] what the question is worth from now on
     */
    news(now = null, ms = 0, worth = on.worth) {
      const step = now ? toGoBy(now) : on.step;
      const isMore = !now || step > on.step;
      Object.assign(on, { step, worth });
      if (!on.marks.length) return;
      const at = clock() + ms;
      const last = on.marks.at(-1);
      // (if the buzzer or a clip is only about to begin, and everybody has the hint by then, it comes with that)
      const isWithThat = now && last.at - at > LONGEST / 2 + LEEWAY;
      if (isMore && !isWithThat) on.marks.push({ step, worth, at, arrives: !!now });
      else Object.assign(last, { step, worth });
    },

    /**
     * Somebody presses. (Whether they may at all has been looked at before.)
     * @param {{deviceId: string}} who
     * @param {?{opened?: string, step?: number, ms?: number}} saw What they say about it (untrusted): in which opening, how
     *   much there was to go by (`toGoBy`; one less while they don't hear yet what has just begun), and how long ago (ms)
     *   the newest of that had come. null = a chat, for which none of this matters: it is seconds behind
     * @returns {boolean} false = it isn't free, or that press was for another time
     */
    press(who, saw = null) {
      if (on.key == null || on.taken || !isOpen()) return false;
      if (!on.common) return giveTo(who);
      if (!saw) return on.taps.length ? false : giveTo(who);
      if (saw.opened && saw.opened !== on.opened) return false; // (it got lost on the way, and was sent again)
      const isIn = (id) => on.taps.some((tap) => tap.who.deviceId === id);
      if (isIn(who.deviceId)) return false;
      on.taps.push(file(who, saw));
      const others = seats().filter(({ id, out }) => !out && !isIn(id));
      if (!others.length) return decide();
      if (on.taps.length > 1) return true;
      // (after a hint it takes longer: it had to get there first, and then their press here)
      const ways = on.marks.at(-1).arrives ? others.map(({ trip }) => wayOf(trip) + LEEWAY) : [];
      on.until = clock() + Math.max(RACE, ...ways);
      run(true);
      onChange();
      return true;
    },

    /** Nobody plays any more. */
    close: () => run(false),
  };
}
