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
import { PLATE, optionsFor, prefersReducedMotion } from "../ui.jsx";
import FaceMap from "./FaceMap.jsx";
import Fitted from "./Fitted.jsx";
import LikeViewers from "./LikeViewers.jsx";
import Intro from "./big/Intro.jsx";
import Podium from "./big/Podium.jsx";
import Recap from "./big/Recap.jsx";
import { isWide } from "./big/sizes.js";
import { chatsPlay, contentOf, nowOf, numbered, votesFor } from "./onStage.js";

/** Takes the props of `Stage`, without `corner`, and `scale` (see StageFrame.jsx). */
export default function SeatStage({ room, on, scale, ...more }) {
  const { t } = useI18n();
  const { present } = room;
  const ended = present?.stage === "end";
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
        {/* (a phone has no room for both; and on the farm, bunting hangs behind it) */}
        <span className={`qn-plate truncate farm:rounded-lg farm:px-3 farm:py-1.5 ${ended ? "" : "max-md:hidden"}`}>
          {present.quizTitle}
        </span>
        {present.total > 0 && !ended && (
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
    intro: <LikeViewers scale={scale}>{(space) => <Intro room={room} wide={isWide(space)} plays />}</LikeViewers>,
    // (that one never stands still)
    recap: prefersReducedMotion() ? null : (
      <LikeViewers scale={scale}>
        {(space, _, smaller) => <Recap key={room.live?.recapRound} room={room} space={space} smaller={smaller} />}
      </LikeViewers>
    ),
    body: {
      votes: chats && q ? (now?.revealed && votesFor(now.show, optionsFor(type, q, t).length)) || [] : null,
      grid: !now?.revealed && now?.show?.ask?.phase === "map",
      fitted: true,
      World: FaceMap,
      note: t("show.stage.soundOff"),
      hostNow: room.hostNow,
      on, // (the page around wants to know how far the question has got, see useThere.js)
    },
    fit: (question) => <Fitted again={contentOf(present, now)}>{question}</Fitted>,
    end: (
      <LikeViewers scale={scale}>
        {(space, fine) => <Podium standings={room.live?.standings ?? []} space={space} fine={fine} />}
      </LikeViewers>
    ),
  };
  return <Stage room={shown} show={show} {...more} />;
}
