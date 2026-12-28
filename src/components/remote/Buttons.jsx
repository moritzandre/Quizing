/* ====================================================================
   THE REMOTE: everything there is to press but the points
   --------------------------------------------------------------------
   Always just those that do something at this moment. They are of three
   kinds: the ones that lead on, what this round has to be played with, and
   those for the odd case. In a living room, the TV is a part of it. A show
   has none, and some buttons work differently in front of an audience:
   those come with `show`.
   ==================================================================== */

import {
  ArrowRight,
  BarChart3,
  Bell,
  Check,
  Eye,
  Lightbulb,
  Maximize,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Tv,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { boardDone } from "../../lib/model.js";
import { tvNews } from "../../lib/screens.js";
import { Lamp, Toggle } from "../Devices.jsx";
import Glide from "../Glide.jsx";
import JeopardyBoard from "../JeopardyBoard.jsx";
import { Button, ON_SCENE, SetOffIcon, cardCls } from "../ui.jsx";
import Auction from "./Auction.jsx";
import Figure from "./Figure.jsx";
import TopBoard from "./TopBoard.jsx";
import { HALF, WIDE } from "./looks.js";

/** "on" leads on, "round" = what this round is played with (the board, a list, a clip), "rest" = for the odd case. */
const KINDS = ["on", "round", "rest"];

/** What the button says that takes the next step of a ladder. */
function ladderWord({ type, now, morphProgress }) {
  if (type === "clip") return "play.extendClip";
  if (type === "connect") return "play.nextClue";
  if (type !== "morph") return "host.hint";
  if (now?.morphRunning) return "play.pauseDemorph";
  return morphProgress > 0 ? "play.resumeDemorph" : "play.startDemorph";
}

/** Play, pause, from the start, and how loud. The clip itself plays on another screen. */
function ClipButtons({ remote: { live, sendCtrl } }) {
  const { t } = useI18n();
  const volume = live?.volume ?? 100;
  return (
    <div className="col-span-2 flex flex-col gap-2.5">
      <div className="grid grid-cols-3 gap-2.5">
        <Button variant="outline" className={HALF} onClick={() => sendCtrl("media", { action: "play" })}>
          <Play size={16} /> {t("play.play")}
        </Button>
        <Button variant="outline" className={HALF} onClick={() => sendCtrl("media", { action: "pause" })}>
          <Pause size={16} /> {t("play.pause")}
        </Button>
        <Button variant="outline" className={HALF} onClick={() => sendCtrl("media", { action: "restart" })}>
          <RotateCcw size={16} /> {t("play.restart")}
        </Button>
      </div>
      <label className="flex items-center gap-3 rounded-lg border border-stone-300 bg-white/90 px-4 py-3.5 dark:border-stone-600 dark:bg-stone-900/90">
        {volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          value={volume}
          onChange={(e) => sendCtrl("volume", { value: +e.target.value })}
          aria-label={t("play.volume")}
          className="h-1 flex-1 cursor-pointer accent-violet-500"
        />
      </label>
    </div>
  );
}

/** Before the first round: is the TV there? */
function TvCard({ remote: { screens, tvWish, live } }) {
  const { t } = useI18n();
  return (
    <div className={`qn-arrive col-span-2 px-3.5 py-3 ${cardCls}`}>
      <p className="flex items-center gap-2 font-semibold">
        <Tv size={18} className="text-indigo-600 dark:text-indigo-400" /> {t("devices.tv")}
        <span className="ml-auto">
          <Lamp on={screens.tvs > 0}>{t(screens.tvs ? "devices.there" : "devices.notYet")}</Lamp>
        </span>
      </p>
      <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
        {screens.tvs
          ? t(`devices.${tvNews(screens, { asked: !!tvWish?.on, loud: !!live?.soundOnTv })}`)
          : t("host.tvMissing")}
      </p>
    </div>
  );
}

/**
 * @param {object} props
 * @param {object} props.remote What useRemote returns.
 * @param {?{Careful: React.ElementType, reveal: (props: object) => React.ReactNode}} [props.show] null in a living room.
 *   `Careful` = a Button that asks back, for what can't be undone; `reveal` draws the one that brings the answer.
 * @param {string[]} [props.kinds] Some of the KINDS, where the others stand somewhere else.
 */
export default function Buttons({ remote, show = null, kinds = KINDS }) {
  const { t } = useI18n();
  const { present, live, screens, sendCtrl, tvWish } = remote;
  const { stage, waiting, type, revealed, collecting, asking, racing, ladder, hasClip } = remote;
  const [on, round, rest] = KINDS.map((kind) => kinds.includes(kind));
  const Skip = show?.Careful ?? Button;
  const open = stage === "question" && !revealed;
  const reveal = {
    variant: collecting ? "accent" : "dark",
    className: WIDE,
    onClick: () => sendCtrl("reveal"),
    children: (
      <>
        {collecting ? <Check size={18} /> : <Eye size={18} />}
        {collecting ? t("play.lockNext") : t("play.revealAnswer")}
      </>
    ),
  };

  return (
    <Glide className="grid grid-cols-2 gap-2.5">
      {on && stage === "start" && (
        <Button key="launch" className={`${WIDE} py-5 text-xl`} onClick={() => sendCtrl("start")}>
          <SetOffIcon /> {t("start.button")}
        </Button>
      )}
      {round && waiting && !show && <TvCard key="tv" remote={remote} />}
      {on && stage === "intro" && (
        <Button key="start" className={WIDE} onClick={() => sendCtrl("startRound")}>
          <Play size={18} /> {t("play.startRound")}
        </Button>
      )}
      {round && stage === "board" && present.board && !live?.showRecap && (
        <div key="board" className="col-span-2">
          <JeopardyBoard board={present.board} size="remote" onPick={(ci, qi) => sendCtrl("tile", { ci, qi })} />
        </div>
      )}
      {on && stage === "board" && (live?.showRecap || boardDone(present.board)) && (
        <Button key="continue" className={WIDE} onClick={() => sendCtrl("advance")}>
          <ArrowRight size={18} /> {t("play.continue")}
        </Button>
      )}

      {round && stage === "question" && type === "whoknows" && <Auction key="whoknows" remote={remote} />}
      {round && type === "anythingle" && open && <Figure key="anythingle" remote={remote} />}
      {round && type === "toplist" && open && <TopBoard key="toplist" remote={remote} />}

      {on && open && type !== "whoknows" && (show ? show.reveal(reveal) : <Button key="reveal" {...reveal} />)}
      {round && asking && hasClip && <ClipButtons key="media" remote={remote} />}
      {on && asking && !revealed && ladder && (
        <Button key="hint" variant="accent" className={WIDE} onClick={() => sendCtrl("hint")}>
          <Lightbulb size={18} /> {t(ladderWord(remote))}
        </Button>
      )}
      {on && stage === "question" && type !== "whoknows" && revealed && (
        <Button key="next" className={WIDE} onClick={() => sendCtrl("advance")}>
          <ArrowRight size={18} /> {t("host.next")}
        </Button>
      )}

      {rest && open && type !== "whoknows" && (
        <Skip key="skip" variant="outline" className={racing ? HALF : WIDE} onClick={() => sendCtrl("advance")}>
          <ArrowRight size={18} /> {t("play.skipQuestion")}
        </Skip>
      )}
      {rest && racing && (
        <Button key="resetBuzz" variant="outline" className={HALF} onClick={() => sendCtrl("resetBuzz")}>
          <Bell size={18} /> {t("host.resetBuzz")}
        </Button>
      )}
      {rest && ["intro", "board", "question"].includes(stage) && (
        <Skip key="skipRound" variant="outline" className={HALF} onClick={() => sendCtrl("skipRound")}>
          <SkipForward size={18} /> {t("host.skipRound")}
        </Skip>
      )}
      {rest && !waiting && (
        <Toggle
          key="standings"
          icon={BarChart3}
          on={!!live?.showStandings}
          className={stage === "end" ? WIDE : HALF}
          onClick={() => sendCtrl("standings", { on: !live?.showStandings })}
        >
          {t("play.standings")}
        </Toggle>
      )}
      {/* (in the lobby, there is no game yet that could take note of it) */}
      {rest && !show && stage !== "lobby" && (
        <Toggle
          key="soundOnTv"
          icon={Volume2}
          on={!!live?.soundOnTv}
          className={HALF}
          onClick={() => sendCtrl("soundOnTv", { on: !live?.soundOnTv })}
        >
          {t("play.soundOnTv")}
        </Toggle>
      )}
      {rest && !show && (
        <Toggle
          key="tvFull"
          icon={Maximize}
          on={screens.full}
          busy={!!tvWish?.on}
          disabled={!screens.tvs || !screens.can}
          className={stage === "lobby" ? WIDE : HALF}
          onClick={() => sendCtrl("tvFull", { on: !screens.full })}
        >
          {t("host.tvFull")}
        </Toggle>
      )}
      {rest && !show && tvWish?.on && !waiting && (
        <p key="press" className={`qn-pop col-span-2 text-center text-xs ${ON_SCENE}`}>
          {t("devices.tvPress")}
        </p>
      )}
    </Glide>
  );
}
