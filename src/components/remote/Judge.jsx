/* ====================================================================
   THE REMOTE: who it is that wants to answer, and whether they were right
   ==================================================================== */

import { Check, X } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { Avatar, FOCUS } from "../ui.jsx";

/** @param {{remote: object}} props What useRemote returns. Only while somebody has the buzzer. */
export default function Judge({ remote: { buzzer, sendCtrl } }) {
  const { t } = useI18n();
  return (
    <div className="qn-pop mb-3 rounded-2xl border-4 border-white bg-indigo-600 p-2 text-white shadow-xl dark:border-stone-900">
      <div className="flex items-center gap-3 text-lg font-bold leading-tight">
        <Avatar color={buzzer.color} emoji={buzzer.emoji} name={buzzer.name} size={44} className="qn-hop" />
        {t("play.buzzedFirst", { name: buzzer.name })}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {[true, false].map((right) => (
          <button
            key={right}
            onClick={() => sendCtrl("judge", { right, id: buzzer.id })}
            className={`flex items-center justify-center gap-2 rounded-xl py-4 text-lg font-bold transition duration-200 ease-spring active:scale-90 ${
              right ? "bg-emerald-600" : "bg-red-600"
            } ${FOCUS}`}
          >
            {right ? <Check size={22} strokeWidth={3} /> : <X size={22} strokeWidth={3} />}
            {t(right ? "play.right" : "play.wrong")}
          </button>
        ))}
      </div>
    </div>
  );
}
