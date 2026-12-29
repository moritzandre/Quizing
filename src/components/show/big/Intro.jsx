/* ====================================================================
   A ROUND BEGINS (for viewers)
   --------------------------------------------------------------------
   First the edition's gate opens. Then: what the round is called, how it is
   played, and what a chat does in it. That stands on the colour of whatever
   a chat can type, because it is what most of those who watch want to know.
   ==================================================================== */

import { MessagesSquare } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { RoundTrail } from "../../kit.jsx";
import RoundRules from "../../RoundRules.jsx";
import { TYPES } from "../../ui.jsx";
import { chatsPlay, howTo, isInvited, peoplePlay } from "../onStage.js";
import Ask from "./Ask.jsx";
import Fit from "./Fit.jsx";
import Gate from "./Gate.jsx";
import { introSizes } from "./sizes.js";

/** Of the rules, those who only watch need no more than what they can see at work. */
const UNSAID = { sitOut: null, passOn: null };
/** On a way with more stops than this, nobody could tell on a phone what they are. */
const STOPS = 12;

/**
 * @param {object} props
 * @param {object} props.room
 * @param {boolean} props.wide two things fit side by side
 * @param {boolean} [props.plays] it is for somebody who plays
 */
export default function Intro({ room, wide, plays = false }) {
  const { t } = useI18n();
  const { roundType: type, roundTitle, ri, total, rules, roundReveal } = room.present;
  // (viewers take it for themselves, a guest wants to know what any chat does)
  const invited = plays ? chatsPlay(room) : isInvited(room);
  const [how, chat] = type ? howTo({ roundType: type, roundReveal }, invited) : [];
  const kind = type ? t(`round.${type}.label`) : "";
  const labels = [
    { id: "round", text: t("play.round", { n: ri + 1 }), look: "gold" },
    type && roundTitle && { id: "kind", text: kind, icon: TYPES[type].icon },
  ].filter(Boolean);
  return (
    <Fit sizes={introSizes(wide, plays)} again={`${wide} ${ri} ${chat}`}>
      <div className={`flex min-h-0 flex-1 items-center ${wide ? "gap-6" : "flex-col gap-2"}`}>
        {type && (
          <Gate
            type={type}
            n={ri + 1}
            whole={wide}
            className={wide ? "w-[34%] shrink-0 self-stretch" : "min-h-(--pic) w-full flex-1"}
          />
        )}
        <div
          className={`qn-after-gate flex min-w-0 flex-col items-center gap-5 ${wide ? "flex-1" : "w-full shrink-0"}`}
          style={{ "--after": "1.45s" }}
        >
          <Ask text={roundTitle || kind} labels={labels} className="self-stretch">
            {how && (
              <p data-lines="say" className="mt-1.5 text-balance text-(length:--say) leading-[1.15] opacity-85">
                {t(how)}
              </p>
            )}
          </Ask>
          {chat && (
            <div className="qn-arrive max-w-full rounded-[2rem] bg-(--key) px-8 pb-2 pt-3 text-center text-(length:--say) leading-[1.15] text-white farm:rounded-lg">
              <p data-lines="say" className="text-balance">
                <MessagesSquare className="-mt-[0.15em] mr-[0.4em] inline size-[1.1em]" strokeWidth={2.5} />
                {t(chat)}
              </p>
            </div>
          )}
          <div className="qn-rules group-data-bare/fit:hidden">
            <RoundRules
              rules={rules}
              words={{ ...(plays ? null : UNSAID), speed: peoplePlay(room) ? "show.stage.quick" : null }}
            />
          </div>
          {wide && total <= STOPS && (
            <div data-loose className="qn-trail group-data-bare/fit:hidden group-data-keep/fit:hidden">
              <RoundTrail current={ri} total={total} present />
            </div>
          )}
        </div>
      </div>
    </Fit>
  );
}
