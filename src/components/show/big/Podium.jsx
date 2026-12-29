/* ====================================================================
   WHO HAS WON (for viewers)
   --------------------------------------------------------------------
   The podium of the TV (FinalScores.jsx), and everything on it happens at the
   same moment, because it may be the host's page that makes the sounds: third
   place, second place, and the winner in a little world of their own. But here
   the names stand on the steps, in type for a phone, and the steps only grow
   until there is room left for everybody else.
   ==================================================================== */

import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { emitCue } from "../../../lib/cues.js";
import { leadersOf, rankStandings } from "../../../lib/model.js";
import { AvatarGlobe, Confetti } from "../../kit.jsx";
import { AnimatedNumber, Avatar, prefersReducedMotion } from "../../ui.jsx";
import { standingsOf } from "../onStage.js";
import Name from "./Name.jsx";
import Ranking from "./Ranking.jsx";
import Sign, { SIGN } from "./Sign.jsx";
import { HEAD, NAME, podiumFor, scoreOnStep, TROPHY } from "./podium.js";

const rem = (px) => `${px / 16}rem`;

const DEEP = 40; // a step goes deeper than you see, for the bounce
const ABOVE = 64; // hats and rays reach higher than what they belong to, and wait below the ground as well

/** Gold, silver, bronze. */
const STEPS = [
  {
    metal: "bg-[linear-gradient(100deg,#b8730c,#f8c22e_20%,#fff0a6_40%,#f2ae1c_64%,#a35f08)] text-[#5c3503]",
    edge: "bg-[linear-gradient(100deg,#e59a16,#ffe27a_25%,#fffbe0_45%,#ffd34d_70%,#d78a10)] text-stone-950",
  },
  {
    metal: "bg-[linear-gradient(100deg,#68748f,#bfc9da_20%,#f7f9fd_40%,#aebace_64%,#5a6680)] text-[#2f3748]",
    edge: "bg-[linear-gradient(100deg,#97a3ba,#e6ebf4_25%,#ffffff_45%,#d3dbe8_70%,#8995ad)] text-stone-950",
  },
  {
    metal: "bg-[linear-gradient(100deg,#7a3d1b,#d6813f_20%,#fac99c_40%,#bf672a_64%,#6a3214)] text-[#4a210a]",
    edge: "bg-[linear-gradient(100deg,#b0622c,#f3ad75_25%,#ffe2c7_45%,#e2935a_70%,#a05524)] text-stone-950",
  },
];

/** The first in the middle, then taking turns: left, right, left. */
const fromTheMiddle = (list) => list.reduce((row, one, i) => (i % 2 ? [one, ...row] : [...row, one]), []);

