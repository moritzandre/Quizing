/* ====================================================================
   THE PANEL: somebody is knocking
   --------------------------------------------------------------------
   Everybody at the table is waiting for them, so this is close to the top,
   and letting them in takes one tap. Whoever has been in before, and comes
   back with another device, gets their own place back. "No" asks back: for
   a minute after that, they couldn't even knock again.
   ==================================================================== */

import { DoorOpen, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { Avatar, Button, colorAt } from "../../ui.jsx";
import { BOXES, KEY } from "./looks.js";
import { Careful } from "./pieces.jsx";

/** So many at once. If there are more, somebody has shown the link around. */
const SHOWN = 2;

function Knock({ one, act }) {
  const { t } = useI18n();
  const { id, role, name, channel, color, emoji, word, before } = one;
  const letIn = (as) => act("admit", as ? { id, as } : { id });
  return (
    <div className={`qn-arrive border-2! border-amber-400! ${BOXES.warn}`}>
      <div className="flex gap-2.5">
        <Avatar color={color || colorAt(name.length)} emoji={emoji} name={name} size={34} />
        <div className="min-w-0 flex-1">
          <p role="status" className="text-sm font-semibold leading-snug wrap-anywhere">
            {t(role === "helper" ? "show.panel.knocks.helper" : "show.panel.knocks", { name })}
            {channel && <span className="font-normal opacity-75"> · {channel}</span>}
          </p>
          {word && <p className="mt-0.5 text-xs leading-snug">{t("show.panel.word", { word })}</p>}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {before && (
          <Button type="button" variant="accent" className={`${KEY} w-full`} onClick={() => letIn(before.id)}>
            <DoorOpen size={15} /> {t("show.panel.again", { name: before.name })}
          </Button>
        )}
        <Button
          type="button"
          variant={before ? "outline" : "accent"}
          className={`${KEY} flex-1`}
          onClick={() => letIn(null)}
        >
          {!before && <DoorOpen size={15} />} {t("show.panel.letIn")}
        </Button>
        <Careful onClick={() => act("refuse", { id })}>
          <X size={15} /> {t("show.panel.no")}
        </Careful>
      </div>
    </div>
  );
}

/** @param {{knocks: object[], act: (action: string, args: object) => void}} props `knocks` = `knocksOf` */
export default function Knocks({ knocks, act }) {
  const { t } = useI18n();
  const more = knocks.length - SHOWN;
  return (
    <>
      {knocks.slice(0, SHOWN).map((one) => (
        <Knock key={one.id} one={one} act={act} />
      ))}
      {knocks.length > 1 && (
        <div key="more" className={`qn-arrive flex min-h-13 flex-wrap items-center justify-end gap-2 ${BOXES.warn}`}>
          {more > 0 && (
            <p className="mr-auto font-semibold">
              {t(more === 1 ? "show.panel.moreKnock.one" : "show.panel.moreKnock", { n: more })}
            </p>
          )}
          <Careful onClick={() => act("refuseAll", {})}>{t("show.panel.refuseAll")}</Careful>
        </div>
      )}
    </>
  );
}
