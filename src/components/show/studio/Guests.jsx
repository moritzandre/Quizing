/* ====================================================================
   GUESTS
   --------------------------------------------------------------------
   One link for all of them, who knocks, and how those are doing who are in.
   When somebody knocks although this show has no guests, the card is there
   all the same and says what to do about it.
   ==================================================================== */

import { useState } from "react";
import { Link, Mail, Users, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { farApart } from "../../../lib/stream/ready.js";
import { Button } from "../../ui.jsx";
import OldLink from "./OldLink.jsx";
import People from "./People.jsx";
import ToCopy from "./ToCopy.jsx";
import { guestText } from "./later.js";
import { HOW, inARow } from "./looks.js";
import { Card, CopyButton, Fold, Notice, Switch, TwoTaps } from "./pieces.jsx";

/** @param {object} props the studio, as useStudio makes it */
export default function Guests({ studio, i }) {
  const { t, lang } = useI18n();
  const { settings, set, snapshot, guests, room, linked, address, chats, rundown, me, about } = studio;
  const [gone, setGone] = useState(null);
  const all = guests.filter(({ role }) => role === "guest");
  const waiting = all.filter(({ standing }) => standing === "waiting").length;
  const inside = all.some(({ standing }) => standing === "in");
  const playing = settings.way === "guests";
  const races = playing && rundown.rounds.some(({ gone, part }) => !gone && part === "buzzer");
  const apart = races ? farApart(chats, snapshot) : null;
  const message = (invitation) =>
    guestText?.({ ...about, invitation }) ??
    [t("show.studio.guests.message.text", { name: me.name }), invitation].filter(Boolean).join("\n\n");

  return (
    <Card id="guests" n={5} i={i} done={inside && !waiting} title={t("show.studio.guests")}>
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
        <div className="mb-3">
          <People all={all} studio={studio} onGone={(name) => setGone({ name })} />
        </div>
      )}
      <Fold open={waiting > 1} className="pb-4">
        <TwoTaps
          icon={X}
          className="px-3 py-2 text-sm"
          onConfirm={() => {
            room.panel("refuseAll");
            setGone({ name: null });
          }}
        >
          {t("show.studio.guests.refuseAll")}
        </TwoTaps>
      </Fold>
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
          how={t("show.studio.guests.open.how")}
          on={settings.open}
          onChange={(open) => set({ open })}
        />
      </div>
    </Card>
  );
}
