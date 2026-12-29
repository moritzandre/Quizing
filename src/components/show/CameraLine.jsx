/* ====================================================================
   A GUEST'S CAMERA, as a line of a list
   --------------------------------------------------------------------
   In the lobby and in the settings, but only while the host gets the
   cameras of the guests that way. Until it is pressed, nobody has asked for
   a camera, and nothing of VDO.Ninja has been loaded.
   ==================================================================== */

import { Video, VideoOff } from "lucide-react";
import "../../i18n/show/camera.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { Button } from "../ui.jsx";
import { useClickGuard } from "../useClickGuard.js";
import CameraTerms from "./CameraTerms.jsx";
import Lamp from "./Lamp.jsx";

/**
 * @param {object} props
 * @param {ReturnType<typeof import("./useSeatCamera.js").useSeatCamera>} props.camera
 * @param {() => void} [props.look] what opens its dialog, if that takes more than that
 */
export default function CameraLine({ camera, look = camera.look }) {
  const { t } = useI18n();
  const { wanted, live, at, off } = camera;
  const guard = useClickGuard(live); // (where "off" was, there is "on" now)
  if (!wanted) return null;
  const press = (onClick, text, icon = null) => (
    <Button variant="outline" className="px-3 py-2 text-sm" onClick={onClick}>
      {icon}
      {t(text)}
    </Button>
  );
  if (!live)
    return (
      <Lamp on={false} icon={Video} title={t("show.camera.line")} why={<CameraTerms />} long>
        <span onClickCapture={guard}>{press(look, "show.camera.switchOn", <Video size={16} />)}</span>
      </Lamp>
    );
  return (
    <Lamp
      on={at === "on"}
      icon={at === "stuck" ? VideoOff : Video}
      title={t(`show.camera.${at}`)}
      why={t(`show.camera.${at}.why`)}
      long
    >
      <span onClickCapture={guard} className="flex gap-2">
        {press(look, at === "stuck" ? "show.camera.see" : "show.camera.change")}
        {press(off, "show.camera.off")}
      </span>
    </Lamp>
  );
}
