/* ====================================================================
   THE PANEL: this question doesn't count
   --------------------------------------------------------------------
   For the one with the wrong answer in the quiz, or that somebody has read
   out too early. Nobody gets anything for it. The button is always in the
   same place, so nobody has to look for it with everybody waiting, and once
   the question is struck, that is said on every page: it can't be seen
   anywhere else.
   ==================================================================== */

import { Undo2 } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { KEY } from "./looks.js";
import { Careful } from "./pieces.jsx";

/**
 * @param {object} props
 * @param {boolean} props.struck
 * @param {boolean} props.may it is over: before that, there are no points
 * @param {(action: string, args: object) => void} props.act
 */
export default function Strike({ struck, may, act }) {
  const { t } = useI18n();
  if (struck)
    return (
      <p
        role="status"
        className={`qn-pop flex min-h-9 items-center justify-center rounded-lg border border-red-300 bg-red-50 font-semibold text-red-900 dark:border-red-500/50 dark:bg-red-950 dark:text-red-100 ${KEY}`}
      >
        {t("show.panel.struck")}
      </p>
    );
  return (
    <Careful
      disabled={!may}
      className={`min-h-9 w-full ${KEY}`}
      sure={t("show.panel.strike.sure")}
      onClick={() => act("strike", {})}
    >
      <Undo2 size={15} /> {t("show.panel.strike")}
    </Careful>
  );
}
