/* ====================================================================
   A PICTURE FOR A GUEST'S OWN STREAM
   --------------------------------------------------------------------
   Whoever streams, too, shows their viewers this instead of their window:
   the same game without their answers. Its address is never on the page
   (it would be in their stream as well), only in the clipboard.

   Their own camera goes below it in OBS. Whether the picture has a hole for
   it is up to them, not to the host.
   ==================================================================== */

import { useState } from "react";
import { Check, Copy, MonitorPlay } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { layoutOf } from "../../lib/stream/layouts.js";
import { Button } from "../ui.jsx";
import Lamp from "./Lamp.jsx";
import Tick from "./Tick.jsx";
import { copyUnseen } from "./copyUnseen.js";

/** Where the camera belongs on a canvas of 1920 × 1080. (It is the same however many play.) */
const PLACE = layoutOf({ cameras: "mine", people: 2 }).people[0].cam;

/**
 * @param {object} props
 * @param {() => string} props.link the picture's address (`pictureLink` of useSeat.js)
 * @param {boolean} props.gap it leaves room for their camera
 * @param {(yes: boolean) => void} props.onGap
 */
export default function CopyPicture({ link, gap, onGap }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(null); // null = not asked yet, otherwise whether it worked
  const says = copied ? "Copied" : copied === false ? "Failed" : "";
  return (
    <>
      <Lamp
        on={!!copied}
        icon={MonitorPlay}
        title={t(`show.seat.picture${says}`)}
        why={t(copied ? "show.seat.pictureHow" : "show.seat.pictureWhy")}
        long={!!copied}
      >
        <Button
          variant="outline"
          className="px-3 py-2 text-sm"
          onClick={async () => setCopied(await copyUnseen(link()))}
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {t(copied ? "show.seat.copyAgain" : "show.seat.copy")}
        </Button>
      </Lamp>
      {(copied || gap) && (
        <li className="qn-arrive py-3">
          <Tick
            on={gap}
            onChange={onGap}
            title={t("show.seat.gap")}
            why={t(gap ? "show.seat.gap.how" : "show.seat.gap.why", PLACE)}
          />
        </li>
      )}
    </>
  );
}
