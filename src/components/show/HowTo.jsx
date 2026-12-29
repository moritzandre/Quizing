/* ====================================================================
   HOW A ROUND IS PLAYED IN A SHOW, for its intro on the host's page
   --------------------------------------------------------------------
   In a living room this speaks of phones. Here it is what the viewers read
   at the same moment (SeatStage.jsx), so the host can read it out to them.
   Whoever helps along has it on their page as well.
   ==================================================================== */

import "../../i18n/show/stage.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { isChat, roundRules } from "../../lib/model.js";
import RoundRules from "../RoundRules.jsx";
import { ON_SCENE } from "../ui.jsx";
import { howTo } from "./onStage.js";

/**
 * @param {object} props
 * @param {{type: string, reveal: ?string}} props.round
 * @param {object[]} [props.players] of the game. A page that doesn't have them says:
 * @param {boolean} [props.chats] does any chat play,
 * @param {boolean} [props.people] and anybody besides the chats?
 * @param {Array<{key: string, n: number}>} [props.rules] of this round, if they are known already
 * @param {string} [props.className] of the words
 */
export default function HowTo({
  round,
  players = [],
  chats = players.some((one) => one.chat),
  people = !players.every(isChat),
  rules = roundRules(round),
  className = `mt-3 max-w-lg text-balance ${ON_SCENE}`,
}) {
  const { t } = useI18n();
  const lines = howTo({ roundType: round.type, roundReveal: round.reveal }, chats);
  return (
    <>
      <p className={className}>{lines.map((key) => t(key)).join(" ")}</p>
      {/* (a chat gets nothing for being quick) */}
      <RoundRules rules={rules} words={{ speed: people ? "show.stage.quick" : null }} />
    </>
  );
}
