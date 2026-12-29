/* ====================================================================
   WHO SAID WHAT (for viewers), the best first
   --------------------------------------------------------------------
   A face, a name and what they said. Whoever gets points for it has a gold
   edge, the best one a gold plate. There are as many rows of them as the size
   of the scene allows (`names` in sizes.js). What has to go where that isn't
   enough for all of them is decided in plates.js.
   ==================================================================== */

import { useLayoutEffect, useRef, useState } from "react";
import { MessagesSquare } from "lucide-react";
import { Avatar } from "../../ui.jsx";
import { seat, turnsOf } from "./plates.js";

const ROWS = "flex flex-wrap justify-center gap-x-3 gap-y-2.5";
const PLATE = "flex h-[4.25rem] items-center rounded-full border-4";
const PLAIN = "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900";
/** So many letters fit on a plate. If "Mara's chat" is too long for that, all chats get by with a sign and "Mara". */
const LONG = 13;

/**
 * @typedef {ReturnType<typeof import("../onStage.js").voicesOf>[number] & {streamer: ?string}} Voice `streamer` = it is a
 *   chat, and whose
 */

/** Looks for what there is room for, whenever they are drawn or their place gets another size. */
function useSeats(turns) {
  const ref = useRef(null);
  const [seats, setSeats] = useState({ shown: Infinity, named: Infinity, size: 1 });
  useLayoutEffect(() => {
    const box = ref.current;
    const look = () => {
      if (!box.offsetWidth) return;
      box.dataset.whole = ""; // (for a moment, all of it is there and can be measured: big.css)
      const list = box.firstElementChild;
      const plates = [...list.children].map((el) => el.offsetWidth + 1); // (rounded, so better one more than one less)
      const names = turns.map((_, i) => list.children[i].querySelector("[data-name]").offsetWidth);
      const next = seat(
        turns,
        { plates: names.map((name, i) => plates[i] - name), names, more: plates.at(-1) },
        {
          wide: box.clientWidth,
          rows: +getComputedStyle(box).getPropertyValue("--names"),
          gap: parseFloat(getComputedStyle(list).columnGap),
        },
      );
      delete box.dataset.whole;
      setSeats((was) => (Object.keys(next).every((key) => next[key] === was[key]) ? was : next));
    };
    look();
    const resized = new ResizeObserver(look);
    resized.observe(box);
    return () => resized.disconnect();
  });
  return [ref, seats];
}

/**
 * @param {object} props
 * @param {Voice[]} props.voices
 * @param {(voice: object) => import("react").ReactNode} props.says what stands behind the name
 * @param {string} [props.after] when the first one comes
 * @param {string} [props.className]
 */
export default function Plates({ voices, says, after = "0.9s", className = "" }) {
  const turns = turnsOf(voices);
  const [ref, { shown, named, size }] = useSeats(turns);
  const brief = voices.some((one) => one.streamer && one.name.length > LONG);
  const missing = Math.max(0, voices.length - shown);
  return (
    <div ref={ref} className={`qn-names ${className}`}>
      <div data-loose className={`qn-stagger ${ROWS}`} style={{ "--after": after }}>
        {voices.map((one, i) => {
          const word = says(one);
          const good = one.pts > 0;
          const known = turns[i] < named;
          return (
            <div key={one.id} className={`min-w-0 ${turns[i] < shown ? "" : "qn-no-room"}`}>
              <div
                className={`${PLATE} pl-1 ${known || word != null ? "pr-6" : "pr-1"} ${
                  good && one.place === 0
                    ? "border-amber-400 bg-amber-100 dark:bg-amber-950"
                    : good
                      ? "border-amber-400 bg-white dark:bg-stone-900"
                      : PLAIN
                }`}
              >
                <Avatar {...one} size="3.25rem" />
                <span
                  data-name
                  className={`max-w-[7.3em] truncate pl-[0.3em] pt-[0.1em] leading-[1.25] ${known ? "" : "qn-no-room"} ${word == null ? "" : "text-stone-600 dark:text-stone-300"}`}
                  style={{ fontSize: `${2.5 * size}rem` }}
                >
                  {brief && one.streamer ? (
                    <>
                      <MessagesSquare className="-mt-[0.15em] mr-[0.25em] inline size-[0.95em]" strokeWidth={2.75} />
                      {one.streamer}
                    </>
                  ) : (
                    one.name
                  )}
                </span>
                {word != null && (
                  <span className="whitespace-nowrap pl-3 pt-[0.1em] text-[2.5rem] leading-none tabular-nums">
                    {word}
                  </span>
                )}
              </div>
            </div>
          );
        })}
        <div className={missing ? "" : "qn-no-room"}>
          <div className={`${PLATE} ${PLAIN} w-28 justify-center pt-1 text-[2.5rem] leading-none`}>
            {missing > 0 && `+${missing}`}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Room for as many, as long as nobody may see them. @param {{n: number}} props */
export function PlatesToCome({ n }) {
  return (
    <div className="qn-names qn-spare">
      <div data-loose className={ROWS}>
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className="h-[4.25rem] w-[20.5rem]" />
        ))}
      </div>
    </div>
  );
}
