/* ====================================================================
   A ROUND IS OVER (for viewers)
   --------------------------------------------------------------------
   The same programme as on the TV, and as long (recap/RecapShow.jsx): a title
   card, the minigame with a word about it, and the standings to finish on,
   first as they were, then as they are.
   ==================================================================== */

import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { Crown } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { emitCue } from "../../../lib/cues.js";
import { RECAP_VARIANTS, recapStory } from "../../../lib/model.js";
import { Confetti } from "../../kit.jsx";
import { playTime, rankRecap } from "../../recap/recapShared.js";
import Swap from "../../Swap.jsx";
import { streamerOf } from "../onStage.js";
import Monitor from "./Monitor.jsx";
import Ranking from "./Ranking.jsx";
import Sign, { SIGN } from "./Sign.jsx";

/** The monitor with an edition's games. (Should they not come, the title card stays until the standings do.) */
const monitor = (load) =>
  lazy(() =>
    load()
      .then(({ CABINET }) => ({ default: (props) => <Monitor cabinet={CABINET} {...props} /> }))
      .catch(() => ({ default: () => null })),
  );
const MONITORS = {
  classic: monitor(() => import("../../space/games/index.js")),
  xmas: monitor(() => import("../../xmas/games/index.js")),
  farm: monitor(() => import("../../farm/games/index.js")),
};
const ownerOf = (variant) =>
  Object.keys(MONITORS).find((edition) => RECAP_VARIANTS[edition].includes(variant)) ?? "classic";

const TITLE = 1300; // ms
const APPLAUSE = 1200; // the game is over, but still to be seen
const BEFORE = 1200; // the standings as they were
const FILL = "relative flex min-h-0 flex-1 flex-col";

/** How many have more, by the score before (`from`) or after (`to`) the round. */
const placeBy = (entities, key) => (one) => entities.filter((other) => other[key] > one[key]).length;

/**
 * @param {object} props
 * @param {object} props.room
 * @param {{w: number, h: number}} props.space the stage, in pixels on the screen
 * @param {number} [props.smaller] so many times smaller than that is it drawn (LikeViewers.jsx)
 */
export default function Recap({ room, space, smaller = 1 }) {
  const { t } = useI18n();
  const { recapVariant: variant, recapRound: round, recapTotal: total, recapFrom, standings } = room.live;
  const entities = standings.map((one) => ({
    ...one,
    streamer: streamerOf(room, one),
    from: recapFrom?.[one.id] ?? one.score,
    to: one.score,
  }));
  const [length] = useState(() => playTime(entities)); // a late change of a score doesn't shift the programme
  const [act, setAct] = useState(0); // 0 = title card, 1 = game, 2 = with commentary, 3 = the standings before, 4 = and after
  const begun = useRef(0);
  useEffect(() => {
    begun.current = performance.now();
    const over = TITLE + length + APPLAUSE;
    const timers = [TITLE, TITLE + length * 0.55, over, over + BEFORE].map((ms, i) =>
      setTimeout(() => setAct(i + 1), ms),
    );
    return () => timers.forEach(clearTimeout);
  }, [length]);
  const clock = useCallback(
    () => (begun.current ? Math.max(0, Math.min(1, (performance.now() - begun.current - TITLE) / length)) : 0),
    [length],
  );
  const over = act >= 3;
  useEffect(() => {
    if (over) emitCue("sparkle");
  }, [over]);
  if (!entities.length) return null;

  const { topMoverId } = rankRecap(entities);
  const best = entities.find((one) => one.id === topMoverId); // who scored most in this round
  const { mid, winner } = recapStory(entities);
  const before = placeBy(entities, "from");
  const after = placeBy(entities, "to");
  const first = entities.every((one) => one.from === entities[0].from); // nobody had a place yet
  const counted = act === 4;
  const Game = MONITORS[ownerOf(variant)];
  return (
    <div className={FILL}>
      <Swap id={over ? "standings" : "game"} box={FILL} className={FILL}>
        {over ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
            {winner && <Sign icon={Crown} mark="qn-crown" text={t(winner.key, winner.vars)} who={best} />}
            <Ranking
              space={{ w: space.w, h: space.h - (winner ? SIGN : 0) }}
              standings={entities.map(({ from, to, ...one }) => ({
                ...one,
                score: counted ? to : from,
                gain: counted ? Math.round(to - from) : 0,
                climbed: counted && !first ? before({ from }) - after({ to }) : 0,
                best: counted && one.id === topMoverId,
              }))}
            />
          </div>
        ) : (
          <Suspense fallback={null}>
            <Game
              variant={variant}
              entities={entities}
              round={round}
              caption={act === 2 && mid ? t(mid.key, mid.vars) : null}
              clock={clock}
              space={space}
              smaller={smaller}
            />
          </Suspense>
        )}
      </Swap>
      {over && best && <Confetti count={140} />}
      {act < 2 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div
            className={`rounded-[2rem] border-[6px] border-cyan-300 bg-stone-950 px-16 py-12 text-center font-pixel leading-none ${
              act ? "qn-swap-out" : "qn-pop"
            }`}
          >
            <p className="text-[3.5rem] text-white">
              {!round
                ? t("recapShow.results")
                : t(total ? "recapShow.roundOf" : "recapShow.round", { n: round, total })}
            </p>
            {round > 0 && <p className="mt-8 text-[2.5rem] text-cyan-300">{t("recapShow.results")}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
