/* ====================================================================
   LEADERBOARD VIEW — persistent standings across games on this device
   ==================================================================== */

import { Trophy, Medal } from "lucide-react";
import { aggregateLeaderboard } from "../lib/model.js";
import { BackButton, ConfirmDelete, PANE, Rank, cardCls } from "./ui.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";

const th = "px-2 py-2.5 text-right font-semibold";
const td = "px-2 py-3 text-right tabular-nums";

/**
 * @param {object} props
 * @param {Array} props.results Raw stored game records.
 * @param {() => void} props.onBack
 * @param {() => void} props.onClear Wipe the stored history.
 */
export default function LeaderboardView({ results, onBack, onClear }) {
  const { t } = useI18n();
  const board = aggregateLeaderboard(results);
  const games = Array.isArray(results) ? results.length : 0;

  return (
    <div className="mx-auto max-w-2xl px-5 pb-16 pt-10">
      <BackButton onClick={onBack} />

      <div className={`${cardCls} qn-arrive mt-4 shadow-sm`}>
        <div className="flex items-center gap-4 p-5">
          <Trophy className="qn-float shrink-0 text-amber-500" size={36} />
          <div>
            <h2 className="text-3xl font-bold tracking-tight">{t("leaderboard.title")}</h2>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {games === 1 ? t("leaderboard.gamePlayed", { n: games }) : t("leaderboard.gamesPlayed", { n: games })}
            </p>
          </div>
        </div>

        {board.length === 0 ? (
          <div className="border-t border-stone-200 p-8 text-center text-stone-500 dark:border-stone-800 dark:text-stone-400">
            <Medal className="mx-auto mb-3 text-stone-400 dark:text-stone-500" size={32} />
            {t("leaderboard.empty")}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-t border-stone-200 text-xs uppercase tracking-wide text-stone-500 dark:border-stone-800 dark:text-stone-400">
              <tr>
                <th className="py-2.5 pl-5 pr-2 text-left font-semibold">#</th>
                <th className="px-2 py-2.5 text-left font-semibold">{t("leaderboard.player")}</th>
                <th className={th}>{t("leaderboard.wins")}</th>
                <th className={th}>{t("leaderboard.games")}</th>
                <th className={th}>{t("leaderboard.best")}</th>
                <th className={`${th} pr-5`}>{t("leaderboard.total")}</th>
              </tr>
            </thead>
            <tbody className="qn-stagger" style={{ "--after": "0.15s" }}>
              {board.map((e, i) => (
                <tr key={e.name + i} className="border-t border-stone-200 dark:border-stone-800">
                  <td className="py-2.5 pl-5 pr-2">
                    <Rank i={i} />
                  </td>
                  <td className="px-2 py-3 text-base font-semibold">{e.name}</td>
                  <td className={`${td} font-semibold text-amber-600 dark:text-amber-400`}>{e.wins}</td>
                  <td className={`${td} text-stone-500 dark:text-stone-400`}>{e.games}</td>
                  <td className={`${td} text-stone-500 dark:text-stone-400`}>{e.bestScore}</td>
                  <td className={`${td} pr-5 text-base font-bold`}>{e.totalScore}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {board.length > 0 && (
        <div className={`ml-auto mt-4 w-fit p-0.5 ${PANE}`}>
          <ConfirmDelete label={t("leaderboard.clear")} onConfirm={onClear} />
        </div>
      )}
    </div>
  );
}
