/* ====================================================================
   THE END OF A SHOW
   --------------------------------------------------------------------
   Everything about the viewers is deleted then, so this is the last moment
   to copy how it went, and to look up who was best.

   The guests' link has been sent around, and somebody's browser may still
   know it. So next time there is a new one, unless the host wants to keep
   it: whoever plays with the same friends twice a week does, and says so
   once. The mods' may be in the host's own OBS, so that one stays.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { Power } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Modal from "../../Modal.jsx";
import { Button } from "../../ui.jsx";
import { useResult } from "../useResult.js";
import { CopyButton, Switch } from "./pieces.jsx";

/** Whose viewers the host's can go to: each guest who was at the table and has a channel. */
const channelsOf = (guests, own) => [
  ...new Set(
    guests
      .filter(({ role, standing, channel }) => role === "guest" && standing !== "waiting" && channel && channel !== own)
      .map(({ channel }) => channel),
  ),
];

/**
 * @param {object} props
 * @param {object} props.studio as useStudio makes it
 * @param {() => void} props.onClose
 * @param {() => void} props.onEnd
 */
export default function EndShow({ studio, onClose, onEnd }) {
  const { t } = useI18n();
  const { snapshot, set, room, guests } = studio;
  const { renew, channel } = snapshot.settings;
  const { plain, named, usual } = useResult(snapshot, studio.game ?? studio.last);
  const [best, setBest] = useState(null); // with the viewers' names or without, once the host has said it
  const result = best === null ? usual : best ? named : plain;
  const box = useRef(null);
  useEffect(() => {
    if (best) box.current.scrollTop = box.current.children[1].offsetTop; // (what has just been added)
  }, [best]);
  const kinds = Object.keys(renew).filter((kind) => guests.some(({ role }) => role === kind));
  const channels = snapshot.rehearsal ? [] : channelsOf(guests, channel);

  return (
    <Modal
      title={t("show.studio.over")}
      icon={Power}
      onClose={onClose}
      foot={
        <>
          <Button type="button" variant="ghost" className="px-4 py-2.5" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            variant="danger"
            className="px-5 py-2.5"
            onClick={() => {
              kinds.filter((kind) => renew[kind]).forEach((kind) => room.renew(kind));
              onEnd();
            }}
          >
            {t("show.studio.end")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 short:gap-3">
        <p className="text-sm leading-snug">{t("show.studio.over.how")}</p>
        {named && (
          <div className="flex flex-col gap-3 rounded-xl bg-stone-100/80 p-3.5 dark:bg-stone-800/60">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="text-sm font-semibold">{t("show.studio.over.result")}</p>
              <CopyButton text={result} className="px-3 py-2 text-sm">
                {t("show.copy.result")}
              </CopyButton>
            </div>
            <div
              ref={box}
              className="qn-scroll relative flex max-h-56 flex-col gap-3 overflow-y-auto text-sm leading-snug tabular-nums motion-safe:scroll-smooth short:max-h-36"
            >
              {result.split("\n\n").map((part, i) => (
                <p key={i} className="whitespace-pre-line wrap-break-word">
                  {part}
                </p>
              ))}
            </div>
            {plain && plain !== named && (
              <Switch
                title={t("show.studio.over.best")}
                how={t("show.studio.over.best.how")}
                on={result === named}
                onChange={setBest}
              />
            )}
          </div>
        )}
        {channels.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-medium">{t("show.studio.over.raid")}</p>
            <div className="flex flex-wrap gap-2">
              {channels.map((login) => (
                <CopyButton key={login} text={`/raid ${login}`} className="min-w-0 px-3 py-2 text-sm">
                  /raid {login}
                </CopyButton>
              ))}
            </div>
          </div>
        )}
        {kinds.map((kind) => (
          <Switch
            key={kind}
            title={t(`show.studio.over.renew.${kind}`)}
            how={t(`show.studio.over.renew.${kind}.how`)}
            on={renew[kind]}
            onChange={(on) => set({ renew: { ...renew, [kind]: on } })}
          />
        ))}
      </div>
    </Modal>
  );
}
