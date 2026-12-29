/* ====================================================================
   A GUEST'S OWN PLACE — always in the same corner of their page
   --------------------------------------------------------------------
   Who they are, how many points they have, how their chat is doing; and
   the switches for the sound, which have to be found without looking for
   them.
   ==================================================================== */

import { MessagesSquare, Settings, Volume2, VolumeX } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import Glide from "../Glide.jsx";
import { AnimatedNumber, Avatar, FOCUS, IconButton, POINTS_FLIGHT, Rank, ScoreGain, cardCls } from "../ui.jsx";
import { counted } from "./counted.js";
import { useMedia } from "./useFront.js";

const TONES = {
  right: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
  wrong: "bg-stone-200 text-stone-700 dark:bg-stone-700 dark:text-stone-100",
};
const ICON = "text-stone-700 hover:text-stone-900 dark:text-stone-100 dark:hover:text-white";

/** How the own chat is doing (`chatIn` in seatSteps.js). `tight` = everything has to be in one line. */
function ChatNews({ news, tight = false }) {
  const { t } = useI18n();
  return (
    <p
      title={t("show.seat.chat")}
      className={`qn-pop flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold ${
        TONES[news.kind] ?? "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-100"
      } ${tight ? "max-w-32 @max-xs:hidden" : ""}`}
    >
      <MessagesSquare size={16} className={`shrink-0 ${tight ? "@max-[22rem]:hidden" : ""}`} />
      <span className="truncate tabular-nums">
        <span className="sr-only">{t("show.seat.chat")} </span>
        {counted(t, `show.seat.chat.${news.kind}`, news.n)}
      </span>
    </p>
  );
}

/** Is there anything to hear, and how loud? */
function Sound({ off, asleep, volume, turnOff, turnTo, slider = false }) {
  const { t } = useI18n();
  if (off || asleep)
    return (
      <button
        onClick={() => turnOff(false)}
        className={`qn-pop inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-300 px-2.5 py-2 text-sm font-bold leading-none text-amber-950 transition active:scale-90 ${FOCUS}`}
      >
        <VolumeX size={18} />
        {t("show.seat.soundOn")}
      </button>
    );
  return (
    <span className="flex shrink-0 items-center gap-1">
      <IconButton label={t("sound.mute")} onClick={() => turnOff(true)} className={ICON}>
        <Volume2 size={22} />
      </IconButton>
      {slider && (
        <input
          type="range"
          min="0"
          max="100"
          aria-label={t("show.seat.volume")}
          title={t("show.seat.volume")}
          className={`h-6 w-20 rounded-full accent-indigo-500 ${FOCUS}`}
          value={Math.round(volume * 100)}
          onChange={(e) => turnTo(+e.target.value / 100)}
          onPointerUp={(e) => e.currentTarget.blur()} // (the arrow keys belong to the answers)
        />
      )}
    </span>
  );
}

/**
 * @param {object} props
 * @param {{name: string, color: ?string, emoji: ?string}} props.look
 * @param {?ReturnType<typeof import("./seatSteps.js").mineIn>} props.mine Our row in the standings; null = none (yet).
 * @param {?string} props.row The points fly to whatever carries this id.
 * @param {boolean} props.scored There are points to be had by now.
 * @param {?object} props.chat How our own chat is doing.
 * @param {{off: boolean, asleep: boolean, volume: number, turnOff: (yes: boolean) => void, turnTo: (volume: number) =>
 *   void}} props.sound `asleep` = the browser keeps this page quiet until somebody presses something, `volume` = of all
 *   that this page plays
 * @param {import("react").ReactNode} [props.sign] On the avatar: how our camera is doing (CameraSign.jsx).
 * @param {() => void} props.onMenu
 * @param {boolean} [props.away] There is something in front of it.
 */
export default function SeatTile({ look, mine, row, scored, chat, sound, sign = null, onMenu, away = false }) {
  const { t } = useI18n();
  // (where there is little room for it, all of it is in one line: seat.css)
  const flat = useMedia("(height < 480px), (width < 640px), (width < 896px) and (max-aspect-ratio: 6/5)");
  const score = scored ? (mine?.score ?? null) : null;
  const landing = { animationDelay: `${POINTS_FLIGHT}ms` }; // (when the stars are there)
  return (
    <header data-part="me" inert={away} className={`${cardCls} @container relative flex flex-col gap-1 px-3 py-2`}>
      <div className="flex items-center gap-2 sm:gap-2.5">
        <span data-entity={row} className="relative inline-flex shrink-0 rounded-full">
          <span key={score} className={`inline-flex ${score ? "qn-hop" : ""}`} style={landing}>
            <Avatar {...look} size={44} />
          </span>
          {sign}
        </span>
        <div className="min-w-20 flex-1">
          <p className="truncate font-bold leading-tight">{look.name}</p>
          {score === null ? (
            <p className="truncate text-sm text-stone-600 dark:text-stone-300">{t("show.seat.youreIn")}</p>
          ) : (
            <p className="mt-0.5 flex items-center gap-1.5">
              <Rank i={mine.place} plain={!mine.above && !mine.leads} className="size-6 text-[9px]" />
              <AnimatedNumber value={score} pop delay={POINTS_FLIGHT} className="font-pixel text-lg leading-none" />
            </p>
          )}
        </div>
        {score !== null && <ScoreGain value={score} delay={POINTS_FLIGHT} className="left-28 top-5 text-2xl" />}
        {flat && chat && <ChatNews key={chat.kind} news={chat} tight />}
        {flat && <Sound {...sound} />}
        <IconButton label={t("show.seat.menu")} onClick={onMenu} className={`-mr-1.5 ${flat ? "-ml-1.5" : ""} ${ICON}`}>
          <Settings size={22} />
        </IconButton>
      </div>
      {!flat && (
        <div className="flex h-9 items-center gap-2">
          <Glide className="flex min-w-0 flex-1">{chat && <ChatNews key={chat.kind} news={chat} />}</Glide>
          <Sound {...sound} slider />
        </div>
      )}
    </header>
  );
}
