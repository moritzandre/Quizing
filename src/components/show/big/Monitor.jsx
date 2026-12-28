/* ====================================================================
   THE MONITOR a recap's minigame runs on (for viewers)
   --------------------------------------------------------------------
   The same machine as on the TV (recap/ArcadeRecap.jsx). But it is as wide as
   the stage, its names are large enough for a phone, and it does without the
   lines of an old screen, which a stream would only turn into dirt.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { MessagesSquare } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { playGame } from "../../recap/arcade/machine.js";
import { rankRecap } from "../../recap/recapShared.js";
import Name from "./Name.jsx";

const rem = (px) => `${px / 16}rem`;
/** So much of the stage is its frame, and the line above the game. */
const EDGE = 40;
const TITLE = 64;

/** How large everything gets below the game: [n of them at the most, a name, the room for it, a score]. */
const COLUMNS = {
  wide: [
    [6, 44, 64, 40],
    [99, 36, 60, 32],
  ],
  narrow: [
    [4, 38, 60, 40],
    [6, 32, 56, 32],
    [99, 28, 52, 24],
  ],
};
/** And beside it, by the height of a lane: [at least so high, a name, a score]. In the first ones the score is below the name. */
const LANES = [
  [92, 42, 40],
  [60, 38, 32],
  [44, 32, 32],
  [0, 26, 24],
];

/**
 * @param {object} props See recap/ArcadeRecap.jsx.
 * @param {import("../../recap/arcade/machine.js").Cabinet} props.cabinet
 * @param {string} props.variant which of its games
 * @param {Array<{id: string, name: string, streamer?: ?string, color?: string, emoji?: string, from: number, to: number}>}
 *   props.entities `streamer` = it is a chat, and whose
 * @param {number} props.round
 * @param {?string} props.caption what there is to say about it
 * @param {() => number} props.clock how far the game is, 0…1
 * @param {{w: number, h: number}} props.space pixels on the screen
 */
export default function Monitor({ cabinet, variant, entities, round, caption, clock, space }) {
  const { t } = useI18n();
  const canvas = useRef(null);
  const numbers = useRef([]);
  const game = cabinet.games[variant] ? variant : Object.keys(cabinet.games)[0];
  const { ranked } = rankRecap(entities);
  const cast = JSON.stringify(ranked); // a new list on every render, but only what's in it counts

  useEffect(
    () =>
      playGame(canvas.current, cabinet.games[game], JSON.parse(cast), {
        cabinet,
        clock,
        round,
        onScore(i, score) {
          const el = numbers.current[i];
          if (!el) return;
          el.textContent = score;
          el.animate([{ transform: "scale(1.4)" }, { transform: "none" }], { duration: 280, easing: "ease-out" });
        },
        onSound() {}, // (the host's page makes them)
      }),
    [cabinet, game, cast, clock, round],
  );

  const lanes = cabinet.games[game].layout === "lanes";
  const lane = (space.h - EDGE - TITLE) / ranked.length;
  const [least, name, score] = LANES.find(([from]) => lane >= from);
  const below = COLUMNS[space.w > 1100 ? "wide" : "narrow"].find(([most]) => ranked.length <= most);
  const stacked = least === LANES[0][0];

  /** Whose place this is. (There isn't room for much: next to its face, "Mara's chat" gets by with a sign and "Mara".) */
  const label = ({ name: full, streamer }, most, className) => (
    <Name
      text={streamer ?? full}
      most={most}
      className={className}
      before={
        streamer && <MessagesSquare className="-mt-[0.15em] mr-[0.25em] inline size-[0.95em]" strokeWidth={2.75} />
      }
    />
  );
  const count = (from, i, size) => (
    <span className={`shrink-0 pt-[0.1em] font-pixel leading-[1.1] ${cabinet.ink}`} style={{ fontSize: rem(size) }}>
      <span
        ref={(el) => {
          numbers.current[i] = el;
        }}
        className="inline-block"
      >
        {Math.round(from)}
      </span>
    </span>
  );
  return (
    <div
      className={`qn-panel relative flex min-h-0 flex-1 flex-col rounded-[2rem] border-4 px-4 pb-3.5 text-white ${cabinet.frame}`}
      style={{ "--hud": cabinet.hud }}
    >
      <div key={caption ? "caption" : "title"} className="qn-pop flex shrink-0 flex-col" style={{ height: rem(TITLE) }}>
        {caption ? (
          <Name text={caption} most={44} className="text-center text-amber-300" />
        ) : (
          <p className={`m-auto pt-1 font-pixel text-[2rem] leading-none ${cabinet.ink}`}>{t(`recap.${game}`)}</p>
        )}
      </div>
      <div className={`flex min-h-0 flex-1 ${lanes ? "gap-4" : "flex-col gap-2"}`}>
        {lanes && (
          <div className="grid shrink-0 auto-rows-fr" style={{ width: rem(name * 6 + (stacked ? 40 : score * 4)) }}>
            {ranked.map((one, i) => (
              <div
                key={one.id}
                className={`flex min-h-0 min-w-0 text-right ${stacked ? "flex-col items-end justify-center" : "items-center gap-4"}`}
              >
                {stacked ? (
                  <span className="flex h-13 flex-col self-stretch">{label(one, name)}</span>
                ) : (
                  <span className="flex min-w-0 flex-1 self-stretch">{label(one, name, "w-full")}</span>
                )}
                {count(one.from, i, score)}
              </div>
            ))}
          </div>
        )}
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl">
          <canvas ref={canvas} aria-hidden className="absolute left-0 top-0 max-w-none [image-rendering:pixelated]" />
        </div>
        {!lanes && (
          <div className="grid shrink-0 auto-cols-fr grid-flow-col gap-x-3">
            {ranked.map((one, i) => (
              <div key={one.id} className="flex min-w-0 flex-col items-center text-center">
                <span className="flex flex-col self-stretch" style={{ height: rem(below[2]) }}>
                  {label(one, below[1])}
                </span>
                {count(one.from, i, below[3])}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
