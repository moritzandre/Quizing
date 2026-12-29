/* ====================================================================
   HOW THINGS STAND
   --------------------------------------------------------------------
   Everything that the pages want to know about the chats, as one object:
   the lamps of the studio, what the chats have said for the game, what the
   picture may show, and the rest for the host's own page. What has to stay
   a secret until the answer is out isn't in the parts for the audience.

   Each part stays the same object for as long as nothing about it has
   changed. So nobody draws or sends the same thing again, and it is easy to
   see whether there is anything to tell.

   Pure and framework-free.
   ==================================================================== */

import { placeOf } from "./audience.js";

/** How a chat looks that isn't asked anything. */
const IDLE = { voters: 0, sits: false, left: 0, top: [] };

/**
 * @param {object} show what the conductor has (chats.js)
 * @param {object} show.settings of the studio
 * @param {boolean} show.rehearsal
 * @param {Array<{id: string, login: string, name: string, color: ?string}>} show.playing the chats
 * @param {(login: string) => number} show.delayOf how many seconds a chat is behind
 * @param {ReturnType<typeof import("./channels.js").openChannels>} show.channels
 * @param {ReturnType<typeof import("./audience.js").createAudience>} show.audience
 * @param {ReturnType<typeof import("./raids.js").createRaids>} show.raids
 * @returns {object} `live`, `aux` and `names.picture` are what showLive, showHost and showNames (payload.js) let through;
 *   `ready` = everything that all chats are done with, by the key of the question; `key` = the question that `live` is
 *   about; `greets` = whose viewers are greeted in the picture right now, see showState
 */
export function lookAt({ settings, rehearsal, playing, delayOf, channels, audience, raids }) {
  const { link } = channels;
  const one = audience.front;
  const chats = playing.map((chat) => {
    const { tried, ...modes } = channels.lampOf(chat.login);
    const lamp = {
      ...modes,
      here: audience.here(chat.login),
      delay: delayOf(chat.login),
      measured: channels.behind(chat.login).many,
    };
    const byHand = Object.hasOwn(settings.delays, chat.login);
    const raid = raids.look(chat.login);
    // (where only regulars count, nobody else does, whether they have come alone or with two hundred others)
    const counts = settings.regulars ? null : (one?.raidRule(chat.login) ?? null);
    return { chat, tried, lamp, byHand, raid: raid && { ...raid, counts }, ...(one?.look(chat.login) ?? IDLE) };
  });
  const live = one && {
    ask: one.ask,
    clock: one.clock,
    chats: chats
      .filter(({ chat }) => one.isAsked(chat.login))
      .map(({ chat, voters, sits, gone, value, share, counts, right }) => ({
        ...chat,
        ...{ voters, sits, gone, value, share, counts, right },
      })),
    voters: chats.reduce((sum, { voters }) => sum + voters, 0),
    late: one.late,
    struck: one.struck,
    moment: null, // (that is for the game to say, see moments.js)
  };
  return {
    ...{ settings, link, rehearsal },
    key: one?.key ?? null,
    channels: Object.fromEntries(chats.map(({ chat, lamp, tried }) => [chat.login, { ...lamp, tried }])),
    ready: audience.ready,
    live: chats.length ? live : null,
    aux: {
      ...{ link, rehearsal },
      ...{ qKey: one ? placeOf(one.key) : "", struck: !!one?.struck, late: one?.late ?? 0 },
      chats: chats.map(({ chat, lamp, byHand, raid, voters, sits, left, top }) => ({
        ...{ ...chat, ...lamp, byHand, raid },
        ...{ voters, sits, left, top },
      })),
    },
    names: audience.names(settings),
    greets: raids.greeted,
  };
}

const keep = (was, is) => (was === is || JSON.stringify(was) === JSON.stringify(is) ? was : is);
const keepEach = (was, is) =>
  keep(was, Object.fromEntries(Object.entries(is).map(([name, one]) => [name, keep(was?.[name], one)])));

/**
 * @param {object} was how things stood
 * @param {ReturnType<typeof lookAt>} is … and how they stand now
 * @returns {ReturnType<typeof lookAt>} the old one, if there is no news
 */
export function renew(was, is) {
  const next = {
    ...is,
    channels: keepEach(was.channels, is.channels),
    ready: keepEach(was.ready, is.ready),
    live: keep(was.live, is.live),
    aux: keep(was.aux, is.aux),
    names: keepEach(was.names, is.names),
    greets: keep(was.greets, is.greets),
  };
  return Object.keys(next).every((part) => next[part] === was[part]) ? was : next;
}
