/* ====================================================================
   THE WAY INTO THE STUDIO, on the home page
   --------------------------------------------------------------------
   Beside the version switch, where a streamer finds it and where it moves
   nothing for anybody else. A phone only gets it while a show is open: the
   studio is for the computer that OBS runs on.
   ==================================================================== */

import "../../i18n/show/home.js";
import { ChevronRight, RadioTower } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { FOCUS, PANE } from "../ui.jsx";

/** Nothing of the studio is loaded before somebody reaches for it. */
const fetchStudio = () => {
  import("./StudioView.jsx").catch(() => {});
};

/**
 * @param {object} props
 * @param {boolean} props.showOpen A show's room is open.
 * @param {() => void} props.onStudio
 */
export default function StudioEntry({ showOpen, onStudio }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onStudio}
      onPointerEnter={fetchStudio}
      onFocus={fetchStudio}
      className={`group flex grow items-center gap-2 pl-2.5 pr-1.5 text-left leading-tight transition-[translate,box-shadow] duration-300 ease-spring hover:shadow-lg active:scale-95 max-sm:py-1.5 motion-safe:hover:-translate-y-0.5 ${showOpen ? "" : "max-sm:hidden"} ${PANE} ${FOCUS}`}
    >
      <RadioTower
        size={20}
        className="shrink-0 text-indigo-600 transition-transform duration-300 ease-spring motion-safe:group-hover:scale-115 dark:text-indigo-400"
      />
      <span className="grow">
        <span className="block text-sm font-semibold">{t("show.home.streamers")}</span>
        {showOpen ? (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <span aria-hidden className="relative flex size-2">
              <span className="absolute inset-0 rounded-full bg-emerald-500 motion-safe:animate-ping" />
              <span className="relative size-2 rounded-full bg-emerald-500" />
            </span>
            {t("show.home.open")}
          </span>
        ) : (
          <span className="block text-xs text-stone-600 dark:text-stone-300">{t("show.home.how")}</span>
        )}
      </span>
      <ChevronRight
        size={16}
        className="shrink-0 text-stone-500 transition-transform duration-300 ease-spring motion-safe:group-hover:translate-x-0.5 dark:text-stone-400"
      />
    </button>
  );
}
