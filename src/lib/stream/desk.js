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
   What does have a button (the clip, the shout-outs) takes Twitch minutes:
   how far it is can be seen in `jobs`, whichever page the host goes to.
   Framework-free.
   ==================================================================== */

import { onCue } from "../cues.js";
import { beforeForgetting } from "../forget.js";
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
/** So many seconds of the podium belong into a clip: it ends with what is on air when it is asked for. */
const PODIUM = 12;
/** So often (ms) Twitch is asked when ads come, and so long after some should have begun, whether they have. */
const ASK = 60_000;
const BEGUN = 5000;
/** If Twitch doesn't answer when the bets are to be settled, it is asked again after this time (ms). */
const AGAIN = 30_000;

/**
 * @typedef {object} Job Something that takes Twitch a while.
 * @property {?string} of the game it belongs to
 * @property {boolean} busy false = it is done
 * @property {string} [url] of a clip: where it can be watched …
 * @property {string} [edit] … and where the host can cut it, for a day
 * @property {string[]} [left] of shout-outs: the channels that are still to come
 *
 * @typedef {import("./account.js").AccountState & {
 *   extras: {on: string[], texts: Record<string, string>},
 *   notes: Record<string, string>,
 *   jobs: {clip: ?Job, shout: ?Job},
 *   ad: ?{at: ?number, last: ?number, seconds: number},
 * }} DeskState `extras` = what is switched on, see normalizeExtras; `notes` = what went wrong last with an extra, one of
 *   the TROUBLES in account.js; `jobs` = what was asked for and hasn't gone wrong; `ad` = when ads come, for `adNews` in
 *   ownChannel.js, as long as a show is being played
 */
