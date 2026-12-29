/* ====================================================================
   THE PANEL OF A SHOW
   --------------------------------------------------------------------
   Everything about a show that isn't the game itself: breaks, the chats,
   who knocks, who is there. The same panel stands beside the host's game,
   on the page of whoever helps along, and as a dock in OBS, so nobody has
   to learn it three times. It is looked at out of the corner of an eye, for
   two hours: what is urgent is at the top and takes one tap, what can't be
   undone takes two, and nothing moves without a reason.

   What it knows depends on who looks at it (lib/stream/panel.js): names of
   viewers and other helpers are only the host's business, and a host who
   plays along finds neither the answer in it nor anything that hints at it.
   ==================================================================== */

import { FlaskConical, LoaderCircle } from "lucide-react";
import "../../i18n/show/panel.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { HOST_RUN_TYPES, beforeStart } from "../../lib/model.js";
import { isUnderWay, knocksOf, peopleOf } from "../../lib/stream/panel.js";
import Glide from "../Glide.jsx";
import { Button, cardCls } from "../ui.jsx";
import Air from "./panel/Air.jsx";
import Answer from "./panel/Answer.jsx";
import Calls from "./panel/Calls.jsx";
import Chats from "./panel/Chats.jsx";
import First from "./panel/First.jsx";
import Knocks from "./panel/Knocks.jsx";
import People from "./panel/People.jsx";
import Strike from "./panel/Strike.jsx";
import Talk from "./panel/Talk.jsx";
import Troubles from "./panel/Troubles.jsx";
import Viewers from "./panel/Viewers.jsx";
import { BOXES, KEY, STACK } from "./panel/looks.js";
import { Careful } from "./panel/pieces.jsx";
import { useAsked } from "./panel/useAsked.js";
import { useKept } from "./panel/useKept.js";
import { useStill } from "./panel/useStill.js";
import { useTroubles } from "./panel/useTroubles.js";

/** So many things that aren't pressing are said at once. */
const NOTES = 2;

const NOBODY = { mine: [], first: [], picture: null, talk: [] };

