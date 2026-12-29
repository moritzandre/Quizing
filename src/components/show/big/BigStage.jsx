/* ====================================================================
   THE STAGE AS VIEWERS SEE IT, in the picture of a stream
   --------------------------------------------------------------------
   They sit in front of a phone, most of them have never seen this app, and
   many have only just come in. So there is one thing at a time, on a ground of
   its own, in type that is still there after a stream has been compressed. No
   title, no scores, no clock, and nothing to press: the page around it has
   those (Picture.jsx).
   ==================================================================== */

import { useRef } from "react";
import { Trophy } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Swap from "../../Swap.jsx";
import { COVERED } from "../../ui.jsx";
import { useWindowSize } from "../../useWindowSize.js";
import BigQuestion from "./BigQuestion.jsx";
import Board from "./Board.jsx";
import Intro from "./Intro.jsx";
import Podium from "./Podium.jsx";
import Ranking from "./Ranking.jsx";
import Recap from "./Recap.jsx";
import Sign, { SIGN } from "./Sign.jsx";
import { isWide } from "./sizes.js";
import "./big.css";

/** Around everything (`p-2`, see StagePage.jsx). */
const EDGE = 8;

/**
 * @param {object} props
 * @param {object} props.room what usePresenterRoom returns
 * @param {boolean} props.loud clips are to be heard here
 * @param {number} props.scale the frame is drawn so many times as large as it is
 * @param {boolean} props.flying everybody is on the way to the first round
 * @param {boolean} props.covered the question is there, but nobody sees it yet: not before those who play
 * @param {?{id: string, content: import("react").ReactNode}} props.instead there is no game to be seen yet
 */
export default function BigStage({ room, loud, scale, flying, covered, instead }) {
  const { t } = useI18n();
  const { w, h } = useWindowSize();
  const shape = w / h;
  const wide = isWide({ w, h });
  const space = { w: w * scale - 2 * EDGE, h: h * scale - 2 * EDGE }; // pixels on the screen
  const { present, live } = room;
  // Which category a tile was from is only known as long as the board is there.
  const board = useRef(null);
  if (present?.board) board.current = { ri: present.ri, cats: present.board.cats };

  const [id, scene] = (() => {
    if (instead) return [instead.id, instead.content];
    const { stage, ri, qKey } = present;
    if (live?.showRecap) return [`recap-${live.recapRound}`, <Recap key={live.recapRound} room={room} space={space} />];
    if (live?.showStandings)
      return [
        "standings",
        <div key="standings" className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
          <Sign icon={Trophy} text={t("present.standings")} />
          <Ranking standings={live.standings} space={{ w: space.w, h: space.h - SIGN }} />
        </div>,
      ];
    if (stage === "end")
      return [
        "end",
        <Podium key="end" standings={live?.standings ?? []} space={space} pixel={(zoom) => zoom / scale} />,
      ];
    if (stage === "board" && present.board) return [`board-${ri}`, <Board key={ri} board={present.board} />];
    if (stage !== "question") return [`intro-${ri}`, <Intro key={ri} room={room} wide={wide} />];
    const at = +qKey.split("-")[2];
    const category = board.current?.ri === ri ? (board.current.cats[at]?.name ?? "") : "";
    return [
      `question-${qKey}`,
      <BigQuestion key={qKey} room={room} loud={loud} category={category} shape={shape} wide={wide} />,
    ];
  })();
  return (
    <Swap
      id={id}
      still={flying}
      className={`flex min-h-0 flex-1 flex-col ${covered && id.startsWith("question-") ? COVERED : ""}`}
    >
      {scene}
    </Swap>
  );
}
