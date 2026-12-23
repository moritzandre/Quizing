/* ====================================================================
   OUTCOME — who answered what, and what it earned (host + TV)
   --------------------------------------------------------------------
   For rounds where everybody answers at once. The rows are those of
   `answerRows` (lib/model), the best first: {id, pts, said, off, ms}.
   Everything is sized in em, so it grows with the TV (`qn-read`).
   ==================================================================== */

import { Zap } from "lucide-react";
import { PLACE_TYPES } from "../lib/model.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { Avatar, Rank, colorAt } from "./ui.jsx";
import Glide from "./Glide.jsx";

/** The faces of some of the players, popping up one after the other. */
export const Faces = ({ of, players, size = "1.45em" }) => (
  <span className="qn-stagger flex shrink-0 -space-x-1.5">
    {players.map((p, i) =>
      of(p) ? (
        <span key={p.id}>
          <Avatar color={p.color || colorAt(i)} emoji={p.emoji} name={p.name} size={size} />
        </span>
      ) : null,
    )}
  </span>
);

/** What an answer earned. The lightning is for whoever got something on top for being quick. */
const Points = ({ pts, base }) => (
  <span
    className={`inline-flex shrink-0 items-center gap-[0.25em] font-pixel text-[0.8em] tabular-nums ${
      pts > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-600 dark:text-red-400"
    }`}
  >
    {pts > base && <Zap className="size-[1.2em] fill-amber-400 text-amber-500" />}
    {pts > 0 ? "+" : "−"}
    {Math.abs(pts)}
  </span>
);

/** The numbers behind a row, in words. */
function useWords(type, unit) {
  const { t, lang } = useI18n();
  const write = (n, digits) => n.toLocaleString(lang, { maximumFractionDigits: digits });
  return {
    said: ({ said }) => {
      if (type === "number" || type === "spectrum") return said === "" ? "" : `${said}${unit ? ` ${unit}` : ""}`;
      return typeof said === "string" && said ? t("play.said", { text: said }) : "";
    },
    aside: ({ off, ms }) => {
      if (type === "map") return off == null ? "" : `${write(off, off < 10 ? 1 : 0)} km`;
      if (off != null) return off === 0 ? t("play.spotOn") : t("play.offBy", { n: write(off, 2) });
      return ms == null ? "" : t("play.seconds", { n: (Math.round(ms / 100) / 10).toLocaleString(lang) });
    },
  };
}

const LOOK = {
  scored: "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10",
  not: "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900",
};

/**
 * A list with everybody's answer, one row per player; where guesses are paid by place, the
 * first three wear a medal.
 * @param {object} props
 * @param {string} props.type Round type.
 * @param {Array<object>} props.rows
 * @param {Array<{id: string, name: string, color?: string, emoji?: string}>} props.players
 * @param {number} [props.base] The question's points: whoever has more was quick.
 * @param {string} [props.unit] What a number counts.
 * @param {string} [props.className]
 */
export function Outcome({ type, rows, players, base = Infinity, unit = "", className = "" }) {
  const { said, aside } = useWords(type, unit);
  const places = PLACE_TYPES.includes(type);
  if (!rows.length) return null;
  return (
    <div className={`mx-auto mt-5 w-full ${className}`} style={{ "--after": "0.35s" }}>
      <Glide
        className={`qn-stagger qn-read mx-auto grid gap-1.5 text-left text-sm ${
          rows.length > 4 ? "max-w-3xl sm:grid-cols-2 [.qn-present_&]:max-w-6xl" : "max-w-md [.qn-present_&]:max-w-3xl"
        }`}
      >
        {rows.map((row) => {
          const i = players.findIndex((p) => p.id === row.id);
          const p = players[i];
          return !p ? null : (
            <div
              key={row.id}
              className={`flex min-w-0 items-center gap-[0.55em] rounded-xl border px-[0.8em] py-[0.42em] transition-colors duration-500 ${LOOK[row.pts > 0 ? "scored" : "not"]}`}
            >
              {places && (
                <Rank
                  i={rows.filter((other) => other.pts > row.pts).length}
                  plain={row.pts <= 0}
                  className={`size-[2.6em] text-[0.62em] ${row.pts > 0 ? "" : "invisible"}`}
                />
              )}
              <Avatar color={p.color || colorAt(i)} emoji={p.emoji} name={p.name} size="1.8em" />
              <span className="max-w-[45%] shrink-0 truncate font-semibold">{p.name}</span>
              <span className="min-w-0 flex-1 truncate text-stone-600 dark:text-stone-300">{said(row)}</span>
              <span className="shrink-0 text-[0.85em] tabular-nums text-stone-500 dark:text-stone-400">
                {aside(row)}
              </span>
              {row.pts !== 0 && <Points pts={row.pts} base={base} />}
            </div>
          );
        })}
      </Glide>
    </div>
  );
}

/**
 * The same in one line, below things that need the room (options, a map, a picture): the
 * answers themselves are to be seen there. Takes the props of `Outcome`.
 */
export function OutcomeStrip({ type, rows, players, base = Infinity, className = "" }) {
  const { said, aside } = useWords(type, "");
  if (!rows.length) return null;
  return (
    <div className={`mx-auto w-full ${className}`} style={{ "--after": "0.35s" }}>
      <Glide className="qn-stagger qn-read flex flex-wrap items-center justify-center gap-1.5 text-sm">
        {rows.map((row) => {
          const i = players.findIndex((p) => p.id === row.id);
          const p = players[i];
          return !p ? null : (
            <span
              key={row.id}
              className={`inline-flex max-w-full items-center gap-[0.45em] rounded-full border py-[0.18em] pl-[0.25em] pr-[0.8em] text-[0.9em] transition-colors duration-500 ${LOOK[row.pts > 0 ? "scored" : "not"]}`}
            >
              <Avatar color={p.color || colorAt(i)} emoji={p.emoji} name={p.name} size="1.75em" />
              <span className="max-w-[9em] truncate font-semibold">{p.name}</span>
              {said(row) && (
                <span className="max-w-[12em] truncate text-stone-600 dark:text-stone-300">{said(row)}</span>
              )}
              {aside(row) && (
                <span className="text-[0.85em] tabular-nums text-stone-500 dark:text-stone-400">{aside(row)}</span>
              )}
              {row.pts !== 0 && <Points pts={row.pts} base={base} />}
            </span>
          );
        })}
      </Glide>
    </div>
  );
}
