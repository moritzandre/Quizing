/* ====================================================================
   THE HOST'S TWITCH ACCOUNT (optional)
   --------------------------------------------------------------------
   A show works without it. With it, the app reads the chats in the way that
   Twitch documents (eventChat.js) and can do a few things in the host's own
   channel (ownChannel.js). Only the host logs in, never a guest or a viewer.

   There is no server behind this page, so there is no secret either: the
   log-in is the kind that Twitch has for such pages (authorization code with
   PKCE, client type "Public"). It takes place in a small window, and the page
   with the quiz never leaves. The window comes back to
   public/twitch-login.html, which hands the code over and closes.

   Whoever has the tokens can act for the host. They live in the memory of
   this page and nowhere else, are never part of the state that others get to
   see, and lie in sessionStorage only while the page is being loaded anew:
   every window that a page opens (the TV's, say) gets a copy of what is there.

   Without VITE_TWITCH_CLIENT_ID (the application the owner of this site has
   registered with Twitch) nothing of all this is offered. Nothing in here
   throws: what goes wrong comes back as one of the words in TROUBLES, for
   the page to put into a sentence. Framework-free.
   ==================================================================== */

import { ticking } from "../ticker.js";
import { cleanName } from "./names.js";

const CLIENT_ID = import.meta.env?.VITE_TWITCH_CLIENT_ID || "";

/** True when this site has an application at Twitch: the single gate for everything that needs the account. */
export const isTwitchReady = !!CLIENT_ID;

/** Everything that can go wrong. Each of them has a sentence in i18n/show/account.js (`account.trouble.…`). */
export const TROUBLES = [
  // the log-in
  "blocked", // the browser hasn't let the window open
  "closed", // the window is closed (or only looks like it, see logIn)
  "denied", // the person has said no
  "insecure", // this page is neither on https nor on localhost
  // anything
  "failed", // Twitch doesn't take it
  "offline", // nobody answers
  "gone", // the log-in is over: run out, taken back, a new password
  "scope", // Twitch hasn't allowed this
  "limit", // too much at once
  "unavailable", // not for this channel
  // the host's own channel (ownChannel.js)
  "dropped", // Twitch hasn't shown the message
  "notLive", // only while the channel is live
  "busy", // there is a prediction already
  "players", // too few or too many of them for a prediction
];

const AUTH = "https://id.twitch.tv/oauth2";
const API = "https://api.twitch.tv/helix";
/** What the account is for in the first place, and therefore always asked for. */
const READ = "user:read:chat";
/** Twitch wants to be asked at every start and once an hour whether the log-in is still good. */
const HOUR = 60 * 60_000;
/** … and if nobody has answered, again after this time. */
const SOON = 5 * 60_000;
/** An answer that takes longer than this (ms) won't come. */
const PATIENCE = 15_000;
/** The channel over which the small window talks to this page (also in public/twitch-login.html). */
const LINE = "twitch-login";
const WIDE = 500;
const HIGH = 800;
/** A window has to look closed for so long (ms) before anybody hears of it: its last words may be on their way. */
const SHUT = 1500;
/** Where the tokens lie while the page is being loaded anew, and after what time (ms) nobody has come back for them. */
const KEEP = "quiznight.twitch";
const KEPT = 10 * 60_000;
/**
 * Only on these pages a show goes on as soon as they have been loaded (App.jsx), and picks the tokens up at once. On any
 * other one they would stay where they are, for every window that is opened from there.
 */
const GOES_ON = /^#\/(studio|play)\b/;

const base64url = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

/** 43 characters that nobody can guess. */
const secret = (crypto) => base64url(crypto.getRandomValues(new Uint8Array(32)));

/**
 * What Twitch gets to see of a secret before the log-in. Only the page that knows the secret itself can do something
 * with the code that comes back.
 * @param {string} verifier
 * @param {Crypto} [crypto] its `subtle` only exists on https and on localhost
 * @returns {Promise<string>}
 */
