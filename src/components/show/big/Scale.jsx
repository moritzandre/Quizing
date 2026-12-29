/* ====================================================================
   SOMEWHERE BETWEEN TWO ENDS (for viewers)
   --------------------------------------------------------------------
   A light wanders over the scale as long as nobody may know where it is.
   Viewers can only type where that might be, so a scale that a chat plays
   along on has numbers.
   ==================================================================== */

import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Glide from "../../Glide.jsx";
import { numbered } from "../onStage.js";
import Ask from "./Ask.jsx";
import Crowd, { CROWD } from "./Crowd.jsx";
import Fit, { SCENE } from "./Fit.jsx";
import Note, { NoteToCome } from "./Note.jsx";
import Plates, { PlatesToCome } from "./Plates.jsx";
import { scaleSizes } from "./sizes.js";

const clamp = (n) => Math.max(0, Math.min(100, n));

/** @param {import("./BigQuestion.jsx").Body} props */
export default function Scale({ q, now, revealed, reveal, voices, chats, labels, wide, again }) {
  const { lang } = useI18n();
  const [left, right] = chats ? numbered(q.left ?? "", q.right ?? "") : [q.left, q.right];
  const target = reveal?.target ?? null;
  const band = reveal?.band ?? 15;
  const lo = clamp(target - band);
  const hi = clamp(target + band);
  const guesses = target == null ? [] : voices.filter((one) => one.said !== "" && Number.isFinite(+one.said));
  const marks = guesses.map((one) => ({ ...one, value: clamp(+one.said) })).sort((a, b) => a.value - b.value);
  const pole = "max-w-[47%] rounded-2xl bg-white px-4 pt-[0.12em] leading-[1.25] dark:bg-stone-900";
  return (
    <Fit sizes={scaleSizes(wide, q.noted > 0)} again={again}>
      <Glide
        className={`${SCENE} gap-4 group-data-side/fit:flex-row group-data-side/fit:items-center group-data-side/fit:gap-8`}
      >
        <Ask key="ask" text={q.q} labels={labels} className="group-data-side/fit:w-[38%]" />
        <Glide key="scale" className="flex min-w-0 flex-col group-data-side/fit:flex-1">
          {marks.length > 0 ? (
            <Crowd key="crowd" marks={marks} className="z-1 mx-9 -mb-4" />
          ) : (
            !revealed && <span key="spare" className="qn-spare -mb-4 shrink-0" style={{ height: CROWD }} />
          )}
          <div
            key="bar"
            data-loose
            className="qn-arrive relative h-17 shrink-0 rounded-full border-4 border-white dark:border-stone-950"
            style={{ "--after": "0.3s" }}
          >
            <div className="absolute inset-0 overflow-hidden rounded-full">
              <div
                className={`absolute inset-0 bg-linear-to-r from-cyan-400 via-violet-400 to-rose-400 transition duration-700 ${revealed ? "brightness-75 saturate-50" : ""}`}
              />
              {!revealed && (
                <div className="qn-seek absolute inset-y-0 left-0 w-full" aria-hidden>
                  <div className="h-full w-48 -translate-x-1/2 bg-linear-to-r from-transparent via-white/75 to-transparent" />
                </div>
              )}
            </div>
            {/* (the faces at its ends must not stick out of the picture, so the scale begins a little further in) */}
            <div className="absolute inset-x-8 inset-y-0">
              {target != null && (
                <div
                  className="qn-widen absolute inset-y-0 bg-white/65"
                  style={{
                    left: `${lo}%`,
                    width: `${hi - lo}%`,
                    transformOrigin: `${hi > lo ? ((clamp(target) - lo) / (hi - lo)) * 100 : 50}% 50%`,
                  }}
                />
              )}
              {chats &&
                [25, 50, 75].map((n) => (
                  <span
                    key={n}
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 pt-[0.12em] text-[2.5rem] leading-none text-stone-950 transition-opacity duration-500 ${target != null && Math.abs(n - target) < 11 ? "opacity-0" : ""}`}
                    style={{ left: `${n}%` }}
                  >
                    {n}
                  </span>
                ))}
              {target != null && (
                <span
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${Math.max(2, Math.min(98, target))}%` }}
                >
                  <span
                    data-type="scale"
                    className="qn-win flex h-20 min-w-20 items-center justify-center rounded-3xl border-4 border-white bg-emerald-600 px-4 pt-1 text-[3.25rem] leading-none text-white dark:border-stone-950"
                  >
                    {new Intl.NumberFormat(lang).format(target)}
                  </span>
                </span>
              )}
            </div>
          </div>
          <div
            key="poles"
            className="qn-arrive mt-4 flex shrink-0 items-start justify-between gap-6 text-(length:--say)"
            style={{ "--after": "0.4s" }}
          >
            <span className={`flex items-center gap-2 text-left ${pole}`}>
              <ArrowLeft className="-mt-[0.12em] size-[0.9em] shrink-0" strokeWidth={3} />
              <span data-lines="say">{left}</span>
            </span>
            <span className={`flex items-center gap-2 text-right ${pole}`}>
              <span data-lines="say">{right}</span>
              <ArrowRight className="-mt-[0.12em] size-[0.9em] shrink-0" strokeWidth={3} />
            </span>
          </div>
          {guesses.length > 0 ? (
            <Plates key="plates" voices={guesses} says={(one) => one.said} className="mt-5" />
          ) : (
            !revealed && (
              <div key="to-come" className="qn-spare mt-5">
                <PlatesToCome n={now?.standings?.length ?? 0} />
              </div>
            )
          )}
          {reveal?.note ? (
            <Note key="note" text={reveal.note} after="1.6s" className="mt-5" />
          ) : (
            !revealed && <NoteToCome key="note-to-come" noted={q.noted} className="mt-5" />
          )}
        </Glide>
      </Glide>
    </Fit>
  );
}
