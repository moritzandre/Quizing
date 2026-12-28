/* ====================================================================
   A QUESTION THAT IS ANSWERED OUT LOUD (for viewers): nothing but words
   ==================================================================== */

import Glide from "../../Glide.jsx";
import Ask from "./Ask.jsx";
import Fit, { SCENE } from "./Fit.jsx";
import Solution from "./Solution.jsx";
import { SPOKEN } from "./sizes.js";

/** @param {import("./BigQuestion.jsx").Body} props */
export default function Spoken({ type, q, reveal, labels, again }) {
  return (
    <Fit sizes={SPOKEN} again={again}>
      <Glide className={`${SCENE} gap-7`}>
        <Ask key="ask" text={type === "jeopardy" ? q.clue : q.q} labels={labels} />
        {reveal?.answer ? (
          <Solution key="answer" text={reveal.answer} />
        ) : (
          <span key="spare" className="qn-spare h-[calc(var(--say)*1.08+2rem)]" />
        )}
      </Glide>
    </Fit>
  );
}
