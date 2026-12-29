/* ====================================================================
   WHAT THE STUDIO SAYS FIRST
   --------------------------------------------------------------------
   Above all cards, and only when there is something: the room is open in
   another tab or can't be opened, the browser remembers nothing, everything
   has just been forgotten, this is a rehearsal, a show is running. Each
   comes with what can be done about it.
   ==================================================================== */

import { useEffect, useState } from "react";
import { Check, FlaskConical, Play, RefreshCw, RotateCcw } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { Button } from "../../ui.jsx";
import { goTo } from "./looks.js";
import { Fold, TwoTaps } from "./pieces.jsx";

const LOOKS = {
  bad: "border-red-300 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-950/90 dark:text-red-100",
  busy: "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-100",
  good: "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-500/40 dark:bg-emerald-950/90 dark:text-emerald-100",
};

/** One of these things. It opens and closes, so nothing below it jumps. */
const Banner = ({ open, mood, icon: Icon, actions, children }) => (
  <Fold open={open} className="pb-4">
    <div
      role="status"
      className={`flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-2xl border px-4 py-3 text-sm font-medium leading-snug shadow-sm ${LOOKS[mood]}`}
    >
      {Icon && <Icon size={20} className="shrink-0" />}
      <p className="min-w-60 flex-1">{children}</p>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  </Fold>
);

/**
 * @param {object} props
 * @param {object} props.studio as useStudio makes it
 * @param {boolean} props.fresh everything has just been forgotten
 * @param {() => void} props.onPlay start with the made-up viewers
 * @param {() => void} props.onAnew start again, although a show is running
 * @param {() => void} props.onResume
 */
export default function OnTop({ studio, fresh, onPlay, onAnew, onResume }) {
  const { t } = useI18n();
  const { door, elsewhere, offline, forgetful, room, show, snapshot, game } = studio;
  const { rehearsal } = snapshot;
  const where = game && { n: game.ri + 1, total: game.quiz.rounds.length };
  const small = "px-4 py-2 text-sm";
  const problem = elsewhere || door === "failed" ? door : offline ? "offline" : null;

  // Only a try can tell whether the other tab is closed by now. If it isn't, these words shake their head.
  const [tried, setTried] = useState(0);
  const tryAgain = async () => {
    await room.openShow();
    setTried((n) => n + 1);
  };
  useEffect(() => {
    if (tried && problem) goTo("top", { shake: true });
  }, [tried]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div id="studio-top" className="scroll-mt-4">
      <Banner
        open={!!problem}
        mood="bad"
        actions={
          problem !== "offline" && (
            <Button type="button" variant="outline" className={small} onClick={tryAgain}>
              <RefreshCw size={16} /> {t(`show.studio.top.${elsewhere ? "here" : "again"}`)}
            </Button>
          )
        }
      >
        {problem && t(`show.studio.top.${problem}`)}
      </Banner>

      <Banner open={forgetful && !elsewhere} mood="busy">
        {t("show.studio.top.forgetful")}
      </Banner>

      <Banner open={fresh && !elsewhere} mood="good" icon={Check}>
        {t("show.studio.top.fresh")}
      </Banner>

      <Banner
        open={rehearsal && !elsewhere}
        mood="busy"
        icon={FlaskConical}
        actions={
          <>
            {game ? (
              <Button type="button" className={small} onClick={onResume}>
                <Play size={16} /> {t("show.studio.top.backRehearsal")}
              </Button>
            ) : (
              <Button type="button" className={small} onClick={onPlay}>
                <Play size={16} /> {t("show.studio.top.play")}
              </Button>
            )}
            <Button type="button" variant="outline" className={small} onClick={() => show.rehearse(false)}>
              {t("show.studio.top.stop")}
            </Button>
          </>
        }
      >
        {t("show.studio.top.rehearsal")} {game && t("show.studio.top.rehearsalAt", where)}
      </Banner>

      <Banner
        open={!!game && !rehearsal && !elsewhere}
        mood="good"
        icon={Play}
        actions={
          <>
            <Button type="button" className={small} onClick={onResume}>
              {t("show.studio.top.back")}
            </Button>
            <TwoTaps icon={RotateCcw} className={small} asks={t("show.studio.top.anew.sure")} onConfirm={onAnew}>
              {t("show.studio.top.anew")}
            </TwoTaps>
          </>
        }
      >
        {game && t("show.studio.top.running", where)} {room.cover?.card === "break" && t("show.studio.top.break")}{" "}
        {t("show.studio.top.later")}
      </Banner>
    </div>
  );
}
