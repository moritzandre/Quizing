/* ====================================================================
   MODS: who helps along
   --------------------------------------------------------------------
   They see the answers and may lead through the quiz, so the card says what
   they can do before the link is copied. Their page is also good for a
   streamer who only asks: it fits onto a phone, and into OBS.
   ==================================================================== */

import { useState } from "react";
import { Link } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { hostSits } from "../../../lib/stream/studio.js";
import OldLink from "./OldLink.jsx";
import People from "./People.jsx";
import { HOW } from "./looks.js";
import { Card, CopyButton, Fold } from "./pieces.jsx";

/** @param {object} props the studio, as useStudio makes it */
export default function Mods({ studio, i }) {
  const { t } = useI18n();
  const { settings, guests, room, linked, address } = studio;
  const [gone, setGone] = useState(null);
  const all = guests.filter(({ role }) => role === "helper");
  return (
    <Card id="mods" i={i} title={t("show.studio.mods")}>
      {all.length > 0 && (
        <div className="mb-4">
          <People all={all} studio={studio} onGone={(name) => setGone({ name })} />
        </div>
      )}
      <OldLink kind="helper" gone={gone} room={room} onChange={setGone} />
      <CopyButton text={() => address("helper")} icon={Link} disabled={!linked} className="px-4 py-2.5 text-sm">
        {t("show.studio.mods.copy")}
      </CopyButton>
      <p className={`mt-2.5 ${HOW}`}>{t("show.studio.mods.how")}</p>
      <Fold open={!hostSits(settings)} className="pt-2">
        <p className={HOW}>{t("show.studio.mods.self")}</p>
      </Fold>
    </Card>
  );
}
