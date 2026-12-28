/* ====================================================================
   A HIDDEN RANKING (for viewers)
   --------------------------------------------------------------------
   Its places from the start, and what has been named with the face of whoever
   did. In the end the others are opened as well.
   ==================================================================== */

import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { Avatar } from "../../ui.jsx";
import Glide from "../../Glide.jsx";
import Ask from "./Ask.jsx";
import Fit from "./Fit.jsx";
import { listSizes } from "./sizes.js";

/** One place. `hit` = somebody has named it, `entry` = what is there, as soon as it may be seen. */
function Place({ n, entry, hit, newest }) {
  const look = hit
    ? `border-amber-400 bg-amber-50 dark:bg-amber-950 ${newest ? "qn-win" : ""}`
    : "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900";
  return (
    <div
      data-tight
      className={`flex h-full min-h-0 items-center gap-4 overflow-hidden rounded-[1.4rem] border-4 px-2.5 transition-colors duration-500 ${look}`}
    >
      <span
        className={`flex h-11 min-w-11 shrink-0 items-center justify-center rounded-xl px-1.5 font-pixel text-[2rem] leading-none ${
          hit ? "bg-amber-400 text-stone-950" : "bg-stone-200 text-stone-700 dark:bg-stone-700 dark:text-white"
        }`}
      >
        {n}
      </span>
      {entry ? (
        <span
          data-lines="reply"
          className={`min-w-0 flex-1 text-balance text-(length:--reply,var(--say)) leading-none transition-[font-size] duration-300 [overflow-wrap:anywhere] ${hit ? "" : "qn-arrive text-stone-700 dark:text-stone-200"}`}
        >
          {/* (letters stand a little above the middle of their line) */}
          <span className="relative top-[0.05em]">
            {entry.name}
            {entry.value && (
              <span className="whitespace-nowrap text-[max(0.75em,2rem)] text-stone-500 group-data-bare/fit:hidden dark:text-stone-400">
                {" "}
                {entry.value}
              </span>
            )}
          </span>
        </span>
      ) : (
        <span className="h-3 w-28 rounded-full bg-stone-200 dark:bg-stone-700" />
      )}
      {hit?.by && <Avatar {...hit.by} size="2.75rem" className="ml-auto" />}
    </div>
  );
}

/** @param {import("./BigQuestion.jsx").Body} props */
export default function TopList({ q, now, revealed, reveal, labels, shape, again }) {
  const { t } = useI18n();
  const { active, found = [] } = now?.toplist ?? {};
  const named = new Map(found.map((one) => [one.i, one]));
  const all = (revealed && reveal?.entries) || [];
  const n = Math.max(1, all.length || Math.max(q.count ?? 0, named.size));
  const turn = !revealed && active;
  const edge = turn
    ? [{ id: `turn ${active.name}`, who: active, text: t("play.anyTurn", { name: active.name }), look: "key" }]
    : labels;
  return (
    <Fit sizes={listSizes(n, shape)} again={again}>
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <Ask text={q.q} labels={edge} />
        <Glide className="qn-stagger grid min-h-0 flex-1 auto-cols-fr grid-flow-col grid-rows-(--rows) gap-x-5 gap-y-1.5 [--after:0.3s]">
          {Array.from({ length: n }, (_, i) => {
            const hit = named.get(i);
            return (
              <div key={i} className="min-h-[calc(var(--reply,var(--say))+0.9rem)]">
                <Place n={i + 1} entry={hit ?? all[i]} hit={hit} newest={found.at(-1)?.i === i} />
              </div>
            );
          })}
        </Glide>
      </div>
    </Fit>
  );
}
