/* ====================================================================
   GUESTS
   --------------------------------------------------------------------
   One link for all of them, who knocks, and how those are doing who are in.
   When somebody knocks although this show has no guests, the card is there
   all the same and says what to do about it.
   ==================================================================== */

import { useState } from "react";
import { Link, Mail, Users } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { farApart } from "../../../lib/stream/ready.js";
import { Button } from "../../ui.jsx";
import OldLink from "./OldLink.jsx";
import People from "./People.jsx";
import ToCopy from "./ToCopy.jsx";
import { guestText } from "./later.js";
import { HOW, inARow } from "./looks.js";
import { Card, CopyButton, Fold, Light, Notice, Switch } from "./pieces.jsx";

/** @param {object} props the studio, as useStudio makes it */
export default function Guests({ studio, i }) {
  const { t, lang } = useI18n();
  const { settings, set, snapshot, guests, room, linked, address, chats, races, me, about, ready } = studio;
  const { open } = settings;
  const [gone, setGone] = useState(null);
  const all = guests.filter(({ role }) => role === "guest");
  const playing = settings.way === "guests";
  const apart = playing && races ? farApart(chats, snapshot) : null;
  const message = (invitation) =>
    guestText?.({ ...about, invitation }) ??
    [t("show.studio.guests.message.text", { name: me.name }), invitation].filter(Boolean).join("\n\n");

  return (
    <Card
      id="guests"
      n={5}
      i={i}
      done={all.some(({ standing }) => standing === "in") && !ready.look.some(({ card }) => card === "guests")}
      title={t("show.studio.guests")}
      aside={open && <Light mood="busy">{t("show.studio.guests.isOpen")}</Light>}
    >
      <Fold open={!playing} className="pb-3">
        <Notice
          action={
            <Button
              type="button"
              variant="outline"
              className="px-3 py-2 text-sm"
              onClick={() => set({ way: "guests" })}
            >
              <Users size={15} /> {t("show.studio.guests.change")}
            </Button>
          }
        >
          {t("show.studio.guests.notYet")}
        </Notice>
      </Fold>

      {all.length > 0 && (
        <div className="mb-4">
          <People all={all} studio={studio} onGone={(name) => setGone({ name })} />
        </div>
      )}
      <OldLink kind="guest" gone={gone} room={room} onChange={setGone} />
      <Fold open={!!apart} className="pb-4">
        <Notice>{apart && t("show.studio.guests.buzzer", { names: inARow(lang, apart) })}</Notice>
      </Fold>

      <CopyButton
        text={() => address("guest")}
        icon={Link}
        variant={all.length ? "outline" : "accent"}
        disabled={!linked}
        className="px-4 py-2.5 text-sm"
      >
        {t("show.studio.guests.copy")}
      </CopyButton>
      <p className={`mt-2.5 mb-4 ${HOW}`}>
        {!all.length && t("show.studio.guests.nobody")} {t("show.studio.guests.how")}
      </p>
      <ToCopy
        name="guests"
        icon={Mail}
        title={t("show.studio.guests.message")}
        how={t("show.studio.guests.message.how")}
        text={message()}
        whole={() => message(linked ? address("guest") : undefined)}
        link={room.show.links?.guest}
      />
      <div className="border-t border-stone-200 pt-3.5 dark:border-stone-700">
        <Switch
          title={t("show.studio.guests.open")}
          how={t(`show.studio.guests.open.${open ? "on" : "how"}`)}
          on={open}
          onChange={(yes) => set({ open: yes })}
        />
      </div>
    </Card>
  );
}
