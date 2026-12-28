/* ====================================================================
   THE BAND ALONG THE TOP
   --------------------------------------------------------------------
   Which quiz this is and how far it has come. Only for decoration: players of
   clips and streams lay their own titles here. The map of the rounds is the
   edition's; while a round is being opened the stage has a large one, so this
   one waits until it is over.
   ==================================================================== */

import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { RoundTrail } from "../../kit.jsx";
import { useSize } from "./useSize.js";

const GAP = 24;
/** How wide the map of the rounds gets, and what it needs to be worth it. */
const MOST = 620;
const LEAST = 260;

/** Something that brings its own size, as large as it gets in this place. (On the stage it may lap over its box: not here.) */
function Shrunk({ width, height, children }) {
  const [inside, { w, h }] = useSize();
  const scale = w && h ? Math.min(1, width / w, height / h) : 0;
  return (
    <span className="relative block shrink-0" style={{ width: w * scale, height: h * scale }}>
      <span
        ref={inside}
        className="absolute left-0 top-0 block w-max origin-top-left *:m-0!"
        style={{ transform: `scale(${scale})`, visibility: scale ? undefined : "hidden" }}
      >
        {children}
      </span>
    </span>
  );
}

const plate =
  "rounded-2xl bg-white/90 px-5 pt-1.5 text-stone-800 dark:bg-stone-950/85 dark:text-stone-100 border border-stone-200 dark:border-stone-700";

/**
 * Where the map lies: in the middle of the picture, or in the middle of what a long title leaves.
 * @returns {{x: number, room: number}} its middle, and how wide it may be; 0 = there is no room for it
 */
function placeForMap(width, left, right, free) {
  const middle = width / 2;
  const beside = 2 * (Math.min(middle - left, width - free - right - middle) - GAP);
  if (beside >= LEAST) return { x: middle, room: Math.min(MOST, beside) };
  const between = width - free - left - right - 2 * GAP;
  return { x: left + GAP + between / 2, room: between >= LEAST ? Math.min(MOST, between) : 0 };
}

/**
 * @param {object} props
 * @param {object} props.present
 * @param {string} props.title
 * @param {import("../../../lib/stream/layouts.js").Box} props.box
 * @param {number} props.free room on the right that somebody else needs
 * @param {boolean} props.out
 */
export default function TopBand({ present, title, box, free, out }) {
  const { t } = useI18n();
  const { ri, total, stage } = present;
  const [name, { w: left }] = useSize();
  const [round, { w: right }] = useSize();
  const map = placeForMap(box.w, left, right, free);
  const over = stage === "end";
  return (
    <div
      data-out={out}
      className="qn-air-piece absolute flex items-center justify-between"
      style={{ left: box.x, top: box.y, width: box.w, height: box.h, paddingRight: free, "--from": "-130px" }}
    >
      <p
        ref={name}
        className={`min-w-0 truncate text-[38px] leading-[1.3] ${plate}`}
        style={{ maxWidth: box.w - free - right - GAP }}
      >
        {title}
      </p>
      <div
        data-out={over || stage === "intro"}
        className="qn-air-piece absolute inset-y-0 flex w-0 items-center justify-center"
        style={{ left: map.x, "--from": "-130px" }}
      >
        {map.room > 0 && (
          <Shrunk width={map.room} height={box.h}>
            <RoundTrail current={ri} total={total} present />
          </Shrunk>
        )}
      </div>
      {/* (as wide as it will be in the last round, or the map would have to move for it) */}
      <p
        ref={round}
        data-out={over}
        className={`qn-air-piece grid shrink-0 justify-items-center text-[34px] leading-[1.45] tabular-nums *:[grid-area:1/1] ${plate}`}
        style={{ "--from": "-130px" }}
      >
        <span className="invisible">{t("play.roundProgress", { n: total, total })}</span>
        <span>{t("play.roundProgress", { n: ri + 1, total })}</span>
      </p>
    </div>
  );
}