function Panel({ data, names, find, act, where, live, status, now, question, answer, controls, points }) {
  const { t, lang } = useI18n();
  const [root, guard] = useStill();
  const isHost = where === "host";
  const viewers = { ...NOBODY, ...(isHost && names) };
  const { asked, data: answered, later } = useAsked(live, data);
  const { bad, others, putAway } = useTroubles(data, { status, where });
  const knocks = knocksOf(data, where);
  const people = peopleOf(data, where);
  const guests = people.filter(({ role }) => role === "guest");
  const mods = people.filter(({ role }) => role === "helper");
  // (whoever has been sent away may knock again, as long as there is no new link)
  const [sentAway, setSentAway] = useKept("sentAway", []);
  const door = (action, args) => {
    if (action === "refuse" || action === "dismiss") setSentAway([...sentAway, args.id]);
    act(action, args);
  };
  // (Where the host goes through a list with somebody, every step of it brings points, and nothing takes them all back.)
  const canStrike = (asked.stage === "question" || asked.stage === null) && !HOST_RUN_TYPES.includes(live?.type);
  const key = live?.qKey || data.answer;

  // Beside the host's game there are names of viewers, and with the answer they take its place: the table knows it by
  // then. (Whoever plays along at their own page knows that it isn't here, so there the names stay.)
  const hasFirst = viewers.first.length > 0 && isUnderWay(asked) && (data.plays || asked.out);
  const hasAnswer = answer && isUnderWay(asked) && !(isHost && data.plays);

  return (
    <div ref={root} lang={lang} className={`relative ${STACK} text-left text-stone-900 dark:text-stone-100`}>
      <Air data={data} stage={asked.stage} status={status} act={act} now={now}>
        <Calls knocks={knocks} panel={root} />
      </Air>
      {/* (the box above this doesn't move, and a break has to work with the first press) */}
      <div onClickCapture={guard}>
        <Glide className={STACK}>
          <Troubles key="bad" list={bad} putAway={putAway} />
          {data.rehearsal && (
            <div key="rehearsal" className={`qn-arrive ${BOXES.made}`}>
              <p className="flex items-center gap-2 font-semibold">
                <FlaskConical size={16} className="shrink-0" /> {t("show.panel.rehearsal")}
              </p>
              {isHost && (
                <Button
                  type="button"
                  variant="outline"
                  className={`mt-2 w-full ${KEY}`}
                  onClick={() => act("rehearse", { on: false })}
                >
                  {t("show.panel.rehearsal.end")}
                </Button>
              )}
            </div>
          )}
          <Knocks key="knocks" knocks={knocks} isHost={isHost} sentAway={sentAway} act={door} />
          {question}
          {hasFirst ? (
            <First key="first" names={viewers} asked={asked} question={key} act={act} />
          ) : (
            hasAnswer && <Answer key="answer" data={data} where={where} asked={asked} />
          )}
          {controls}
          {/* (not above the question: most of it is about the chats, and the lamps have said it already) */}
          <Troubles key="others" list={others} most={NOTES} putAway={putAway} />
          {data.chats.length > 0 && (
            <Chats key="chats" data={answered} where={where} asked={asked} later={later} question={key} act={act} />
          )}
          {canStrike && (
            <Strike key="strike" struck={!!answered.struck} may={asked.out !== false && !data.away} act={act} />
          )}
          {points}
          {guests.length > 0 && <People key="guests" kind="guests" people={guests} act={door} />}
          {mods.length > 0 && <People key="mods" kind="mods" people={mods} act={door} />}
          {viewers.mine.length > 0 && (
            <Viewers key="viewers" viewers={viewers.mine} find={find} chats={data.chats} act={act} />
          )}
          {viewers.talk.length > 0 && <Talk key="talk" talk={viewers.talk} chats={data.chats} />}
          {isHost && beforeStart(asked.stage) && !data.rehearsal && data.chats.length > 0 && (
            <Careful key="rehearse" className={`self-center ${KEY}`} onClick={() => act("rehearse", { on: true })}>
              <FlaskConical size={15} /> {t("show.panel.rehearsal.start")}
            </Careful>
          )}
        </Glide>
      </div>
    </div>
  );
}

/**
 * @param {object} props
 * @param {?object} props.data `host.show` (lib/stream/payload.js); null = the show is still being opened
 * @param {?{mine: object[], first: object[], picture: ?object, talk?: object[]}} [props.names] the conductor's, only on
 *   the host's page …
 * @param {?(text: string) => object[]} [props.find] … and to look for everybody else who plays along
 * @param {(action: string, args: object) => void} props.act does it, see the table in the design: "cover", "admit", …
 * @param {"host"|"helper"|"dock"} props.where beside the host's game, on a helper's page, or in the host's own OBS
 * @param {?{stage: string, revealed: boolean, show: ?object, qKey?: string, taken?: boolean, review?: boolean, type?:
 *   string}} [props.live] what is said about the question in the message `live`, whether somebody has the buzzer (`taken`),
 *   and the round's `type`. Without it, some things are there that only make sense at another moment
 * @param {string} [props.status] of this page's connection to the room
 * @param {() => number} [props.now] the host's clock
 * @param {boolean} [props.answer] false = the page has it somewhere else
 * @param {React.ReactNode} [props.question] What a page has besides, in the places where it belongs if there is only
 *   room for one column: the question,
 * @param {React.ReactNode} [props.controls] the buttons that lead on,
 * @param {React.ReactNode} [props.points] and the scores
 */
export default function ShowPanel({
  data,
  names = null,
  find = null,
  act,
  where,
  live = null,
  status = "connected",
  now = Date.now,
  answer = true,
  question = null,
  controls = null,
  points = null,
}) {
  const { t } = useI18n();
  if (!data)
    return (
      <p className={`${cardCls} flex items-center justify-center gap-2 p-4 text-sm text-stone-500 dark:text-stone-400`}>
        <LoaderCircle size={16} className="motion-safe:animate-spin" /> {t("show.panel.room.connecting")}
      </p>
    );
  return <Panel {...{ data, names, find, act, where, live, status, now, question, answer, controls, points }} />;
}
