/* ====================================================================
   PODIUM CLIMB — the live standings (host overlay, TV, end of a recap)
   --------------------------------------------------------------------
   Pure props. The rows arrive from the bottom up and slide to their new
   place as scores change (.qn-climb-row); an avatar that just gained points
   hops. They are as big as the screen allows, so ten players fit on a TV as
   well as two. The same score is the same place, and as long as everybody is
   level there are no medals.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { ChevronsDown, ChevronsUp, Star } from "lucide-react";
import { leadersOf, rankStandings } from "../lib/model.js";
import { Avatar, AnimatedNumber, Rank, ScoreGain } from "./ui.jsx";
import { useSteadyRows } from "./useSteadyRows.js";
import { useWindowSize } from "./useWindowSize.js";

/** Gold, silver, bronze, and everybody else. */
const ROWS = [
  "border-amber-400 bg-amber-50 dark:border-amber-400/70 dark:bg-[#33270f]",
  "border-slate-300 bg-white dark:border-slate-400/60 dark:bg-stone-800",
  "border-orange-300 bg-orange-50 dark:border-orange-500/50 dark:bg-[#33201a]",
  "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900",
];

const idOf = (s) => s.id || s.name; // stable per-entity key (names can collide)

/**
 * @param {object} props
 * @param {Array<{id?: string, name: string, score: number, color?: string, emoji?: string,
 *   gain?: number, climbed?: number, best?: boolean}>} props.standings `gain` = what the round
 *   brought, `climbed` = places won (or lost, if negative), `best` = nobody got more; all three
 *   only at the end of a recap.
 * @param {boolean} [props.present] Larger sizing for across-the-room (TV) reading.
 * @param {number} [props.room] The share of the screen's height that there is for the list.
 * @param {number} [props.skip] Leaves out that many from the top, who are to be seen elsewhere.
 */
export default function PodiumClimb({ standings = [], present = false, room = 0.62, skip = 0 }) {
  const { h } = useWindowSize();
  const ranked = rankStandings(standings);
  const level = !leadersOf(ranked).length;
  const sorted = ranked.slice(skip);
  const prev = useRef({}); // id -> last score, to trigger a hop on a gain
  useEffect(() => {
    prev.current = Object.fromEntries(sorted.map((s) => [idOf(s), s.score]));
  });
  const rows = useSteadyRows(sorted, idOf);
  if (!sorted.length) return null;

  const [least, most] = present ? [30, 90] : [38, 64];
  const step = Math.round(Math.max(least, Math.min(most, (h * room) / sorted.length)));
  const rowH = Math.round(step * 0.87);
  const maxScore = Math.max(1, ...ranked.map((s) => s.score));

  return (
    <div
      className="relative mx-auto w-full max-w-3xl shrink-0"
      style={{ height: sorted.length * step, fontSize: rowH * (present ? 0.36 : 0.31) }}
    >
      {rows.map(({ one: s, at: row, turn }) => {
        const gained = (prev.current[idOf(s)] ?? s.score) < s.score;
        return (
          <div
            key={idOf(s)}
            data-entity={idOf(s)}
            className="qn-climb-row absolute inset-x-0 top-0"
            style={{ transform: `translateY(${row * step}px)`, height: rowH, zIndex: sorted.length - row }}
          >
            <div
              className={`qn-arrive relative flex h-full items-center gap-[0.7em] rounded-2xl border-2 px-[0.8em] shadow-sm transition-colors duration-500 ${ROWS[level ? 3 : Math.min(s.place, 3)]}`}
              style={{ "--i": turn * 1.6 }} // the leader comes last
            >
              <Rank i={s.place} plain={level} className="size-[1.7em] text-[0.62em]" />
              <Avatar
                color={s.color}
                emoji={s.emoji}
                name={s.name}
                size={Math.round(rowH * 0.66)}
                className={gained ? "qn-hop" : ""}
              />
              {s.gain == null && <ScoreGain value={s.score} className="right-[1em] top-0 text-[0.8em]" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-[0.35em] font-semibold leading-tight">
                  <span className="truncate">{s.name}</span>
                  {s.best && <Star className="qn-pop size-[0.85em] shrink-0 fill-amber-400 text-amber-500" />}
                </div>
                {/* an energy bar in the player's colour */}
                <div className="mt-[0.28em] h-[0.3em] w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700">
                  <div
                    className="h-full rounded-full bg-[repeating-linear-gradient(90deg,transparent_0_0.5em,rgb(0_0_0/0.22)_0.5em_0.6em)] transition-[width] duration-1000 ease-glide"
                    style={{
                      width: `${s.score > 0 ? Math.round((s.score / maxScore) * 100) : 0}%`,
                      backgroundColor: s.color || "#6366f1",
                    }}
                  />
                </div>
              </div>
              {!!s.climbed && (
                <span
                  className={`qn-pop inline-flex shrink-0 items-center font-pixel text-[0.6em] ${
                    s.climbed > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-stone-400"
                  }`}
                >
                  {s.climbed > 0 ? <ChevronsUp className="size-[1.7em]" /> : <ChevronsDown className="size-[1.7em]" />}
                  {Math.abs(s.climbed)}
                </span>
              )}
              {!!s.gain && (
                <span
                  className={`qn-pop shrink-0 rounded-full px-[0.8em] py-[0.35em] font-pixel text-[0.6em] ${
                    s.gain > 0
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300"
                  }`}
                >
                  {s.gain > 0 ? "+" : "−"}
                  {Math.abs(s.gain)}
                </span>
              )}
              <AnimatedNumber value={s.score} pop className="min-w-[2em] shrink-0 text-right font-pixel tabular-nums" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
