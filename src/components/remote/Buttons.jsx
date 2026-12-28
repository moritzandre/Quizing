/* ====================================================================
   THE REMOTE: the buttons that lead on
   --------------------------------------------------------------------
   Always just those that do something at this moment; the most important one
   is the first. In a living room, the TV is a part of it. A show has none,
   and some buttons work differently in front of an audience: those come
   with `show`.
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

/** Those that a game can't do without. */
function Main({ remote, show }) {
  const { t } = useI18n();
  const { present, live, sendCtrl } = remote;
  const { stage, waiting, type, revealed, collecting, asking, ladder, hasClip } = remote;
  const blind = show?.blind ?? null;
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
    <>
      {stage === "start" && (
        <Button key="launch" className={`${WIDE} py-5 text-xl`} onClick={() => sendCtrl("start")}>
          <SetOffIcon /> {t("start.button")}
        </Button>
      )}
      {waiting && !show && <TvCard key="tv" remote={remote} />}
      {stage === "intro" && (
        <Button key="start" className={WIDE} onClick={() => sendCtrl("startRound")}>
          <Play size={18} /> {t("play.startRound")}
        </Button>
      )}
      {stage === "board" && present.board && !live?.showRecap && (
        <div key="board" className="col-span-2">
          <JeopardyBoard board={present.board} size="remote" onPick={(ci, qi) => sendCtrl("tile", { ci, qi })} />
        </div>
      )}
      {stage === "board" && (live?.showRecap || boardDone(present.board)) && (
        <Button key="continue" className={WIDE} onClick={() => sendCtrl("advance")}>
          <ArrowRight size={18} /> {t("play.continue")}
        </Button>
      )}

      {blind && ["whoknows", "toplist"].includes(type) && open && (
        <div key="blind" className="col-span-2">
          {blind}
        </div>
      )}
      {!blind && stage === "question" && type === "whoknows" && <Auction key="whoknows" remote={remote} />}
      {type === "anythingle" && open && <Figure key="anythingle" remote={remote} />}
      {!blind && type === "toplist" && open && <TopBoard key="toplist" remote={remote} />}

      {open && type !== "whoknows" && (show ? show.reveal(reveal) : <Button key="reveal" {...reveal} />)}
      {asking && hasClip && <ClipButtons key="media" remote={remote} />}
      {asking && !revealed && ladder && (
        <Button key="hint" variant="accent" className={WIDE} onClick={() => sendCtrl("hint")}>
          <Lightbulb size={18} /> {t(ladderWord(remote))}
        </Button>
      )}
      {stage === "question" && type !== "whoknows" && revealed && (
        <Button key="next" className={WIDE} onClick={() => sendCtrl("advance")}>
          <ArrowRight size={18} /> {t("host.next")}
        </Button>
      )}
    </>
  );
}

/** Those that are there for the odd case, and what else there is to switch. */
function Others({ remote, show }) {
  const { t } = useI18n();
  const { live, screens, sendCtrl, tvWish } = remote;
  const { stage, waiting, type, revealed, racing } = remote;
  const Skip = show?.Careful ?? Button;
  const open = stage === "question" && !revealed;
  return (
    <>
      {open && type !== "whoknows" && (
        <Skip key="skip" variant="outline" className={racing ? HALF : WIDE} onClick={() => sendCtrl("advance")}>
          <ArrowRight size={18} /> {t("play.skipQuestion")}
        </Skip>
      )}
      {racing && (
        <Button key="resetBuzz" variant="outline" className={HALF} onClick={() => sendCtrl("resetBuzz")}>
          <Bell size={18} /> {t("host.resetBuzz")}
        </Button>
      )}
      {["intro", "board", "question"].includes(stage) && (
        <Skip key="skipRound" variant="outline" className={HALF} onClick={() => sendCtrl("skipRound")}>
          <SkipForward size={18} /> {t("host.skipRound")}
        </Skip>
      )}
      {!waiting && (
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
      {!show && stage !== "lobby" && (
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
      {!show && (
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
      {!show && tvWish?.on && !waiting && (
        <p key="press" className={`qn-pop col-span-2 text-center text-xs ${ON_SCENE}`}>
          {t("devices.tvPress")}
        </p>
      )}
    </>
  );
}

/**
 * @param {object} props
 * @param {object} props.remote What useRemote returns.
 * @param {?{Careful: React.ElementType, reveal: (props: object) => React.ReactNode, blind: ?React.ReactNode}}
 *   [props.show] null in a living room. `Careful` = a Button that asks back, for what can't be undone; `reveal` draws
 *   the one that brings the answer; `blind` = whoever looks at this page is guessing: this stands there instead of
 *   lists with the answers.
 * @param {?("main"|"others")} [props.only] Where there is little room, the others may stand somewhere else.
 */
export default function Buttons({ remote, show = null, only = null }) {
  return (
    <Glide className="grid grid-cols-2 gap-2.5">
      {only !== "others" && <Main remote={remote} show={show} />}
      {only !== "main" && <Others remote={remote} show={show} />}
    </Glide>
  );
}
