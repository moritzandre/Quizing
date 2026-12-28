/* ====================================================================
   WHO CAN NAME THE MOST? (for viewers)
   --------------------------------------------------------------------
   First the bids, then a place for everything that has to be named, and in
   the end whether it was enough. The seconds for the next answer belong to
   the round and not to the question, so they are here, on the board's edge.
   ==================================================================== */

import { Check } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { Avatar } from "../../ui.jsx";
import Glide from "../../Glide.jsx";
import Ask from "./Ask.jsx";
import Fit, { SCENE } from "./Fit.jsx";
import { chipSizes } from "./sizes.js";

/** From here on the clock beats. */
const SOON = 5;

/** The highest bid so far. It jumps with every new one. */
function Bid({ who, text }) {
  return (
    <div className="qn-pop mx-auto w-fit max-w-full">
      <div className="flex items-center gap-6 rounded-full border-[6px] border-white bg-(--key) py-2 pl-2.5 pr-12 text-[max(var(--ask),4rem)] leading-none text-white dark:border-stone-900">
        <Avatar {...who} size="6.5rem" className="qn-hop" />
        <span className="min-w-0 pt-[0.1em]">{text}</span>
      </div>
    </div>
  );
}

/** Something that was named, or a place for it. */
function Chip({ n = null, text = "", hit = false }) {
  if (!text)
    return (
      <span className="flex h-[1.5em] min-w-[2.2em] items-center justify-center rounded-2xl border-4 border-dashed border-stone-500/70 bg-white/70 text-stone-600 dark:border-stone-400/60 dark:bg-stone-950/60 dark:text-stone-300">
        {n}
      </span>
    );
  return (
    <span
      className={`flex max-w-full items-center gap-[0.35em] rounded-2xl border-4 px-[0.55em] pt-[0.1em] leading-[1.25] ${
        hit
          ? "border-emerald-500 bg-emerald-100 text-stone-950 dark:bg-emerald-950 dark:text-white"
          : "border-stone-200 bg-white text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
      }`}
    >
      {hit && (
        <Check className="-mt-[0.1em] size-[0.8em] shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={4} />
      )}
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {n != null && `${n}. `}
        {text}
      </span>
    </span>
  );
}

/** @param {import("./BigQuestion.jsx").Body} props */
export default function Auction({ q, now, labels, again }) {
  const { t } = useI18n();
  const deal = now?.whoknows ?? { phase: "auction" }; // (how far it is comes a moment after the question)
  const { phase, winner, winnerId, claimed = 0, picked = [], per = 0, secsLeft = 0, total = 0 } = deal;
  const everything = (phase === "done" && deal.showAll && deal.answers) || [];
  const named = new Set(picked.map((one) => one.i));
  const soon = secsLeft <= SOON;
  const edge =
    phase === "answering" && winner
      ? [
          { id: "who", who: winner, text: `${winner.name} ${t("play.wkClaimsN", { n: claimed })}`, look: "key" },
          { id: "clock", text: `${Math.max(0, secsLeft)} s`, look: soon ? "red" : "gold", beats: soon },
        ]
      : [...labels, total > 0 && { id: "total", text: t("play.wkTotal", { n: total }) }].filter(Boolean);
  const delivered = deal.result === "deliver";
  return (
    <Fit sizes={chipSizes(everything.length || claimed)} again={again}>
      <Glide className={`${SCENE} gap-6`}>
        <Ask key="ask" text={q.q} labels={edge} />
        {phase === "auction" &&
          (winner ? (
            <Bid
              key={`${winnerId} ${claimed}`}
              who={winner}
              text={t("play.wkBids", { name: winner.name, n: claimed })}
            />
          ) : (
            <p
              key="open"
              className="qn-arrive mx-auto rounded-full bg-white px-9 pt-1.5 text-[3.25rem] leading-[1.45] dark:bg-stone-900"
              style={{ "--after": "0.4s" }}
            >
              {t("play.wkAuctionTitle")}
            </p>
          ))}
        {phase === "done" && (
          <p key="result" className="mx-auto max-w-full">
            <span
              className={`block rounded-[2rem] border-4 px-9 pt-1.5 text-center text-[3.5rem] leading-[1.35] text-white ${
                delivered ? "qn-win border-white bg-emerald-600" : "qn-shake border-white bg-red-600"
              }`}
            >
              {t(delivered ? "play.wkDelivered" : "play.wkBust", { n: picked.length * per })}
            </span>
          </p>
        )}
        {phase !== "auction" && (
          <div
            key="chips"
            className="qn-stagger flex flex-wrap justify-center gap-3 text-(length:--say)"
            style={{ "--after": "0.2s" }}
          >
            {everything.length > 0
              ? everything.map((text, i) => (
                  <div key={i} className="max-w-full">
                    <Chip n={deal.ordered ? i + 1 : null} text={text} hit={named.has(i)} />
                  </div>
                ))
              : Array.from({ length: Math.max(claimed, picked.length) }, (_, i) => (
                  <div key={`${i} ${picked[i]?.text ?? ""}`} className="max-w-full">
                    {picked[i] ? <Chip text={picked[i].text} hit /> : <Chip n={i + 1} />}
                  </div>
                ))}
          </div>
        )}
      </Glide>
    </Fit>
  );
}
