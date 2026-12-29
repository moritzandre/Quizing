/* ====================================================================
   A HELPER WHO IS IN: the remote and the panel, on one page
   --------------------------------------------------------------------
   Both are made of the same parts as elsewhere (components/remote/ and
   ShowPanel.jsx); here is only decided where they stand. The panel is a
   column, and what leads on is at the bottom of it, always at the same
   spot, whatever comes and goes above. Where there is room, the quiz has
   the other half of the page. On a phone and in a narrow dock it stands
   within the panel, where it belongs.

   When the line is cut, or the host's, nothing can be pressed: it would be
   lost, or arrive at a moment for which nobody meant it. While the host has
   another page open than the game, that goes for the remote. Everything else
   goes on: somebody may knock, for one.
   ==================================================================== */

import { useEffect } from "react";
import { CircleCheckBig, LoaderCircle, SlidersHorizontal, Trophy } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { emitCue } from "../../../lib/cues.js";
import { HOST_RUN_TYPES } from "../../../lib/model.js";
import { askedOf } from "../../../lib/stream/panel.js";
import Countdown from "../../Countdown.jsx";
import Glide from "../../Glide.jsx";
import SkipFlight from "../../SkipFlight.jsx";
import Buttons from "../../remote/Buttons.jsx";
import Judge from "../../remote/Judge.jsx";
import Mirror from "../../remote/Mirror.jsx";
import Scores from "../../remote/Scores.jsx";
import { useRemote } from "../../remote/useRemote.js";
import { ON_SCENE } from "../../ui.jsx";
import { useLiveCues } from "../../useLiveCues.js";
import { useWindowSize } from "../../useWindowSize.js";
import HowTo from "../HowTo.jsx";
import ShowPanel from "../ShowPanel.jsx";
import { chatsPlay, peoplePlay } from "../onStage.js";
import Answer from "../panel/Answer.jsx";
import { GROUND, SMALL } from "../panel/looks.js";
import { Careful, FoldPart } from "../panel/pieces.jsx";
import { useCover } from "../panel/useCover.js";
import Asked from "./Asked.jsx";
import { CutOff, Foot, Head } from "./Frame.jsx";
import Reveal from "./Reveal.jsx";

/** From these widths (px) on, the quiz stands beside the panel, and then the scores beside the quiz. */
const TWO = 760;
const TWO_IN_DOCK = 660; // (without margins, and there it is mostly the height that is missing)
const THREE = 1240;

/** The bar at the bottom. (If there is nothing to press, it isn't there.) */
const LEAD = `sticky bottom-0 z-30 border-t border-stone-200 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] has-[.grid:empty]:hidden has-[>:empty]:hidden short:pt-1.5 short:pb-[max(0.375rem,env(safe-area-inset-bottom))] dark:border-stone-700 ${GROUND}`;

/** A room in which nothing ever happens. */
const NOTHING = {};
/** The same room, but the clock of the question stands still. */
const halted = ({ live, ...room }) => ({
  ...room,
  live: live?.clock ? { ...live, clock: { ...live.clock, run: false } } : live,
});

/** What can be pressed, as long as somebody hears it. (It can still be read, also in front of the scenery.) */
const Pressable = ({ cut, className = "", ...props }) => (
  <div
    inert={!!cut}
    className={`transition-[opacity,filter] duration-500 ${cut ? "opacity-70 grayscale" : ""} ${className}`}
    {...props}
  />
);

/**
 * @param {object} props
 * @param {object} props.room What usePresenterRoom returns.
 * @param {boolean} props.dock It is a dock in OBS, beside the host's own picture: there is no scenery then.
 * @param {() => void} props.onLeave
 */
