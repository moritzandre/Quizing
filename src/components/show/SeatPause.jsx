/* ====================================================================
   NOTHING IS PLAYED RIGHT NOW — a break, ads, or the show is over
   --------------------------------------------------------------------
   It lies over the whole page, for many guests stream it: their viewers
   shouldn't look at a question for five minutes, either.
   ==================================================================== */

import { Clapperboard, Coffee, MessagesSquare, Settings, Trophy } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { fmtClock } from "../../lib/model.js";
import { useEdition } from "../EditionProvider.jsx";
import { Button, ON_SCENE, Words, cardCls } from "../ui.jsx";
import SeatGlobe from "./SeatGlobe.jsx";
import { counted } from "./counted.js";
import { useMedia } from "./useFront.js";
import { useUntil } from "./useUntil.js";

/** What the host has put up (`cover` in lib/stream/payload.js) → its texts, and a sign. */
const CARDS = { ads: ["ads", Clapperboard], thanks: ["thanks", Trophy], survey: ["survey", MessagesSquare] };

/**
 * @param {object} props
 * @param {"soon"|"break"|"ads"|"thanks"|"survey"} props.card
 * @param {?number} [props.until] When it goes on (ms since 1970, by the host's clock).
 * @param {() => number} [props.hostNow] What that clock says.
 * @param {{name: string, color: ?string, emoji: ?string}} props.look
 * @param {?{place: number, of: number, score: number, leads: number}} [props.result] How we did, at the end; `leads` = 1
 *   if we have won.
 * @param {() => void} [props.onMenu] To their settings: when, if not now?
 */
export default function SeatPause({ card, until = null, hostNow, look, result = null, onMenu }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const low = useMedia("(height < 480px)"); // no room for toys
  const left = useUntil(until, hostNow);
  const [says, Icon] = CARDS[card] ?? ["break", Coffee];
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-4 pb-[8vh] text-center">
      {!low && <SeatGlobe look={look} won={card === "thanks" && !!result?.leads} stands />}
      <div className={`${cardCls} w-full max-w-lg shrink-0 p-5 sm:p-6`}>
        <h1 className="flex items-center justify-center gap-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
          <Icon size={32} className="shrink-0 text-indigo-600 max-sm:hidden dark:text-indigo-300" />
          <span>
            <Words text={t(`show.seat.pause.${says}`)} />
          </span>
        </h1>
        {left > 0 && (
          <p className="mt-4 font-pixel text-4xl tabular-nums leading-none sm:text-5xl">
            <span className="sr-only">{t("show.seat.pause.left")} </span>
            {fmtClock(left)}
          </p>
        )}
        {card === "thanks" && result && (
          <p className="mt-3 text-lg font-semibold">
            {t("show.seat.result", { place: result.place + 1, of: result.of })}{" "}
            <span className="whitespace-nowrap text-stone-600 dark:text-stone-300">
              ({counted(t, "show.seat.points", result.score)})
            </span>
          </p>
        )}
        <p className="mt-3 text-balance text-stone-700 dark:text-stone-200">
          {t(left === 0 ? "show.seat.pause.soon" : `show.seat.pause.${says}.why`)}
        </p>
      </div>
      {card !== "thanks" && (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2">
          {!low && <p className={`text-sm font-medium ${ON_SCENE}`}>{t(`toy.${edition}`)}</p>}
          <Button variant="outline" className="px-3 py-2 text-sm" onClick={onMenu}>
            <Settings size={16} />
            {t("show.seat.menu")}
          </Button>
        </div>
      )}
    </div>
  );
}
