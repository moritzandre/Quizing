/* ====================================================================
   HOW A SHOW WENT, as a text to post somewhere
   --------------------------------------------------------------------
   It is offered below the podium, and once more when the show is ended: the
   same text both times. Of a rehearsal there is nothing to tell.
   ==================================================================== */

import "../../i18n/show/copy.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { wholeDay } from "../../lib/stream/days.js";
import { dayOf, resultOf } from "../../lib/stream/farewell.js";

/**
 * @param {object} snapshot of the conductor (lib/stream/chats.js)
 * @param {?object} last the show's last game, over or not, or none
 * @returns {ReturnType<typeof resultOf>}
 */
export function useResult({ settings, rehearsal, names }, last) {
  const { t, lang } = useI18n();
  const { channel, played } = settings;
  const day = wholeDay(dayOf(last, played), lang);
  const head = t(channel ? "show.copy.head" : "show.copy.headAlone", { day, channel });
  return resultOf(rehearsal ? null : last, rehearsal ? [] : names.mine, { head, best: t("show.copy.best") });
}