/** One of them on their step. */
function Step({ player, won, up, zoom, soft, own, head, width, high, every }) {
  const { place, score, name, streamer } = player;
  const { metal, edge } = STEPS[place];
  const { type, numbered } = scoreOnStep(score, width, high);
  return (
    <div
      className="qn-rise relative flex shrink-0 flex-col items-center"
      style={{ width: rem(width), marginTop: rem(-ABOVE), paddingTop: rem(ABOVE), animationDelay: `${up}s` }}
    >
      {won ? (
        <>
          <span
            aria-hidden
            className="qn-spin absolute left-1/2 rounded-full bg-[repeating-conic-gradient(rgb(253_224_71/0.5)_0_12deg,transparent_12deg_30deg)] [mask:radial-gradient(closest-side,#000_35%,transparent)]"
            style={{
              width: rem(134 * zoom),
              height: rem(134 * zoom),
              marginLeft: rem(-67 * zoom),
              top: rem(ABOVE - 22 * zoom),
            }}
          />
          <div
            className={`qn-prize relative flex items-end justify-center ${soft ? "[&_canvas]:[image-rendering:auto]!" : ""}`}
            style={{
              width: rem(TROPHY.w * zoom),
              height: rem(TROPHY.h * zoom),
              marginBottom: rem(-TROPHY.foot * zoom),
            }}
          >
            <AvatarGlobe {...player} zoom={zoom * own} wait={up + 1.1} every={every} />
          </div>
        </>
      ) : (
        <div className="flex" style={{ paddingTop: rem(HEAD.hat * head), paddingBottom: rem(HEAD.feet * head) }}>
          <Avatar {...player} size={rem(HEAD.size * head)} className="qn-float" />
        </div>
      )}
      <div
        className={`relative w-full rounded-t-xl ${metal}`}
        style={{ height: rem(NAME + high + DEEP), marginBottom: rem(-DEEP) }}
      >
        <div
          className={`-mx-2 flex flex-col rounded-lg px-3 shadow-[0_5px_0_rgb(0_0_0/0.3)] ${edge}`}
          style={{ height: rem(NAME) }}
        >
          <Name text={streamer ?? name} chat={!!streamer} most={44} className="text-center" />
        </div>
        <div className="flex items-center justify-center gap-3 font-pixel leading-none" style={{ height: rem(high) }}>
          {numbered && (
            <span
              className={`pt-2 [text-shadow:0_0.07em_0_rgb(255_255_255/0.6)] ${type > 32 ? "text-[2.5rem]" : "text-[2rem]"}`}
            >
              {place + 1}
            </span>
          )}
          <span
            className="rounded-xl bg-stone-950 px-3 pb-2 pt-3 tabular-nums text-amber-300"
            style={{ fontSize: rem(type) }}
          >
            <AnimatedNumber value={score} from={0} delay={(up + 0.35) * 1000} pop />
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * @param {object} props
 * @param {object} props.room what usePresenterRoom returns
 * @param {{w: number, h: number}} props.space the stage, in the pixels that viewers have
 * @param {number} [props.own] one of those, in the page's own (the winner's trophy is a painting, and doesn't go by the
 *   size of the type)
 * @param {number} [props.fine] and so many of the screen's (see podium.js)
 */
export default function Podium({ room, space, own = 1, fine = 1 }) {
  const { t } = useI18n();
  const standings = standingsOf(room);
  const [cheering, setCheering] = useState(false);
  const ranked = rankStandings(standings);
  const winners = leadersOf(ranked);
  const draw = ranked.length > 1 && !winners.length;
  const below = { w: space.w, h: space.h - SIGN };
  const { count, zoom, soft, head, heights, width, beside, left } = podiumFor(ranked, winners.length, below, fine);
  const steps = ranked.slice(0, count);

  // when whose step comes up (s): the last place first
  const order = [...new Set(steps.map((one) => one.place))].reverse();
  const turn = (place) => 0.35 + order.indexOf(place) * 0.65;
  const top = order.length ? turn(0) : 0.35;
  useEffect(() => {
    const still = prefersReducedMotion(); // (then all of them stand there already)
    const at = (s, act) => setTimeout(act, still ? 0 : s * 1000);
    const timers = [
      ...(still ? [] : order.slice(0, -1).map((place) => at(turn(place) + 0.25, () => emitCue("thud")))),
      at(top + 0.1, () => emitCue("win", { podium: true })), // (see StagePage.jsx)
      at(top + 0.5, () => setCheering(true)),
    ];
    return () => timers.forEach(clearTimeout);
    // once, when the scene appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
      {cheering && winners.length > 0 && <Confetti count={150} />}
      <Sign icon={Trophy} text={draw ? t("play.draw") : t("play.finalScores")} />
      <div className={`flex min-h-0 items-center justify-center ${beside ? "gap-12" : "flex-col gap-4"}`}>
        {steps.length > 0 && (
          <div className="shrink-0">
            <div className="flex items-end justify-center gap-3 px-2.5 [clip-path:inset(-60rem_-60rem_0)]">
              {fromTheMiddle(steps).map((one) => (
                <Step
                  key={one.id}
                  player={one}
                  won={winners.includes(one)}
                  up={turn(one.place)}
                  zoom={zoom}
                  soft={soft}
                  own={own}
                  head={head}
                  width={width}
                  high={heights[one.place]}
                  every={12 + steps.indexOf(one)}
                />
              ))}
            </div>
            {/* the stage, with a row of lamps */}
            <div className="qn-chase h-6 rounded-lg bg-[radial-gradient(circle_at_0.5em_50%,#ffe58f_0.2em,transparent_0.24em),radial-gradient(circle_at_1.5em_50%,#a8751d_0.2em,transparent_0.24em),linear-gradient(#5b6480,#262c42)] bg-[length:2em_100%] text-[1.5rem]" />
          </div>
        )}
        {ranked.length > count && <Ranking standings={standings} skip={count} space={left} />}
      </div>
    </div>
  );
}
