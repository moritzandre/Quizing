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
import { PLACE, crewOf } from "./cards.js";
import { useFit } from "./useFit.js";
import { useNow } from "./useNow.js";

const panel =
  "qn-panel relative flex min-h-0 flex-1 items-center gap-6 rounded-3xl border border-stone-200 bg-white px-7 text-left dark:border-stone-700 dark:bg-stone-900";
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

/** The largest letters of the two panels (px): on a wide card, each of the rules has a line of its own. */
const LETTERS = {
  upright: { rules: 56, number: 60 },
  wide: { rules: 40, number: 50 },
  beside: { rules: 44, number: 50 },
};

/** What stands in a panel, as large as there is room for it. `children` = one thing, `text` = whatever is written there. */
function Fitted({ text, most, children }) {
  return (
    <div
      ref={useFit(text, { most, least: most * 0.7 })}
      className="mt-4 mb-3 flex min-w-0 flex-1 items-center self-stretch leading-[1.04]"
    >
      {children}
    </div>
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
function TypeThis({ room, most }) {
  const { t } = useI18n();
  const number = numberAt(useNow(room.hostNow));
  const why = whyType(room, t);
  return (
    <div className={`${panel} qn-arrive`} style={{ "--i": 5 }}>
      <p className="qn-air-pixels flex h-36 w-54 shrink-0 items-center justify-center overflow-hidden bg-(--air) text-white">
        <span key={number} className="qn-air-turn pt-3 font-pixel text-[88px] leading-none">
          {number}
        </span>
      </p>
      <Fitted text={why} most={most}>
        <div className="max-w-full text-balance wrap-anywhere">
          <p>{t("show.picture.typeThis")}</p>
          <p className="mt-[0.2em] text-[0.76em] font-semibold text-stone-500 dark:text-stone-300">{why}</p>
        </div>
      </Fitted>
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
function HowTo({ room, most }) {
  const { t } = useI18n();
  const lines = ["how1", "how2", goodFor(room)].map((id) => t(`show.picture.${id}`));
  return (
    <div className={`${panel} qn-arrive`}>
      <Fitted text={lines.join()} most={most}>
        <ol className="qn-stagger flex max-w-full flex-col gap-[0.36em]">
          {lines.map((line, i) => (
            <li key={line} className="flex items-center gap-[0.5em]">
              <span className="qn-air-key shrink-0 text-[0.95em]" style={{ "--i": i * 3 }}>
                {i + 1}
              </span>
              <span className="text-balance pt-[0.1em]">{line}</span>
            </li>
          ))}
        </ol>
      </Fitted>
    </div>
  );
}

/** One of the crew, a streamer and their chat together. */
function Mate({ party: { person, chat: own }, large }) {
  const who = person ?? own;
  const chat = own ?? (person.together && !person.off ? { ...person, emoji: "chat" } : null);
  return (
    <span
      className={`flex items-center gap-3 rounded-full border-2 border-stone-200 pl-1.5 pr-6 dark:border-stone-700 ${plate}`}
    >
      <Avatar color={who.color} emoji={who.emoji} name={who.name} size={large ? 60 : 48} />
      {person && chat && (
        <Avatar
          color={chat.color}
          emoji={chat.emoji}
          name={chat.name}
          size={large ? 46 : 36}
          className={large ? "-ml-6 mt-3.5" : "-ml-5 mt-3"}
        />
      )}
      <span className={`truncate pt-1 ${large ? "text-[42px]" : "text-[34px]"}`}>{who.name}</span>
    </span>
  );
}

/** Who is coming along. Where a row is full, it is the longest names that give way. */
function Crew({ cast, upright, width }) {
  const { rows, large } = crewOf(partiesOf(cast), { width, upright });
  const high = large ? 76 : 64;
  return (
    <div
      className="flex w-full shrink-0 flex-col gap-3 transition-[height] duration-650 ease-glide"
      style={{ height: rows.length * (high + 12) - 12 }}
    >
      {rows.map((row, i) => (
        <div
          key={i}
          className="qn-stagger grid shrink-0 justify-center gap-3"
          style={{
            height: high,
            gridTemplateColumns: `repeat(${row.length}, minmax(0, max-content))`,
            "--after": `${0.3 + i * 0.12}s`,
          }}
        >
          {row.map((party) => (
            <Mate key={party.id} party={party} large={large} />
          ))}
        </div>
      ))}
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
  const shape = upright ? "upright" : edition === "classic" ? "beside" : "wide";
  const place = PLACE[shape];
  const letters = LETTERS[shape];
  const playing = isInvited(room);
  const heading = useFit(title, { most: shape === "wide" ? 132 : 116, least: 60 });
  const until = show.cover?.card === "soon" && show.cover.until;
  return (
    <div
      className={`absolute flex flex-col items-center text-center text-stone-900 dark:text-stone-50 ${playing ? "justify-between gap-4" : "justify-center gap-10"}`}
      style={place}
    >
      <p className={`qn-arrive shrink-0 rounded-2xl px-8 pt-2.5 pb-1 text-[46px] leading-tight ${plate}`}>
        {until ? <Until until={until} before={t("show.picture.startsIn")} clock={hostNow} /> : t("show.picture.soon")}
      </p>
      {title && (
        <h1
          ref={heading}
          className={`qn-air-title flex w-full shrink-0 items-center justify-center ${{ upright: "h-[250px]", wide: "h-[172px]", beside: "h-32" }[shape]}`}
        >
          <span className="max-w-full text-balance wrap-anywhere">
            <Words text={title} />
          </span>
        </h1>
      )}
      {playing && (
        <div className={`flex min-h-0 w-full flex-1 items-stretch gap-5 ${upright ? "flex-col" : "max-w-[1560px]"}`}>
          <HowTo room={room} most={letters.rules} />
          <TypeThis room={room} most={letters.number} />
        </div>
      )}
      <Crew cast={show.cast} upright={upright} width={place.width} />
    </div>
  );
}
