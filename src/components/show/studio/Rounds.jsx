/* ====================================================================
   THE ROUNDS of the quiz, which can be left out one by one
   --------------------------------------------------------------------
   An evening may be too short for all of them, or a chat has had enough of
   one kind. That is for this time only, and one of them always stays.
   ==================================================================== */

import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { leaveOut } from "../../../lib/stream/rundown.js";
import { FOCUS, TypeBadge } from "../../ui.jsx";
import { SMALL } from "./looks.js";

/** What kind of round it is, crossed out if it isn't played. */
const Badge = ({ type, gone, children }) => (
  <span className={`relative flex transition-[filter] duration-500 ${gone ? "grayscale" : ""}`}>
    <TypeBadge type={type} />
    {gone && <span aria-hidden className="absolute inset-x-1.5 top-[calc(50%-0.5px)] h-px bg-current" />}
    {children}
  </span>
);

/** @param {object} props the studio, as useStudio makes it */
export default function Rounds({ studio }) {
  const { t } = useI18n();
  const { settings, set, quiz, rundown, game } = studio;
  const { rounds } = rundown;
  // (A game that is running has its rounds already. And what the chat was asked goes where it has come from: AskChat.jsx.)
  const canGo = ({ n, gone }) => !game && n <= quiz.rounds.length && (!gone || gone === "skip");
  const some = rounds.filter(canGo);
  const isLast = some.filter(({ gone }) => !gone).length < 2;
  return (
    <>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {rounds.map((round) => {
          const { id, n, type, gone } = round;
          return canGo(round) ? (
            <button
              key={id}
              type="button"
              aria-pressed={!gone}
              title={t("show.studio.round", { n })}
              disabled={!gone && isLast}
              onClick={() => set({ skip: leaveOut(quiz, settings.skip, id, !gone) })}
              // (it is lower than a finger, but it may be hit a little beside it)
              className={`relative rounded-[5px] transition duration-200 ease-spring before:absolute before:-inset-[3px] enabled:hover:shadow-md enabled:active:scale-90 motion-safe:enabled:hover:-translate-y-0.5 dark:enabled:hover:brightness-125 ${FOCUS}`}
            >
              <Badge type={type} gone={gone} />
            </button>
          ) : (
            <Badge key={id} type={type} gone={gone}>
              {gone && <span className="sr-only">({t("show.studio.clips.out")})</span>}
            </Badge>
          );
        })}
      </div>
      {some.length > 1 && (
        <p className={`mt-2 ${SMALL}`}>{t(isLast ? "show.studio.rounds.last" : "show.studio.rounds.how")}</p>
      )}
    </>
  );
}
