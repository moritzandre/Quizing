/* ====================================================================
   THE CLOSEST GUESS (for viewers)
   --------------------------------------------------------------------
   A question mark until the number may be seen. Then its reels come to a
   stand, everybody walks up to it on a track that gets hotter towards the
   middle, and below that it says what they had guessed.
   ==================================================================== */

import { ArrowLeft, ArrowRight } from "lucide-react";
import { guessSpots, numberGlyphs, writeNumber } from "../../../lib/guess.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Glide from "../../Glide.jsx";
import NumberTiles from "../../NumberTiles.jsx";
import Ask from "./Ask.jsx";
import Crowd, { CROWD } from "./Crowd.jsx";
import Fit, { SCENE } from "./Fit.jsx";
import Note, { NoteToCome } from "./Note.jsx";
import Plates, { PlatesToCome } from "./Plates.jsx";
import { guessSizes } from "./sizes.js";

const HEAT =
  "bg-[linear-gradient(90deg,var(--color-sky-400),var(--color-violet-400)_22%,var(--color-rose-500)_40%,var(--color-amber-300)_50%,var(--color-rose-500)_60%,var(--color-violet-400)_78%,var(--color-sky-400))]";

/** Cold at both ends, hot in the middle, where the truth is. The closest one comes last. */
function Track({ guesses, truth }) {
  const { t } = useI18n();
  const far = [...guesses].sort((a, b) => Math.abs(b.said - truth) - Math.abs(a.said - truth));
  const spots = guessSpots(
    far.map((one) => +one.said),
    truth,
  );
  const marks = far.map((one, i) => ({
    ...one,
    value: spots[i],
    from: spots[i] === 50 ? undefined : spots[i] < 50 ? 0 : 100,
  }));
  return (
    <>
      <Crowd marks={marks} className="z-1 -mb-2.5 mx-8" />
      {/* (it mustn't get wider than its place, not even for a moment: there the picture ends) */}
      <div className="qn-widen relative" style={{ "--after": "0.2s", animationTimingFunction: "var(--ease-glide)" }}>
        <div
          className={`flex h-13 items-center justify-between rounded-full border-4 border-white px-4 text-[2rem] leading-none text-stone-950 dark:border-stone-950 ${HEAT}`}
        >
          <span className="flex items-center gap-1.5">
            <ArrowLeft className="size-8" strokeWidth={3} /> {t("play.tooLow")}
          </span>
          <span className="flex items-center gap-1.5">
            {t("play.tooHigh")} <ArrowRight className="size-8" strokeWidth={3} />
          </span>
        </div>
        <span className="absolute -inset-y-1.5 left-1/2 w-3.5 -translate-x-1/2 rounded-full border-4 border-white bg-stone-950" />
      </div>
    </>
  );
}

/** @param {import("./BigQuestion.jsx").Body} props */
export default function Guesses({ q, now, revealed, reveal, voices, labels, wide, again }) {
  const { lang } = useI18n();
  const truth = Number.isFinite(reveal?.answer) ? reveal.answer : null;
  const guesses = voices.filter((one) => one.said !== "" && Number.isFinite(+one.said));
  // how many tiles wide the number is
  const long = truth == null ? 1 : numberGlyphs(truth, lang).reduce((sum, glyph) => sum + (glyph.digit ? 1 : 0.4), 0);
  const track = truth != null && guesses.length > 0;
  // above each other: on a narrow stage, and beside a long question
  const below = wide ? "group-data-side/fit:flex-col" : "flex-col";
  return (
    <Fit sizes={guessSizes(wide, q.noted > 0)} again={again}>
      <Glide
        className={`${SCENE} gap-6 group-data-side/fit:flex-row group-data-side/fit:items-center group-data-side/fit:gap-8`}
      >
        <Ask key="ask" text={q.q} labels={labels} className="group-data-side/fit:w-[38%]" />
        <Glide key="rest" className="flex min-w-0 flex-col gap-6 group-data-side/fit:flex-1">
          <Glide key="number" className={`flex items-center justify-center gap-x-9 gap-y-4 ${below}`}>
            {/* (the question mark becomes the first digit, and that one stands further to the left) */}
            <Glide
              key="tiles"
              className={`flex shrink-0 items-center justify-center gap-4 ${wide ? "w-[43%] group-data-side/fit:w-full" : "w-full"} ${truth == null ? "" : "qn-right"}`}
            >
              <div className="min-w-0" style={{ flex: `0 1 calc(var(--tiles) * ${long / 0.96})` }}>
                <NumberTiles value={truth} />
              </div>
              {q.unit && (
                <span className="qn-arrive max-w-[45%] shrink-0 rounded-2xl bg-white px-4 pt-[0.12em] text-(length:--say) leading-[1.35] text-stone-900 dark:bg-stone-900 dark:text-white">
                  {q.unit}
                </span>
              )}
            </Glide>
            {track ? (
              <div
                key="track"
                className={`min-w-0 group-data-bare/fit:hidden ${wide ? "flex-1 group-data-side/fit:w-full group-data-side/fit:flex-none" : "w-full"}`}
              >
                <Track guesses={guesses} truth={truth} />
              </div>
            ) : (
              !revealed && (
                <span
                  key="spare"
                  className="qn-spare w-0 shrink-0 group-data-bare/fit:hidden!"
                  style={{ height: `calc(${CROWD} + 2.625rem)` }}
                />
              )
            )}
          </Glide>
          {track ? (
            <Plates key="plates" voices={guesses} after="1.2s" says={(one) => writeNumber(+one.said, lang)} />
          ) : (
            !revealed && <PlatesToCome key="to-come" n={now?.standings?.length ?? 0} />
          )}
          {reveal?.note ? (
            <Note key="note" text={reveal.note} after="2s" />
          ) : (
            !revealed && <NoteToCome key="note-to-come" noted={q.noted} />
          )}
        </Glide>
      </Glide>
    </Fit>
  );
}
