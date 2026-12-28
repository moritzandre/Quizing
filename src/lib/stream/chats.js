/* ====================================================================
   THE CONDUCTOR OF THE CHATS
   --------------------------------------------------------------------
   One for a whole show, from the moment the studio opens until the show is
   ended. It has the chats read that play along, tells the game what they
   have answered, and keeps what belongs to the show: how it is set up, how
   far everybody is behind, and which viewers are ahead.

   The game says what happens at the table, the chats say what they say,
   and time passes. What comes of it is one snapshot of how things stand. It
   is the same object until something has changed, and while people vote
   there is a new one at most once a second: thousands may be writing.

   Whatever can happen in the middle of a question does: the page is loaded
   again, a connection is lost, a guest's chat arrives, the game says the
   same thing twice. So nothing here depends on being told only once, or in
   time. A question has a key, and whoever asks the same one again finds it
   as they have left it. What has to survive a reload is written down every
   other second, for this tab alone: ids, votes and points, and names only
   of those who have points or have asked to be named.

   Which chats are read, and how far they are behind: channels.js. Who
   watches, and what they are asked: audience.js. Framework-free.
   ==================================================================== */

import { chatDevice, str } from "../model.js";
import { ticking } from "../ticker.js";
import { createAudience } from "./audience.js";
import { openChannels } from "./channels.js";
import { MAX_NAME, cleanName, loadNameFilter, makeNameFilter, plain } from "./names.js";
import { toBePut } from "./question.js";
import { knowledgeOf } from "./rehearsal.js";
import { normalizeStudio } from "./studio.js";
import { KEPT } from "./viewers.js";

/** While people vote, there is a new snapshot only this often (ms). */
const TELL = 1000;
const BEAT = 250;
/** How often (ms) it is counted who is there, and written down what has to survive a reload. */
const COUNT = 5000;
const WRITE = 2000;
/** What is written down looks different now? Then this goes up, and nobody reads the old one. */
const VERSION = 1;
/** How a chat looks that isn't asked anything. */
const IDLE = { voters: 0, sits: false, left: 0, top: [] };

const LOGIN = /^[a-z0-9_]{1,25}$/;
/** The chats that play, the way we need to know them. ("The chat of" somebody is longer than a name.) */
const chatsFrom = (list) =>
  list
    .filter(({ login }) => LOGIN.test(login))
    .map(({ login, name, color }) => ({
      id: chatDevice(login),
      login,
      name: cleanName(name, MAX_NAME + 15),
      color: color || null,
    }));

/** Whoever wants to be told something is told it until they have enough. */
const letIn = (list) => (one) => {
  list.add(one);
  return () => void list.delete(one);
};

/** Without any news it stays the old one, so that nobody draws or sends the same thing again. */
const keep = (was, is) => (was === is || JSON.stringify(was) === JSON.stringify(is) ? was : is);
const keepEach = (was, is) =>
  keep(was, Object.fromEntries(Object.entries(is).map(([name, one]) => [name, keep(was[name], one)])));

/**
 * @param {object} show
 * @param {(press: {id: string, login: string, said: string, worth: number, delay: number}) => boolean} show.onBuzz a chat
 *   has the right answer and wants the buzzer: `worth` = what the question was worth when its viewers typed it, `delay` =
 *   how many seconds they are behind. false = the buzzer isn't free, so it tries again later
 * @param {{read: () => any, write: (value: any) => void}} show.memory for this tab only (null = nothing)
 * @param {object} show.settings of the studio, see `normalizeStudio`
 * @param {object} [parts] another way to read the chats (`openChat`), and for tests a clock and made-up ones
 */
