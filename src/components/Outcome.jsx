/* ====================================================================
   OUTCOME — who answered what, and what it earned (host + TV)
   --------------------------------------------------------------------
   For rounds where everybody answers at once. The rows are those of
   `answerRows` (lib/model), the best first: {id, pts, said, off, ms}.
   Everything is sized in em, so it grows with the TV (`qn-read`).
   ==================================================================== */

import { Eye, Zap } from "lucide-react";
import { PLACE_TYPES } from "../lib/model.js";
import { writeNumber } from "../lib/guess.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { Avatar, FOCUS, Rank, colorAt } from "./ui.jsx";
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

/** Rounds where everybody answers with a number. */
const isNumber = (type) => type === "number" || type === "spectrum";

/** The numbers behind a row, in words. */
function useWords(type) {
  const { t, lang } = useI18n();
  const write = (n, digits) => n.toLocaleString(lang, { maximumFractionDigits: digits });
  return {
    said: ({ said }) => {
      if (isNumber(type)) return said === "" ? "" : writeNumber(+said, lang);
      return typeof said === "string" && said ? t("play.said", { text: said }) : "";
    },
    aside: ({ off, ms }) => {
      if (type === "map") return off == null ? "" : `${write(off, off < 10 ? 1 : 0)} km`;
      if (off != null)
        return off === 0 ? t("play.spotOn") : t("play.offBy", { n: writeNumber(Math.round(off * 100) / 100, lang) });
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
 * @param {string} [props.after] When the first row comes.
 * @param {string} [props.className]
 * @param {(row: object) => boolean} [props.isHeld] In a show, a wrong answer that somebody has typed stands on the
 *   host's page only: has this one been held back?
 * @param {(id: string) => void} [props.onLetOut] The host finds that everybody should read it.
 */
export function Outcome(props) {
  const { type, rows, players, base = Infinity, after = "0.35s", className = "", isHeld, onLetOut } = props;
  const { t } = useI18n();
  const { said, aside } = useWords(type);
  const places = PLACE_TYPES.includes(type);
  if (!rows.length) return null;
  return (
    <div className={`mx-auto mt-5 w-full ${className}`} style={{ "--after": after }}>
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
              {/* if there isn't room for both: a number is short enough to be read as a whole */}
              <span
                className={`truncate text-stone-600 dark:text-stone-300 ${isNumber(type) ? "shrink-0 font-semibold tabular-nums" : "min-w-0 flex-1"}`}
              >
                {said(row)}
              </span>
              {isHeld?.(row) && (
                <button
                  type="button"
                  onClick={() => onLetOut(row.id)}
                  title={t("show.game.letOut", { name: p.name })}
                  aria-label={t("show.game.letOut", { name: p.name })}
                  className={`-my-1 shrink-0 rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-200 hover:text-stone-900 active:scale-90 dark:text-stone-400 dark:hover:bg-stone-700 dark:hover:text-stone-100 ${FOCUS}`}
                >
                  <Eye size={16} />
                </button>
              )}
              <span
                className={`truncate text-right text-[0.85em] tabular-nums text-stone-500 dark:text-stone-400 ${isNumber(type) ? "min-w-0 flex-1" : "shrink-0"}`}
              >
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
 * The same in one line, below things that need the room (options, a map, a track): the
 * answers themselves are to be seen there. Takes the props of `Outcome`, `brief` = without
 * how far off or how quick it was, and `fitted` (see RoundBody.jsx).
 */
export function OutcomeStrip(props) {
  const { type, rows, players, base = Infinity, brief = false, fitted, after = "0.35s", className = "" } = props;
  const { said, aside } = useWords(type);
  const places = PLACE_TYPES.includes(type);
  if (!rows.length) return null;
  return (
    <div className={`mx-auto w-full ${className}${fitted ? " qn-extra" : ""}`} style={{ "--after": after }}>
      <Glide className="qn-stagger qn-read flex flex-wrap items-center justify-center gap-1.5 text-sm">
        {rows.map((row) => {
          const i = players.findIndex((p) => p.id === row.id);
          const p = players[i];
          return !p ? null : (
            <span
              key={row.id}
              className={`inline-flex max-w-full items-center gap-[0.45em] rounded-full border py-[0.18em] pl-[0.25em] pr-[0.8em] text-[0.9em] transition-colors duration-500 ${LOOK[row.pts > 0 ? "scored" : "not"]}`}
            >
              {places && row.pts > 0 && (
                <Rank i={rows.filter((other) => other.pts > row.pts).length} className="size-[2.8em] text-[0.6em]" />
              )}
              <Avatar color={p.color || colorAt(i)} emoji={p.emoji} name={p.name} size="1.75em" />
              <span className="max-w-[9em] truncate font-semibold">{p.name}</span>
              {said(row) && (
                <span className="max-w-[12em] truncate text-stone-600 dark:text-stone-300">{said(row)}</span>
              )}
              {!brief && aside(row) && (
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
