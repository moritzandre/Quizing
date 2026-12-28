/* ====================================================================
   THE HOST'S OWN CHANNEL
   --------------------------------------------------------------------
   What the app can do there with the host's account (account.js): write,
   make a clip, see ads coming, shout out the guests, run a prediction. Each
   is a small function that tells how it went, {ok: true, …} or {ok: false,
   reason}, and the reason is one of the TROUBLES in account.js. Nothing in
   here throws.

   Twitch wants some time between two of a kind, and answers those who don't
   leave it with a refusal, or by not listening for a while. That is kept in
   here, so whoever calls doesn't need to know: what can wait a moment waits,
   what would have to wait for long is refused ("limit"), and shout-outs form
   a queue. There should be one of these per page. Framework-free.
   ==================================================================== */

import { ticking } from "../ticker.js";
import { cut, marked } from "./herald.js";
import { MARK } from "./irc.js";
import { cleanName } from "./names.js";

/** So much time (ms) between two of a kind. Twitch has two seconds for announcements, and two minutes for shout-outs. */
const PAUSES = { say: 1500, announce: 2500, shout: 125_000 };
/** Nobody stands before a button for longer than this (ms). */
const PATIENCE = 10_000;
/** The same guest can be shouted out once an hour. */
const HOUR = 60 * 60_000;
/** So long (ms) before an ad break nothing long should begin any more. */
const SOON = 5 * 60_000;

/** So many seconds make a clip. Twitch needs a while for it: we look twelve times, every five seconds. */
const CLIP = 45;
const LOOKS = 12;
const LOOK_PAUSE = 5000;

/** What fits into a prediction. */
const FEWEST = 2;
const MOST = 10;
const NAME = 25;
const TITLE = 45;

const no = (reason) => ({ ok: false, reason });

