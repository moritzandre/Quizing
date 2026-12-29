/* ====================================================================
   READING CHATS WITH THE HOST'S ACCOUNT
   --------------------------------------------------------------------
   The way that Twitch documents: a connection over which it reports what
   happens, and a request for everything we want to hear about. It reads the
   same chats as `openChat` (chatLink.js) and tells about them in the same
   words, so nobody else has to know which of the two is running. Only the
   host has logged in (account.js); guests and viewers do nothing.

   Three things are different:

   - Twitch says when the host's account is banned in a chat ("banned"), and
     then `openChat` can still read it.
   - It doesn't tell a suspended channel from one that doesn't exist: both
     are "missing".
   - "refused" is final. The log-in is gone, or this way doesn't work here:
     from then on nothing comes any more, and `openChat` has to take over
     (reader.js sees to that).

   Nothing is ever sent over the connection itself, Twitch hangs up on that.
   Framework-free.
   ==================================================================== */

import { ticking } from "../ticker.js";
import { idsOf } from "./account.js";
import { chatMessage, raidIn } from "./irc.js";
import { trim } from "./once.js";

const SERVER = "wss://eventsub.wss.twitch.tv/ws?keepalive_timeout_seconds=30";
/** Where Twitch may ask us to move to. */
const ITS_OWN = /^wss:\/\/([\w-]+\.)*twitch\.tv(:\d+)?([/?]|$)/;
const READ = "user:read:chat";
/** What we want to hear from every chat. Asking for its messages is what lets us in; the others come after that. */
const MESSAGE = "channel.chat.message";
const OTHERS = [
  "channel.chat.message_delete",
  "channel.chat.clear_user_messages",
  "channel.chat.clear",
  "channel.chat_settings.update",
  "channel.chat.notification", // (subscriptions, raids …)
];

/** So many chats are entered within this time (ms). Twitch allows twenty in ten seconds, and doesn't say what comes then. */
const JOINS = 18;
const JOIN_TIME = 10_500;
/** After this long (ms) without a greeting nobody is there. */
const PATIENCE = 15_000;
/** Twitch gives a sign of life every thirty seconds; this much later (ms) than announced, the line is dead. */
const GRACE = 10_000;
/** When Twitch moves us to another connection, the old one stays for this long (ms) beside the new one. */
const OVERLAP = 3000;
/** What has gone wrong is tried again after this time (ms), then after twice as long, and so on. */
const PAUSE = 5000;
/** … and after so many times this way doesn't work, unless it has worked before and only the network is gone. */
const TRIES = 4;

/** How a chat is set, in the words of `chatModes`. (Twitch has two names for two of them: in an answer, and in the news.) */
const modesOf = (set) => ({
  emotesOnly: set.emote_mode === true,
  subsOnly: set.subscriber_mode === true,
  followers: set.follower_mode ? Number(set.follower_mode_duration ?? set.follower_mode_duration_minutes ?? 0) : -1,
  slow: set.slow_mode ? Number(set.slow_mode_wait_time ?? set.slow_mode_wait_time_seconds ?? 0) : 0,
  unique: set.unique_chat_mode === true,
});

const badgesOf = (badges) =>
  (Array.isArray(badges) ? badges : []).map(({ set_id: badge, id }) => `${badge}/${id}`).join(",");

/**
 * What somebody has written into a chat, exactly as `openChat` would tell it.
 * @param {object} event of the type channel.chat.message
 * @returns {ReturnType<typeof chatMessage>}
 */
