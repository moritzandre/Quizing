/* ====================================================================
   THE STAGE AS A GUEST SEES IT, at a desk of their own
   --------------------------------------------------------------------
   The same as on the TV of a living room (Stage.jsx). What a show has more
   than that is added here: chats that vote for some seconds after the table
   is done, that need signs in front of the options and fields on the map;
   and rounds that are played without phones.
   ==================================================================== */

import { MessagesSquare } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import Stage from "../Stage.jsx";
import { PLATE, optionsFor } from "../ui.jsx";
import Fitted from "./Fitted.jsx";
import { chatsPlay, contentOf, howTo, nowOf, numbered, peoplePlay, votesFor } from "./onStage.js";

/** Takes the props of `Stage`, without `corner`. */
export default function SeatStage({ room, ...more }) {
  const { t } = useI18n();
  const { present } = room;
  const now = nowOf(room);
  const chats = chatsPlay(room);
  const type = present?.roundType;
  const { q } = present ?? {};

  let shown = room;
  if (q && type === "spectrum" && chats) {
    const [left, right] = numbered(q.left, q.right);
    shown = { ...room, present: { ...present, q: { ...q, left, right } } };
  }

  const show = {
    head: present && (
      <>
        <span className="truncate">{present.quizTitle}</span>
        {present.total > 0 && present.stage !== "end" && (
          <span className={`shrink-0 text-sm font-semibold tracking-normal ${PLATE}`}>
            {t("play.roundProgress", { n: present.ri + 1, total: present.total })}
          </span>
        )}
      </>
    ),
    wait: now?.closing && present?.stage === "question" && (
      <span
        key="wait"
        className="qn-pop inline-flex items-center gap-[0.5em] rounded-full bg-indigo-600 px-[0.9em] py-[0.3em] text-lg font-bold text-white"
      >
        <MessagesSquare className="size-[1.1em]" />
        {t(now.show?.chats.length > 1 ? "show.stage.chatsVote" : "show.stage.chatVotes")}
      </span>
    ),
    how: type
      ? howTo(present, chats)
          .map((key) => t(key))
          .join(" ")
      : "",
    rules: { speed: peoplePlay(room) ? "show.stage.quick" : null },
    body: {
      votes: now?.revealed && q ? votesFor(now.show, optionsFor(type, q, t).length) : null,
      grid: !now?.revealed && now?.show?.ask?.phase === "map",
      note: t("show.stage.soundOff"),
    },
    fit: (question) => <Fitted again={contentOf(present, now)}>{question}</Fitted>,
  };
  return <Stage room={shown} show={show} {...more} />;
}