/** An address at Twitch, or nothing. */
const page = (url) => (/^https:\/\/([\w-]+\.)*twitch\.tv\//.test(url) ? url : "");

/** When something is (ms), out of seconds or a date. null = never. */
function moment(raw) {
  const at = Number.isNaN(Number(raw)) ? Date.parse(raw) : Number(raw) * 1000;
  return at > 0 ? at : null;
}

/**
 * What a host needs to know about ads right now.
 * @param {{at: ?number, last: ?number, seconds: number}} ad as `nextAd` tells it
 * @param {number} now as in Date.now()
 * @returns {{is: "now" | "soon" | "later" | "none", minutes: number}} `minutes` = until they begin
 */
export function adNews({ at, last, seconds }, now) {
  // (whether the next ones have really begun, Twitch only says when it is asked again)
  const running = [last, at].some((begun) => begun && begun <= now && now < begun + seconds * 1000);
  if (running) return { is: "now", minutes: 0 };
  if (!at || at <= now) return { is: "none", minutes: 0 };
  return { is: at - now <= SOON ? "soon" : "later", minutes: Math.max(1, Math.round((at - now) / 60_000)) };
}

/** One after the other: a second press waits for what the first one has begun. */
function queue() {
  let last = Promise.resolve();
  return (act) => {
    const mine = last.then(act);
    last = mine.catch(() => {}); // (whatever becomes of it, the next one gets its turn)
    return mine;
  };
}

/**
 * What viewers can bet on: every player once, and no two under the same name, so that the winner can be told apart.
 * @param {{name: string}[]} players
 * @param {(n: number) => string} unnamed what to call the n-th if there is no name to use
 * @param {boolean} hide use none of the names
 */
function outcomesOf(players, unnamed, hide) {
  const taken = new Set();
  return players.map(({ name }, i) => {
    const title = (!hide && cleanName(name)) || unnamed(i + 1);
    let free = cut(title, NAME);
    for (let n = 2; taken.has(free); n++) free = `${cut(title, NAME - 5)} (${n})`;
    taken.add(free);
    return free;
  });
}

/**
 * @param {ReturnType<typeof import("./account.js").openAccount>} account
 * @param {object} [how]
 * @param {typeof ticking} [how.every]
 * @param {(n: number) => string} [how.unnamed] what to call the n-th player in a prediction if there is no name to use
 */
export function openChannel(account, { every = ticking, unnamed = String } = {}) {
  const { helix } = account;
  // (if nobody is logged in, `helix` says so before anything is sent)
  const me = () => account.get().who?.id;

  /** Also ends on time in a page that nobody looks at. */
  const wait = (ms) =>
    new Promise((done) => {
      let left = ms;
      const stop = every(Math.min(ms, 1000), (passed) => {
        left -= passed;
        if (left > 0) return;
        stop();
        done();
      });
    });

  const next = {}; // kind → when the next one may go
  /** Waits for the turn of this one. false = the queue is too long. */
  async function turn(kind, longest = PATIENCE) {
    const now = Date.now();
    const at = Math.max(now, next[kind] ?? 0);
    if (at - now > longest) return false;
    next[kind] = at + PAUSES[kind];
    if (at > now) await wait(at - now);
    return true;
  }

  /**
   * Posts a message in the host's chat. It begins with "[Quiz-Bot]", whatever is written.
   * @param {string} text
   * @param {{pin?: boolean}} [how] `pin`: it stays on top of the chat for twenty minutes
   * @returns {Promise<{ok: true} | {ok: false, reason: string, why?: string}>} `why` = Twitch's own word for it, if the
   *   message was "dropped"
   */
  async function say(text, { pin = false } = {}) {
    const message = marked(text);
    if (!message) return no("failed");
    if (!(await turn("say"))) return no("limit");
    const letter = { broadcaster_id: me(), sender_id: me(), message };
    let res = await helix("POST", "/chat/messages", {}, { ...letter, ...(pin && { pin }) });
    // What can't be pinned isn't posted at all. It is still worth reading.
    if (pin && res.status === 400) res = await helix("POST", "/chat/messages", {}, letter);
    if (!res.ok) return no(res.reason);
    const { is_sent: sent, drop_reason: dropped } = res.data[0] ?? {};
    return sent ? { ok: true } : { ...no("dropped"), why: String(dropped?.code ?? "") };
  }

  /**
   * The same with a coloured frame. (Twitch doesn't tell whether it has held an announcement back.)
   * @param {string} text
   * @returns {Promise<{ok: true} | {ok: false, reason: string}>}
   */
  async function announce(text) {
    const message = marked(text);
    if (!message) return no("failed");
    if (!(await turn("announce"))) return no("limit");
    const here = { broadcaster_id: me(), moderator_id: me() };
    const { ok, reason } = await helix("POST", "/chat/announcements", here, { message });
    return ok ? { ok } : no(reason);
  }

  async function clipOf(title) {
    const host = me();
    const made = await helix("POST", "/clips", {
      broadcaster_id: host,
      duration: CLIP,
      ...(title && { title: cut(title, 100) }),
    });
    if (made.status === 400 && title) return clipOf(""); // (the title may not have passed Twitch's filter)
    if (!made.ok) return no(made.status === 404 ? "notLive" : made.reason);
    const { id, edit_url: edit } = made.data[0] ?? {};
    for (let i = 0; i < LOOKS && id; i++) {
      await wait(LOOK_PAUSE);
      if (me() !== host) return no("gone"); // (and the next one to ask gets a clip of their own)
      const found = await helix("GET", "/clips", { id });
      if (found.ok && found.data.length) return { ok: true, url: page(found.data[0].url), edit: page(edit) };
    }
    return no("failed");
  }
  let clipping = null;
  /**
   * Keeps the last 45 seconds as a clip. It can take Twitch a minute to make it; whoever presses again in the meantime gets
   * the same one.
   * @param {string} [title]
   * @returns {Promise<{ok: true, url: string, edit: string} | {ok: false, reason: string}>} `edit` = where the host can cut
   *   it, for a day
   */
  const makeClip = (title = "") => (clipping ??= clipOf(title).finally(() => (clipping = null)));

  /**
   * When does the next ad break come? (Once a minute is often enough to ask.)
   * @returns {Promise<{ok: true, at: ?number, last: ?number, seconds: number} | {ok: false, reason: string}>} `at` as in
   *   Date.now(), null = none is planned; `last` = when the one before has begun; `seconds` = how long they take
   */
  async function nextAd() {
    const res = await helix("GET", "/channels/ads", { broadcaster_id: me() });
    if (!res.ok) return no(res.status === 400 ? "unavailable" : res.reason);
    const { next_ad_at: at = 0, last_ad_at: last = 0, duration } = res.data[0] ?? {};
    return { ok: true, at: moment(at), last: moment(last), seconds: Number(duration) || 0 };
  }

  const shouted = new Map(); // guest → when
  const inLine = queue();
  /**
   * Shows the viewers where to follow the guests, one after the other: Twitch takes two minutes between them. Left out are
   * the host, and whoever has had one within the hour.
   * @param {string[]} guests their numbers at Twitch (`id` of a channel, as both readers tell it)
   * @param {object} [how]
   * @param {(step: {id: string, ok: boolean, reason?: string, left: string[]}) => void} [how.onStep] `left` = who is still
   *   to come
   * @param {AbortSignal} [how.signal] to stop it halfway
   * @returns {Promise<{ok: true} | {ok: false, reason: string}>} when it is over
   */
  const shoutOut = (guests, { onStep, signal } = {}) =>
    inLine(async () => {
      const host = me();
      const due = [...new Set(guests)].filter((id) => id !== host && !(Date.now() - shouted.get(id) < HOUR));
      const early = new Set();
      let result = { ok: true };
      while (due.length) {
        await turn("shout", Infinity);
        const other = me() !== host; // (nobody shouts out somebody else's guests)
        if (other || signal?.aborted) {
          next.shout = 0; // (this turn is free again)
          return other ? no("gone") : result;
        }
        const [id] = due;
        const res = await helix("POST", "/chat/shoutouts", {
          from_broadcaster_id: me(),
          to_broadcaster_id: id,
          moderator_id: me(),
        });
        const reason = res.status === 400 ? "notLive" : res.reason;
        if (reason === "limit" && !early.has(id)) {
          early.add(id); // the host has done one by hand in the meantime
          continue;
        }
        due.shift();
        if (reason === "notLive") next.shout = 0; // (that one didn't count)
        if (res.ok) shouted.set(id, Date.now());
        else result = no(reason);
        onStep?.({ id, ok: res.ok, ...(!res.ok && { reason }), left: [...due] });
        if (["notLive", "gone", "scope", "unavailable"].includes(reason)) break; // the others wouldn't fare any better
      }
      return result;
    });

  /* ---- a prediction: who wins? ---- */

  const inTurn = queue();
  /** The one that was opened here last, also after a reload: {id, show, places}, `places` = player → outcome. */
  const ours = () => account.memory.read()?.prediction ?? {};
  /** What the host starts by hand hasn't got it, and is none of our business. */
  const isMarked = ({ title }) => !!title?.startsWith(MARK);

  /** What is going on in the channel, whoever has started it. (400 = the channel has no channel points.) */
  async function running() {
    const res = await helix("GET", "/predictions", { broadcaster_id: me(), first: 1 });
    if (!res.ok) return no(res.status === 400 ? "unavailable" : res.reason);
    const [last] = res.data;
    return { ok: true, now: ["ACTIVE", "LOCKED"].includes(last?.status) ? last : null };
  }
  /** Without an outcome that has won, everybody gets their points back. */
  async function close({ id }, won) {
    const how = won ? { status: "RESOLVED", winning_outcome_id: won } : { status: "CANCELED" };
    const { ok, reason } = await helix("PATCH", "/predictions", {}, { broadcaster_id: me(), id, ...how });
    return ok ? { ok } : no(reason);
  }
  /**
   * Which player of this show stands for which outcome. If the host has had to log in once more in the middle of it, only
   * the mark and the names are left to go by.
   * @returns {?Record<string, string>} null = it isn't about this show
   */
  function placesIn(now, show, players) {
    if (now.id === ours().id) return ours().show === show ? ours().places : null;
    if (!isMarked(now)) return null;
    for (const hide of [false, true]) {
      const titles = outcomesOf(players, unnamed, hide);
      const places = (now.outcomes ?? []).map(({ title, id }) => [players[titles.indexOf(title)]?.id, id]);
      if (places.length && places.every(([player]) => player)) return Object.fromEntries(places);
    }
    return null;
  }
  async function settle({ show, players, winner }) {
    const { ok, reason, now } = await running();
    if (!ok) return no(reason);
    const places = now && placesIn(now, show, players);
    return places ? close(now, places[winner]) : { ok: true }; // (or somebody has settled it by hand)
  }

  const prediction = {
    /** Can this channel have one at all? (Nothing happens by asking.) */
    look: () => inTurn(running).then(({ ok, reason }) => (ok ? { ok } : no(reason))),

    /** Have the viewers of this show been able to bet? */
    isOf: (show) => ours().show === show,

    /**
     * Lets the viewers bet on who wins. It is opened once for every show.
     * @param {object} what
     * @param {string} what.show its id
     * @param {string} what.title it begins with "[Quiz-Bot]", whatever is written
     * @param {{id: string, name: string}[]} what.players two to ten
     * @param {number} [what.seconds] how long bets are taken
     */
    open: ({ show, title, players, seconds = 120 }) =>
      inTurn(async () => {
        if (players.length < FEWEST || players.length > MOST) return no("players");
        const { ok, reason, now } = await running();
        if (!ok) return no(reason);
        if (now) {
          if (now.id === ours().id && ours().show === show) return { ok };
          if (!isMarked(now)) return no("busy");
          const left = await close(now); // (of a show that has ended without Twitch hearing of it)
          if (!left.ok) return left;
        }
        const start = (hide) =>
          helix(
            "POST",
            "/predictions",
            {},
            {
              broadcaster_id: me(),
              title: marked(title, TITLE),
              outcomes: outcomesOf(players, unnamed, hide).map((one) => ({ title: one })),
              prediction_window: seconds,
            },
          );
        let made = await start(false);
        if (made.status === 400) made = await start(true); // Twitch has a filter for names
        if (!made.ok) return no(made.status === 400 ? "unavailable" : made.reason);
        const { id, outcomes = [] } = made.data[0] ?? {};
        const places = Object.fromEntries(players.map((player, i) => [player.id, outcomes[i]?.id]));
        account.memory.write({ prediction: { id, show, places } });
        return { ok };
      }),

    /**
     * The show is over: whoever has bet on the winner gets the points. In a draw everybody gets their own ones back, and
     * also if the winner has come too late to be bet on.
     * @param {object} what
     * @param {string} what.show its id
     * @param {{id: string, name: string}[]} what.players those who are in it by now
     * @param {?string} what.winner the id of one of them, null = a draw
     */
    resolve: (what) => inTurn(() => settle(what)),

    /** There won't be a winner: everybody gets their points back. */
    cancel: ({ show, players }) => inTurn(() => settle({ show, players })),
  };

  return { say, announce, makeClip, nextAd, shoutOut, prediction };
}
