/* ====================================================================
   THE GAME OF A SHOW, on the host's page
   --------------------------------------------------------------------
   The same game as in a living room (PlayView.jsx), with the show's panel
   beside it: as a column where there is room for one, otherwise as a drawer.
   What the game needs to be played in front of an audience, and nobody in a
   living room has to load, it gets from here (`parts`).
   ==================================================================== */

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import "../../i18n/show/game.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { soundElsewhere } from "../../lib/sound.js";
import { createClips } from "../../lib/stream/clips.js";
import ErrorBoundary from "../ErrorBoundary.jsx";
import PlayView from "../PlayView.jsx";
import { Button, IconButton, cardCls } from "../ui.jsx";
import { useStore } from "../useStore.js";
import { useWindowSize } from "../useWindowSize.js";
import AirLine from "./AirLine.jsx";
import CopyResult from "./CopyResult.jsx";
import HostDeck from "./HostDeck.jsx";
import HostJudge from "./HostJudge.jsx";
import HostPad from "./HostPad.jsx";
import HowTo from "./HowTo.jsx";
import Ready from "./Ready.jsx";
import ShowPanel from "./ShowPanel.jsx";
import ToTheEnd from "./ToTheEnd.jsx";
import TwitchNow from "./TwitchNow.jsx";
import { useAbout } from "./useAbout.js";
import { useTwitchAccount } from "./useTwitchAccount.js";

const PARTS = { AirLine, CopyResult, HostDeck, HostJudge, HostPad, HowTo, Ready, ToTheEnd, createClips };

/** From this width (px) on, the panel stands beside the game. */
const ROOM_FOR_BOTH = 1240;
const COLUMN = "22rem";
const GROUND = "border-l border-stone-200 bg-stone-50 dark:border-stone-700 dark:bg-stone-950";

/**
 * @param {object} props All that PlayView takes, and among it:
 * @param {object} props.show the conductor of the chats
 * @param {object} props.room what useHostRoom returns
 */
export default function ShowGame({ show, room, ...game }) {
  const { t } = useI18n();
  const { settings, rehearsal, names } = useStore(show);
  const twitch = useTwitchAccount();
  const about = useAbout({ show, room, ...game });
  const invited = room.guests.filter(({ role, standing }) => role === "guest" && standing !== "waiting");
  const beside = useWindowSize().w >= ROOM_FOR_BOTH;
  const [wish, setWish] = useState(null); // {beside, open}: how the host wants it, as long as the window stays like this
  const open = wish?.beside === beside ? wish.open : beside;
  const turn = (yes) => setWish({ beside, open: yes });

  // The streamer hears the game through OBS then, and not twice.
  const silent = settings.sound === "picture";
  useEffect(() => (silent ? soundElsewhere() : undefined), [silent]);

  const panel = (
    <ErrorBoundary
      instead={(again) => (
        <div className={`${cardCls} m-1 p-4 text-center text-sm`}>
          <p>{t("show.game.sideFailed")}</p>
          <Button variant="outline" className="mt-3 px-4 py-2" onClick={again}>
            {t("error.tryAgain")}
          </Button>
        </div>
      )}
    >
      <ShowPanel
        data={room.hostShow}
        names={names}
        find={show.find}
        act={room.panel}
        where="host"
        live={about}
        status={room.status}
        question={
          <TwitchNow
            key="twitch"
            twitch={twitch}
            game={game.game}
            rehearsal={rehearsal}
            guests={[...new Set(invited.map(({ channel }) => channel).filter(Boolean))]}
          />
        }
      />
    </ErrorBoundary>
  );
  // Enter goes on, and space buzzes. So a button that was clicked lets go of the keys again: otherwise they would press
  // it once more. (Whoever gets there with the keyboard keeps it.)
  const letGo = (e) => e.detail > 0 && e.target.closest("button, a")?.blur();
  return (
    <div className="flex h-[100dvh]" style={{ "--side": open && beside ? COLUMN : "0px" }} onClickCapture={letGo}>
      <div className="min-w-0 flex-1">
        <PlayView {...game} show={show} room={room} parts={PARTS} side={{ open, turn }} />
      </div>
      {/* (above everything that may lie over the game: a break must always be one click away. And the effects of the
          game end where it begins, see scene/fxStage.js) */}
      {open && beside && (
        <aside
          data-no-fx
          aria-label={t("show.game.panel")}
          className={`qn-scroll z-60 h-full w-(--side) shrink-0 overflow-y-auto p-3 ${GROUND}`}
        >
          {panel}
        </aside>
      )}
      {open && !beside && (
        <aside
          data-no-fx
          aria-label={t("show.game.panel")}
          className={`qn-arrive fixed inset-y-0 right-0 z-60 flex w-88 max-w-[94vw] flex-col shadow-2xl ${GROUND}`}
        >
          <IconButton label={t("common.close")} onClick={() => turn(false)} className="mr-2 mt-2 self-end">
            <X size={18} />
          </IconButton>
          {/* (the frames of an edition may stand out from their cards: the room for that has to scroll along) */}
          <div className="qn-scroll min-h-0 flex-1 overflow-y-auto p-2">{panel}</div>
        </aside>
      )}
    </div>
  );
}
