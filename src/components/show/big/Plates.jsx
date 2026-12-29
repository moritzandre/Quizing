/* ====================================================================
   WHO SAID WHAT (for viewers), the best first
   --------------------------------------------------------------------
   A face, a name and what they said. Whoever gets points for it has a gold
   edge, the best one a gold plate. There are as many rows of them as the size
   of the scene allows (`names` in sizes.js), and whoever would stand below
   that isn't among the best.
   ==================================================================== */

import { MessagesSquare } from "lucide-react";
import { Avatar } from "../../ui.jsx";

const ROWS = "flex flex-wrap justify-center gap-x-3 gap-y-2.5";
/** So many letters fit on a plate. If "Mara's chat" is too long for that, all chats get by with a sign and "Mara". */
const LONG = 13;

/**
 * @typedef {ReturnType<typeof import("../onStage.js").voicesOf>[number] & {streamer: ?string}} Voice `streamer` = it is a
 *   chat, and whose
 */

/**
 * @param {object} props
 * @param {Voice[]} props.voices
 * @param {(voice: object) => import("react").ReactNode} props.says what stands behind the name
 * @param {boolean} [props.faces] only their faces: their names are to be seen elsewhere, or there is no room
 * @param {string} [props.after] when the first one comes
 * @param {string} [props.className]
 */
export default function Plates({ voices, says, faces = false, after = "0.9s", className = "" }) {
  const brief = voices.some((one) => one.streamer && one.name.length > LONG);
  return (
    <div className={`qn-names ${className}`}>
      <div data-loose className={`qn-stagger ${ROWS}`} style={{ "--after": after }}>
        {voices.map((one) => {
          const word = says(one);
          const good = one.pts > 0;
          return (
            <div key={one.id} className="min-w-0">
              <div
                className={`flex h-[4.25rem] items-center gap-3 rounded-full border-4 pl-1 pr-6 ${
                  good && one.place === 0
                    ? "border-amber-400 bg-amber-100 dark:bg-amber-950"
                    : `bg-white dark:bg-stone-900 ${good ? "border-amber-400" : "border-stone-200 dark:border-stone-700"}`
                }`}
              >
                <Avatar {...one} size="3.25rem" />
                {!faces && (
                  <span
                    className={`max-w-[7em] truncate pt-[0.1em] text-[2.25rem] leading-[1.25] ${word == null ? "" : "text-stone-600 dark:text-stone-300"}`}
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
                )}
                {word != null && (
                  <span className="whitespace-nowrap pt-[0.1em] text-[2.5rem] leading-none tabular-nums">{word}</span>
                )}
              </div>
            </div>
          );
        })}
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
