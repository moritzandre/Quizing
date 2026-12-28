/* ====================================================================
   THE HOST'S DESK ON TWITCH
   --------------------------------------------------------------------
   Here the account (account.js), the host's channel (ownChannel.js) and the
   herald (herald.js) sit together, with what the host has switched on. The
   show only hands its game over (`watch`). What happens in there is found
   out here ("round 3 begins"), and whatever has been switched on for that
   moment gets done.

   There is one desk per page, whichever of our pages is up (`deskOf`): the
   log-in can only be renewed once, the pauses between two messages count for
   everybody, and what has been said has been said.

   Nobody has pressed a button for most of this, so nobody would notice if it
   didn't work: what went wrong stays in `notes` until it has worked again.
   Framework-free.
   ==================================================================== */

import { onCue } from "../cues.js";
import { leadersOf, rankStandings } from "../model.js";
import { ticking } from "../ticker.js";
import { idsOf, openAccount } from "./account.js";
import {
  BEHIND,
  EXTRAS,
  compose,
  createHerald,
  factsOf,
  isOn,
  normalizeExtras,
  permissionsFor,
  playsAlong,
  usualText,
} from "./herald.js";
import { openChannel } from "./ownChannel.js";
import { openReader } from "./reader.js";

/** What it means when a game gets to one of these stages. */
const BEGINS = { start: "start", intro: "round", end: "end" };
/**
 * So many seconds after a moment has begun, it is really to be seen: a round's gate has to open, the standings come after
 * a minigame, and the winner is the last one to stand on the podium.
 */
const UNFOLDS = { round: 2, result: 10, end: 3 };

/**
 * @typedef {import("./account.js").AccountState & {
 *   extras: {on: string[], texts: Record<string, string>},
 *   notes: Record<string, string>,
 * }} DeskState `extras` = what is switched on, see normalizeExtras; `notes` = what went wrong last with an extra, one of
 *   the TROUBLES in account.js
 */

/**
 * @param {ReturnType<typeof openAccount>} account
 * @param {{every?: typeof ticking}} [how]
 */
