/* ====================================================================
   A SECRET CHARACTER (for viewers)
   --------------------------------------------------------------------
   The newest guess in large, with everything it has told: green = the same,
   yellow = in part, grey = not at all. The ones before it are rows of the
   same colours, so that one sees how close it has got.
   ==================================================================== */

import { ArrowDown, ArrowUp, Check, EqualApproximately } from "lucide-react";
import { ANYTHINGLE_TRAITS } from "../../../lib/model.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { Avatar } from "../../ui.jsx";
import Glide from "../../Glide.jsx";
import Ask from "./Ask.jsx";
import Fit from "./Fit.jsx";
import { traitSizes } from "./sizes.js";

const TONES = {
  green: "bg-emerald-600 text-white",
  yellow: "bg-amber-400 text-stone-950",
  grey: "bg-stone-200 text-stone-700 dark:bg-stone-700 dark:text-stone-100",
};
const toneOf = (cell) => TONES[cell?.result] ?? TONES.grey;

/** What a colour means, for whoever can't tell them apart. */
function Mark({ cell, className }) {
  const Icon = cell?.result === "green" ? Check : cell?.result === "yellow" ? EqualApproximately : null;
  return Icon && <Icon className={`shrink-0 ${className}`} strokeWidth={4} />;
}

const cellOf = (guess, key) => (guess.cells ?? []).find((cell) => cell.key === key);

/** Everything that the newest guess has told. */
function Newest({ guess }) {
  const { t } = useI18n();
  return (
    <div className="qn-panel rounded-[2rem] border-4 border-stone-200 bg-white p-3.5 dark:border-stone-700 dark:bg-stone-900">
      <p className="flex items-center gap-4 px-1.5 pb-2.5">
        {guess.by && <Avatar {...guess.by} size="3.25rem" />}
        <span className="min-w-0 truncate pt-[0.1em] text-[3rem] leading-[1.15]">{guess.name}</span>
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        {ANYTHINGLE_TRAITS.map(({ key }, i) => {
          const cell = cellOf(guess, key);
          const Way = cell?.dir === "up" ? ArrowUp : cell?.dir === "down" ? ArrowDown : null;
          return (
            <div
              key={key}
              className={`qn-cell-in flex min-w-0 flex-wrap items-center justify-between gap-x-4 rounded-2xl px-4 pb-1 pt-1.5 leading-[1.08] ${toneOf(cell)}`}
              style={{ animationDelay: `${i * 0.12}s` }}
            >
              <span className="flex items-center gap-2 text-[2rem] opacity-85">
                {t(`any.trait.${key}`)}
                <Mark cell={cell} className="size-8" />
              </span>
              <span
                data-lines="say"
                className="flex min-w-0 items-center gap-1.5 text-(length:--say) [overflow-wrap:anywhere]"
              >
                {cell?.val || "?"}
                {Way && <Way className="size-[0.9em] shrink-0" strokeWidth={3.5} />}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** One of the guesses before: who, and ten colours. */
const Older = ({ guess }) => (
  <div className="flex items-center gap-3 rounded-full bg-white py-1.5 pl-1.5 pr-5 dark:bg-stone-900">
    {guess.by && <Avatar {...guess.by} size="2.75rem" />}
    <span className="min-w-0 flex-1 truncate pt-[0.1em] text-[2rem] leading-[1.25]">{guess.name}</span>
    <span className="flex shrink-0 gap-1">
      {ANYTHINGLE_TRAITS.map(({ key }) => {
        const cell = cellOf(guess, key);
        return (
          <span key={key} className={`flex h-9 w-7 items-center justify-center rounded-md ${toneOf(cell)}`}>
            <Mark cell={cell} className="size-6" />
          </span>
        );
      })}
    </span>
  </div>
);

/** @param {import("./BigQuestion.jsx").Body} props */
export default function Traits({ q, now, revealed, labels, wide, again }) {
  const { t, lang } = useI18n();
  const { active, guesses = [], solvedBy, target, quote, colors } = now?.anythingle ?? {};
  const over = revealed || !!solvedBy;
  const newest = guesses.at(-1);
  const before = guesses.slice(0, -1).reverse();
  const words = quote?.[lang] || quote?.en || quote?.de || "";
  const turn = solvedBy
    ? { id: "solved", who: solvedBy, text: t("play.anySolvedBy", { name: solvedBy.name }), look: "gold" }
    : !over &&
      active && { id: `turn ${active.name}`, who: active, text: t("play.anyTurn", { name: active.name }), look: "key" };
  return (
    <Fit sizes={traitSizes(wide)} again={again}>
      <Glide className={`flex min-h-0 flex-1 ${wide ? "items-center gap-8" : "flex-col justify-center gap-5"}`}>
        <Glide key="words" className={`flex shrink-0 flex-col gap-4 ${wide ? (newest ? "w-[40%]" : "w-full") : ""}`}>
          <Ask
            // (with the first guess it makes room for it: a new board, for one that shrinks would look odd)
            key={wide && newest ? "beside" : "alone"}
            text={q.q}
            labels={turn ? [turn] : labels}
            answer={over ? target?.name || null : null}
          />
          {!over && colors?.length > 0 && (
            <div
              key="colors"
              className="qn-arrive mx-auto flex items-center gap-4 rounded-full bg-white py-2 pl-7 pr-3 text-[2.25rem] dark:bg-stone-900"
            >
              <span className="pt-[0.1em]">{t("play.anyColorHint")}</span>
              {colors.slice(0, 3).map((color, i) => (
                <span
                  key={i}
                  className="size-13 rounded-full border-4 border-stone-300 dark:border-stone-600"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          )}
          {!over && words && (
            <p
              key="quote"
              className="qn-arrive rounded-3xl bg-white px-6 pb-1.5 pt-2.5 text-center text-balance text-[2.25rem] italic leading-[1.12] dark:bg-stone-900"
            >
              “{words}”
            </p>
          )}
          {before.length > 0 && (
            <div key="before" className="qn-best flex flex-col gap-2 group-data-bare/fit:hidden">
              {before.map((guess, i) => (
                <Older key={before.length - i} guess={guess} />
              ))}
            </div>
          )}
        </Glide>
        {newest && (
          <div key={guesses.length} className="qn-arrive min-w-0 flex-1">
            <Newest guess={newest} />
          </div>
        )}
      </Glide>
    </Fit>
  );
}
