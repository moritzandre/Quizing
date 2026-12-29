/* ====================================================================
   THE PANEL: a raid
   --------------------------------------------------------------------
   Another streamer has sent all their viewers over. For two minutes, that
   stands with the chat they have come into: who it is, what they can do in
   the question that is open, and a button that says hello to them in the
   picture. It is only ever pressed by somebody who has read the name: there
   are raids that want nothing more than to see it there.
   ==================================================================== */

import { Check, Hand, UsersRound } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { writeNumber } from "../../../lib/guess.js";
import { Button } from "../../ui.jsx";
import { BOXES, KEY, SMALL } from "./looks.js";
import { Fold } from "./pieces.jsx";

/** What becomes of the button, once it has been pressed. */
const DONE = ["now", "done"];

/**
 * @param {object} props
 * @param {object} props.chat of `host.show`; `raid` = who has come into it, null = nobody
 * @param {boolean} props.asked is there a question?
 * @param {(action: string, args: object) => void} props.act
 */
export default function Raid({ chat: { id, raid }, asked, act }) {
  const { t, lang } = useI18n();
  return (
    <Fold open={!!raid} className="pb-2 pt-1">
      {raid && (
        <div role="status" className={`qn-arrive ${BOXES.note}`}>
          <p className="flex gap-2">
            <UsersRound size={16} className="mt-px shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span className="min-w-0 wrap-anywhere">
              <b className="font-semibold">
                {t(raid.many === 1 ? "show.panel.raid.one" : "show.panel.raid", {
                  name: raid.name,
                  n: writeNumber(raid.many, lang),
                })}
              </b>{" "}
              {asked && raid.counts && t(`show.panel.raid.${raid.counts}`)}
            </span>
          </p>
          {raid.greeting === "no" && <p className={`mt-1 ${SMALL}`}>{t("show.panel.raid.no")}</p>}
          {raid.greeting && raid.greeting !== "no" && (
            <Button
              type="button"
              variant="outline"
              className={`mt-2 w-full ${KEY}`}
              disabled={DONE.includes(raid.greeting)}
              onClick={() => act("greet", { id })}
            >
              {DONE.includes(raid.greeting) ? <Check size={15} /> : <Hand size={15} />}
              {raid.greeting !== "may"
                ? t(`show.panel.raid.${raid.greeting}`)
                : t(raid.whose ? "show.panel.raid.greet.of" : "show.panel.raid.greet", { whose: raid.whose })}
            </Button>
          )}
        </div>
      )}
    </Fold>
  );
}
