/* ====================================================================
   WHO COMES TO THE SHOW, guests as well as mods
   --------------------------------------------------------------------
   Whoever knocks is let in or turned away, with two words to compare when
   somebody well known comes with another device. Whoever is in has lamps
   that say in words how they are doing.

   A show may be running meanwhile, and then somebody who is sent away
   leaves an empty place at its table. So everything goes the way of the
   show's panel (`room.panel`), which sees to that.
   ==================================================================== */

import { Check, DoorOpen, UserX, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { behindOf, chatNews, chatRules, timeSpan } from "../../../lib/stream/channel.js";
import { bringsChat, guestNews, knownAs } from "../../../lib/stream/ready.js";
import Glide from "../../Glide.jsx";
import { Avatar, Button, colorAt } from "../../ui.jsx";
import BackIn from "./BackIn.jsx";
import { SMALL, inARow, spanOf } from "./looks.js";
import { Light, TwoTaps } from "./pieces.jsx";

/** Somebody at the door. `onGone` = they aren't welcome. */
function Knock({ one, studio, i, onGone }) {
  const { t } = useI18n();
  const { room, guests } = studio;
  const known = knownAs(guests, one);
  const { name, channel, color, emoji, word } = one;
  return (
    <div className="qn-arrive flex gap-3 rounded-xl border-2 border-amber-400 bg-amber-50 p-3 dark:border-amber-500/60 dark:bg-amber-500/10">
      <Avatar color={color || colorAt(i)} emoji={emoji} name={name} size={40} className="qn-bob" />
      <div className="min-w-0 flex-1">
        <p role="status" className="font-semibold leading-snug wrap-anywhere">
          {t("show.studio.guests.knocks", { name })}
          {channel && <span className="font-normal text-stone-600 dark:text-stone-300"> · {channel}</span>}
        </p>
        {word && (
          <p className={`mt-0.5 ${SMALL} text-stone-600! dark:text-stone-300!`}>
            {t("show.studio.guests.word", { word })}
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {known && (
            <Button
              type="button"
              variant="accent"
              className="px-3 py-2 text-sm"
              onClick={() => room.panel("admit", { id: one.id, as: known.id })}
            >
              <DoorOpen size={16} /> {t("show.studio.guests.again", { name: known.name })}
            </Button>
          )}
          <Button
            type="button"
            variant={known ? "outline" : "accent"}
            className="px-3 py-2 text-sm"
            onClick={() => room.panel("admit", { id: one.id })}
          >
            {!known && <DoorOpen size={16} />} {t("show.studio.guests.letIn")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="px-3 py-2 text-sm"
            onClick={() => {
              room.panel("refuse", { id: one.id });
              onGone(name);
            }}
          >
            <X size={16} /> {t("show.studio.guests.no")}
          </Button>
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
        <span className="text-amber-800 dark:text-amber-300">
          {" · "}
          {inARow(
            lang,
            rules.map(({ key, n }) =>
              t(`show.studio.short.${key}`, n === undefined ? {} : { n, time: spanOf(lang, timeSpan(n)) }),
            ),
          )}
        </span>
      )}
    </>
  );
}

/** Somebody who has come in, or been let in. */
function Person({ one, studio, i, onGone }) {
  const { t } = useI18n();
  const { room, settings, snapshot, guests, partOf } = studio;
  const { id, role, name, channel, color, emoji, standing, left, seated, lag } = one;
  const guest = role === "guest";
  const news = guest || standing === "away" ? guestNews(one) : { key: "in", mood: "good" };
  const chat = chatNews(channel, snapshot, partOf(channel));
  const again = standing === "in" ? knownAs(guests, one) : null;
  const asks = !again && bringsChat(one, settings);
  const says = [
    t(news.key === "in" ? "show.studio.mods.in" : `show.studio.guest.${news.key}`),
    // (it is only known to about 50 ms)
    guest && seated && standing === "in" && lag != null && t(`show.studio.guest.${lag ? "ms" : "quick"}`, { n: lag }),
  ];
  return (
    <div className="qn-arrive flex items-center gap-3 rounded-xl bg-stone-100/80 px-3 py-2 dark:bg-stone-800/60">
      <Avatar
        color={color || colorAt(i)}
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
          <p className={`mt-1 truncate ${SMALL}`}>
            <TheirChat channel={channel} news={chat} snapshot={snapshot} />
          </p>
        )}
        {chat.key === "rests" && !asks && !again && <BackIn login={channel} room={room} className="qn-arrive mt-2" />}
        {asks && (
          <p className="mt-1 text-sm leading-snug wrap-anywhere">{t("show.studio.guest.theirChat", { channel })}</p>
        )}
        {(asks || again) && (
          <Button
            type="button"
            variant="accent"
            className="qn-arrive mt-2 px-3 py-2 text-sm"
            onClick={() => room.panel("admit", again ? { id, as: again.id } : { id })}
          >
            {again ? <DoorOpen size={16} /> : <Check size={16} />}
            {again ? t("show.studio.guests.again", { name: again.name }) : t("show.studio.guest.theirChat.yes")}
          </Button>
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
 * @param {{all: object[], studio: object, onGone: (name: string) => void}} props `all` = the guests, or the mods;
 *   `onGone` = somebody has been sent away
 */
export default function People({ all, studio, onGone }) {
  const people = [...all].sort((a, b) => place(a) - place(b));
  return (
    <Glide className="flex flex-col gap-2">
      {people.map((one, i) =>
        one.standing === "waiting" ? (
          <Knock key={one.id} one={one} studio={studio} i={i} onGone={onGone} />
        ) : (
          <Person key={one.id} one={one} studio={studio} i={i} onGone={onGone} />
        ),
      )}
    </Glide>
  );
}
