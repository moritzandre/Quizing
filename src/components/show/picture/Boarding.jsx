/* ====================================================================
   STARTING SOON
   --------------------------------------------------------------------
   Everybody climbs aboard: below, in the scenery, which needs the lower part
   of the picture for it (and in space the right side as well: a rocket is
   tall). Above it stands what this is, who plays, and how to play along, in
   three short lines.

   The number does two things at once: whoever types it has tried out how
   playing works, and tells us how far their stream is behind
   (lib/stream/delay.js).
   ==================================================================== */

import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { fmtClock } from "../../../lib/model.js";
import { numberAt } from "../../../lib/stream/delay.js";
import { partiesOf } from "../../../lib/stream/layouts.js";
import { useEdition } from "../../EditionProvider.jsx";
import { Avatar, Words } from "../../ui.jsx";
import { chatsOf, isHosts, isInvited } from "../onStage.js";
import { PLACE } from "./cards.js";
import { useFit } from "./useFit.js";
import { useNow } from "./useNow.js";

const panel = "qn-panel relative rounded-3xl border border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900";
const plate = "bg-white/90 text-stone-800 dark:bg-stone-950/85 dark:text-stone-100";

/**
 * Until when: "4:32", and a few words if that time has come and nothing has happened yet.
 * @param {{until: number, before: string, clock?: () => number}} props `clock` = the host's, which `until` goes by
 */
export function Until({ until, before, clock }) {
  const { t } = useI18n();
  const left = Math.ceil((until - useNow(clock)) / 1000);
  if (left <= 0) return t("show.picture.anyMoment");
  return (
    <span className="flex items-center gap-[0.45em]">
      {before}
      <span className="font-pixel leading-none tabular-nums text-(--air) dark:text-amber-300">{fmtClock(left)}</span>
    </span>
  );
}

/**
 * What the number is good for. We know from it how far behind they are; it can also be the way to be counted, or to be
 * named.
 * @returns {string}
 */
function whyType(room, t) {
  const { names, regulars, cast } = room.show;
  const say = (id, vars) => t(`show.picture.why.${id}`, vars);
  const named = names === "asked";
  const why = say(regulars ? "regulars" : named ? "delay" : "number");
  if (!named) return why;
  // (the names of all chats are in the host's picture, and in no other one)
  return isHosts(room)
    ? say("named", { why })
    : say("namedAt", { why, name: cast.find((one) => one.host && !one.chat)?.name ?? "" });
}

/** The number to type, and what for. */
function TypeThis({ room, upright }) {
  const { t } = useI18n();
  const number = numberAt(useNow(room.hostNow));
  return (
    <div
      className={`${panel} qn-arrive flex flex-1 items-center justify-center gap-7 px-7 py-5 text-left`}
      style={{ "--i": 5 }}
    >
      <p className="qn-air-pixels flex h-[152px] w-60 shrink-0 items-center justify-center overflow-hidden bg-(--air) text-white">
        <span key={number} className="qn-air-turn pt-3 font-pixel text-[96px] leading-none">
          {number}
        </span>
      </p>
      <div className="min-w-0 flex-1">
        <p className={`text-balance leading-[1.04] ${upright ? "text-[56px]" : "text-[44px]"}`}>
          {t("show.picture.typeThis")}
        </p>
        <p
          className={`mt-2.5 text-balance font-semibold leading-[1.08] text-stone-500 dark:text-stone-300 ${upright ? "text-[38px]" : "text-[32px]"}`}
        >
          {whyType(room, t)}
        </p>
      </div>
    </div>
  );
}

/** What an answer is good for: a chat may play for itself, or together with its streamer. */
function goodFor(room) {
  const chats = chatsOf(room);
  if (chats.some((one) => one.together)) return "how3team";
  if (chats.length > 1) return "how3guests";
  return room.show.share ? "how3share" : "how3";
}

/** How to play along, in three lines. */
function HowTo({ room, upright }) {
  const { t } = useI18n();
  return (
    <ol className={`${panel} qn-stagger flex flex-1 flex-col justify-center gap-4 px-7 py-4 text-left`}>
      {["how1", "how2", goodFor(room)].map((id, i) => (
        <li key={id} className={`flex items-center gap-5 leading-[1.04] ${upright ? "text-[48px]" : "text-[40px]"}`}>
          <span className="qn-air-key shrink-0 text-[0.95em]" style={{ "--i": i * 3 }}>
            {i + 1}
          </span>
          <span className="text-balance pt-1">{t(`show.picture.${id}`)}</span>
        </li>
      ))}
    </ol>
  );
}

/** Who is coming along; a streamer and their chat together. */
function Crew({ cast, upright }) {
  const parties = partiesOf(cast);
  const many = parties.length > (upright ? 3 : 4);
  return (
    <div className="qn-stagger flex flex-wrap items-center justify-center gap-3" style={{ "--after": "0.5s" }}>
      {parties.map(({ id, person, chat: own }) => {
        const who = person ?? own;
        const chat = own ?? (person.together ? { ...person, emoji: "chat" } : null);
        return (
          <span
            key={id}
            className={`flex items-center gap-3 rounded-full border-2 border-stone-200 py-1 pl-1.5 pr-6 dark:border-stone-700 ${plate}`}
          >
            <Avatar color={who.color} emoji={who.emoji} name={who.name} size={many ? 48 : 60} />
            {person && chat && (
              <Avatar
                color={chat.color}
                emoji={chat.emoji}
                name={chat.name}
                size={many ? 38 : 46}
                className="-ml-6 mt-4"
              />
            )}
            <span className={`max-w-[9em] truncate pt-1 ${many ? "text-[34px]" : "text-[42px]"}`}>{who.name}</span>
          </span>
        );
      })}
    </div>
  );
}

/**
 * @param {object} props
 * @param {object} props.room
 * @param {boolean} props.upright
 */
export default function Boarding({ room, upright }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const { show, present, hostNow } = room;
  const title = show.title || present?.quizTitle || "";
  const beside = !upright && edition === "classic";
  const playing = isInvited(room);
  const heading = useFit(`${title} ${upright} ${beside} ${playing}`, {
    most: upright || beside ? 116 : 132,
    least: 60,
  });
  const until = show.cover?.card === "soon" && show.cover.until;
  return (
    <div
      className={`absolute flex flex-col items-center text-center text-stone-900 dark:text-stone-50 ${playing ? "justify-between gap-4" : "justify-center gap-10"}`}
      style={PLACE[upright ? "upright" : beside ? "beside" : "wide"]}
    >
      <p className={`qn-arrive shrink-0 rounded-2xl px-8 pt-2.5 pb-1 text-[46px] leading-tight ${plate}`}>
        {until ? <Until until={until} before={t("show.picture.startsIn")} clock={hostNow} /> : t("show.picture.soon")}
      </p>
      {title && (
        <h1
          ref={heading}
          className={`qn-air-title flex w-full shrink-0 items-center justify-center ${upright ? "h-[250px]" : beside ? "h-[136px]" : "h-[172px]"}`}
        >
          <span className="max-w-full text-balance wrap-anywhere">
            <Words text={title} />
          </span>
        </h1>
      )}
      {playing && (
        <div className={`flex w-full min-h-0 flex-1 items-stretch gap-5 ${upright ? "flex-col" : "max-w-[1560px]"}`}>
          <HowTo room={room} upright={upright} />
          <TypeThis room={room} upright={upright} />
        </div>
      )}
      <Crew cast={show.cast} upright={upright} />
    </div>
  );
}
