/* ====================================================================
   THE NAMES IN THE PICTURE
   --------------------------------------------------------------------
   Strangers choose their names themselves, and then they stand on
   somebody's stream. No filter finds everything, so the host sees them
   first: on the host's own page they are at once, in the picture five
   seconds later. That is time enough for a tap. Whoever is hidden, leaves
   or is thrown out in between never gets there, and whoever stands there
   already is gone at once.

   Pure and framework-free.
   ==================================================================== */

import { chatDevice } from "../model.js";

/** So long (ms) names stand on the host's page before they get into the picture. */
const LATER = 5000;
/** So many of the best are on the host's page. (In the picture there are fewer: when one is hidden, another moves up.) */
const LISTED = 15;
/** So many of those who were right first. */
const FIRST = 5;

export function createBillboard({ now = Date.now } = {}) {
  let shown = { qKey: "", first: [], top: [], many: 0 }; // what the picture has, apart from those who are gone since
  let news = shown; // the latest
  const coming = []; // { since, list }: what the picture gets next, and since when the host has seen it

  const billboard = {
    /** Is it time for the picture to get something? (A clock can be put back.) */
    get isDue() {
      return coming.length > 0 && Math.abs(now() - coming[0].since) >= LATER;
    },
    /**
     * What stands where by now.
     * @param {ReturnType<typeof import("./viewers.js").createViewers>} viewers
     * @param {{names: "all"|"asked"|"none", top: number}} settings whose names may be shown, and how many of the best
     *   (0 = there are no names in the picture at all)
     * @param {{qKey: string, rows: Array<{user: string, chat: string}>}} last the question that was answered last, and
     *   who has got something for it, the best first
     * @returns {{mine: object[], first: object[], picture: object}} `mine` = the best on the host's page, `first` = the
     *   best at that question, `picture` = what is to be seen by everybody, see `showNames`
     */
    look(viewers, { names, top }, { qKey, rows }) {
      const nameOf = (user) => viewers.nameOf(user, names);
      const mine = viewers.top(LISTED, names).map((one) => ({ ...one, chat: chatDevice(one.chat) }));
      const first = [];
      for (const { user, chat } of rows) {
        const name = nameOf(user); // (it takes a moment to look at one, and there may be thousands)
        if (name) first.push({ user, name, chat: chatDevice(chat) });
        if (first.length === FIRST) break;
      }
      const list = { qKey, first, top: mine, many: rows.length };
      if (JSON.stringify(list) !== JSON.stringify(news)) coming.push({ since: now(), list: (news = list) });
      while (billboard.isDue) shown = coming.shift().list;

      // (whoever calls themselves something else by now is somebody the host hasn't seen yet)
      const stillThere = (list) => list.filter((one) => nameOf(one.user) === one.name);
      const best = stillThere(shown.top);
      const placeOf = ({ points }) => best.findIndex((one) => one.points === points) + 1;
      return {
        mine,
        first,
        picture: {
          qKey: shown.qKey,
          first: top ? stillThere(shown.first).map(({ name, chat }) => ({ name, chat })) : [],
          top: best
            .slice(0, top)
            .map((one) => ({ place: placeOf(one), name: one.name, chat: one.chat, points: one.points })),
          many: shown.many,
        },
      };
    },
  };
  return billboard;
}