export default function Inside({ room, dock, onLeave }) {
  const { t } = useI18n();
  const { w } = useWindowSize();
  // The scenery travels along, and what happens in the game is to be seen in front of it. In a dock there is no scenery,
  // and no raincloud or confetti between somebody and the answers they have to choose from.
  useLiveCues(dock ? NOTHING : room, { gate: false });
  useEffect(() => () => emitCue("here", { n: 0, home: true }), []);

  const { status, alive, present, live, launching, buzzer, hostAux, sendCtrl } = room;
  const data = hostAux?.show ?? null;
  const where = dock ? "dock" : "helper";
  const online = status === "connected";
  const cut = !online ? "lost" : alive ? null : "gone";
  // (With nobody at the game, its clock doesn't run, and nobody is there who could say so.)
  const rests = !cut && !!data?.away;
  const remote = useRemote(rests ? halted(room) : room);
  const { stage, type, revealed, waiting, qKey, now, guard } = remote;
  const flies = stage === "start" && !!live?.launch;
  const isBeside = w >= (dock ? TWO_IN_DOCK : TWO);

  /* ---- the panel ---- */
  // (Whoever flies isn't at the start any more, though the game is. And a review stays one between two questions, when
  // `live` still speaks of the last one.)
  const about = {
    ...{ stage: flies ? "flight" : stage, type, revealed, review: !!live?.review },
    ...{ show: now?.show ?? null, qKey, taken: !!buzzer },
  };
  const panel = (more) => (
    <ShowPanel
      data={data}
      act={sendCtrl}
      where={where}
      live={about}
      status={online && !alive ? "alone" : status}
      now={room.hostNow}
      {...more}
    />
  );
  const asked = askedOf(about);
  const { covered } = useCover(where, asked);
  // (Where the host goes through a list, that is among the buttons, with all that is right.)
  const goesThrough = HOST_RUN_TYPES.includes(type);
  const hasAnswer = stage === "question" && !goesThrough;

  /* ---- the remote ---- */
  const show = {
    Careful,
    // (Always at the very bottom: whoever taps for one hint after the other doesn't hit it when there are no more.)
    reveal: ({ className, ...props }) => (
      <Reveal
        key="reveal"
        {...props}
        className={`${className} order-last`}
        data={data}
        question={qKey || data.answer}
        wanted={!!now?.concluding}
      />
    ),
  };
  const buttons = (kinds) => data && present && <Buttons key="buttons" remote={remote} show={show} kinds={kinds} />;
  const controls = (kinds) => (
    <Pressable key="controls" cut={rests} className="has-[>.grid:empty]:hidden" onClickCapture={guard}>
      {/* (nobody else at the table sees the list, so here a host who plays along doesn't) */}
      {dock && data?.plays && goesThrough && stage === "question" && (
        <p className={`mb-2 text-center ${SMALL}`}>{t("show.panel.helper.goesThrough")}</p>
      )}
      {buttons(kinds)}
    </Pressable>
  );
  const scores = !waiting && (
    <Pressable cut={rests}>
      <Scores remote={remote} tight />
    </Pressable>
  );
  const question = !present ? (
    <p key="moment" className={`qn-arrive my-6 flex items-center gap-2 text-sm font-semibold ${dock ? "" : ON_SCENE}`}>
      <LoaderCircle size={16} className="motion-safe:animate-spin" /> {t("show.panel.door.moment")}
    </p>
  ) : dock ? (
    <Pressable key="asked" cut={rests}>
      <Asked remote={remote} />
    </Pressable>
  ) : (
    // (the parts of the remote bring a margin along. And its first line is as high without the clock as with it)
    <Pressable key="mirror" cut={rests} className="-mb-3 [&>*>:first-child]:min-h-6.75">
      <Mirror
        remote={remote}
        wide={isBeside}
        lobby={t("show.panel.helper.lobby")}
        how={
          <HowTo
            round={{ type, reveal: present.roundReveal }}
            chats={chatsPlay(room)}
            people={peoplePlay(room)}
            rules={present.rules}
            className="mt-1 text-balance text-sm text-stone-600 dark:text-stone-300"
          />
        }
      />
    </Pressable>
  );
  const skip = <SkipFlight className={dock || isBeside ? "w-full" : ""} onSkip={() => sendCtrl("start")} />;
  const countdown = launching && <Countdown />;
  // While somebody has the buzzer, there is nothing else to do than to say whether they were right. (Hosts who play along
  // don't know that. Beside the game, they can take a peek.)
  const judge = data && buzzer && stage === "question" && !revealed && (
    <div key={buzzer.id} className="-mb-3">
      {dock
        ? data.plays && <p className={`mb-2 text-center ${SMALL}`}>{t("show.panel.helper.peek")}</p>
        : !covered &&
          data.answer && (
            <p className="mb-2 flex items-center justify-center gap-2 font-bold leading-snug text-emerald-800 dark:text-emerald-200">
              <CircleCheckBig size={18} className="shrink-0" /> <span className="wrap-anywhere">{data.answer}</span>
            </p>
          )}
      <Judge remote={remote} />
    </div>
  );
  // (On a phone, there is nothing in front of those who fly. So the bar goes, too, with what is in it.)
  const isAway = flies && !dock && !isBeside;
  const lead = (
    <div
      inert={isAway}
      className={`${LEAD} transition-opacity duration-300 ${isAway ? "opacity-0" : ""}`}
      onClickCapture={guard}
    >
      {/* (a new one after the landing: nobody has to see the old button leave once more) */}
      <Pressable
        key={stage === "start" ? stage : "quiz"}
        cut={cut || rests}
        className={`mx-auto max-w-lg ${dock ? "px-2" : "px-3"}`}
      >
        {flies && !isAway ? skip : judge || buttons(["on"])}
      </Pressable>
    </div>
  );

  /* ---- where it all stands ---- */
  // (in a dock, what is rarely needed is folded away)
  const points =
    scores &&
    (dock ? (
      [
        <FoldPart key="points" name="points" closed icon={Trophy} title={t("show.panel.helper.points")}>
          <div className="-mt-5">{scores}</div>
        </FoldPart>,
        <FoldPart key="more" name="more" closed icon={SlidersHorizontal} title={t("show.panel.helper.more")}>
          <Pressable cut={rests}>{buttons(["rest"])}</Pressable>
        </FoldPart>,
      ]
    ) : (
      <div key="points" className="-mt-2.5">
        {scores}
      </div>
    ));
  const head = !dock && <Head title={room.show?.title || t("host.title")} onLeave={onLeave} />;
  // (Which viewers are to be seen in the picture is the host's business: here are no names. But mods can do something.)
  const mayBeNamed = !!room.show && room.show.names !== "none" && data?.chats.length > 0;
  const foot = dock ? (
    <Foot key="foot" plays={!!data?.plays} onLeave={onLeave} />
  ) : (
    mayBeNamed && (
      <p key="foot" className={isBeside ? `mt-4 ${SMALL}` : `mt-3 text-center text-xs ${ON_SCENE}`}>
        {t("show.panel.helper.names")}
      </p>
    )
  );

  if (!isBeside)
    return (
      <div className="flex min-h-full flex-col">
        <Glide className={`mx-auto w-full max-w-lg flex-1 ${dock ? "p-2 farm:pt-4" : "px-3 pb-3 pt-9"}`}>
          {head}
          <CutOff kind={cut} />
          {isAway ? (
            <div key="flight">
              <div className="mt-3 flex h-12 items-start justify-center">{skip}</div>
              {countdown}
            </div>
          ) : (
            <Pressable key="panel" cut={cut} className={dock ? "" : "mt-2.5"}>
              {panel({
                answer: hasAnswer,
                question,
                controls: controls(dock ? ["round"] : ["round", "rest"]),
                points,
              })}
            </Pressable>
          )}
          {foot}
        </Glide>
        {lead}
      </div>
    );

  const isWide = w >= THREE && !!scores;
  return (
    <div className="flex h-full">
      <Glide className={`qn-scroll min-w-0 flex-1 overflow-y-auto ${dock ? "p-2.5 farm:pt-4" : "px-5 pb-6 pt-9"}`}>
        {head}
        <CutOff kind={cut} />
        {flies && !dock ? (
          countdown
        ) : (
          <Pressable
            key="quiz"
            cut={cut}
            className={`mx-auto grid max-w-260 items-start gap-x-6 ${dock ? "" : "mt-3"} ${isWide ? "grid-cols-[minmax(0,1fr)_clamp(22rem,40%,26rem)]" : ""}`}
            onClickCapture={guard}
          >
            <Glide className="mx-auto flex w-full max-w-xl flex-col gap-3 farm:gap-4">
              {question}
              {data && hasAnswer && <Answer key="answer" data={data} where={where} asked={asked} />}
              {controls(["round", "rest"])}
            </Glide>
            {scores && <div className={isWide ? "-mt-5" : "mx-auto w-full max-w-xl"}>{scores}</div>}
          </Pressable>
        )}
      </Glide>
      <aside
        aria-label={t("show.panel.helper.panel")}
        className={`flex w-88 shrink-0 flex-col border-l border-stone-200 dark:border-stone-700 ${GROUND}`}
      >
        <Glide className="qn-scroll min-h-0 flex-1 overflow-y-auto p-3 farm:pt-4">
          <Pressable cut={cut}>{panel({ answer: false })}</Pressable>
          {foot}
        </Glide>
        {lead}
      </aside>
    </div>
  );
}