/** What only concerns the one who is logged in. */
const NOTHING = { notes: {}, jobs: { clip: null, shout: null }, ad: null };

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
  let shouting = null; // stops the shout-outs that are on their way
  let over = null; // {id, at}: the show that has been played to the end, and when that was

  let known = account.get();
  /** @type {DeskState} */
  let state = { ...known, extras: normalizeExtras(), ...NOTHING };
  /** Everything there is to know right now, and the same object until something has changed. */
  function get() {
    const now = account.get();
    if (now !== known) {
      const same = now.who?.id === known.who?.id;
      known = now;
      state = { ...state, ...now, ...(!same && NOTHING) };
      if (!same) shouting?.abort();
    }
    return state;
  }
  function change(news) {
    state = { ...get(), ...news };
    [...listeners].forEach((listener) => listener());
  }
  /** `trouble` = what went wrong with an extra, null = nothing. `more` = what else is new. */
  function note(key, trouble, more) {
    const notes = { ...get().notes };
    if (trouble) notes[key] = trouble;
    else delete notes[key];
    change({ notes, ...more });
  }
  const job = (key, news) => ({ jobs: { ...get().jobs, [key]: news } });
  const begin = (key, what) => note(key, null, job(key, { ...what, busy: true }));
  function finish(key, { ok, reason }, what) {
    if (!get().jobs[key]) return; // whoever has asked for it isn't there any more
    note(key, ok ? null : reason, job(key, ok ? { ...what, busy: false } : null));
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
    const { id: show, players } = game;
    const first = leadersOf(rankStandings(players));
    const title = titleOf("predict", game) ?? t("account.text.predict");
    const { ok, reason } = await {
      start: () => channel.prediction.open({ show, title, players }),
      end: () => channel.prediction.resolve({ show, players, winner: first.length === 1 ? first[0].id : null }),
      stop: () => channel.prediction.cancel({ show, players }),
    }[moment]();
    note("predict", ok ? null : reason);
    // (nobody gets their points back before that)
    if (reason === "offline" && moment !== "start") later(Date.now() + AGAIN, () => bet(moment, game));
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
  function later(at, act) {
    plans.push({ at, act });
    wind();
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
    const last = moment === "end" || moment === "stop";
    // (once it is over, closing it doesn't change anything: what there is to say about the end is still said)
    if (last && over?.id === game.id) return;
    if (moment === "end") over = { id: game.id, at: Date.now() };
    // What has been bet is settled, even if the host has switched this off since. Or given back, if it has become a
    // rehearsal: whoever wins that hasn't won.
    const bets = channel.prediction.isOf(game.id) && may("predict");
    if (rehearsal) return void (last && bets && bet("stop", game));
    if (moment === "start" && !herald.begins(game.id)) return;
    // (whatever the last show has left to do can't wait any longer)
    if (moment === "start") plans.splice(0).forEach(({ act }) => act());
    const behind = (Number.isFinite(measured) ? measured : BEHIND) + (UNFOLDS[moment] ?? 0);
    // (nobody is asked to type answers into a chat that doesn't play)
    const fits = moment !== "start" || playsAlong(game.players, get().who?.login);
    if (can(moment) && fits) herald.tell(moment, textOf(moment, game), factsIn(game), { lang, behind });
    if (moment === "stop") herald.hush();
    if (can("predict") || bets) {
      if (moment === "end") later(Date.now() + behind * 1000, () => bet(moment, game));
      else if (moment === "start" || moment === "stop") bet(moment, game);
    }
    if (herald.busy()) wind();
  }

  let playing = null; // {game, how}: the show's game, as it was handed over last. `left` = nobody looks at it any more
  let lookout = null; // the clock that asks about ads, as long as somebody does
  let looked = 0; // when it has done so last
  async function askAboutAds() {
    if (playing?.left) return mindAds(false);
    const { ad } = get();
    const now = Date.now();
    if (!can("ads")) return void (ad && change({ ad: null }));
    const begun = (ad?.at ?? Infinity) + BEGUN; // (by then Twitch knows whether the next ones have)
    if (now - looked < ASK && !(looked < begun && begun <= now)) return;
    looked = now;
    const { ok, reason, ...next } = await channel.nextAd();
    if (lookout && can("ads")) note("ads", ok ? null : reason, ok && { ad: next });
  }
  function mindAds(yes) {
    if (yes === !!lookout) return;
    lookout?.();
    lookout = yes ? every(BEGUN, askAboutAds) : null;
    looked = 0;
    if (yes) askAboutAds();
    else if (get().ad) change({ ad: null });
  }

  /**
   * The show's game as it is right now: to be handed over whenever something about it has changed, and as often as anybody
   * likes. What that means for the chat is found out here.
   * @param {?object} game null = there is none (any more)
   * @param {Parameters<typeof tell>[2]} [how]
   * @returns {() => void} to be called when nobody looks at this game any more, although it isn't over: the host may be
   *   playing another one, that is none of the chat's business. (For React, that is how the effect ends.)
   */
  function watch(game, how) {
    const before = playing;
    const now = game && { game, how };
    playing = now;
    mindAds(!!game && !how?.rehearsal);
    if (before && before.game.id !== game?.id) tell("stop", before.game, before.how);
    const moment = BEGINS[game?.stage];
    if (moment) tell(moment, game, how);
    return () => {
      if (now) now.left = true;
    };
  }
  // The recap between two rounds is no stage of the game, but the host's page greets it with a fanfare.
  onCue((kind) => kind === "fanfare" && playing && !playing.left && tell("result", playing.game, playing.how));

  /**
   * Keeps the last 45 seconds as a clip. The finale has to be in it, so right after the end this waits for a moment first.
   * @param {object} game
   * @returns {ReturnType<typeof channel.makeClip>}
   */
  async function clip(game) {
    const { id: of } = game;
    begin("clip", { of });
    const seen = (over?.at ?? 0) + PODIUM * 1000;
    if (seen > Date.now()) await new Promise((act) => later(seen, act));
    const made = await channel.makeClip(titleOf("clip", game) ?? "");
    finish("clip", made, { of, url: made.url, edit: made.edit });
    return made;
  }

  /**
   * Shows the viewers where to follow the guests, one after the other, two minutes apart. See channel.shoutOut.
   * @param {string[]} logins the guests' channels; one that doesn't exist is left out
   * @returns {ReturnType<typeof channel.shoutOut>}
   */
  async function shoutOut(logins) {
    shouting?.abort();
    const { signal } = (shouting = new AbortController());
    const of = playing?.game.id ?? null;
    const line = logins.filter((login) => login !== get().who?.login);
    begin("shout", { of, left: line });
    const { ok, reason = "failed", ids = new Map() } = await idsOf(account, line);
    const guests = new Map(line.filter((login) => ids.has(login)).map((login) => [ids.get(login), login]));
    const onStep = ({ left }) =>
      left.length && !signal.aborted && begin("shout", { of, left: left.map((id) => guests.get(id)) });
    const done =
      ok && guests.size ? await channel.shoutOut([...guests.keys()], { signal, onStep }) : { ok: false, reason };
    if (!signal.aborted) finish("shout", done, { of });
    return done;
  }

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
    clip,
    shoutOut,
    /** Whoever is still to come won't. */
    stopShouts() {
      shouting?.abort();
      note("shout", null, job("shout", null));
    },
  };
}

const desks = new Map();
/**
 * The desk of this page: everybody who asks gets the same one.
 * @param {string} [clientId] the application at Twitch, only in tests: usually it is that of this build
 */
export function deskOf(clientId) {
  if (!desks.has(clientId)) {
    const desk = openDesk(openAccount({ clientId }));
    desks.set(clientId, desk);
    beforeForgetting(() => void desk.logOut()); // (it has forgotten at once, and nobody has to wait for Twitch)
  }
  return desks.get(clientId);
}
