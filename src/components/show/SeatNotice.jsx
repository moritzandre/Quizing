/* ====================================================================
   WHAT A GUEST READS WHILE THEY ARE NOT IN
   --------------------------------------------------------------------
   They wait to be let in, or it can't be done, or they have gone. Always
   one thing to know and at most one thing to do. Who waits has something
   to play with.
   ==================================================================== */

import { DoorOpen, Hand, Loader2, Unlink, WifiOff } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { fmtClock } from "../../lib/model.js";
import LetterTiles from "../LetterTiles.jsx";
import { Button, ON_SCENE, Words, cardCls } from "../ui.jsx";
import KnockButton from "./KnockButton.jsx";
import SeatGlobe from "./SeatGlobe.jsx";
import { useUntil } from "./useUntil.js";

/** Whoever was turned away isn't heard for so long (ms), see lib/stream/door.js. */
const PATIENCE = 60_000;

const ICONS = { link: Unlink, old: Unlink, offline: WifiOff, refused: Hand, out: Hand };
/** Where there is something to do: to come in (again). */
const BACK_IN = { refused: "askAgain", out: "askAgain", left: "comeBack" };

/** Knock again, as soon as the host can hear it. */
function AgainButton({ kind, since, busy, onAsk }) {
  const { t } = useI18n();
  const left = useUntil(kind === "left" ? null : since + PATIENCE);
  return (
    <KnockButton className="mt-5" busy={busy} disabled={left > 0} onClick={onAsk}>
      <DoorOpen size={20} />
      {t(`show.seat.notice.${BACK_IN[kind]}`)}
      {left > 0 && <span className="tabular-nums">({fmtClock(left)})</span>}
    </KnockButton>
  );
}

/**
 * @param {object} props
 * @param {"link"|"connecting"|"back"|"waiting"|"refused"|"out"|"old"|"left"|"offline"} props.kind See `pageOf` in
 *   seatSteps.js.
 * @param {number} [props.since] When that has happened (ms since 1970).
 * @param {boolean} [props.long] It has been like that for a while.
 * @param {boolean} [props.busy] They have just asked to come in.
 * @param {?{color: string, emoji: string, name: string}} [props.look] How they look; null = we don't know.
 * @param {?string} [props.word] Two words that the host sees as well; null = the host hasn't heard us yet.
 * @param {() => void} [props.onAsk] Knock (again).
 * @param {() => void} [props.onChange] They want to introduce themselves anew.
 */
export default function SeatNotice({
  kind,
  since = 0,
  long = false,
  busy = false,
  look = null,
  word = null,
  onAsk,
  onChange,
}) {
  const { t } = useI18n();
  const Icon = ICONS[kind];
  if (kind === "connecting" || (kind === "back" && !long))
    return (
      <p
        className={`qn-arrive flex items-center gap-2.5 text-lg font-semibold ${ON_SCENE}`}
        style={{ "--after": "0.4s" }}
      >
        <Loader2 size={22} className="animate-spin motion-reduce:animate-none" />
        {t("show.seat.notice.moment")}
      </p>
    );
  const says = kind === "waiting" && !word ? "knocking" : kind;
  const text = `show.seat.notice.${says}`;
  return (
    <div className="flex w-full max-w-lg flex-col items-center gap-3">
      {Icon ? (
        <span className="qn-float rounded-full border-4 border-white bg-stone-200 p-4 text-stone-700 shadow-lg dark:border-stone-800 dark:bg-stone-700 dark:text-stone-50">
          <Icon size={44} />
        </span>
      ) : (
        look && <SeatGlobe look={look} stands className="max-h-52" />
      )}
      <div className={`${cardCls} w-full p-5 text-center sm:p-6`}>
        <h2 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">
          <Words key={says} text={t(text)} />
        </h2>
        {says === "waiting" && <LetterTiles letters={word} className="mb-4 mt-5" />}
        <p className="mt-2 text-pretty text-stone-700 dark:text-stone-200">{t(`${text}.why`)}</p>
        {BACK_IN[kind] && <AgainButton kind={kind} since={since} busy={busy} onAsk={onAsk} />}
        {kind === "waiting" && (
          <div className="mt-4 flex items-center justify-center gap-4 border-t border-stone-200 pt-4 text-left dark:border-stone-700">
            {word && (
              <p className="text-pretty text-sm leading-snug text-stone-600 dark:text-stone-300">
                {t(`${text}.other`)}
              </p>
            )}
            <Button variant="outline" className="shrink-0 px-3 py-2 text-sm" onClick={onChange}>
              {t("show.seat.notice.change")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