export function openDesk(account, { every = ticking } = {}) {
  const listeners = new Set();
  let lang = "en";
  let t = (key) => key;
  const channel = openChannel(account, { every, unnamed: (n) => t("setup.playerN", { n }) });
  const herald = createHerald({ memory: account.memory });
  const plans = []; // what happens later: {at, act}
  let clock = null;
  let finished = null; // the show that has been played to the end

  let known = account.get();
  /** @type {DeskState} */
  let state = { ...known, extras: normalizeExtras(), notes: {} };
  /** Everything there is to know right now, and the same object until something has changed. */
  function get() {
    const now = account.get();
    if (now !== known) {
      const same = now.who?.id === known.who?.id;
      known = now;
      state = { ...state, ...now, notes: same ? state.notes : {} };
    }
    return state;
  }
  function change(news) {
    state = { ...get(), ...news };
    [...listeners].forEach((listener) => listener());
  }
  /** `trouble` = what went wrong with an extra, null = nothing. */
  function note(key, trouble) {
    const notes = { ...get().notes };
    if (trouble) notes[key] = trouble;
    else delete notes[key];
    change({ notes });
  }

  const may = (key) => account.may(EXTRAS[key].needs);
  const can = (key) => isOn(state.extras, key) && may(key);

  /** The host's own words, or the usual ones. */
  const textOf = (key, { players }) => state.extras.texts[key] ?? t(usualText(key, players));
  const factsIn = (game) => factsOf(game, (type) => t(`round.${type}.label`));
  const titleOf = (key, game) => compose(key, textOf(key, game), factsIn(game), lang);

  /** Posts what the herald has handed out. */
  async function post({ kind, text }) {
    if (!can(kind)) return; // switched off, or logged out, in the meantime
    const pin = kind === "start" && can("pin");
    // (an announcement can't be pinned)
    const { ok, reason } = await (can("loud") && !pin ? channel.announce(text) : channel.say(text, { pin }));
    note(kind, ok ? null : reason);
  }

  /** The viewers' bets on who wins: taken when the show starts, settled when it is over. */
  async function bet(moment, game) {
    const { players } = game;
    const first = leadersOf(rankStandings(players));
    const { ok, reason } = await {
      start: () => channel.prediction.open({ title: titleOf("predict", game) ?? t("account.text.predict"), players }),
      end: () => channel.prediction.resolve({ players, winner: first.length === 1 ? first[0].id : null }),
      stop: () => channel.prediction.cancel({ players }),
    }[moment]();
    note("predict", ok ? null : reason);
  }

  /** The clock only runs while there is something to wait for. */
  function wind() {
    clock ??= every(1000, () => {
      for (const plan of plans.filter(({ at }) => at <= Date.now())) {
        plans.splice(plans.indexOf(plan), 1);
        plan.act();
      }
      const news = herald.due();
      if (news) post(news);
      if (plans.length || herald.busy()) return;
      clock();
      clock = null;
    });
  }

  /**
   * Something happens in the show. Whatever is switched on for this moment gets done now, or as soon as the viewers have
   * seen it: a chat isn't behind, a picture is. Saying the same thing twice does no harm, also after a reload.
   * @param {"start"|"round"|"result"|"end"|"stop"} moment the show starts · the intro of a round does · the recap after a
   *   round does · the final scores come up · the show is closed, whether it was over or not
   * @param {object} game as the app keeps it. A player who is a chat, or brings one along, has its channel as `chat`
   * @param {object} [how]
   * @param {?number} [how.behind] by how many seconds the viewers are behind, if that has been measured
   * @param {boolean} [how.rehearsal] the chats are made up. The host's isn't, so nothing happens there
   */
  function tell(moment, game, { behind: measured, rehearsal = false } = {}) {
    if (rehearsal) return;
    if (moment === "start" && !herald.begins(game.id)) return;
    // (once it is over, closing it doesn't change anything: what there is to say about the end is still said)
    if ((moment === "end" || moment === "stop") && finished === game.id) return;
    if (moment === "end") finished = game.id;
    const behind = (Number.isFinite(measured) ? measured : BEHIND) + (UNFOLDS[moment] ?? 0);
    // (nobody is asked to type answers into a chat that doesn't play)
    const fits = moment !== "start" || playsAlong(game.players, get().who?.login);
    if (can(moment) && fits) herald.tell(moment, textOf(moment, game), factsIn(game), { lang, behind });
    if (moment === "stop") herald.hush();
    if (can("predict")) {
      if (moment === "end") plans.push({ at: Date.now() + behind * 1000, act: () => bet(moment, game) });
      else if (moment === "start" || moment === "stop") bet(moment, game);
    }
    if (plans.length || herald.busy()) wind();
  }

  let playing = null; // {game, how}: the show's game, as it was handed over last
  /**
   * The show's game as it is right now: to be handed over whenever something about it has changed, and as often as anybody
   * likes. What that means for the chat is found out here.
   * @param {?object} game null = there is none (any more)
   * @param {Parameters<typeof tell>[2]} [how]
   */
  function watch(game, how) {
    const before = playing;
    playing = game && { game, how };
    if (before && before.game.id !== game?.id) tell("stop", before.game, before.how);
    const moment = BEGINS[game?.stage];
    if (moment) tell(moment, game, how);
  }
  // The recap between two rounds is no stage of the game, but the host's page greets it with a fanfare.
  onCue((kind) => kind === "fanfare" && playing && tell("result", playing.game, playing.how));

  return {
    /** Has this site an application at Twitch? If not, nothing of all this should be offered. */
    ready: account.ready,
    account,
    channel,
    /** @returns {DeskState} */
    get,
    /** @returns {() => void} no more news, please */
    subscribe(listener) {
      listeners.add(listener);
      const stop = account.subscribe(listener);
      return () => {
        listeners.delete(listener);
        stop();
      };
    },

    /**
     * What the host has chosen, and the language everything is said in.
     * @param {{extras: unknown, lang: string, t: (key: string, vars?: object) => string}} how
     */
    choose(how) {
      ({ lang, t } = how);
      const extras = normalizeExtras(how.extras);
      if (JSON.stringify(extras) !== JSON.stringify(state.extras)) change({ extras });
    },
    /** Would Twitch allow this, whether it is switched on or not? */
    may,
    /** Is it switched on, and allowed? */
    can,
    /**
     * Has this channel got it at all? Only asks, nobody notices anything. The answer is also in `notes`.
     * @param {string} key
     * @returns {Promise<boolean>} false = it hasn't
     */
    async tryOut(key) {
      const look = { ads: channel.nextAd, predict: channel.prediction.look }[key];
      const { ok, reason } = look ? await look() : { ok: true };
      note(key, ok ? null : reason);
      return ok || reason !== "unavailable";
    },

    /**
     * Opens the small window, so it has to be called in the click itself. Asks for what is switched on, and nothing else.
     * @param {{extra?: string, other?: boolean}} [what] `extra`: this one is to be switched on; `other`: somebody else
     * @returns {ReturnType<typeof account.logIn>}
     */
    logIn: ({ extra, other } = {}) =>
      account.logIn({ scopes: [...permissionsFor(get().extras), ...(EXTRAS[extra]?.needs ?? [])], other }),
    cancel: account.cancel,
    logOut: account.logOut,

    /**
     * Reads chats, with the account as long as somebody is logged in, and without it otherwise. In place of `openChat`.
     * @param {string[]} channels
     * @param {Parameters<typeof openReader>[1]} on
     * @param {object} [how]
     */
    openChat: (channels, on, how) => openReader(channels, on, { ...how, account }),

    watch,
    /** For whoever knows better than `watch` what is going on. */
    tell,
    /**
     * Keeps the last 45 seconds as a clip.
     * @param {object} game
     * @returns {ReturnType<typeof channel.makeClip>}
     */
    async clip(game) {
      const made = await channel.makeClip(titleOf("clip", game) ?? "");
      note("clip", made.ok ? null : made.reason);
      return made;
    },
    /**
     * Shows the viewers where to follow the guests, one after the other, two minutes apart. See channel.shoutOut.
     * @param {string[]} logins the guests' channels; one that doesn't exist is left out
     * @param {{onStep?: (step: {login: string, ok: boolean, reason?: string, left: number}) => void}} [how]
     * @returns {ReturnType<typeof channel.shoutOut>}
     */
    async shoutOut(logins, { onStep } = {}) {
      const { ok, reason, ids = new Map() } = await idsOf(account, logins);
      const guests = new Map(logins.filter((login) => ids.has(login)).map((login) => [ids.get(login), login]));
      const done = ok
        ? await channel.shoutOut([...guests.keys()], {
            onStep: ({ id, ...step }) => onStep?.({ login: guests.get(id), ...step }),
          })
        : { ok, reason };
      note("shout", done.ok ? null : done.reason);
      return done;
    },
  };
}

const desks = new Map();
/**
 * The desk of this page: everybody who asks gets the same one.
 * @param {string} [clientId] the application at Twitch, only in tests: usually it is that of this build
 */
export function deskOf(clientId) {
  if (!desks.has(clientId)) desks.set(clientId, openDesk(openAccount({ clientId })));
  return desks.get(clientId);
}
