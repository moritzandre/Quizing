/* ====================================================================
   A PICTURE FOR A GUEST'S OWN STREAM
   --------------------------------------------------------------------
   Whoever streams, too, shows their viewers this instead of their window:
   the same game without their answers. Its address is never on the page
   (it would be in their stream as well), only in the clipboard.
   ==================================================================== */

import { useState } from "react";
import { Check, Copy, MonitorPlay } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { Button } from "../ui.jsx";
import Lamp from "./Lamp.jsx";
import { copyUnseen } from "./copyUnseen.js";

/** @param {{link: () => string}} props `link` = the picture's address (`pictureLink` of useSeat.js) */
export default function CopyPicture({ link }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(null); // null = not asked yet, otherwise whether it worked
  const says = copied ? "Copied" : copied === false ? "Failed" : "";
  return (
    <Lamp
      on={!!copied}
      icon={MonitorPlay}
      title={t(`show.seat.picture${says}`)}
      why={t(copied ? "show.seat.pictureHow" : "show.seat.pictureWhy")}
      long={!!copied}
    >
      <Button variant="outline" className="px-3 py-2 text-sm" onClick={async () => setCopied(await copyUnseen(link()))}>
        {copied ? <Check size={16} /> : <Copy size={16} />}
        {t(copied ? "show.seat.copyAgain" : "show.seat.copy")}
      </Button>
    </Lamp>
  );
}
