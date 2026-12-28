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
import Swap from "../../Swap.jsx";
import BigQuestion from "./BigQuestion.jsx";
import "./big.css";

/**
 * @param {object} props
 * @param {object} props.room what usePresenterRoom returns
 * @param {boolean} props.loud clips are to be heard here
 * @param {boolean} props.flying everybody is on the way to the first round
 * @param {?{id: string, content: import("react").ReactNode}} props.instead there is no game to be seen yet
 */
export default function BigStage({ room, loud, flying, instead }) {
  const { present } = room;
  // Which category a tile was from is only known as long as the board is there.
  const board = useRef(null);
  if (present?.board) board.current = { ri: present.ri, cats: present.board.cats };

  const [id, scene] = (() => {
    if (instead) return [instead.id, instead.content];
    if (present.stage !== "question") return [`${present.stage}-${present.ri}`, null];
    const { qKey, ri } = present;
    const at = +qKey.split("-")[2];
    const category = board.current?.ri === ri ? (board.current.cats[at]?.name ?? "") : "";
    return [`question-${qKey}`, <BigQuestion key={qKey} room={room} loud={loud} category={category} />];
  })();
  return (
    <Swap id={id} still={flying} className="flex min-h-0 flex-1 flex-col">
      {scene}
    </Swap>
  );
}