export function eventMessage(event) {
  const pieces = Array.isArray(event.message?.fragments) ? event.message.fragments : [];
  // the places of emotes and moving pictures, counted the way the chat server counts them
  const emotes = [];
  let at = 0;
  for (const { type, text } of pieces) {
    const end = at + [...String(text)].length;
    if (type === "emote" || type === "gif") emotes.push(`${at}-${end - 1}`);
    at = end;
  }
  const original = event.source_message_id;
  return chatMessage({
    tags: {
      id: event.message_id,
      "user-id": event.chatter_user_id,
      "display-name": event.chatter_user_name,
      "room-id": event.broadcaster_user_id,
      badges: badgesOf(event.badges),
      emotes: emotes.length ? `:${emotes}` : "",
      ...(original && {
        "source-id": original,
        "source-room-id": event.source_broadcaster_user_id,
        "source-badges": badgesOf(event.source_badges),
      }),
    },
    from: event.chatter_user_login ?? "",
    params: ["", pieces.length ? pieces.map(({ text }) => text).join("") : String(event.message?.text ?? "")],
  });
}

/** A raid, as `openChat` would tell it. @param {object} event of the type channel.chat.notification */
const eventRaid = ({ notice_type: kind, raid, ...event }) =>
  raidIn({
    tags: {
      "msg-id": kind,
      "room-id": event.broadcaster_user_id,
      "source-room-id": event.source_broadcaster_user_id,
      "user-id": raid?.user_id,
      "msg-param-login": raid?.user_login,
      "msg-param-displayName": raid?.user_name,
      "msg-param-viewerCount": raid?.viewer_count,
    },
  });

/** What Twitch says over the connection. Whatever can't be read is nothing. */
function readNote(data) {
  try {
    const { metadata, payload } = JSON.parse(data);
    const { message_type: kind, message_id: id, subscription_type: type } = metadata;
    const { session = {}, event = {}, subscription = {} } = payload;
    return { kind, id, type, session, event, subscription };
  } catch {
    return {};
  }
}

/**
 * The same as `openChat`: channels, callbacks, and what comes back (`add`, `drop`, `close`). See there.
 * @param {string[]} channels logins, as `channelOf` writes them
 * @param {object} on `message`, `removed`, `raid`, `channel` (with one more state: "banned" = the host's account is, in
 *   that chat; `drop` and `add` try it anew) and `link` ("refused" comes once and is the end)
 * @param {object} how
 * @param {ReturnType<typeof import("./account.js").openAccount>} how.account somebody has to be logged in
 */
