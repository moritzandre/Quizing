/* ====================================================================
   RECAP SHOW — the programme between two rounds
   --------------------------------------------------------------------
   A title card ("ROUND 2 / 5"), the minigame, and always the standings to
   finish on, with the winner of the round and confetti. Keeps the time for
   all of them: a game asks `clock` how far it is and shows just that.
   Only ever rendered when motion is allowed (see RoundRecap.jsx).
   ==================================================================== */

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Crown } from "lucide-react";
import { Avatar } from "../ui.jsx";
import { Confetti } from "../kit.jsx";
import Swap from "../Swap.jsx";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { emitCue } from "../../lib/cues.js";
import { recapStory } from "../../lib/model.js";
import { playSound } from "../../lib/sound.js";
import { playTime, rankRecap } from "./recapShared.js";
import RecapBoard from "./RecapBoard.jsx";

const TITLE = 1300; // ms
const APPLAUSE = 1200; // the game is over, but still to be seen

/**
 * @param {object} props
 * @param {React.ComponentType} props.Game The minigame: `{variant, entities, present, round, caption, clock}`.
 * @param {string} props.variant
 * @param {Array<{id,name,color?,emoji?,from,to}>} props.entities
 * @param {boolean} [props.present] Larger sizing for the TV.
 * @param {number} [props.round] 1-based round number (0 = unknown).
 * @param {number} [props.total] Total rounds (0 = unknown).
 */
export default function RecapShow({ Game, variant, entities, present = false, round = 0, total = 0 }) {
  const { t } = useI18n();
  const [length] = useState(() => playTime(entities)); // a late change of a score doesn't shift the programme
  const [act, setAct] = useState(0); // 0 = title card, 1 = game, 2 = with commentary, 3 = standings
  const begun = useRef(0);
  useEffect(() => {
    begun.current = performance.now();
    const cuts = [TITLE, TITLE + length * 0.55, TITLE + length + APPLAUSE];
    const timers = cuts.map((ms, i) => setTimeout(() => setAct(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, [length]);
  const clock = useCallback(
    () => (begun.current ? Math.max(0, Math.min(1, (performance.now() - begun.current - TITLE) / length)) : 0),
    [length],
  );

  const over = act === 3;
  useEffect(() => {
    if (over) (present ? emitCue : playSound)("sparkle"); // the host makes the sounds, the TV only the sparks
  }, [over, present]);

  const { topMoverId } = rankRecap(entities);
  const best = entities.find((e) => e.id === topMoverId); // who scored most in this round
  const { mid } = recapStory(entities);
  const title = !round
    ? t("recapShow.results")
    : total
      ? t("recapShow.roundOf", { n: round, total })
      : t("recapShow.round", { n: round });

  // on the TV everything has to fit, the host can scroll
  const fill = `flex flex-1 flex-col ${present ? "min-h-0" : ""}`;
  return (
    <div className={`relative w-full ${fill}`}>
      <Swap id={over ? "standings" : "game"} box={fill} className={`justify-center ${fill}`}>
        {over ? (
          <>
            {best && (
              <p
                className={`qn-pop mx-auto mb-3 flex w-fit max-w-full items-center justify-center gap-[0.7em] rounded-full border border-amber-400/60 bg-amber-50 px-[1.2em] py-[0.5em] font-pixel leading-snug text-amber-800 dark:bg-stone-950/80 dark:text-amber-300 ${
                  present ? "text-[clamp(0.7rem,2dvh,1.3rem)]" : "text-[10px] sm:text-xs"
                }`}
              >
                <Crown className="qn-crown qn-bob size-[1.8em] shrink-0 fill-amber-400 text-amber-500" />
                <Avatar
                  color={best.color}
                  emoji={best.emoji}
                  name={best.name}
                  size={present ? Math.round(window.innerHeight / 30) : 26}
                />
                {t("recapStory.winner", { name: best.name, delta: Math.round(best.to - best.from) })}
              </p>
            )}
            <RecapBoard entities={entities} present={present} />
          </>
        ) : (
          <Suspense fallback={<div className="min-h-72" />}>
            <Game
              variant={variant}
              entities={entities}
              present={present}
              round={round}
              caption={act === 2 && mid ? t(mid.key, mid.vars) : null}
              clock={clock}
            />
          </Suspense>
        )}
      </Swap>
      {over && best && <Confetti count={present ? 140 : 80} />}

      {act < 2 && (
        <div className="pointer-events-none absolute -inset-x-6 inset-y-0 z-10 flex items-center justify-center overflow-x-clip">
          <div
            className={`qn-headline rounded-2xl border-2 border-cyan-300/60 bg-stone-950/85 px-[2.2em] py-[1.4em] text-center font-pixel shadow-[0_0_3rem_rgb(56_189_248/0.4)] farm:shadow-none ${
              act ? "qn-swap-out" : "qn-pop"
            } ${present ? "text-[clamp(1.2rem,4dvh,2.6rem)]" : "text-lg sm:text-2xl"}`}
          >
            <p className="text-white farm:text-stone-900 farm:dark:text-stone-50">{title}</p>
            {round > 0 && (
              <p className="mt-[0.9em] text-[0.6em] text-cyan-300 farm:text-[#a3440f] farm:dark:text-amber-300">
                {t("recapShow.results")}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
