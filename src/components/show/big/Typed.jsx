/* ====================================================================
   A QUESTION WHOSE ANSWER IS TYPED (for viewers)
   --------------------------------------------------------------------
   Maybe there are the letters it is made of, in the wrong order. Afterwards
   it says who had it. What the others have typed is nobody's business.
   ==================================================================== */

import { letterTiles } from "../../../lib/model.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Glide from "../../Glide.jsx";
import LetterTiles from "../../LetterTiles.jsx";
import Ask from "./Ask.jsx";
import Fit, { SCENE } from "./Fit.jsx";
import Note, { NoteToCome } from "./Note.jsx";
import Plates, { PlatesToCome } from "./Plates.jsx";
import Solution from "./Solution.jsx";
import { typedSizes } from "./sizes.js";

/** @param {import("./BigQuestion.jsx").Body} props */
export default function Typed({ q, qKey, now, revealed, reveal, voices, labels, wide, again }) {
  const { t } = useI18n();
  const answer = reveal?.answer || null;
  const spelled = !!q.letters && letterTiles(q.letters, answer).solved; // (then the tiles are the answer)
  // A chat has it as a whole when most of it does. How many that were is worth telling in any case.
  const knew = voices.filter((one) => one.pts > 0 || (one.chat?.share ?? 0) > 0);
  return (
    <Fit sizes={typedSizes(wide, q.noted > 0)} again={again}>
      <Glide
        className={`${SCENE} gap-7 group-data-side/fit:flex-row group-data-side/fit:items-center group-data-side/fit:gap-8`}
      >
        <Ask key="ask" text={q.q} labels={labels} className="group-data-side/fit:w-[40%]" />
        <Glide key="rest" className="flex min-w-0 flex-col gap-7 group-data-side/fit:flex-1">
          {q.letters && (
            <LetterTiles
              key={`tiles-${qKey}`}
              letters={q.letters}
              answer={answer}
              className={spelled ? "qn-right" : ""}
            />
          )}
          {answer && !spelled && <Solution key="answer" text={answer} />}
          {!revealed && !q.letters && <span key="spare" className="qn-spare h-[calc(var(--say)*1.08+2rem)]" />}
          {revealed ? (
            knew.length > 0 ? (
              <Plates
                key="who"
                voices={knew}
                says={({ chat }) => (chat?.share == null ? null : `${Math.round(chat.share * 100)} %`)}
              />
            ) : (
              <p
                key="nobody"
                className="qn-arrive mx-auto rounded-full bg-white px-7 pt-1 text-[2.5rem] leading-[1.45] dark:bg-stone-900"
                style={{ "--after": "0.9s" }}
              >
                {t("show.stage.nobody")}
              </p>
            )
          ) : (
            <PlatesToCome key="to-come" n={now?.standings?.length ?? 0} />
          )}
          {reveal?.note ? (
            <Note key="note" text={reveal.note} after="1.6s" />
          ) : (
            !revealed && <NoteToCome key="note-to-come" noted={q.noted} />
          )}
        </Glide>
      </Glide>
    </Fit>
  );
}
