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
import { beforeStart } from "../../lib/model.js";
import { isUnderWay, knocksOf, peopleOf } from "../../lib/stream/panel.js";
import Glide from "../Glide.jsx";
import { Button, cardCls } from "../ui.jsx";
import { useClickGuard } from "../useClickGuard.js";
import Air from "./panel/Air.jsx";
import Answer from "./panel/Answer.jsx";
import Chats from "./panel/Chats.jsx";
import Knocks from "./panel/Knocks.jsx";
import People from "./panel/People.jsx";
import Talk from "./panel/Talk.jsx";
import Troubles from "./panel/Troubles.jsx";
import Viewers from "./panel/Viewers.jsx";
import { BOXES, KEY } from "./panel/looks.js";
import { Careful } from "./panel/pieces.jsx";
import { useAsked } from "./panel/useAsked.js";
import { useTroubles } from "./panel/useTroubles.js";

/** So many things that aren't pressing are said at once. */
const NOTES = 2;

function Panel({ data, names, act, where, live, status, now, question, answer, controls, points }) {
  const { t } = useI18n();
  const isHost = where === "host";
  const { asked, data: answered, later } = useAsked(live, data);
  const { bad, others, putAway } = useTroubles(data, { status, where });
  const knocks = knocksOf(data, where);
  const people = peopleOf(data, where);
  const guests = people.filter(({ role }) => role === "guest");
  const mods = people.filter(({ role }) => role === "helper");

  // Whenever something comes or goes, everything below it moves: a click that is on its way was meant for something
  // else. (The box with the breaks doesn't move, so it isn't in here.)
  const guard = useClickGuard(
    [...bad, ...others, ...knocks].map(({ id }) => id).join() +
      [people.length, asked.phase, asked.out, data.rehearsal, names?.first?.length],
  );

  return (
    <div className="flex flex-col gap-2.5 text-left text-stone-900 dark:text-stone-100">
      <Air data={data} stage={asked.stage} status={status} act={act} now={now} />
      <div onClickCapture={guard}>
        <Glide className="flex flex-col gap-2.5">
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
          <Knocks key="knocks" knocks={knocks} act={act} />
          <Troubles key="others" list={others} most={NOTES} putAway={putAway} />
          {question}
          {/* (whoever plays along at their own page knows that it isn't here) */}
          {answer && isUnderWay(asked) && !(isHost && data.plays) && (
            <Answer key="answer" data={data} where={where} asked={asked} />
          )}
          {controls}
          {data.chats.length > 0 && (
            <Chats
              key="chats"
              data={answered}
              where={where}
              asked={asked}
              later={later}
              question={live?.qKey || data.answer}
              act={act}
            />
          )}
          {points}
          {guests.length > 0 && <People key="guests" kind="guests" people={guests} act={act} />}
          {mods.length > 0 && <People key="mods" kind="mods" people={mods} act={act} />}
          {isHost && names?.mine?.length > 0 && <Viewers key="viewers" names={names} chats={data.chats} act={act} />}
          {isHost && names?.talk?.length > 0 && <Talk key="talk" talk={names.talk} chats={data.chats} />}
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
 * @param {?{mine: object[], first: object[], talk?: object[]}} [props.names] the conductor's, only on the host's page
 * @param {(action: string, args: object) => void} props.act does it, see the table in the design: "cover", "admit", …
 * @param {"host"|"helper"|"dock"} props.where beside the host's game, on a helper's page, or in the host's own OBS
 * @param {?{stage: string, revealed: boolean, show: ?object, qKey?: string, taken?: boolean, review?: boolean}}
 *   [props.live] what is said about the question in the message `live`, and whether somebody has the buzzer (`taken`).
 *   Without it, some things are there that only make sense at another moment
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
  return <Panel {...{ data, names, act, where, live, status, now, question, answer, controls, points }} />;
}
