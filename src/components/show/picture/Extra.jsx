/* ====================================================================
   BELOW THE ONLY CAMERA
   --------------------------------------------------------------------
   Where a streamer plays against their own chat and has a camera in the
   picture, the chat gets a card of the same width: it is the other half of
   the match. What is left of the place belongs to the best viewers.
   ==================================================================== */

import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { AnimatedNumber } from "../../ui.jsx";
import ChatFace from "./ChatFace.jsx";
import { Score } from "./PartyTile.jsx";
import Ring from "./Ring.jsx";
import { CARD_FACE, cardHeight } from "./tiles.js";
import { useLeaving } from "./useLeaving.js";

/** How high a row of the list is, and what stands above it. */
const ROW = 42;
const HEAD = 62;

/** The best viewers. Whoever overtakes somebody slides past them. */
function Best({ viewers }) {
  const rows = useLeaving(
    viewers.map((one, i) => ({ key: one.name, ...one, i })),
    300,
  );
  return (
    <ol className="relative mt-1">
      {rows.map(({ key, place, name, points, i, leaving }) => (
        <li
          key={key}
          className="absolute inset-x-0 top-0 transition-[translate] duration-700 ease-glide"
          style={{ height: ROW, translate: `0 ${i * ROW}px` }}
        >
          <span className={`flex items-baseline gap-3 text-[34px] ${leaving ? "qn-leave" : "qn-arrive"}`}>
            <span className="w-7 shrink-0 text-right text-amber-600 dark:text-amber-300">{place}</span>
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <AnimatedNumber value={points} className="tabular-nums" />
          </span>
        </li>
      ))}
    </ol>
  );
}

const panel = "qn-panel relative rounded-2xl border border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900";
const ink = "text-stone-900 dark:text-stone-50";

/**
 * @param {object} props
 * @param {import("../../../lib/stream/layouts.js").Box} props.box
 * @param {?object} props.chat from `tilesOf`; null = it has no score of its own
 * @param {Array<{place: number, name: string, points: number}>} props.viewers the best ones, if they may be named
 * @param {boolean} props.out
 */
export default function Extra({ box, chat, viewers, out }) {
  const { t } = useI18n();
  const high = chat ? cardHeight(box, viewers.length > 0) : 0;
  const rows = Math.floor((box.h - high - HEAD - (high ? 12 : 0)) / ROW);
  return (
    <div
      data-out={out}
      className="qn-air-piece absolute flex flex-col gap-3"
      style={{ left: box.x, top: box.y, width: box.w, height: box.h, "--i": 1 }}
    >
      {chat && (
        <div
          className={`${panel} flex items-center gap-5 px-5 transition-[filter] duration-500 ${chat.waits ? "brightness-90 saturate-[0.25]" : ""}`}
          style={{ height: high, "--who": chat.color }}
        >
          <Ring on={chat.buzzes} />
          <ChatFace
            color={chat.color}
            size={CARD_FACE}
            look={chat.waits ? "sad" : chat.buzzes ? "happy" : "calm"}
            className={chat.buzzes ? "qn-hop" : ""}
          />
          <span className={`line-clamp-2 min-w-0 flex-1 text-[44px] leading-[1.05] text-balance wrap-anywhere ${ink}`}>
            {chat.name}
          </span>
          <Score who={chat} size={84} gain="above" />
          <span className="absolute inset-x-3 bottom-0 h-1.5 rounded-t-full bg-(--who)" />
        </div>
      )}
      {viewers.length > 0 && rows > 0 && (
        <div className={`${panel} min-h-0 flex-1 px-5 pt-3 ${ink}`}>
          <p className="text-[32px] text-stone-500 dark:text-stone-300">{t("show.picture.best")}</p>
          <Best viewers={viewers.slice(0, rows)} />
        </div>
      )}
    </div>
  );
}