export function openEventChat(
  channels,
  on,
  { account, Socket = globalThis.WebSocket, every = ticking, random = Math.random },
) {
  const me = account.get().who?.id;
  const chats = new Map(); // login → {id, subs, tries, shown}; `shown` is what others get to see of it
  const waiting = new Set(); // the chats to be entered as soon as Twitch allows it
  const entered = []; // when the last ones were
  const seen = new Set(); // what has been told: messages, and Twitch's notes about them
  const keys = new Map(); // id of a copy → key: a moderator deletes copies
  const open = new Set(); // all connections that still are
  const plans = []; // what happens later
  let now = 0; // ms since the start
  let live = null; // the connection that counts
  let redial = false; // there is none, but there will be
  let round = 0; // another one with every connection that starts from nothing
  let failures = 0;
  let worked = false;
  let said = null; // what `on.link` has heard last
  let over = false;

  const later = (ms, act) => plans.push({ at: now + ms, act });
  const link = (state) => !over && state !== said && on.link?.((said = state));
  const tell = (login, news) => {
    const chat = chats.get(login);
    if (chat) on.channel?.(login, { ...Object.assign(chat.shown, news) });
  };
  const once = (id) => {
    if (seen.has(id)) return false;
    seen.add(id);
    trim(seen);
    return true;
  };

  function close() {
    over = true;
    chats.clear(); // (whoever closes this may do it while we are telling them something about one of these)
    stop();
    unsubscribe();
    open.forEach((line) => line.leave());
    live = null;
  }
  function refuse() {
    if (over) return;
    close();
    on.link?.("refused");
  }
  /** Something has gone wrong for the n-th time (from 0): once more in a while, if there is any hope. */
  function again({ reason }, n, act) {
    const pointless = reason === "gone" || reason === "scope" || (n >= TRIES && !(worked && reason === "offline"));
    if (pointless) refuse();
    else later(PAUSE * 2 ** Math.min(n, 3), act);
  }

  /** Twitch hangs up on whoever wants nothing from it, so without a chat to read there is no connection either. */
  const needed = () => [...chats.values()].some(({ id, shown }) => id && shown.state !== "banned");
  function rest() {
    if (needed()) return;
    open.forEach((line) => line.leave());
    live = null;
    link("on");
  }

  /** Twitch's notes only know the numbers of the channels, so those come first. */
  async function find(logins, n = 0) {
    const found = await idsOf(account, logins);
    if (over) return;
    if (!found.ok) return again(found, n, () => find(logins, n + 1));
    for (const login of logins) {
      const chat = chats.get(login);
      if (!chat) continue;
      chat.id = found.ids.get(login) ?? null;
      if (chat.id) enter(login);
      else tell(login, { state: "missing" });
    }
    rest();
  }

  function enter(login) {
    waiting.add(login);
    if (!live && !redial) dial();
    work();
  }
  function work() {
    for (const login of waiting) {
      while (entered[0] <= now - JOIN_TIME) entered.shift();
      if (!live?.session || entered.length >= JOINS) return; // (the clock comes back to this)
      waiting.delete(login);
      entered.push(now);
      join(login, chats.get(login));
    }
  }

  /** One kind of notes from one chat. */
  async function subscribe(login, chat, type) {
    if (!live?.session) return { ok: false, status: 0, reason: "offline" }; // (moving, or lost again)
    const mine = round;
    const res = await account.helix(
      "POST",
      "/eventsub/subscriptions",
      {},
      {
        type,
        version: "1",
        condition: { broadcaster_user_id: chat.id, user_id: me },
        transport: { method: "websocket", session_id: live.session },
      },
    );
    const id = res.ok && res.data[0]?.id;
    // (those of an earlier connection have ended with it)
    if (id && !over && mine === round) {
      if (chats.get(login) === chat) chat.subs.push(id);
      else account.helix("DELETE", "/eventsub/subscriptions", { id }); // nobody wants it any more
    }
    return { ...res, ok: res.ok || res.status === 409 }; // 409 = we have that already
  }

  async function join(login, chat) {
    const mine = round;
    const wanted = () => mine === round && chats.get(login) === chat;
    const settings = () => account.helix("GET", "/chat/settings", { broadcaster_id: chat.id });
    const [res, set] = await Promise.all([subscribe(login, chat, MESSAGE), settings()]);
    if (!wanted()) return;
    if (res.status === 403) {
      tell(login, { state: "banned" });
      return rest();
    }
    if (!res.ok) return again(res, chat.tries++, () => wanted() && enter(login));
    // (A greeting proves nothing: Twitch greets everybody, and hangs up after some seconds if nothing comes of it.)
    worked = true;
    failures = chat.tries = 0;
    const modes = ({ ok, data }) => ok && data[0] && modesOf(data[0]);
    tell(login, { state: "on", id: chat.id, ...modes(set) });

    /** What the chat can be read without: it is asked for some more times, but nothing ends because of it. */
    const follow = async (ask, n = 0) => {
      if (!wanted()) return;
      const { ok, status } = await ask();
      if (!ok && status !== 403 && n < TRIES) later(PAUSE * 2 ** n, () => follow(ask, n + 1));
    };
    for (const type of OTHERS) follow(() => subscribe(login, chat, type));
    if (!set.ok)
      follow(async () => {
        const late = await settings();
        if (late.ok && wanted()) tell(login, modes(late));
        return late;
      });
  }

  const loginOf = (id) => [...chats.keys()].find((login) => chats.get(login).id === id);

  /** Something has happened in a chat. */
  function happened(type, event) {
    const login = loginOf(event.broadcaster_user_id);
    if (!login) return; // the last words from a chat that nobody wants any more
    switch (type) {
      case MESSAGE: {
        const message = eventMessage(event);
        keys.set(message.id, message.key);
        trim(keys);
        return once(message.key) && on.message?.(message);
      }
      case "channel.chat.message_delete":
        return on.removed?.({ key: keys.get(event.message_id) ?? event.message_id });
      case "channel.chat.clear_user_messages":
        return on.removed?.({ user: event.target_user_id });
      case "channel.chat.clear":
        return on.removed?.({ channel: login });
      case "channel.chat_settings.update":
        return tell(login, modesOf(event));
      case "channel.chat.notification": {
        const raid = eventRaid(event);
        return raid && on.raid?.(login, raid);
      }
    }
  }

  /** Twitch has taken something back. */
  function ended({ type, status, condition }) {
    if (type !== MESSAGE) return; // (the six of a chat end together)
    const login = loginOf(condition?.broadcaster_user_id);
    if (status === "chat_user_banned") {
      tell(login, { state: "banned" });
      return rest();
    }
    account.check(); // an account has gone, or the permission: is it the host's?
    if (status !== "user_removed" || !login) return refuse();
    chats.get(login).id = null;
    tell(login, { state: "missing" });
    rest();
  }

  function dial(url = SERVER) {
    const ws = new Socket(url);
    const moving = url !== SERVER;
    let quiet = 0; // ms since the last word
    let patience = PATIENCE;
    const line = {
      session: null,
      /** Leave this connection without another word about it. */
      leave() {
        ws.onmessage = ws.onclose = null;
        open.delete(line);
        ws.close(1000);
      },
      watch(passed) {
        quiet += passed;
        if (quiet > patience) lost();
      },
    };
    const lost = () => {
      line.leave();
      if (live !== line) return; // another one has taken over
      live = null;
      if (!worked && failures >= TRIES) return refuse();
      link("lost");
      redial = true;
      later(Math.min(30_000, 1000 * 2 ** failures++) * (0.7 + 0.6 * random()), () => {
        redial = false;
        if (needed()) dial();
      });
    };
    open.add(line);
    live = line;

    ws.onclose = lost;
    ws.onmessage = ({ data }) => {
      quiet = 0;
      const { kind, id, type, session, event, subscription } = readNote(data);
      switch (kind) {
        case "session_welcome":
          line.session = session.id;
          patience = (session.keepalive_timeout_seconds || 30) * 1000 + GRACE;
          link("on");
          later(OVERLAP, () => live === line && open.forEach((other) => other !== line && other.leave()));
          if (!moving) {
            round++;
            for (const [login, chat] of chats) {
              chat.subs = [];
              if (chat.id) waiting.add(login);
            }
          }
          return work();
        case "session_reconnect": // this one stays until the new one is in; what we have asked for moves along
          return live === line && dial(ITS_OWN.test(session.reconnect_url) ? session.reconnect_url : SERVER);
        case "notification":
          return once(id) && happened(type, event);
        case "revocation":
          return ended(subscription);
      }
    };
    link("connecting"); // (last, because `close` may be the answer to it)
  }

  const stop = every(500, (passed) => {
    now += passed;
    open.forEach((line) => line.watch(passed));
    for (const plan of plans.filter(({ at }) => at <= now)) {
      plans.splice(plans.indexOf(plan), 1);
      if (!over) plan.act();
    }
    work();
  });
  // logged out, or somebody else
  const unsubscribe = account.subscribe(({ who }) => who?.id !== me && refuse());

  function start(logins) {
    for (const login of logins) chats.set(login, { id: null, subs: [], tries: 0, shown: { state: "joining" } });
    find(logins);
  }
  link("connecting");
  if (me && account.may([READ])) start(channels);
  else Promise.resolve().then(refuse); // (not before the caller has got what this returns)

  return {
    /** Read this chat as well. */
    add(login) {
      if (over || chats.has(login)) return;
      start([login]);
      tell(login, {});
    },
    /** Read it no more. */
    drop(login) {
      const chat = chats.get(login);
      if (!chats.delete(login)) return;
      waiting.delete(login);
      if (needed()) chat.subs.forEach((id) => account.helix("DELETE", "/eventsub/subscriptions", { id }));
      else rest();
    },
    close,
  };
}
