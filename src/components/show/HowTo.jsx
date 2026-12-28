/* ====================================================================
   HOW A ROUND IS PLAYED IN A SHOW, for its intro on the host's page
   --------------------------------------------------------------------
   In a living room this speaks of phones. Here it is what the viewers read
   at the same moment (SeatStage.jsx), so the host can read it out to them.
   ==================================================================== */

import "../../i18n/show/stage.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { isChat, roundRules } from "../../lib/model.js";
import RoundRules from "../RoundRules.jsx";
import { ON_SCENE } from "../ui.jsx";
import { howTo } from "./onStage.js";

/**
 * @param {object} props
 * @param {object} props.round
 * @param {object[]} props.players of the game
 */
export default function HowTo({ round, players }) {
  const { t } = useI18n();
  const lines = howTo(
    { roundType: round.type, roundReveal: round.reveal },
    players.some((one) => one.chat),
  );
  // (a chat gets nothing for being quick)
  const quick = players.every(isChat) ? null : "show.stage.quick";
  return (
    <>
      <p className={`mt-3 max-w-lg text-balance ${ON_SCENE}`}>{lines.map((key) => t(key)).join(" ")}</p>
      <RoundRules rules={roundRules(round)} words={{ speed: quick }} />
    </>
  );
}
