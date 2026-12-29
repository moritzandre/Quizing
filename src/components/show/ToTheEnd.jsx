/* ====================================================================
   STRAIGHT TO THE WINNERS (host's page, in the list of rounds)
   --------------------------------------------------------------------
   A friend has to go, it is late, and three rounds are left: a show may end
   before its quiz does, and still with a podium. It asks back first, because
   the way back is long.
   ==================================================================== */

import { Trophy } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { Careful } from "./panel/pieces.jsx";

/** @param {{onEnd: () => void}} props */
export default function ToTheEnd({ onEnd }) {
  const { t } = useI18n();
  return (
    <div className="mt-3 border-t border-stone-200 pt-3 dark:border-stone-700">
      <Careful sure={t("show.game.toEnd.sure")} onClick={onEnd} className="w-full px-3 py-2 text-sm">
        <Trophy size={15} /> {t("show.game.toEnd")}
      </Careful>
    </div>
  );
}
