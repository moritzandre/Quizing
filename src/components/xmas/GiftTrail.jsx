/* ====================================================================
   GIFT TRAIL — the quiz as a row of little presents
   --------------------------------------------------------------------
   One per round under the round intro, each in the paper its big present
   wears. Something looks out of those that have been opened, the one whose
   turn it is can't wait, and the rest are still shut.
   ==================================================================== */

import { clamp } from "../scene/pixelTools.js";
import { useWindowSize } from "../useWindowSize.js";
import { LEDGE, LITTLE, ledge, littleGift } from "./giftArt.js";

const CELL = LITTLE.w + 3; // art pixels per present
const EDGES = 14; // how much longer the cloud is than its row

/**
 * @param {object} props
 * @param {number} props.current Index of the round being opened (0-based).
 * @param {number} props.total Number of rounds.
 * @param {boolean} [props.present] Larger, for the TV.
 */
export default function GiftTrail({ current, total, present = false }) {
  const { w, h } = useWindowSize();
  if (total < 2) return null;
  const room = Math.min(w, present ? 1600 : 768) - 48;
  const fit = (size) => Math.max(3, Math.floor((room / size - EDGES) / CELL));
  let zoom = clamp(Math.round(h / (present ? 270 : 330)), 2, 6);
  // a long quiz comes in smaller presents; only on a phone there is height for a second row
  if (total > fit(zoom) * (w < 640 ? 2 : 1)) zoom = Math.max(2, zoom - 1);
  const perRow = Math.ceil(total / Math.ceil(total / fit(zoom))); // rows of the same length
  const rows = Array.from({ length: Math.ceil(total / perRow) }, (_, r) =>
    Array.from({ length: Math.min(perRow, total - r * perRow) }, (_, i) => r * perRow + i),
  );
  return (
    <div aria-hidden className="flex flex-col items-center gap-2">
      {rows.map((row) => {
        const long = row.length * CELL + EDGES;
        const { day, night } = ledge(long);
        return (
          <div
            key={row[0]}
            className="flex justify-center bg-(image:--day) bg-bottom bg-no-repeat [image-rendering:pixelated] dark:bg-(image:--night)"
            style={{
              "--day": `url(${day})`,
              "--night": `url(${night})`,
              width: long * zoom,
              backgroundSize: `${long * zoom}px ${LEDGE * zoom}px`,
              paddingBottom: (LEDGE - 6) * zoom,
            }}
          >
            {row.map((i) => (
              <span
                key={i}
                className="qn-pop flex justify-center"
                style={{ width: CELL * zoom, transformOrigin: "50% 100%", animationDelay: `${1.5 + i * 0.07}s` }}
              >
                <img
                  src={littleGift(i + 1, i < current)}
                  alt=""
                  draggable={false}
                  className={`max-w-none select-none [image-rendering:pixelated] ${i === current ? "qn-eager" : ""}`}
                  style={{ width: LITTLE.w * zoom, height: LITTLE.h * zoom }}
                />
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}
