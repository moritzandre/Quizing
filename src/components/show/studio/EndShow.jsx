/* ====================================================================
   THE END OF A SHOW
   --------------------------------------------------------------------
   Everything about the viewers is deleted then, so this is the last moment
   to look up who was best. The names are only in what is copied if the host
   asks for them.

   The guests' link has been sent around, and somebody's browser may still
   know it. So next time there is a new one, unless the host wants to keep
   it. The mods' may be in the host's own OBS, so that one stays.
   ==================================================================== */

import { useState } from "react";
import { Power } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { resultText } from "../../../lib/stream/farewell.js";
import Modal from "../../Modal.jsx";
import { Button } from "../../ui.jsx";
import { CopyButton, Switch } from "./pieces.jsx";

/**
 * @param {object} props
 * @param {object} props.studio as useStudio makes it
 * @param {() => void} props.onClose
 * @param {() => void} props.onEnd
 */
export default function EndShow({ studio, onClose, onEnd }) {
  const { t } = useI18n();
  const { snapshot, room, guests } = studio;
  const [best, setBest] = useState(false);
  const [renew, setRenew] = useState({ guest: true, helper: false });
  const kinds = Object.keys(renew).filter((kind) => guests.some(({ role }) => role === kind));
  // (of a rehearsal there is nothing to tell)
  const last = snapshot.rehearsal ? null : (studio.game ?? studio.last);
  const viewers = snapshot.rehearsal ? [] : snapshot.names.mine;
  const words = { best: t("show.studio.over.bestTitle") };
  const table = resultText(last, [], words) !== "";
  const someone = resultText(null, viewers, words) !== "";
  const result = resultText(last, best ? viewers : [], words);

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
      <div className="flex flex-col gap-4">
        <p className="text-sm leading-snug">{t("show.studio.over.how")}</p>
        {(table || someone) && (
          <div className="flex flex-col gap-3 rounded-xl bg-stone-100/80 p-3.5 dark:bg-stone-800/60">
            <p className="text-sm font-semibold">{t("show.studio.over.result")}</p>
            {result && (
              <p className="max-h-40 overflow-y-auto whitespace-pre-line text-sm leading-snug tabular-nums short:max-h-28">
                {result}
              </p>
            )}
            {someone && (
              <Switch
                title={t(table ? "show.studio.over.best" : "show.studio.over.bestTitle")}
                how={t("show.studio.over.best.how")}
                on={best}
                onChange={setBest}
              />
            )}
            <CopyButton text={result} disabled={!result} className="w-fit px-3.5 py-2.5 text-sm">
              {t("show.studio.over.copy")}
            </CopyButton>
          </div>
        )}
        {kinds.map((kind) => (
          <Switch
            key={kind}
            title={t(`show.studio.over.renew.${kind}`)}
            how={t(`show.studio.over.renew.${kind}.how`)}
            on={renew[kind]}
            onChange={(on) => setRenew((now) => ({ ...now, [kind]: on }))}
          />
        ))}
      </div>
    </Modal>
  );
}
