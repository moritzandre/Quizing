/* ====================================================================
   WHAT A GUEST READS WHILE THEY ARE NOT IN
   --------------------------------------------------------------------
   They wait to be let in, or it can't be done, or they have gone. Always
   one thing to know and at most one thing to do, and a small way out for
   whoever has mistyped something. Who waits has something to play with.
   ==================================================================== */

import { AppWindow, Hand, Loader2, Unlink, WifiOff } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import LetterTiles from "../LetterTiles.jsx";
import { Button, ON_SCENE, Words, cardCls } from "../ui.jsx";
import KnockButton from "./KnockButton.jsx";
import SeatGlobe from "./SeatGlobe.jsx";

const ICONS = { link: Unlink, old: Unlink, offline: WifiOff, refused: Hand, out: Hand, taken: AppWindow };
/** Where there is something to do: to come in (again). */
const BACK_IN = { refused: "askAgain", out: "askAgain", left: "comeBack", taken: "goOnHere" };

/**
 * @param {object} props
 * @param {"link"|"connecting"|"back"|"waiting"|"refused"|"out"|"old"|"left"|"offline"|"taken"} props.kind See `pageOf`
 *   in seatSteps.js; "taken" = another tab has our seat.
 * @param {boolean} [props.long] It has been like that for a while.
 * @param {boolean} [props.busy] They have just asked to come in.
 * @param {?number} [props.deaf] See KnockButton.jsx.
 * @param {{name: string, channel: string, color: ?string, emoji: ?string}} props.me What this browser knows of them.
 * @param {?string} [props.word] Two words that the host sees as well; null = the host hasn't heard us yet.
 * @param {() => void} props.onBack They want to come in (again).
 * @param {?() => void} [props.onChange] They want to introduce themselves anew.
 */
export default function SeatNotice({
  kind,
  long = false,
  busy = false,
  deaf = null,
  me,
  word = null,
  onBack,
  onChange = null,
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
  const { name, channel, color, emoji } = me;
  return (
    <div className="flex w-full max-w-lg flex-col items-center gap-3">
      {Icon ? (
        <span className="qn-float rounded-full border-4 border-white bg-stone-200 p-4 text-stone-700 shadow-lg dark:border-stone-800 dark:bg-stone-700 dark:text-stone-50">
          <Icon size={44} />
        </span>
      ) : (
        color && emoji && <SeatGlobe look={{ name, color, emoji }} stands className="max-h-52" />
      )}
      <div className={`${cardCls} w-full p-5 text-center sm:p-6`}>
        <h2 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">
          <Words key={says} text={t(text)} />
        </h2>
        {says === "waiting" && <LetterTiles letters={word} className="mb-4 mt-5" />}
        <p className="mt-2 text-balance text-stone-700 dark:text-stone-200">{t(`${text}.why`)}</p>
        {BACK_IN[kind] && (
          <KnockButton className="mt-5" busy={busy} deaf={deaf} onClick={onBack}>
            {t(`show.seat.notice.${BACK_IN[kind]}`)}
          </KnockButton>
        )}
        {onChange && (
          <div className="mt-4 flex items-center gap-x-4 gap-y-3 border-t border-stone-200 pt-4 text-left max-sm:flex-col max-sm:text-center dark:border-stone-700">
            <p className="min-w-0 flex-1 text-balance text-sm leading-snug text-stone-600 wrap-anywhere dark:text-stone-300">
              {says === "waiting" ? t(`${text}.other`) : [name, channel].filter(Boolean).join(" · ")}
            </p>
            <Button variant="outline" className="shrink-0 px-3 py-2 text-sm" onClick={onChange}>
              {t("show.seat.notice.change")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
