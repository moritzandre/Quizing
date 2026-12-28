/* ====================================================================
   USE TWITCH ACCOUNT — the host's desk on Twitch, for a component
   --------------------------------------------------------------------
   Everything it can do is in lib/stream/desk.js; there is one per page, and
   it goes on while pages come and go. This is how a component looks at it.
   As long as one does, the log-in survives a reload of the studio or of the
   game.

   Whoever holds the show together hands the game over as well, every time
   it has changed: `useEffect(() => watch(game, { behind, rehearsal }), …)`.
   The messages, the prediction and the notice about ads go by that, and
   where the effect ends, they do.
   ==================================================================== */

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/account.js";
import { deskOf } from "../../lib/stream/desk.js";

/**
 * @param {object} [how]
 * @param {{on: string[], texts: Record<string, string>}} [how.extras] what the host has switched on, as it was stored
 *   (`normalizeExtras` in lib/stream/herald.js); leave it out where somebody only wants to look
 * @param {string} [how.clientId] the application at Twitch, only in tests
 * @returns {ReturnType<typeof deskOf> & import("../../lib/stream/desk.js").DeskState} what the desk can do, and how
 *   things are; the same object until something has changed
 */
export function useTwitchAccount({ extras, clientId } = {}) {
  const { lang, t } = useI18n();
  const desk = deskOf(clientId);
  const state = useSyncExternalStore(desk.subscribe, desk.get);
  useEffect(() => {
    if (extras) desk.choose({ extras, lang, t });
  }, [desk, extras, lang, t]);
  return useMemo(() => ({ ...desk, ...state }), [desk, state]);
}
