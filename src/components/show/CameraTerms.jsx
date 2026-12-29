/* What a guest says yes to with their camera, beside every button that switches it on. More about it opens in a tab of its
   own: they stay in the show, and nothing of its link gets over there. */

import "../../i18n/show/camera.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { FOCUS } from "../ui.jsx";

const LINK =
  "-my-2 inline-block rounded-sm py-2 font-semibold underline decoration-current/30 underline-offset-[3px] transition-colors hover:decoration-current";

export default function CameraTerms() {
  const { t } = useI18n();
  return (
    <>
      {t("show.camera.yes")}{" "}
      <a href="#/privacy/others" target="_blank" rel="noopener" className={`${LINK} ${FOCUS}`}>
        {t("show.camera.more")}
      </a>
    </>
  );
}
