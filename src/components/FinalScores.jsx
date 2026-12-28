/* ====================================================================
   FINAL SCORES — the last picture of the evening (host and TV)
   --------------------------------------------------------------------
   The steps of the podium rise out of the ground: third place, second
   place, and when everybody is looking the winner, in a little world of
   their own. Who has no step stands in the list beside it. The same score is
   the same place, so there can be two golden steps; and if too many share a
   place, the podium stops before them.
   ==================================================================== */

import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { leadersOf, rankStandings } from "../lib/model.js";
import { playSound } from "../lib/sound.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { AnimatedNumber, Avatar, ON_SCENE, Words, prefersReducedMotion } from "./ui.jsx";
import { AvatarGlobe, Confetti } from "./kit.jsx";
import PodiumClimb from "./PodiumClimb.jsx";
import { useWindowSize } from "./useWindowSize.js";

/* The podium is measured in the art pixels of the winner's globe (84 x 102); one `em` in it
   is 8 of them. */
const GLOBE_W = 84;
const GLOBE_H = 102;
const EM = 8;
const GAP = 4;
const DEEP = 4; // em; the ground goes deeper than you see, for the bounce
const STAGE = 1; // em; what they stand on

/** Gold, silver, bronze. */
const STEPS = [
  {
    height: 8.3,
    metal: "bg-[linear-gradient(100deg,#b8730c,#f8c22e_20%,#fff0a6_40%,#f2ae1c_64%,#a35f08)] text-[#7a4a06]",
    edge: "bg-[linear-gradient(100deg,#e59a16,#ffe27a_25%,#fffbe0_45%,#ffd34d_70%,#d78a10)] text-[#7a4a06] farm:bg-linear-to-b farm:from-[#ffdf72] farm:to-[#eda82c] farm:text-[#4d2c04]",
  },
  {
    height: 6.6,
    metal: "bg-[linear-gradient(100deg,#68748f,#bfc9da_20%,#f7f9fd_40%,#aebace_64%,#5a6680)] text-[#475069]",
    edge: "bg-[linear-gradient(100deg,#97a3ba,#e6ebf4_25%,#ffffff_45%,#d3dbe8_70%,#8995ad)] farm:bg-linear-to-b farm:from-[#e6eff0] farm:to-[#a9bdc3]",
  },
  {
    height: 5.2,
    metal: "bg-[linear-gradient(100deg,#7a3d1b,#d6813f_20%,#fac99c_40%,#bf672a_64%,#6a3214)] text-[#5e2c11]",
    edge: "bg-[linear-gradient(100deg,#b0622c,#f3ad75_25%,#ffe2c7_45%,#e2935a_70%,#a05524)] farm:bg-linear-to-b farm:from-[#f0a56b] farm:to-[#c06f35]",
  },
];

/** How many stand on the podium: everybody up to third place, if there is room for all of a place. */
function countSteps(ranked, most) {
  let n = 0;
  for (const place of [0, 1, 2]) {
    const sharing = ranked.filter((e) => e.place === place).length;
    if (n + sharing > most) break;
    n += sharing;
  }
  return n;
}

/** The first in the middle, then taking turns: left, right, left. */
const fromTheMiddle = (list) => list.reduce((row, e, i) => (i % 2 ? [e, ...row] : [...row, e]), []);

/** One of them on their step. The winner stands on it with a little world of their own. */
function Step({ player: { name, color, emoji, score, place }, won, up, zoom, every }) {
  const { t } = useI18n();
  const { height, metal, edge } = STEPS[place];
  return (
    <div
      className="qn-rise relative flex flex-col items-center"
      style={{ width: `${GLOBE_W / EM}em`, animationDelay: `${up}s` }}
    >
      {won ? (
        <>
          <span
            aria-hidden
            className="qn-spin farm:hidden absolute left-1/2 top-[-2.2em] size-[17em] -translate-x-1/2 rounded-full bg-[repeating-conic-gradient(rgb(253_224_71/0.42)_0_10deg,transparent_10deg_24deg)] [mask:radial-gradient(closest-side,#000_35%,transparent)]"
          />
          <AvatarGlobe color={color} emoji={emoji} name={name} zoom={zoom} wait={up + 1.1} every={every} />
        </>
      ) : (
        <>
          <Avatar color={color} emoji={emoji} name={name} size={Math.round(30 * zoom)} className="qn-float shadow-lg" />
          <span className="my-[0.4em] max-w-full truncate rounded-[0.6em] bg-white/85 px-[0.6em] py-[0.1em] font-bold text-stone-800 dark:bg-stone-950/75 dark:text-stone-100 farm:rounded-[0.25em] farm:bg-white farm:dark:bg-stone-900">
            {name}
          </span>
        </>
      )}
      <div
        data-place={place}
        className={`qn-step relative flex w-full flex-col items-center gap-[0.5em] rounded-t-[0.4em] font-pixel leading-none farm:rounded-none ${metal}`}
        style={{ height: `${height + DEEP}em`, marginBottom: `-${DEEP}em` }}
      >
        {/* the edge they stand on */}
        <span
          className={`qn-plank -mx-[0.3em] flex shrink-0 items-center justify-center self-stretch rounded-[0.3em] uppercase shadow-[0_0.18em_0_rgb(0_0_0/0.28)] farm:rounded-[0.125em] ${edge} ${won ? "h-[1.7em]" : "h-[0.8em]"}`}
        >
          {won && <span className="text-[0.72em]">{t("play.winner")}</span>}
        </span>
        <span className="qn-place [text-shadow:0_0.07em_0_rgb(255_255_255/0.6)]">
          <span className={place ? "text-[1.6em]" : "text-[2.2em]"}>{place + 1}</span>
        </span>
        <span className="rounded-[0.35em] bg-stone-950/85 px-[0.7em] py-[0.35em] text-amber-300 shadow-[inset_0_0.12em_0_rgb(0_0_0/0.6)] farm:rounded-[0.125em] farm:bg-[#3a2415] farm:shadow-[0_0_0_0.125em_#1f120a,inset_0_0.125em_0_#1f120a]">
          <AnimatedNumber value={score} from={0} delay={(up + 0.35) * 1000} pop className="text-[0.9em]" />
        </span>
      </div>
    </div>
  );
}

