/* ====================================================================
   A QUESTION AND ITS OPTIONS (for viewers)
   --------------------------------------------------------------------
   In front of every option there is a key with what a viewer types. Once the
   answer is out, nothing moves: the bars of the votes grow behind the texts,
   and whoever chose an option looks over its edge.
   ==================================================================== */

import { Check } from "lucide-react";
import { crowdWinners } from "../../../lib/model.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { AnimatedNumber, Avatar, optionsFor, Words } from "../../ui.jsx";
import Glide from "../../Glide.jsx";
import { percentages, votesFor } from "../onStage.js";
import Ask from "./Ask.jsx";
import Fit, { SCENE } from "./Fit.jsx";
import { optionSizes } from "./sizes.js";

const LETTERS = "ABCDEFGH";

const LOOKS = {
  open: "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900",
  right: "border-emerald-500 bg-emerald-50 text-stone-950 dark:border-emerald-500 dark:bg-emerald-950 dark:text-white",
  crowd: "border-(--key) bg-white dark:bg-stone-900",
  wrong: "border-stone-200 bg-white text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300",
};
const BARS = {
  right: "bg-emerald-300 dark:bg-emerald-700",
  crowd: "bg-[color-mix(in_oklab,var(--key)_34%,var(--color-white))] dark:bg-(--key)",
  wrong: "bg-stone-300 dark:bg-stone-700",
};

/** The key in front of it. (Where the crowd's bar has its colour, it is turned around.) */
const SIGNS = {
  right: "bg-emerald-600 text-white",
  wrong: "bg-stone-500 text-white dark:bg-stone-600",
  crowd: "bg-(--key) text-white dark:bg-white dark:text-(--key)",
};

/** One option. `won` = it is the right one, or the one that counts. */
function Option({ n, sign, text, look, percent, reserved, faces, counting }) {
  const won = look === "right" || look === "crowd";
  return (
    <div style={{ "--n": n }} className="relative">
      <div
        className={`relative isolate flex h-full items-center gap-5 rounded-[1.75rem] border-4 px-4 py-2.5 text-left transition-colors duration-500 group-data-[cols=1]/fit:py-1 ${LOOKS[look]} ${won ? "qn-win" : ""} ${counting ? "qn-counting" : ""}`}
      >
        {percent != null && (
          <span className="absolute inset-0 -z-10 overflow-hidden rounded-[1.5rem]">
            <span
              className={`qn-widen absolute inset-y-0 left-0 origin-left ${BARS[look]}`}
              style={{ width: `${percent}%`, "--after": "0.35s" }}
            />
          </span>
        )}
        <span
          className={`relative flex h-[max(1.32em,2.75rem)] min-w-[max(1.32em,2.75rem)] shrink-0 items-center justify-center rounded-2xl px-1.5 text-(length:--say) transition-colors duration-500 ${
            SIGNS[look] ?? "bg-(--key) text-white"
          }`}
        >
          <span className="font-pixel text-[2.5rem] leading-none group-data-plain/fit:text-[2rem]">{sign}</span>
          {/* (far enough out for the letter to stay the one that they have typed) */}
          {look === "right" && (
            <span
              data-loose
              className="qn-pop absolute -left-5.5 -top-4.5 flex size-9 items-center justify-center rounded-full border-4 border-emerald-600 bg-white text-emerald-600"
            >
              <Check className="size-5" strokeWidth={5} />
            </span>
          )}
        </span>
        <span
          data-type="option"
          data-lines="say"
          className="min-w-0 flex-1 pt-[0.08em] text-(length:--say) leading-[1.08] [overflow-wrap:anywhere]"
        >
          {text}
        </span>
        {reserved && (
          <span className="min-w-[2.6em] shrink-0 pt-[0.08em] text-right text-[max(2rem,calc(var(--say)*0.86))] leading-none tabular-nums">
            {percent != null && (
              <span className="qn-pop inline-block" style={{ animationDelay: "0.35s" }}>
                <AnimatedNumber value={percent} from={0} />
                <span className="text-[max(0.75em,2rem)]"> %</span>
              </span>
            )}
          </span>
        )}
      </div>
      {/* (Above the percentage: what the option says doesn't reach that far. In a list they are so
          small that no hat gets in the way of the number above it.) */}
      {faces.length > 0 && (
        <span
          data-loose
          className="qn-stagger absolute -top-9 right-5 flex -space-x-3 [--face:3.5rem] group-data-plain/fit:-top-6.5 group-data-plain/fit:[--face:2.75rem] group-data-[cols=1]/fit:-top-5 group-data-[cols=1]/fit:-space-x-2 group-data-[cols=1]/fit:[--face:2.25rem]"
          style={{ "--after": "0.6s" }}
        >
          {faces.map((one) => (
            <span key={one.id}>
              <Avatar {...one} size="var(--face)" />
            </span>
          ))}
        </span>
      )}
    </div>
  );
}

