/* ====================================================================
   READING CHATS
   --------------------------------------------------------------------
   One connection to Twitch's chat server reads as many chats as there
   are, without anybody logging in, the way Twitch's own page does for
   visitors without an account. That is tolerated, not promised: so
   everything that depends on it sits behind `openChat`, and when the
   door is shut one day, the page can say so ("refused"). It only listens;
   nothing can be written this way. Framework-free.
   ==================================================================== */

import { readLine, chatMessage, chatModes, raidIn } from "./irc.js";
import { trim } from "./once.js";
import { ticking } from "../ticker.js";

const SERVER = "wss://irc-ws.chat.twitch.tv:443";
/** So many chats may be entered at once, and then again after this time (ms). */
const JOINS = 20;
const JOIN_PAUSE = 10_500;
/** A channel that hasn't answered by then doesn't exist (the server says nothing at all about those). */
const NO_ANSWER = 8000;
/** After this long without a word we ask whether anybody is there. The server itself only asks every five minutes. */
const QUIET = 60_000;
/** … and after this long without an answer the line is dead. */
const PATIENCE = 15_000;
/** So often (ms) we look whether it is time for that. … */
const LOOK = 5000;
/** … If the last look is longer ago than this, the computer was asleep, and the line may have died without a word. */
const NAP = 15_000;
/** When the server is about to be serviced, the old connection stays for this long beside the new one. */
const OVERLAP = 3000;

/**
 * @param {string[]} channels logins, as `channelOf` writes them
 * @param {object} on
 * @param {(message: ReturnType<typeof chatMessage>) => void} [on.message] every message once, however many chats it is in
 * @param {(what: {user: string} | {key: string} | {channel: string}) => void} [on.removed] by a moderator: a person
 *   (timed out or banned), one message, or everything in a chat
 * @param {(login: string, raid: ReturnType<typeof raidIn>) => void} [on.raid] another streamer's viewers have come into
 *   this chat. (It may be told twice)
 * @param {(login: string, chat: {state: "joining"|"on"|"missing"|"suspended"}) => void} [on.channel] and how the chat is
 *   set, see chatModes
 * @param {(state: "connecting"|"on"|"lost"|"refused") => void} [on.link] refused = the server doesn't want us without an
 *   account; it is asked again, ever more slowly
 */
export function openChat(channels, on, { Socket = globalThis.WebSocket, every = ticking, random = Math.random } = {}) {
  const chats = new Map(channels.map((login) => [login, { state: "joining" }]));
  const seen = new Set(); // keys of messages: none counts twice
  const keys = new Map(); // id of a copy → key: a moderator deletes copies
  const open = new Set(); // all connections that still are
  const nick = `justinfan${10_000 + Math.floor(random() * 89_999)}`;
  let live = null; // the one that counts: {ws, enter}
  let failures = 0;
  let closed = false;
  let pause = null;

  const tell = (login, news) => {
    const chat = chats.get(login);
    if (chat && !closed) on.channel?.(login, { ...Object.assign(chat, news) });
  };

  function dial() {
    if (closed) return;
    on.link?.("connecting");
    const ws = new Socket(SERVER);
    const timers = [];
    const unanswered = new Set();
    let quiet = 0; // ms since the last word
    let asked = true; // the greeting is the first answer we wait for
    let welcome = false;

    const after = (ms, act) => timers.push(setTimeout(act, ms));
    /** Leave this connection without another word about it. */
    const hangUp = () => {
      timers.forEach(clearTimeout);
      unwatch();
      ws.onopen = ws.onmessage = ws.onclose = null;
      open.delete(hangUp);
      ws.close(1000);
    };
    const lost = (refused) => {
      hangUp();
      if (closed || live?.ws !== ws) return; // another one has taken over
      live = null;
      on.link?.(refused === true ? "refused" : "lost");
      pause = setTimeout(dial, Math.min(30_000, 1000 * 2 ** failures++) * (0.7 + 0.6 * random()));
    };
    open.add(hangUp);

    // A dead line doesn't always say so. Only a question without an answer proves it: silence alone may be a quiet chat.
    let looked = Date.now();
    const unwatch = every(LOOK, (passed) => {
      const slept = Date.now() - looked > NAP;
      looked = Date.now();
      quiet += passed;
      if (asked) {
        if (quiet > PATIENCE) lost();
      } else if (slept || quiet > QUIET) {
        asked = true;
        quiet = slept ? PATIENCE - LOOK : 0; // (whoever has just opened their laptop wants to go on)
        ws.send("PING :still-there");
      }
    });

    const enter = (logins) => {
      logins.forEach((c) => unanswered.add(c));
      ws.send(`JOIN ${logins.map((c) => `#${c}`).join(",")}`);
      after(NO_ANSWER, () => logins.forEach((c) => unanswered.has(c) && tell(c, { state: "missing" })));
    };
    // (before the greeting it is enough that the chat is on the list)
    live = { ws, enter: (login) => welcome && enter([login]) };

    const welcomed = () => {
      welcome = true;
      failures = 0;
      const all = [...chats.keys()];
      for (let i = 0; i < all.length; i += JOINS) after((i / JOINS) * JOIN_PAUSE, () => enter(all.slice(i, i + JOINS)));
      on.link?.("on");
      // for a moment both are in, so that nothing gets lost; what comes twice counts once
      after(OVERLAP, () => live?.ws === ws && [...open].forEach((leave) => leave !== hangUp && leave()));
    };

    const take = (line) => {
      const { tags, command, params } = line;
      const login = (params[0] ?? "").slice(1);
      switch (command) {
        case "PRIVMSG": {
          const message = chatMessage(line);
          keys.set(message.id, message.key);
          trim(keys);
          if (seen.has(message.key)) return;
          seen.add(message.key);
          trim(seen);
          return on.message?.(message);
        }
        case "PING":
          return ws.send(`PONG :${params[0] ?? "tmi.twitch.tv"}`);
        case "001":
          return welcomed();
        case "ROOMSTATE":
          unanswered.delete(login);
          return tell(login, { state: "on", ...chatModes(tags) });
        case "CLEARCHAT":
          return on.removed?.(tags["target-user-id"] ? { user: tags["target-user-id"] } : { channel: login });
        case "CLEARMSG":
          return on.removed?.({ key: keys.get(tags["target-msg-id"]) ?? tags["target-msg-id"] ?? "" });
        case "USERNOTICE": {
          const raid = raidIn(line);
          return raid && on.raid?.(login, raid);
        }
        case "RECONNECT":
          return live?.ws === ws && dial(); // this one stays until the new one is in
        case "NOTICE":
          if (tags["msg-id"] === "msg_channel_suspended") {
            unanswered.delete(login);
            tell(login, { state: "suspended" });
          } else if (!welcome) lost(true); // "Login unsuccessful" and the like
      }
    };

    ws.onopen = () => {
      ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
      ws.send(`NICK ${nick}`);
    };
    ws.onclose = () => lost();
    ws.onmessage = ({ data }) => {
      quiet = 0;
      asked = false;
      for (const line of String(data).split("\r\n")) if (line && open.has(hangUp)) take(readLine(line));
    };
  }

  dial();
  return {
    /** Read this chat as well. */
    add(login) {
      if (chats.has(login)) return;
      chats.set(login, { state: "joining" });
      tell(login, {});
      live?.enter(login);
    },
    /** Read it no more. */
    drop(login) {
      if (chats.delete(login) && live?.ws.readyState === 1) live.ws.send(`PART #${login}`);
    },
    close() {
      closed = true;
      clearTimeout(pause);
      [...open].forEach((leave) => leave());
      live = null;
    },
  };
}
