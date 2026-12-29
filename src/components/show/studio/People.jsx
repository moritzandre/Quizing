/* ====================================================================
   WHO COMES TO THE SHOW, guests as well as mods
   --------------------------------------------------------------------
   Whoever knocks is let in or turned away. Somebody well known may come with
   another device and gets their place back; but anybody can type a name they
   have read somewhere, so if there is any doubt, the host is told, and a
   place is only given away with a second press. Whoever is in has lamps that
   say in words how they are doing.

   A show may be running meanwhile, and then somebody who is sent away
   leaves an empty place at its table. So everything goes the way of the
   show's panel (`room.panel`), which sees to that.
   ==================================================================== */

import { useState } from "react";
import { Check, DoorOpen, UserX, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { behindOf, chatNews, chatRules, timeSpan } from "../../../lib/stream/channel.js";
import { isSurely, knownAs } from "../../../lib/stream/namesakes.js";
import { CROWD, bringsChat, guestNews } from "../../../lib/stream/ready.js";
import Glide from "../../Glide.jsx";
import { Avatar, colorAt } from "../../ui.jsx";
import { useClickGuard } from "../../useClickGuard.js";
import BackIn from "./BackIn.jsx";
import { SMALL, spanOf } from "./looks.js";
import { Fold, Light, Press, TwoTaps } from "./pieces.jsx";

/** As large as the buttons beside it. */
const SIZE = "px-3 py-2 text-sm";
/** Mods don't pick a colour. (Like this they have the same one in the show's panel.) */
const colorOf = ({ color, name }) => color || colorAt(name.length);

/** "That's Jonas again": they get the place of `other` back, who has the same name. `sure` = there is no doubt. */
function Again({ one, other, sure, room }) {
  const { t } = useI18n();
  const { id, name, standing } = other;
  const says = t("show.studio.guests.again", { name });
  const swap = () => room.panel("admit", { id: one.id, as: id });
  if (sure)
    return (
      <Press main onClick={swap}>
        <DoorOpen size={16} /> {says}
      </Press>
    );
  return (
    <TwoTaps
      className={SIZE}
      asks={standing === "in" ? t("show.studio.guests.same.sure", { name }) : undefined}
      onConfirm={swap}
    >
      {says}
    </TwoTaps>
  );
}

/** Why there is a doubt: somebody with this name is here, or has been. */
function Doubt({ other: { name, channel, standing } }) {
  const { t } = useI18n();
  return (
    <p className="mt-1 text-sm leading-snug wrap-anywhere">
      {t(`show.studio.guests.same.${standing === "in" ? "here" : "before"}`, {
        name: channel ? `${name} (${channel})` : name,
      })}
    </p>
  );
}

/** Somebody at the door. `tight` = one of many. `onGone` = they aren't welcome. */
function Knock({ one, studio, tight, onGone }) {
  const { t } = useI18n();
  const { room, guests } = studio;
  const { id, name, channel, emoji, word } = one;
  const other = knownAs(guests, one);
  const sure = !!other && isSurely(other, one);
  const inRow = tight && !other;
  return (
    <div
      className={`qn-arrive flex gap-3 rounded-xl border-2 border-amber-400 bg-amber-50 dark:border-amber-500/60 dark:bg-amber-500/10 ${
        inRow ? "items-center px-3 py-1.5" : "p-3"
      }`}
    >
      <Avatar color={colorOf(one)} emoji={emoji} name={name} size={inRow ? 30 : 40} className="qn-bob" />
      <div className={`min-w-0 flex-1 ${inRow ? "flex flex-wrap items-center gap-x-3 gap-y-1.5" : ""}`}>
        <div className={inRow ? "min-w-0 flex-1 basis-40 text-sm" : ""}>
          <p role="status" className="font-semibold leading-snug wrap-anywhere">
            {t("show.studio.guests.knocks", { name })}
            {channel && <span className="font-normal text-stone-600 dark:text-stone-300"> · {channel}</span>}
          </p>
          {word && (
            <p className={`${SMALL} text-stone-600! dark:text-stone-300!`}>
              {inRow ? word : t("show.studio.guests.word", { word })}
            </p>
          )}
        </div>
        {other && !sure && <Doubt other={other} />}
        <div className={`flex flex-wrap items-center gap-2 ${inRow ? "" : "mt-2.5"}`}>
          {sure && <Again one={one} other={other} sure room={room} />}
          <Press main={!sure} tiny={inRow} onClick={() => room.panel("admit", { id })}>
            {!sure && <DoorOpen size={inRow ? 14 : 16} />} {t("show.studio.guests.letIn")}
          </Press>
          {other && !sure && <Again one={one} other={other} room={room} />}
          <Press
            tiny={inRow}
            aria-label={inRow ? t("show.studio.guests.noTo", { name }) : undefined}
            onClick={() => {
              room.panel("refuse", { id });
              onGone(name);
            }}
          >
            <X size={inRow ? 15 : 16} /> {!inRow && t("show.studio.guests.no")}
          </Press>
        </div>
      </div>
    </div>
  );
}

/** What there is to say about a guest's chat. `news` = how it is doing (channel.js). */
function TheirChat({ channel, news, snapshot }) {
  const { t, lang } = useI18n();
  if (news.key === "none" || news.key === "rehearsal") return channel || t("show.studio.guest.noChat");
  if (news.key !== "on") return `${channel} · ${t(`show.studio.chat.${news.key}`)}`;
  const { seconds } = behindOf(channel, snapshot);
  const rules = chatRules(snapshot.channels[channel]);
  return (
    <>
      {[channel, seconds !== null && t("show.studio.guest.behind", { n: seconds })].filter(Boolean).join(" · ")}
      {rules.length > 0 && (
        <span className={rules.some(({ stops }) => stops) ? "text-amber-800 dark:text-amber-300" : ""}>
          {rules.map(
            ({ key, n }) =>
              ` · ${t(`show.studio.short.${key}`, n === undefined ? {} : { n, time: spanOf(lang, timeSpan(n)) })}`,
          )}
        </span>
      )}
    </>
  );
}

/** Somebody who has come in, or been let in. */
function Person({ one, studio, onGone }) {
  const { t } = useI18n();
  const { room, settings, snapshot, guests, partOf } = studio;
  const { id, role, name, channel, emoji, standing, left, seated, invited, lag } = one;
  const guest = role === "guest";
  const news = guest || standing === "away" ? guestNews(one) : { key: "in", mood: "good" };
  const chat = chatNews(channel, snapshot, partOf(channel));
  // Whoever has come in by themselves may be somebody well known, or only say so.
  const other = standing === "in" ? knownAs(guests, one) : null;
  const sure = !!other && !invited && isSurely(other, one);
  const asks = !sure && bringsChat(one, settings);
  const says = [
    t(news.key === "in" ? "show.studio.mods.in" : `show.studio.guest.${news.key}`),
    // (it is only known to about 50 ms)
    guest && seated && standing === "in" && lag != null && t(`show.studio.guest.${lag ? "ms" : "quick"}`, { n: lag }),
  ];
  return (
    <div className="qn-arrive flex items-center gap-3 rounded-xl bg-stone-100/80 px-3 py-2 dark:bg-stone-800/60">
      <Avatar
        color={colorOf(one)}
        emoji={emoji}
        name={name}
        size={36}
        className={`transition-opacity duration-500 ${standing === "away" ? "opacity-50" : ""}`}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-semibold leading-snug wrap-anywhere">{name}</span>
          <Light mood={news.mood}>{says.filter(Boolean).join(" · ")}</Light>
        </div>
        {guest && !left && !seated && <p className={`mt-1 ${SMALL}`}>{t("show.studio.guest.noPlace.how")}</p>}
        {guest && !left && seated && settings.guestChats !== "off" && !asks && (
          <p className={`mt-1 wrap-anywhere ${SMALL}`}>
            <TheirChat channel={channel} news={chat} snapshot={snapshot} />
          </p>
        )}
        {chat.key === "suspended" && !left && (
          <p className="mt-1 text-sm leading-snug text-amber-900 dark:text-amber-200">
            {t("show.studio.guest.suspended")}
          </p>
        )}
        {chat.key === "rests" && !asks && !sure && <BackIn login={channel} room={room} className="qn-arrive mt-2" />}
        {other && !sure && !invited && <Doubt other={other} />}
        {asks && (
          <p className="mt-1 text-sm leading-snug wrap-anywhere">{t("show.studio.guest.theirChat", { channel })}</p>
        )}
        {(asks || other) && (
          <div className="qn-arrive mt-2 flex flex-wrap items-center gap-2">
            {asks && (
              <Press main onClick={() => room.panel("admit", { id })}>
                <Check size={16} /> {t("show.studio.guest.theirChat.yes")}
              </Press>
            )}
            {other && <Again one={one} other={other} sure={sure} room={room} />}
          </div>
        )}
      </div>
      <TwoTaps
        icon={UserX}
        aria-label={t("show.studio.guest.sendAway", { name })}
        title={t("show.studio.guest.sendAway", { name })}
        className="px-2.5 py-2 text-xs"
        onConfirm={() => {
          room.panel("dismiss", { id });
          onGone(name);
        }}
      />
    </div>
  );
}

/** Whoever waits comes first, whoever has said goodbye last. */
const place = ({ standing, left }) => (standing === "waiting" ? 0 : left ? 2 : 1);

/**
 * Everybody in one list. Somebody who is let in slides over to the others.
 * @param {{all: object[], studio: object, onGone: (name: ?string) => void}} props `all` = the guests, or the mods;
 *   `onGone` = somebody has been sent away (null = all who knocked)
 */
export default function People({ all, studio, onGone }) {
  const { t } = useI18n();
  const people = [...all].sort((a, b) => place(a) - place(b));
  const waiting = all.filter(({ standing }) => standing === "waiting");
  // Of a crowd, everybody only gets one line. (It stays like that until the last one has been seen to: nothing changes its
  // shape under the mouse.)
  const [crowd, setCrowd] = useState(false);
  if (crowd ? !waiting.length : waiting.length >= CROWD) setCrowd(!crowd);
  // … and the second half of a double click doesn't let in whoever comes next, or press what has just taken a button's
  // place, because the one with the same name has gone.
  const guard = useClickGuard(waiting.map((one) => [one.id, knownAs(studio.guests, one)?.standing]).join());
  return (
    <>
      <Fold open={crowd && waiting.length > 1} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pb-2">
        <TwoTaps
          icon={X}
          className={SIZE}
          onConfirm={() => {
            waiting.forEach(({ id }) => studio.room.panel("refuse", { id }));
            onGone(null);
          }}
        >
          {t("show.studio.guests.refuseAll")}
        </TwoTaps>
        <p className={`min-w-52 flex-1 ${SMALL}`}>{t("show.studio.guests.words")}</p>
      </Fold>
      <div onClickCapture={guard}>
        <Glide className="flex flex-col gap-2">
          {people.map((one) => {
            const Card = one.standing === "waiting" ? Knock : Person;
            return <Card key={one.id} one={one} studio={studio} tight={crowd} onGone={onGone} />;
          })}
        </Glide>
      </div>
    </>
  );
}
