/* ====================================================================
   WHICHEVER WAY WORKS
   --------------------------------------------------------------------
   There are two ways to read a chat: without an account (chatLink.js),
   which Twitch tolerates, and with the host's (eventChat.js), which it
   documents. This is used like either of them, and takes care of the rest:

   - Without a log-in, the first one reads.
   - When the host logs in, in the middle of a show as well, the second one
     starts beside it. The first one only hangs up when the other has been
     in every chat for a moment, so that nothing gets lost; what both have
     heard counts once.
   - A chat in which the host is banned can still be read without the
     account.
   - When the log-in is over, or when the second one can't be reached for a
     while, the first one is back.

   Framework-free.
   ==================================================================== */

import { ticking } from "../ticker.js";
import { openChat } from "./chatLink.js";
import { openEventChat } from "./eventChat.js";

const READ = "user:read:chat";
/** Both read for so long (ms) when the host's account takes over. */
const OVERLAP = 3000;
/** After so long (ms) without the account's reader, the other one helps out. */
const PATIENCE = 8000;
/** How many messages are remembered, so that none counts twice. */
const MEMORY = 20_000;

const JOINING = { state: "joining" };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The same as `openChat`: channels, callbacks, and what comes back (`add`, `drop`, `close`). See there.
 * @param {string[]} channels logins, as `channelOf` writes them
 * @param {Parameters<typeof openChat>[1]} on
 * @param {object} how what both readers get, and
 * @param {ReturnType<typeof import("./account.js").openAccount>} how.account whether anybody is logged in or not
 */
export function openReader(
  channels,
  on,
  { account, anonymous = openChat, official = openEventChat, every = ticking, ...how },
) {
  const wanted = new Set(channels);
  const told = new Map(channels.map((login) => [login, JOINING])); // what `on.channel` has heard last
  let said = null; // … and `on.link`
  const seen = new Set(); // keys of messages
  let plain = null; // the reader without an account, if it is needed: {line, link, chats}
  let signed = null; // the one with the host's
  let leads = false; // it is the one that counts
  let tried = null; // the person it has been tried with
  let was = false; // did it work when the clock last ticked,
  let lasted = 0; // … and for how long (ms) has that been so?
  let closed = false;

  function message(one) {
    if (seen.has(one.key)) return;
    seen.add(one.key);
    if (seen.size > MEMORY) seen.delete(seen.keys().next().value);
    on.message?.(one);
  }

  function open(reader, logins, more) {
    const one = { line: null, link: "connecting", chats: new Map(logins.map((login) => [login, JOINING])) };
    one.line = reader(
      logins,
      {
        message,
        removed: (what) => on.removed?.(what),
        channel(login, chat) {
          if (!one.chats.has(login) || same(one.chats.get(login), chat)) return;
          one.chats.set(login, chat);
          settle();
        },
        link(state) {
          one.link = state;
          if (one.line) settle(); // (they say "connecting" before we have got them)
        },
      },
      { ...how, ...more, every },
    );
    return one;
  }

  /** This one is to read these chats, and no others. */
  function keep({ line, chats }, logins) {
    for (const login of [...chats.keys()].filter((login) => !logins.includes(login))) {
      chats.delete(login);
      line.drop(login);
    }
    for (const login of logins.filter((login) => !chats.has(login))) {
      chats.set(login, JOINING);
      line.add(login);
    }
  }

  /** How a chat is doing, as far as anybody else is concerned. */
  function chatOf(login) {
    const chat = (leads ? signed : plain).chats.get(login);
    if (chat.state !== "banned") return chat;
    return plain.link === "on" ? plain.chats.get(login) : JOINING;
  }

  /** Something has changed. Puts everything in order again, and tells what is new. */
  function settle() {
    if (closed) return;
    if (signed?.link === "refused") {
      signed = null;
      leads = false;
    }
    const { who } = account.get();
    if (!who) tried = null;
    else if (!signed && who.id !== tried && account.may([READ])) {
      tried = who.id;
      signed = open(official, [...wanted], { account });
      leads = !plain; // (if nobody is reading yet, there is nobody to take over from)
    }

    if (signed) keep(signed, [...wanted]);
    const others = [...wanted].filter((login) => !leads || signed.chats.get(login).state === "banned");
    if (!leads || others.length) {
      if (plain) keep(plain, others);
      else plain = open(anonymous, others);
    } else {
      plain?.line.close();
      plain = null;
    }

    const { link } = leads ? signed : plain;
    if (link !== said) on.link?.((said = link));
    for (const login of wanted) {
      const chat = chatOf(login);
      if (same(told.get(login), chat)) continue;
      told.set(login, chat);
      on.channel?.(login, { ...chat });
    }
  }

  const stop = every(1000, (passed) => {
    const works = signed?.link === "on" && [...signed.chats.values()].every(({ state }) => state !== "joining");
    lasted = works === was ? lasted + passed : 0;
    was = works;
    if (!signed || leads === works || lasted < (works ? OVERLAP : PATIENCE)) return;
    leads = works;
    settle();
  });
  const unsubscribe = account.subscribe(settle);
  settle();

  return {
    /** Read this chat as well. */
    add(login) {
      if (wanted.has(login)) return;
      wanted.add(login);
      settle();
    },
    /** Read it no more. */
    drop(login) {
      if (!wanted.delete(login)) return;
      told.delete(login);
      settle();
    },
    close() {
      closed = true;
      stop();
      unsubscribe();
      wanted.clear();
      signed?.line.close();
      plain?.line.close();
    },
  };
}
