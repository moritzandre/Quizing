/* ====================================================================
   THE REMOTE: "Who Knows More"
   --------------------------------------------------------------------
   The state of the auction rides on `live`. The full list of answers comes
   on the host-only topic (`hostAux`), so that the right ones can be tapped
   on a phone.
   ==================================================================== */

import { ArrowRight, Check, Gavel, Minus, Plus } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { LONG_LIST } from "../../lib/model.js";
import Glide from "../Glide.jsx";
import { Avatar, Button, FOCUS, cardCls } from "../ui.jsx";
import Step from "./Step.jsx";
import { BIG } from "./looks.js";

/** @param {{remote: object}} props What useRemote returns. */
export default function Auction({ remote: { now, hostAux, standings, sendCtrl } }) {
  const { t } = useI18n();
  const auction = now?.whoknows || null;
  const phase = auction?.phase || "auction";
  const answers = hostAux?.whoknows?.answers || [];
  const picked = (auction?.picked || []).map((p) => p.i);
  // (right ones that aren't on the list come after it)
  const rows = [...answers.keys(), ...picked.filter((ai) => answers.length && ai >= answers.length)];
  const claimed = auction?.claimed ?? 1;
  return (
    <Glide className={`col-span-2 flex flex-col gap-3 p-3 ${cardCls}`}>
      {/* AUCTION — pick the winner + their claim, then award the category */}
      {phase === "auction" && (
        <div key="auction" className="flex flex-col gap-3">
          <p className="text-center text-sm font-semibold">{t("play.wkPickWinner")}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {standings.map((s) => (
              <button
                key={s.id}
                onClick={() => sendCtrl("wkWinner", { id: s.id })}
                className={`inline-flex items-center gap-2 rounded-full border-2 px-3 py-2 text-sm font-medium transition duration-300 ease-spring active:scale-90 ${FOCUS} ${
                  auction?.winnerId === s.id
                    ? "scale-105 border-violet-400 bg-violet-50 text-violet-700 dark:border-violet-400 dark:bg-violet-500/10 dark:text-violet-100"
                    : "border-stone-300 bg-white dark:border-stone-600 dark:bg-stone-800"
                }`}
              >
                <Avatar color={s.color} emoji={s.emoji} name={s.name} size={20} /> {s.name}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-center gap-3">
            <span className="text-sm font-medium text-stone-600 dark:text-stone-300">{t("play.wkClaim")}</span>
            <Step label="-1" className="p-2.5" onClick={() => sendCtrl("wkClaim", { by: -1 })}>
              <Minus size={16} />
            </Step>
            <span key={claimed} className="qn-beat inline-block w-10 text-center text-2xl font-bold tabular-nums">
              {claimed}
            </span>
            <Step
              label="+1"
              className="p-2.5"
              disabled={answers.length > 0 && claimed >= answers.length}
              onClick={() => sendCtrl("wkClaim", { by: 1 })}
            >
              <Plus size={16} />
            </Step>
          </div>
          <Button disabled={!auction?.winnerId} className={BIG} onClick={() => sendCtrl("wkAward")}>
            <Gavel size={18} /> {t("play.wkAward")}
          </Button>
        </div>
      )}

      {/* ANSWERING — tap each correct answer the player gives (regrants the
          clock); the turn never auto-busts, so this works after time is up */}
      {phase === "answering" && (
        <div key="answering" className="flex flex-col gap-3">
          <p className="text-center text-xs text-stone-600 dark:text-stone-300">{t("play.wkClickHint")}</p>
          <div
            className={`qn-stagger grid gap-1.5 ${answers.length > LONG_LIST ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}
          >
            {rows.map((ai) => {
              const got = picked.includes(ai);
              return (
                <button
                  key={ai}
                  aria-pressed={got}
                  onClick={() => sendCtrl("wkPick", { i: ai, on: !got })}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition duration-300 ease-spring active:scale-95 ${FOCUS} ${
                    got
                      ? "border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : "border-stone-200 bg-white dark:border-stone-600 dark:bg-stone-800"
                  }`}
                >
                  <span>
                    {auction?.ordered && ai < answers.length ? `${ai + 1}. ` : ""}
                    {answers[ai] ?? t("play.wkExtra")}
                  </span>
                  {got && <Check size={16} className="qn-pop shrink-0" />}
                </button>
              );
            })}
          </div>
          <Button variant="outline" className={BIG} onClick={() => sendCtrl("wkExtra")}>
            <Plus size={18} /> {t("play.wkExtra")}
          </Button>
          <Button variant="danger" className={BIG} onClick={() => sendCtrl("wkBust")}>
            {t("play.wkEndTurn")}
          </Button>
        </div>
      )}

      {/* DONE — showcase the full list, then advance */}
      {phase === "done" && (
        <div key="done" className="flex flex-col gap-3">
          <Button variant="outline" className={BIG} onClick={() => sendCtrl("wkShowAll", { on: !auction?.showAll })}>
            {auction?.showAll ? t("play.wkHideAll") : t("play.wkShowAll")}
          </Button>
          <Button className={BIG} onClick={() => sendCtrl("advance")}>
            <ArrowRight size={18} /> {t("host.next")}
          </Button>
        </div>
      )}
    </Glide>
  );
}
