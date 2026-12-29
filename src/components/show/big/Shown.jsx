/* ====================================================================
   A PICTURE OR A CLIP, AND WHAT IS ASKED ABOUT IT (for viewers)
   --------------------------------------------------------------------
   As large as the stage lets it be: beside the question where there is width,
   below it where there is height. Its place stays the same when the answer is
   out. "What is it?" isn't worth keeping then: the board says what it was.
   ==================================================================== */

import { clipEnd, clipLadderActive, onlyHeard } from "../../../lib/model.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import FusionImage from "../../FusionImage.jsx";
import Glide from "../../Glide.jsx";
import MediaPlayer from "../../MediaPlayer.jsx";
import MorphImage from "../../MorphImage.jsx";
import QuizPicture from "../../QuizPicture.jsx";
import Ask from "./Ask.jsx";
import Fit, { SHRINKS } from "./Fit.jsx";
import Medium from "./Medium.jsx";
import Solution from "./Solution.jsx";
import { shownSizes } from "./sizes.js";

/** What there is to see, as large as its parent. */
function Exhibit({ type, q, now, cards, revealed, loud, hostNow }) {
  const step = now?.step ?? 0;
  if (type === "image") return <QuizPicture url={q.url} revealed={revealed} />;
  if (type === "morph") {
    const progress = now?.review ? 1 : (now?.morphProgress ?? 0);
    return <MorphImage url={q.url} effect={q.effect} progress={progress} revealed={revealed} />;
  }
  if (type === "fusion")
    return <FusionImage urlA={q.urlA} urlB={q.urlB} steps={q.steps} step={step} revealed={revealed} />;
  if (type === "jeopardy") return <Medium medium={cards[0]} n={0} now={now} loud={loud} hostNow={hostNow} />;
  const parts = clipLadderActive(q) ? q.steps + 1 : 0;
  return (
    <MediaPlayer
      fill
      stage={loud}
      hostNow={hostNow}
      url={q.url}
      audioOnly={!!q.audioOnly}
      reverse={!!q.reverse}
      revealed={revealed}
      start={q.start}
      end={revealed ? q.end : clipEnd(q, step)}
      slices={parts ? { step, parts, values: q.values, end: q.end } : null}
      transport={now?.transport ?? null}
      controls={false}
      volume={now?.volume ?? 100}
    />
  );
}

/** What it says where the author has asked nothing in particular. */
const WHAT = { video: "show.stage.watch", fusion: "play.whoOrWhat" };

/** @param {import("./BigQuestion.jsx").Body} props */
export default function Shown({ type, q, qKey, now, cards, revealed, reveal, labels, wide, loud, hostNow, again }) {
  const { t } = useI18n();
  const asked = type === "jeopardy" ? q.clue : ["morph", "fusion"].includes(type) ? "" : q.q;
  const clip = type === "video" || type === "clip";
  const what = clip && (!loud || onlyHeard(q)) ? "show.stage.listen" : (WHAT[type] ?? "play.whatIsThis");
  const answer = reveal?.answer || null;
  const over = !wide && !!asked; // above each other, there is only room for the answer on the lower edge of the picture
  return (
    <Fit sizes={shownSizes(wide, !!asked)} again={again}>
      <Glide className={`flex min-h-0 flex-1 ${wide ? "items-center gap-8" : "flex-col gap-6"}`}>
        <Glide
          key="words"
          className={`flex shrink-0 flex-col gap-6 ${wide ? `order-2 w-(--share) group-data-settled/fit:transition-[width] ${SHRINKS}` : ""}`}
        >
          <Ask key="ask" text={asked || t(what)} labels={labels} answer={asked ? null : answer} />
          {wide &&
            asked &&
            (answer ? (
              <Solution key="answer" text={answer} />
            ) : (
              <span key="spare" className="qn-spare h-[calc(var(--say)*1.08+2rem)]" />
            ))}
        </Glide>
        <div key="exhibit" className="relative min-h-[46%] min-w-0 flex-1 self-stretch">
          <div
            key={qKey}
            data-loose
            className={`qn-media qn-arrive absolute inset-x-0 top-0 rounded-[1.75rem] [container-type:size] ${over ? "bottom-10" : "bottom-0"} ${over && answer ? "qn-under" : ""}`}
          >
            <Exhibit {...{ type, q, now, cards, revealed, loud, hostNow }} />
          </div>
          {over && answer && (
            <Solution text={answer} className="absolute bottom-0 left-1/2 w-max max-w-[94%] -translate-x-1/2" />
          )}
        </div>
      </Glide>
    </Fit>
  );
}
