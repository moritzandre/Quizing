/* ====================================================================
   NO PICTURE — where one should be and isn't
   ==================================================================== */

import { useI18n } from "../i18n/I18nProvider.jsx";

/** @param {{children?: React.ReactNode}} props Something else than "no picture". */
export default function NoPicture({ children }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto flex aspect-video w-full max-w-2xl items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white/70 text-stone-500 dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-400">
      {children ?? t("play.noPicture")}
    </div>
  );
}