/** What the crowd has said is neither right nor wrong. */
const OPINION = { majority: "play.crowdMajority", minority: "play.crowdMinority", poll: "play.crowdPoll" };

/** @param {import("./BigQuestion.jsx").Body} props */
export default function Choice({ type, q, now, revealed, reveal, voices, labels, wide, again }) {
  const { t } = useI18n();
  const options = optionsFor(type, q, t);
  const crowd = type === "crowdsays";
  const tally = revealed && crowd && now.tally;
  const percent = !revealed
    ? null
    : tally
      ? percentages(options.map((_, i) => tally[i] || 0))
      : votesFor(now.show, options.length);
  const winners = crowd ? (tally ? crowdWinners(tally, q.mode) : []) : [reveal?.correct];
  const look = (i) => {
    if (!revealed || (crowd && !winners.length)) return "open";
    return !winners.includes(i) ? "wrong" : crowd ? "crowd" : "right";
  };
  const verdict = revealed && crowd && [{ id: "crowd", text: t(OPINION[q.mode] ?? OPINION.majority), look: "key" }];
  return (
    <Fit sizes={optionSizes(options.length, wide)} again={again}>
      <Glide
        className={`${SCENE} gap-11 group-data-side/fit:flex-row group-data-side/fit:items-center group-data-[cols=1]/fit:gap-7`}
      >
        <Ask key="ask" text={q.q} labels={verdict || labels} className="group-data-side/fit:w-[40%]" />
        <Glide key="rest" className="flex min-w-0 flex-col gap-7 group-data-side/fit:flex-1 group-data-side/fit:pt-8">
          <div
            key="options"
            className="qn-stagger grid auto-rows-fr grid-cols-(--cols) gap-x-7 gap-y-9 group-data-plain/fit:auto-rows-auto group-data-[cols=1]/fit:gap-y-3.5"
            style={{ "--after": "0.3s" }}
          >
            {options.map((text, i) => (
              <Option
                key={i}
                n={i}
                sign={q.signs?.[i] ?? LETTERS[i]}
                text={text}
                look={look(i)}
                percent={percent?.[i] ?? null}
                reserved={!!q.signs || crowd}
                faces={voices.filter((one) => one.said === i)}
                counting={now?.closing && !revealed}
              />
            ))}
          </div>
          {reveal?.note ? (
            <p
              key="note"
              data-lines="reply"
              className="qn-arrive mx-auto w-fit max-w-full rounded-3xl bg-white/95 px-7 pb-1 pt-2.5 text-center text-balance text-(length:--reply,2.25rem) leading-[1.15] text-stone-800 dark:bg-stone-950/90 dark:text-stone-100"
              style={{ "--after": "0.8s" }}
            >
              <Words text={reveal.note} />
            </p>
          ) : (
            type !== "choice" && !crowd && !revealed && <span key="spare" className="qn-spare h-25" />
          )}
        </Glide>
      </Glide>
    </Fit>
  );
}
