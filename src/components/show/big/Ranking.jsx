/* ====================================================================
   THE STANDINGS (for viewers)
   --------------------------------------------------------------------
   Like PodiumClimb.jsx on the TV: the rows come from the bottom up, and slide
   to their new places when scores change. But as large as the room for them
   allows, and in two columns when there are many.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { ChevronsDown, ChevronsUp, Star } from "lucide-react";
import { leadersOf, rankStandings } from "../../../lib/model.js";
import { AnimatedNumber, Avatar, Rank, ScoreGain } from "../../ui.jsx";
import Name from "./Name.jsx";
import { rowsFor } from "./rows.js";

const rem = (px) => `${px / 16}rem`;

/** Gold, silver, bronze, and everybody else. */
const LOOKS = [
  "border-amber-400 bg-amber-50 dark:border-amber-400 dark:bg-[#33270f]",
  "border-slate-300 bg-white dark:border-slate-400 dark:bg-stone-800",
  "border-orange-300 bg-orange-50 dark:border-orange-500 dark:bg-[#33201a]",
  "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900",
];
const UP = "text-emerald-700 dark:text-emerald-400";
const DOWN = "text-red-700 dark:text-red-400";
const signed = (n) => `${n > 0 ? "+" : "−"}${Math.abs(n)}`;

/** What the round has brought: beside the score where there is room, and otherwise below it. */
function Gain({ gain, climbed }) {
  return (
    <>
      {!!climbed && (
        <span className={`qn-pop inline-flex shrink-0 items-center ${climbed > 0 ? UP : "text-stone-500"}`}>
          {climbed > 0 ? <ChevronsUp className="size-[1.6em]" /> : <ChevronsDown className="size-[1.6em]" />}
          {Math.abs(climbed)}
        </span>
      )}
      {!!gain && (
        <span
          className={`qn-pop shrink-0 rounded-full px-[0.5em] pb-[0.3em] pt-[0.4em] leading-none text-white dark:text-stone-950 ${
            gain > 0 ? "bg-emerald-700 dark:bg-emerald-400" : "bg-red-700 dark:bg-red-400"
          }`}
        >
          {signed(gain)}
        </span>
      )}
    </>
  );
}

/**
 * @param {object} props
 * @param {Array<{id: string, name: string, streamer?: ?string, score: number, color?: string, emoji?: string,
 *   gain?: number, climbed?: number, best?: boolean}>} props.standings see standingsOf; the last three only at the end of
 *   a recap: what the round has brought, how many places, and whether nobody got more
 * @param {{w: number, h: number}} props.space for all of it, in pixels on the screen
 * @param {number} [props.skip] so many from the top are to be seen elsewhere
 */
export default function Ranking({ standings, space, skip = 0 }) {
  const ranked = rankStandings(standings);
  const level = !leadersOf(ranked).length;
  const most = Math.max(1, ...ranked.map((one) => one.score));
  const digits = Math.max(...ranked.map((one) => String(Math.round(one.score)).length));
  const shown = ranked.slice(skip);
  const [turns] = useState(() => new Map(shown.map((one, i) => [one.id, shown.length - 1 - i]))); // the leader comes last
  const before = useRef({}); // id → the last score: whoever gets more hops
  useEffect(() => {
    before.current = Object.fromEntries(shown.map((one) => [one.id, one.score]));
  });
  if (!shown.length) return null;
  const { high, width, name, score, medal, place, face, letters, roomy, w, h, at } = rowsFor(
    shown.length,
    space,
    digits,
  );
  const brief = shown.some((one) => one.streamer && one.name.length > letters);
  const small = rem(Math.min(32, score - 8)); // the pixel type of what stands beside a score, or below it
  // Always in the same order, and each with the turn it has had: a row that is put somewhere else in the document would come in
  // all over again, and so would one that has another delay. Until then it couldn't be seen.
  const rows = shown.map((one, i) => ({ one, i })).sort((a, b) => (a.one.id < b.one.id ? -1 : 1));
  return (
    <div className="relative mx-auto shrink-0" style={{ width: rem(w), height: rem(h) }}>
      {rows.map(({ one, i }) => {
        const { x, y } = at(i);
        const gained = (before.current[one.id] ?? one.score) < one.score;
        const gold = Math.min(level ? 3 : one.place, 3);
        return (
          <div
            key={one.id}
            className="qn-climb-row absolute left-0 top-0"
            style={{
              transform: `translate(${rem(x)}, ${rem(y)})`,
              width: rem(width),
              height: rem(high),
              zIndex: shown.length - i,
              transitionTimingFunction: "var(--ease-glide)", // (one that swings too far would hit the sign above)
            }}
          >
            <div
              className={`qn-arrive relative flex h-full items-center gap-4 rounded-[1.5rem] border-4 px-4 transition-colors duration-500 ${LOOKS[gold]}`}
              style={{ "--i": (turns.get(one.id) ?? 0) * 1.6 }}
            >
              <span className="flex shrink-0" style={{ "--medal": rem(medal), fontSize: rem(place) }}>
                <Rank i={one.place} plain={level} className="h-(--medal) min-w-(--medal) pt-[0.1em] leading-none" />
              </span>
              <Avatar {...one} size={rem(face)} className={gained ? "qn-hop" : ""} />
              {one.gain == null && <ScoreGain value={one.score} className="right-6 top-0 text-[2.5rem]" />}
              <div className="flex min-w-0 flex-1 flex-col self-stretch">
                <Name
                  text={(brief && one.streamer) || one.name}
                  chat={brief && !!one.streamer}
                  most={name}
                  after={
                    one.best && (
                      <Star className="qn-pop -mt-[0.2em] ml-[0.3em] inline size-[0.9em] fill-amber-400 text-amber-500" />
                    )
                  }
                />
                {roomy && high >= 72 && (
                  <div className="mb-3 h-2.5 w-full shrink-0 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700">
                    <div
                      className="h-full rounded-full transition-[width] duration-1000 ease-glide"
                      style={{
                        width: `${Math.max(0, one.score / most) * 100}%`,
                        backgroundColor: one.color || "#6366f1",
                      }}
                    />
                  </div>
                )}
              </div>
              <span className="flex shrink-0 items-center gap-4 font-pixel leading-none" style={{ fontSize: small }}>
                {roomy && <Gain {...one} />}
                <span className="flex min-w-[2em] flex-col items-end pt-[0.1em]" style={{ fontSize: rem(score) }}>
                  <AnimatedNumber value={one.score} pop className="tabular-nums" />
                  {!roomy && !!one.gain && high >= 72 && (
                    <span className={`qn-pop pt-1 ${one.gain > 0 ? UP : DOWN}`} style={{ fontSize: rem(24) }}>
                      {signed(one.gain)}
                    </span>
                  )}
                </span>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
