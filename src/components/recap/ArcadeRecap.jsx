/* ====================================================================
   ARCADE RECAP — the monitor the minigames run on
   --------------------------------------------------------------------
   Its frame, the title and everybody's name and score. The game itself is
   painted on a canvas that fills the rest (arcade/machine.js) and also keeps
   the scores counting, past React. The names stand in front of the lanes of a
   race and below the columns of the other games. Which games there are, and
   the colours, come from the edition's cabinet, which may also bring a
   housing of its own instead of the monitor.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { playSound } from "../../lib/sound.js";
import { playGame } from "./arcade/machine.js";
import GameTitle from "./GameTitle.jsx";
import { rankRecap } from "./recapShared.js";

/** How big the machine is, whatever it looks like: the games have the same room in every edition. */
const SIZE =
  "relative mx-auto flex max-h-[min(60rem,130vw)] min-h-80 w-full max-w-[135dvh] flex-1 flex-col gap-1.5 p-2.5 sm:p-3.5 sm:pt-2";

/** The usual housing: an old screen in a frame. */
function Monitor({ cabinet, className, lanes, title, names, children }) {
  return (
    <div
      className={`qn-panel rounded-2xl border-2 text-stone-100 shadow-2xl ${className} ${cabinet.frame}`}
      style={{ "--hud": cabinet.hud }}
    >
      {title}
      <div className={`flex min-h-0 flex-1 ${lanes ? "gap-2 sm:gap-3" : "flex-col gap-1.5"}`}>
        {lanes && names}
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-lg">
          {children}
          {/* the lines of an old screen */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,rgb(0_0_0/0.16)_0_1px,transparent_1px_3px)] shadow-[inset_0_0_3rem_rgb(0_0_0/0.45)]"
          />
        </div>
        {!lanes && names}
      </div>
    </div>
  );
}

/**
 * @param {object} props See RecapShow.jsx.
 * @param {import("./arcade/machine.js").Cabinet} props.cabinet
 * @param {string} props.variant Which of its games.
 * @param {Array<{id: string, name: string, color?: string, emoji?: string, from: number, to: number}>} props.entities
 * @param {boolean} [props.present]
 * @param {number} [props.round]
 * @param {string|null} [props.caption]
 * @param {() => number} props.clock How far the game is, 0…1.
 */
export default function ArcadeRecap({ cabinet, variant, entities, present = false, round = 0, caption = null, clock }) {
  const { t } = useI18n();
  const canvas = useRef(null);
  const numbers = useRef([]);
  const name = cabinet.games[variant] ? variant : Object.keys(cabinet.games)[0];
  const { ranked } = rankRecap(entities);
  const cast = JSON.stringify(ranked); // a new list on every render, but only what's in it counts

  useEffect(() => {
    let last = 0;
    return playGame(canvas.current, cabinet.games[name], JSON.parse(cast), {
      cabinet,
      clock,
      round,
      onScore(i, score) {
        const el = numbers.current[i];
        if (!el) return;
        el.textContent = score;
        el.animate([{ transform: "scale(1.5)" }, { transform: "none" }], { duration: 280, easing: "ease-out" });
      },
      onSound(kind) {
        const now = performance.now();
        if (present || now - last < 70) return; // only the host makes sounds, and not all at once
        last = now;
        playSound(kind);
      },
    });
  }, [cabinet, name, cast, clock, present, round]);

  const { Case = Monitor } = cabinet;
  const lanes = cabinet.games[name].layout === "lanes";
  const crowded = ranked.length > 6;
  const names = (
    <div
      className={`grid shrink-0 ${
        lanes
          ? `auto-rows-fr ${present ? "w-[clamp(6rem,13vw,16rem)]" : "w-20 sm:w-36"}`
          : "auto-cols-fr grid-flow-col gap-x-1"
      }`}
    >
      {ranked.map((e, i) => (
        <div
          key={e.id}
          className={`flex min-w-0 flex-col justify-center ${lanes ? "text-right" : "items-center text-center"}`}
        >
          <span
            className={`max-w-full truncate font-semibold leading-tight ${
              present
                ? crowded
                  ? "text-[clamp(0.7rem,2dvh,1.4rem)]"
                  : "text-[clamp(0.8rem,2.6dvh,1.8rem)]"
                : crowded
                  ? "text-[11px] sm:text-xs"
                  : "text-xs sm:text-base"
            }`}
          >
            {e.name}
          </span>
          <span
            className={`font-pixel leading-snug ${cabinet.ink} ${
              present ? "text-[clamp(0.7rem,2.2dvh,1.5rem)]" : crowded ? "text-[10px]" : "text-[11px] sm:text-sm"
            }`}
          >
            <span
              ref={(el) => {
                numbers.current[i] = el;
              }}
              className="inline-block"
            >
              {Math.round(e.from)}
            </span>
          </span>
        </div>
      ))}
    </div>
  );

  const title = (
    <GameTitle
      title={t(`recap.${name}`)}
      caption={caption}
      present={present}
      className={cabinet.ink}
      voice={cabinet.voice}
    />
  );
  const won = ranked.some((e) => e.to > e.from);
  const onSound = present ? null : playSound;
  return (
    <Case {...{ cabinet, lanes, round, clock, won, onSound, title, names }} className={SIZE}>
      <canvas ref={canvas} aria-hidden className="absolute left-0 top-0 max-w-none [image-rendering:pixelated]" />
    </Case>
  );
}