export async function challengeOf(verifier, crypto = globalThis.crypto) {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

/** What a channel may be called. A single impossible name, and Twitch doesn't answer for the others either. */
const LOGIN = /^[a-z0-9_]{1,25}$/;

/**
 * The numbers of channels: Twitch's API knows nobody by name.
 * @param {Pick<ReturnType<typeof openAccount>, "helix">} account
 * @param {string[]} logins as `channelOf` writes them
 * @returns {Promise<{ok: true, ids: Map<string, string>} | {ok: false, reason: string}>} `ids` = login → number; a channel
 *   that isn't in there doesn't exist
 */
export async function idsOf({ helix }, logins) {
  const names = logins.filter((login) => LOGIN.test(login));
  const { ok, reason, data = [] } = names.length ? await helix("GET", "/users", { login: names }) : { ok: true };
  return ok ? { ok, ids: new Map(data.map(({ login, id }) => [login, id])) } : { ok, reason };
}

/** In front of the window that opens it, in its middle. */
const frame = ({ screenX = 0, screenY = 0, outerWidth = 0, outerHeight = 0 }) => {
  const middle = (from, size, own) => Math.round(from + Math.max(0, (size - own) / 2));
  return `popup,width=${WIDE},height=${HIGH},left=${middle(screenX, outerWidth, WIDE)},top=${middle(screenY, outerHeight, HIGH)}`;
};

const strings = (list) => (Array.isArray(list) ? list : []).filter((one) => typeof one === "string");

/** What a refusal means, by its number. */
const reasonFor = (status) =>
  ({ 401: "scope", 403: "unavailable", 429: "limit" })[status] ??
  (status >= 400 && status < 500 ? "failed" : "offline");

/**
 * @typedef {object} AccountState all that others get to know; it is replaced whenever something changes
 * @property {{id: string, login: string, name: string}|null} who null = nobody is logged in
 * @property {string[]} scopes what Twitch has allowed
 * @property {boolean} asking the small window is open, or its answer is being looked at
 * @property {string|null} trouble what went wrong last, one of TROUBLES
 */

/**
 * The account of this page. There should be one per page, not one per component: it knows a refresh token that works
 * only once.
 * @param {object} [how]
 * @param {string} [how.clientId] the application at Twitch: that of this build, except in tests
 * @param {Window} [how.page] the window all this happens in
 * @param {typeof ticking} [how.every] a clock that keeps its pace in a page nobody looks at
 */
export function openAccount({ clientId = CLIENT_ID, page = globalThis, every = ticking } = {}) {
  const listeners = new Set();
  /** @type {AccountState} */
  let state = { who: null, scopes: [], asking: false, trouble: null };
  let tokens = null; // {access, refresh}
  let luggage = null; // what others want to find again after a reload, see `memory`
  let renewing = null; // one renewal for everybody who needs one
  let giveUp = null; // ends the log-in that is going on
  let checked = 0; // when Twitch was last asked about the log-in
  let stopClock = null;

  const tell = (news) => {
    state = { ...state, ...news };
    [...listeners].forEach((listener) => listener(state));
  };

  /** One question to Twitch. Status 0 = nobody has answered. */
  async function request(url, init) {
    try {
      const res = await page.fetch(url, { ...init, signal: AbortSignal.timeout(PATIENCE) });
      return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) };
    } catch {
      return { ok: false, status: 0, body: null };
    }
  }
  // (sent like a form of a web page, which browsers do without asking the other side beforehand)
  const form = (path, fields, how) =>
    request(`${AUTH}/${path}`, {
      method: "POST",
      body: new URLSearchParams({ client_id: clientId, ...fields }),
      ...how,
    });

  const tokensOf = ({ ok, body }) =>
    ok && typeof body?.access_token === "string"
      ? { access: body.access_token, refresh: String(body.refresh_token ?? "") }
      : null;
  /**
   * Nobody needs these any more: from now on they are good for nothing, whoever may find them. That gets through even if
   * the page is closed a moment later.
   */
  const revoke = ({ access }) => form("revoke", { token: access }, { keepalive: true });

  /** Whose token is this, and what may it do? "gone" = nobody's any more, "offline" = who knows. */
  async function look(access) {
    const { ok, status, body } = await request(`${AUTH}/validate`, { headers: { Authorization: `OAuth ${access}` } });
    if (status === 401) return "gone";
    if (!ok || typeof body?.user_id !== "string" || typeof body.login !== "string") return "offline";
    return { id: body.user_id, login: body.login, scopes: strings(body.scopes) };
  }

  function adopt(fresh, who, scopes) {
    tokens = fresh;
    stopClock ??= every(5000, () => Date.now() - checked >= HOUR && check());
    tell({ who, scopes });
  }

  function forget(trouble = null) {
    tokens = null;
    stopClock?.();
    stopClock = null;
    tell({ who: null, scopes: [], trouble });
  }

  /** New tokens in place of those that have run out. Resolves with what went wrong, or null. */
  function renew(used) {
    if (tokens !== used) return null; // somebody was quicker
    renewing ??= form("token", { grant_type: "refresh_token", refresh_token: used.refresh }).then((res) => {
      renewing = null;
      const fresh = tokensOf(res);
      if (tokens !== used) {
        // logged out in the meantime, or logged in once more
        if (fresh) revoke(fresh);
        return null;
      }
      if (fresh) {
        tokens = fresh;
        return null;
      }
      if (res.status !== 400 && res.status !== 401) return "offline";
      forget("gone");
      return "gone";
    });
    return renewing;
  }

  /** Is the log-in still good? If not, `who` is null afterwards. */
  async function check() {
    const used = tokens;
    if (!used) return;
    checked = Date.now();
    const found = await look(used.access);
    if (tokens !== used) return;
    // (nobody there: that says nothing about the log-in)
    if (found === "offline" || (found === "gone" && (await renew(used)) === "offline")) checked += SOON - HOUR;
    else if (found !== "gone") tell({ who: { ...state.who, id: found.id, login: found.login }, scopes: found.scopes });
  }

  /**
   * A call to Twitch's API for the one who is logged in.
   * @param {string} method
   * @param {string} path "/chat/messages"
   * @param {Record<string, string|number|(string|number)[]>} [query] a list repeats its key
   * @param {object} [body]
   * @returns {Promise<{ok: true, status: number, data: object[]} |
   *   {ok: false, reason: string, status: number, message: string}>} `message` = what Twitch says about it, in English
   */
  async function helix(method, path, query = {}, body) {
    const url = new URL(API + path);
    for (const [key, value] of Object.entries(query))
      for (const one of [value].flat()) url.searchParams.append(key, one);

    const { who } = state; // (nobody else finishes what they have begun)
    const tried = new Set(); // the answers that are worth one more try, but only one each
    for (;;) {
      const used = tokens;
      if (!used || state.who?.id !== who?.id) return { ok: false, reason: "gone", status: 401, message: "" };
      const res = await request(url.href, {
        method,
        headers: {
          Authorization: `Bearer ${used.access}`,
          "Client-Id": clientId,
          ...(body && { "Content-Type": "application/json" }),
        },
        body: body && JSON.stringify(body),
      });
      const { status } = res;
      if (res.ok) return { ok: true, status, data: Array.isArray(res.body?.data) ? res.body.data : [] };

      const failed = { ok: false, reason: reasonFor(status), status, message: String(res.body?.message ?? "") };
      if (tried.has(status) || (status !== 503 && status !== 401)) return failed;
      tried.add(status);
      if (status === 503) continue; // "retry once", says Twitch
      // That can mean that the token has run out, but also that it may not do this. Renewing it doesn't help then, and
      // costs the refresh token.
      const found = tokens === used ? await look(used.access) : "gone";
      if (found !== "gone") return found === "offline" ? { ...failed, reason: found } : failed;
      const trouble = await renew(used);
      if (trouble) return { ...failed, reason: trouble };
    }
  }

  /** The name the way its owner writes it: the log-in itself only knows it in small letters. */
  async function askName({ id }) {
    const { ok, data } = await helix("GET", "/users");
    const name = ok && cleanName(data[0]?.display_name);
    if (name && state.who?.id === id) tell({ who: { ...state.who, name } });
  }

  /**
   * Opens the small window. Has to be called in the click itself: a window that opens later is taken for advertising.
   *
   * It is decided when the person has said yes or no. A closed window proves nothing: a page on the way there may have cut
   * the tie to it, and then an open one looks closed as well. So `trouble` says "closed" in the meantime, the page offers
   * to try again, and until somebody does, the answer is still welcome.
   * @param {object} [what]
   * @param {string[]} [what.scopes] to be allowed in addition to what this account has allowed already
   * @param {boolean} [what.other] somebody else: without this Twitch takes the same account again, and doesn't ask
   * @returns {Promise<{ok: true} | {ok: false, reason: string}>}
   */
  function logIn({ scopes = [], other = false } = {}) {
    giveUp?.().close();
    const no = (reason) => {
      tell({ trouble: reason });
      return Promise.resolve({ ok: false, reason });
    };
    if (!page.crypto?.subtle) return no("insecure");
    // Without a name of its own: with one, a foreign page could decide which window this is going to be. Every link can
    // open this page under any name, and then the log-in would come up in place of the quiz.
    const win = page.open("about:blank", "_blank", frame(page));
    if (!win) return no("blocked");
    win.opener = null; // (and whatever is loaded in there can't lead this page anywhere)
    try {
      win.sessionStorage.clear(); // (it starts with a copy of what this tab remembers, the viewers' names for example)
    } catch {}

    const question = secret(page.crypto);
    const verifier = secret(page.crypto);
    // beside the page itself, wherever that is: a site of its own, a folder on GitHub Pages, localhost
    const back = new URL("twitch-login.html", page.location.origin + page.location.pathname).href;
    const line = new page.BroadcastChannel(LINE);
    tell({ asking: true, trouble: null });

    return new Promise((resolve) => {
      let over = false;
      let answered = false;
      let shut = 0;
      const unwatch = every(500, (passed) => {
        shut = win.closed && !answered ? shut + passed : 0;
        if (shut >= SHUT && !state.trouble) tell({ trouble: "closed" });
      });
      const end = (reason = null) => {
        if (over) return;
        over = true;
        giveUp = null;
        unwatch();
        line.close();
        tell({ asking: false, trouble: reason });
        resolve(reason ? { ok: false, reason } : { ok: true });
      };
      giveUp = () => {
        end("closed");
        return win;
      };

      line.onmessage = async ({ data }) => {
        if (answered || data?.state !== question) return; // (the answer to another question)
        answered = true;
        line.postMessage({ heard: question });
        win.close();
        if (typeof data.code !== "string") return end(data.error === "access_denied" ? "denied" : "failed");
        const res = await form("token", {
          grant_type: "authorization_code",
          code: data.code,
          code_verifier: verifier,
          redirect_uri: back,
        });
        const fresh = tokensOf(res);
        if (!fresh) return end(res.status && res.status < 500 ? "failed" : "offline");
        checked = Date.now();
        const found = await look(fresh.access);
        if (over || typeof found === "string") {
          revoke(fresh);
          return end(found === "offline" ? found : "failed");
        }
        const { id, login } = found;
        const same = state.who?.id === id;
        const before = same ? null : tokens;
        if (before) luggage = null; // the other account is logged out with that
        adopt(fresh, { id, login, name: same ? state.who.name : login }, found.scopes);
        end();
        askName(state.who);
        if (before) revoke(before);
      };

      challengeOf(verifier, page.crypto).then((challenge) => {
        const query = new URLSearchParams({
          response_type: "code",
          client_id: clientId,
          redirect_uri: back,
          // (what isn't asked for again isn't allowed any more, and somebody else hasn't allowed anything yet)
          scope: [...new Set([READ, ...(other ? [] : state.scopes), ...scopes])].join(" "),
          state: question,
          code_challenge: challenge,
          code_challenge_method: "S256",
          ...(other && { force_verify: "true" }),
        });
        win.location.href = `${AUTH}/authorize?${query}`;
      });
    });
  }

  /** Never mind: the small window isn't needed any more, and what went wrong last doesn't matter. */
  function cancel() {
    giveUp?.().close();
    tell({ trouble: null });
  }

  /**
   * Logs out: everything is forgotten first, whatever Twitch answers. The host's permission for this app stays, though;
   * only the host can take it back, at twitch.tv/settings/connections.
   */
  async function logOut() {
    const used = tokens;
    cancel();
    forget();
    luggage = null;
    if (used) await revoke(used);
  }

  /** The page is going. If somebody needs the log-in here, the next one should find it. */
  function keep() {
    if (!tokens || !listeners.size || !GOES_ON.test(page.location.hash)) return;
    const { who, scopes } = state;
    try {
      page.sessionStorage.setItem(KEEP, JSON.stringify({ ...tokens, who, scopes, luggage, at: Date.now() }));
    } catch {
      // no room, or not allowed: then the host logs in once more
    }
  }
  /** What the page before this one has left, taken away at once. */
  function find() {
    try {
      const text = page.sessionStorage.getItem(KEEP);
      page.sessionStorage.removeItem(KEEP);
      const { access, refresh, who, at, ...rest } = JSON.parse(text) ?? {};
      const whole = [access, refresh, who?.id, who?.login, who?.name].every((one) => typeof one === "string");
      return whole && Date.now() - at < KEPT ? { access, refresh, who, ...rest } : null;
    } catch {
      return null;
    }
  }
  function resume() {
    const { access, refresh, who, scopes, luggage: brought } = find() ?? {};
    if (access) {
      luggage = brought;
      adopt({ access, refresh }, { id: who.id, login: who.login, name: who.name }, strings(scopes));
      check();
    } else if (tokens) forget();
  }

  if (clientId) {
    page.addEventListener("pagehide", keep);
    // Back again without having been loaded anew: what counts is what the pages in between have left.
    page.addEventListener("pageshow", ({ persisted }) => persisted && resume());
    resume();
  }

  return {
    /** Has this site an application at Twitch? Without one nobody can log in. */
    ready: !!clientId,
    /** @returns {AccountState} */
    get: () => state,
    /**
     * As long as anybody wants news, the log-in survives a reload of the studio, or of the game.
     * @returns {() => void} no more news, please
     */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Is somebody logged in, and may this be done for them? */
    may: (scopes) => !!state.who && scopes.every((scope) => state.scopes.includes(scope)),
    logIn,
    cancel,
    logOut,
    check,
    helix,
    /**
     * Small things that should be there again after a reload, together with the log-in: everybody adds their own, under
     * names of their own. It comes back as anything.
     */
    memory: { read: () => luggage, write: (news) => (luggage = { ...luggage, ...news }) },
  };
}