/**
 * @param {object} props
 * @param {Array<{id: string, name: string, score: number, color?: string, emoji?: string}>} props.standings
 * @param {string} [props.subtitle]
 * @param {boolean} [props.present] Larger, and without sounds (the TV; the host makes them).
 * @param {React.ReactNode} [props.children] What comes below, e.g. buttons.
 */
export default function FinalScores({ standings, subtitle, present = false, children }) {
  const { t } = useI18n();
  const { w, h } = useWindowSize();
  const [cheering, setCheering] = useState(prefersReducedMotion);

  const ranked = rankStandings(standings);
  const winners = leadersOf(ranked);
  const draw = ranked.length > 1 && !winners.length;
  const steps = ranked.slice(0, countSteps(ranked, w < 640 ? 3 : 5));
  const rest = ranked.length - steps.length;

  // when whose step comes up (s): the last place first
  const order = [...new Set(steps.map((e) => e.place))].reverse();
  const turn = (place) => 0.35 + order.indexOf(place) * 0.65;
  const top = order.length ? turn(0) : 0.35;
  useEffect(() => {
    if (prefersReducedMotion()) {
      if (!present) playSound("win");
      return;
    }
    const at = (s, act) => setTimeout(act, s * 1000);
    const timers = [
      ...order.slice(0, -1).map((place) => at(turn(place) + 0.25, () => !present && playSound("thud"))),
      at(top + 0.1, () => !present && playSound("win")),
      at(top + 0.5, () => setCheering(true)),
    ];
    return () => timers.forEach(clearTimeout);
    // once, when the screen appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The podium is as big as there is room for, in whole pixels of the screen. The list goes
  // beside it or below, whatever leaves more of it (on phones always below: they scroll).
  const fit = (roomW, roomH) =>
    Math.min(roomW / (steps.length * (GLOBE_W + GAP)), roomH / (GLOBE_H + (STEPS[0].height + STAGE) * EM));
  const roomW = w - (w < 640 ? 24 : 64);
  const roomH = h - (present ? 100 + h * 0.12 : 260); // what the heading leaves
  const wide = w >= 1024 || (present && w > h);
  const listW = Math.min(w * 0.33, present ? 640 : 420);
  const withListBelow = fit(roomW, wide ? roomH - rest * (present ? 90 : 64) : roomH);
  const withListBeside = wide && rest > 0 && steps.length > 0 ? fit(roomW - listW - 48, roomH) : 0;
  const beside = withListBeside >= withListBelow;
  const dpr = window.devicePixelRatio || 1;
  const zoom = Math.max(1, Math.min(4, Math.floor(Math.max(withListBeside, withListBelow) * dpr) / dpr));

  return (
    <div className="mx-auto flex w-full flex-col items-center text-center">
      {cheering && winners.length > 0 && <Confetti count={Math.round(Math.min(150, w / 10))} />}
      {!steps.length && <Trophy className="mb-3 text-amber-500" size={present ? 64 : 44} />}
      <h2 className="qn-headline text-3xl font-bold tracking-tight sm:text-4xl">
        <Words text={draw ? t("play.draw") : t("play.finalScores")} />
      </h2>
      {subtitle && <p className={`mt-1 text-sm font-medium ${ON_SCENE}`}>{subtitle}</p>}

      <div
        className={`mt-6 flex w-full items-center justify-center gap-6 ${beside ? "flex-row items-end gap-12" : "flex-col"}`}
      >
        {steps.length > 0 && (
          <div className="shrink-0" style={{ fontSize: EM * zoom }}>
            <div className="flex items-end [clip-path:inset(-30rem_-10rem_0)]" style={{ gap: GAP * zoom }}>
              {fromTheMiddle(steps).map((e) => (
                <Step
                  key={e.id}
                  player={e}
                  won={winners.includes(e)}
                  up={turn(e.place)}
                  zoom={zoom}
                  every={12 + steps.indexOf(e)}
                />
              ))}
            </div>
            {/* the stage, with a row of lamps */}
            <div className="qn-chase -mx-[0.9em] h-[1em] rounded-[0.3em] bg-[radial-gradient(circle_at_0.5em_50%,#ffe58f_0.17em,transparent_0.21em),radial-gradient(circle_at_1.5em_50%,#a8751d_0.17em,transparent_0.21em),linear-gradient(#5b6480,#262c42)] bg-[length:2em_100%] shadow-[inset_0_0.12em_0_rgb(255_255_255/0.35),0_0.35em_0.9em_rgb(0_0_0/0.4)]" />
          </div>
        )}
        {rest > 0 && (
          <div className="w-full max-w-2xl" style={beside ? { width: listW } : undefined}>
            <PodiumClimb standings={standings} skip={steps.length} present={present} room={beside ? 0.6 : 0.5} />
          </div>
        )}
      </div>
      {children && <div className="mt-8">{children}</div>}
    </div>
  );
}