export function createConductor({ onBuzz, memory, settings: setUp }, parts = {}) {
  const { now = Date.now, every = ticking } = parts;

  let settings = normalizeStudio(setUp);
  let isRude = () => true; // (as long as the list of words isn't there, nobody is named)
  let isUnwelcome = () => false; // a name with one of the host's own words in it
  const looked = new Map(); // name → isn't it to be seen? That takes a moment to find out, and is asked all the time
  let playing = []; // the chats: { id, login, name, color }
  let card = null; // what lies over the picture
  let table = null; // { key, what, buzzer }: what is asked right now, in the words of the game
  let lang = "en"; // what is spoken, as far as we have heard
  let rehearsal = false;

  const listeners = new Set();
  const others = { listen: new Set(), removed: new Set() }; // who has nothing to do with the game, see `listen`
  let snapshot = { channels: {}, ready: {}, names: {} };
  let news = null; // "some" = a new snapshot within a second, "big" = with the next beat
  let unwritten = false;
  let closed = false;
  let toldAt = 0;
  let countedAt = 0;
  let writtenAt = 0;

  const change = (size = "some") => {
    news = news === "big" ? news : size;
    unwritten = true;
  };
  const changeAtOnce = () => change("big");
  /** Is it so long (ms) since then? (A clock can be put back.) */
  const isAgo = (moment, ms) => Math.abs(now() - moment) >= ms;

  /* ---- the chats ---- */

  const channels = openChannels({ message: hear, removed: takeOut, change: changeAtOnce }, parts);
  const delayOf = (login) => settings.delays[login] ?? channels.behind(login).delay;
  const logins = () => playing.map(({ login }) => login);
  const listen = () => channels.read(logins(), rehearsal ? { delayOf, langOf: () => lang } : null);

  function isUnwanted(name) {
    if (!looked.has(name)) looked.set(name, isRude(name) || isUnwelcome(name));
    return looked.get(name);
  }
  const gather = (saved) => createAudience({ unwanted: isUnwanted, isGone: channels.isGone, now }, saved);
  let real = gather();
  let audience = real; // (in a rehearsal it is a made-up one)

  function hear(message, login) {
    const what = audience.hear(message, login, settings);
    if (what === "vote" || what === "talk") others.listen.forEach((take) => take(message));
    switch (what) {
      case "out":
        return takeOut({ user: message.user });
      case "in":
        return changeAtOnce();
      case "vote":
        return change();
      case "talk":
        // (before the start there is a number in the picture: whoever types it wants to be part of the show)
        if (card === "soon" && channels.measure(message, login)) audience.viewers.wish(message);
        else audience.note(message, login);
        change();
    }
  }
  /** Somebody, one message, or all that a chat has written is gone, everywhere and at once. */
  function takeOut(what) {
    audience.remove(what);
    others.removed.forEach((forget) => forget(what));
    if (what.user) channels.forget(what.user);
    looked.clear(); // (also here nobody is to be found any more)
    changeAtOnce();
  }

  /* ---- questions ---- */

  /** The made-up viewers of a rehearsal have to be told what is on their screens. */
  const explain = ({ round, q }, asked) => channels.show(asked, knowledgeOf(round, q));

  function put(key, what) {
    const chats = playing.map(({ login }) => ({ login, delay: delayOf(login) }));
    const byShare = settings.pay === "share" || (settings.pay === "auto" && chats.length > 1);
    const question = toBePut(key, what, byShare);
    if (!question) return;
    audience.put(question, chats).cover(!!card);
    explain(what, question.asked);
  }
  /** This isn't asked any more. */
  function clear(key) {
    if (table?.key !== key) return;
    table = null;
    channels.show(null);
  }

  /* ---- telling the others ---- */

  function look() {
    const one = audience.front;
    const chats = playing.map((chat) => ({
      chat,
      lamp: {
        ...channels.lampOf(chat.login),
        here: audience.here(chat.login),
        delay: delayOf(chat.login),
        measured: channels.behind(chat.login).many,
      },
      ...(one?.look(chat.login) ?? IDLE),
    }));
    const live = one && {
      ask: one.ask,
      clock: one.clock,
      chats: chats.map(({ chat, voters, sits, value, share, counts, right }) => ({
        ...chat,
        ...{ voters, sits, value, share, counts, right },
      })),
      voters: chats.reduce((sum, { voters }) => sum + voters, 0),
      late: one.late,
      moment: null, // (that is for the game to say, see moments.js)
    };
    const { link } = channels;
    return {
      ...{ settings, link, rehearsal },
      key: one?.key ?? null,
      channels: Object.fromEntries(chats.map(({ chat, lamp }) => [chat.login, lamp])),
      ready: audience.ready,
      live: chats.length ? live : null,
      aux: {
        ...{ link, rehearsal },
        chats: chats.map(({ chat, lamp, voters, sits, left, top }) => ({ ...chat, ...lamp, voters, sits, left, top })),
      },
      names: audience.names(settings),
    };
  }

  function tell() {
    news = null;
    unwritten = true;
    toldAt = now();
    const is = look();
    const next = {
      ...is,
      channels: keepEach(snapshot.channels, is.channels),
      ready: keepEach(snapshot.ready, is.ready),
      live: keep(snapshot.live, is.live),
      aux: keep(snapshot.aux, is.aux),
      names: keepEach(snapshot.names, is.names),
    };
    if (Object.keys(next).every((part) => next[part] === snapshot[part])) return;
    snapshot = next;
    listeners.forEach((hasChanged) => hasChanged());
  }

  function write() {
    writtenAt = now();
    if (!unwritten) return;
    unwritten = false;
    memory.write({
      ...{ v: VERSION, at: now(), rehearsal, playing },
      behind: playing.map(({ login }) => [login, channels.behind(login)]),
      audience: real.dump(),
    });
  }

  /** Take up what was written down, if it is from this very evening. */
  function remember() {
    const kept = memory.read();
    if (kept?.v !== VERSION || !(Math.abs(now() - kept.at) < KEPT)) return;
    real = gather(kept.audience);
    channels.remember(kept.behind);
    playing = chatsFrom(kept.playing);
    rehearsal = !!kept.rehearsal;
    audience = rehearsal ? gather() : real;
  }

  /* ---- time passes ---- */

  function beat() {
    audience.each((one) => one.settle() && changeAtOnce());
    audience.press(logins(), onBuzz);
    if (isAgo(countedAt, COUNT)) {
      countedAt = now();
      if (audience.count(logins())) change();
    }
    // (while a clock runs, the snapshot has to say how much is left of it, also if nobody votes)
    if (audience.front?.left) news ??= "some";
    if (news === "big" || audience.isDue || (news && isAgo(toldAt, TELL))) tell();
    if (isAgo(writtenAt, WRITE)) write();
  }

  function readWords() {
    isUnwelcome = makeNameFilter(plain(settings.words).split(/[\s,;]+/));
    looked.clear();
  }

  try {
    remember();
  } catch {
    // (whatever that was, it wasn't ours: the show starts anew)
    real = audience = gather();
    playing = [];
    rehearsal = false;
  }
  readWords();
  loadNameFilter().then((filter) => {
    isRude = filter;
    looked.clear();
    changeAtOnce();
  });
  listen();
  // (whoever looks has to find what was ready before the page was loaded again, or it would be news, and paid once more)
  audience.each((one) => one.settle());
  tell();
  const stop = every(BEAT, beat);
  const leave = () => {
    closed = true;
    stop();
    channels.close();
  };

  const show = {
    /** How things stand: the same object until something has changed. */
    get: () => snapshot,
    /** @type {(hasChanged: () => void) => () => void} what comes back says: no more, thanks */
    subscribe: letIn(listeners),
    /**
     * Everything that is written from now on, for something beside the game: a survey (survey.js). Whoever doesn't want to
     * be part of the show isn't in it.
     * @type {(take: (message: object) => void) => () => void} see `chatMessage`
     */
    listen: letIn(others.listen),
    /** … and what is to be forgotten of it, see `openChat`. @type {(forget: (what: object) => void) => () => void} */
    removed: letIn(others.removed),
    /** What the viewers of a rehearsal are asked there: somebody has to tell them, see `ask` in rehearsal.js. */
    explain: channels.show,
    /** Some of the settings have changed. */
    set(patch) {
      const next = normalizeStudio({ ...settings, ...patch });
      if (closed || JSON.stringify(next) === JSON.stringify(settings)) return;
      settings = next;
      readWords();
      tell();
    },
    /** How many seconds a chat is behind. null = as its viewers have measured it. */
    setDelay(login, seconds) {
      const others = Object.entries(settings.delays).filter(([other]) => other !== login);
      show.set({ delays: Object.fromEntries(seconds == null ? others : [...others, [login, seconds]]) });
    },

    /**
     * Whose chats play. One that comes in the middle of a question counts from the next one on.
     * @param {Array<{id: string, login: string, name: string, color: ?string}>} chats see `chatsIn` (studio.js)
     */
    cast(chats) {
      if (closed) return;
      playing = chatsFrom(chats);
      listen();
      audience.each((one) => playing.forEach(({ login }) => one.join({ login, delay: delayOf(login) })));
      tell();
    },
    /** The game starts: whoever writes for the first time from now on is new. */
    begin() {
      for (const one of new Set([real, audience])) one.begin();
      clear(table?.key);
      tell();
    },

    /**
     * This is asked now. (Or it was before the page was loaded again, and goes on where it was.)
     * @param {string} key `<game>/<question>`
     * @param {{round: object, q: object, qi: number, options: ?string[], timer: ?number, points: number, lang: string}}
     *   what `options` = as they stand on the screen, `timer` = the table's, `points` = what it is worth now
     */
    ask(key, what) {
      if (closed) return;
      lang = what.lang ?? lang;
      if (table?.key !== key) table = { key, what, buzzer: null };
      for (const one of [real, audience]) one.viewers.begin(); // (if nobody has said that the game has started, it has now)
      if (!audience.isAsking(key)) put(key, what);
      audience.show(key);
      tell();
    },
    /** A ladder has become cheaper. */
    worth(key, points) {
      if (table?.key === key) table.what = { ...table.what, points };
      audience.question(key)?.worth(points);
      change();
    },
    /** What has happened to the buzzer, see `buzzer` in question.js. */
    buzzer(key, state) {
      const one = audience.question(key);
      const isAsked = table?.key === key;
      if (isAsked) table.buzzer = state;
      if (one?.buzzer(state) && isAsked) explain(table.what, one.asked);
      tell();
    },
    /** How long (ms) the last chat still has. 0 = there is nothing to wait for. */
    left: (key) => audience.question(key)?.left ?? 0,
    /** This is right as well: everybody is counted, and paid, once more. */
    accept(key, said) {
      if (str(said).trim()) audience.accept(key, said.trim());
      tell();
    },
    /** The answer is out. `counts` = false: this question doesn't count, and that stays so. */
    over(key, { counts = true } = {}) {
      audience.over(key, counts, logins());
      clear(key);
      tell();
    },
    /** It won't be answered: it was skipped, or the game is over. */
    drop(key) {
      audience.drop(key);
      clear(key);
      tell();
    },

    /** This name isn't to be shown, or it may be, whatever the list of words says. */
    hide(user, yes) {
      audience.viewers.hide(user, !!yes);
      tell();
    },
    /** Everything about this person is deleted, also what was decided about their name. */
    forget(user) {
      audience.viewers.hide(user, null);
      takeOut({ user });
      tell();
    },
    /** Everybody whose name has this in it, see `find` in viewers.js. */
    find: (text) => audience.viewers.find(text).map((one) => ({ ...one, chat: one.chat && chatDevice(one.chat) })),

    /** A made-up chat instead of the real ones. It is asked the same as they were. */
    rehearse(yes) {
      if (closed || !!yes === rehearsal) return;
      rehearsal = !!yes;
      channels.close();
      audience = rehearsal ? gather() : real;
      listen();
      const { key, what, buzzer } = table ?? {};
      if (key) show.ask(key, what);
      if (buzzer) show.buzzer(key, buzzer);
      audience.each((one) => one.cover(!!card)); // (this may have changed while the others were there)
      tell();
    },
    /** What lies over the picture, see COVERS (payload.js). null = nothing. */
    cover(what) {
      card = what ?? null;
      audience.each((one) => one.cover(!!card));
      tell();
    },

    /** Write everything down now: the page is about to go. */
    save() {
      if (!closed) write();
    },
    /**
     * With the key of a question: nobody waits for its votes any longer. Without: the page is being closed. All chats
     * are left, but nothing is forgotten.
     */
    close(...question) {
      if (question.length) {
        audience.question(question[0])?.close();
        tell();
      } else if (!closed) {
        write();
        leave();
      }
    },
    /** The show is over: all chats are left, and everybody is forgotten. After that, this one is of no use any more. */
    end() {
      if (!closed) leave();
      memory.write(null);
      real = audience = gather();
      looked.clear();
      playing = [];
      table = null;
      tell();
    },
  };
  return show;
}
