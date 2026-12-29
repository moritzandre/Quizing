/* ====================================================================
   A WORD ABOUT THE CAMERA, while a guest plays
   --------------------------------------------------------------------
   How it is doing is always on their own avatar (CameraSign.jsx). But nobody
   looks there for something that they don't expect: so when anything changes
   without their doing, it stands here for a few seconds, too. And whoever was
   to be seen before, and could be again, reads that they aren't until they
   have said what they want.
   ==================================================================== */

import { VideoOff, X } from "lucide-react";
import "../../i18n/show/camera.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { Button, IconButton, cardCls } from "../ui.jsx";
import { useCameraNews } from "./useCameraNews.js";

/**
 * @param {object} props
 * @param {ReturnType<typeof import("./useSeatCamera.js").useSeatCamera>} props.camera
 * @param {string} props.scene `sceneOf` in seatSteps.js. In the lobby, the line about the camera says all of it.
 */
export default function CameraNote({ camera, scene }) {
  const { t } = useI18n();
  const { wanted, open, live, at, ended, look, off } = camera;
  const news = useCameraNews(camera);
  const early = scene === "hello" || scene === "lobby";
  if (open || scene === "flight" || (early && wanted)) return null;
  const again = ended && wanted;
  const inBreak = live && scene !== "table"; // (their avatar and the settings are out of reach there)
  const says = again ? "ended" : inBreak ? at : news;
  if (!says) return null;
  const [text, press] = { ended: ["onAgain", again && look], on: ["off", off] }[says] ?? ["see", look];
  return (
    <div
      className={`pointer-events-none z-30 flex justify-center ${
        // (on top of the stage is the timer of a question)
        scene === "table" ? "self-end [grid-area:stage]" : "sticky top-2 self-start [grid-area:1/1/-1/-1]"
      }`}
    >
      <p
        key={says}
        role="status"
        className={`qn-arrive pointer-events-auto flex items-center gap-2.5 text-balance px-3 py-1.5 text-sm font-semibold leading-tight shadow-lg ${cardCls}`}
      >
        {says === "on" ? (
          <span className="size-2.5 shrink-0 rounded-full bg-red-600" />
        ) : (
          <VideoOff size={18} className="shrink-0 text-amber-600 dark:text-amber-400" />
        )}
        {t(says === "ended" ? "show.camera.isOff" : `show.camera.${says}`)}
        {press && (
          <Button variant="outline" className="shrink-0 px-3 py-2 text-xs" onClick={press}>
            {t(`show.camera.${text}`)}
          </Button>
        )}
        {again && (
          <IconButton label={t("common.close")} onClick={off} className="-mr-1.5">
            <X size={18} />
          </IconButton>
        )}
      </p>
    </div>
  );
}
