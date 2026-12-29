/* ====================================================================
   THE PANEL: who is in, and how they are doing
   --------------------------------------------------------------------
   Where the door is open, guests come in by themselves. Then there may be
   something left to ask: are they somebody who has a place already, and is
   the chat that they name to play?
   ==================================================================== */

import { Check, HeartHandshake, UserX, Users, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { newsOf } from "../../../lib/stream/panel.js";
import Glide from "../../Glide.jsx";
import { Avatar, Button, colorAt } from "../../ui.jsx";
import { useAway } from "./clocks.js";
import { KEY, SMALL, TONES } from "./looks.js";
import { Again, Careful, Dot, Doubt, FoldPart } from "./pieces.jsx";
import { useKept } from "./useKept.js";

const LOOKS = {
  guests: { icon: Users, closed: false },
  mods: { icon: HeartHandshake, closed: true },
};

/** What there is to ask about somebody who has come in by themselves. `onNo` = neither of it. */
function Asks({ one: { id, name, channel, before, bringsChat }, act, onNo }) {
  const { t } = useI18n();
  return (
    <div className="qn-arrive mb-1.5 ml-9.5">
      {before && !before.sure && <Doubt before={before} />}
      {bringsChat && <p className="mt-1.5 text-xs leading-snug">{t("show.panel.theirChat", { channel })}</p>}
      <div className="mt-1.5 flex flex-wrap gap-2">
        {bringsChat && (
          <Button
            type="button"
            variant="accent"
            aria-label={`${t("show.panel.theirChat.yes")}: ${channel}`}
            className={KEY}
            onClick={() => act("admit", { id })}
          >
            <Check size={15} /> {t("show.panel.theirChat.yes")}
          </Button>
        )}
        {before && <Again before={before} onClick={() => act("admit", { id, as: before.id })} />}
        <Button
          type="button"
          variant="outline"
          aria-label={`${t("show.panel.no")}: ${name}`}
          className={KEY}
          onClick={onNo}
        >
          <X size={15} /> {t("show.panel.no")}
        </Button>
      </div>
    </div>
  );
}

function Person({ one, secs, act, onNo }) {
  const { t } = useI18n();
  const { id, name, color, emoji, standing, lag, before, bringsChat } = one;
  const { tone, word } = newsOf(one);
  // (nobody has to know that to the second)
  const time = secs < 60 ? `${secs} s` : `${Math.floor(secs / 60)} min`;
  const row = (
    <div className="flex min-h-10 items-center gap-2.5">
      <Avatar
        color={color || colorAt(name.length)}
        emoji={emoji}
        name={name}
        size={28}
        className={`transition-opacity duration-500 ${standing === "away" ? "opacity-45" : ""}`}
      />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-[13px] font-semibold">{name}</p>
        <p className={`flex items-center gap-1.5 text-xs ${TONES[tone][1]}`}>
          <Dot tone={tone} />
          <span className="truncate">
            {word === "away" && secs
              ? t("show.panel.news.awayFor", { time })
              : t(`show.panel.news.${word}`, { n: lag ?? 0 })}
          </span>
        </p>
      </div>
      <Careful variant="ghost" label={t("show.panel.sendAway", { name })} onClick={() => act("dismiss", { id })}>
        <UserX size={15} />
      </Careful>
    </div>
  );
  return (
    <div className="qn-arrive">
      {row}
      {(before || bringsChat) && <Asks one={one} act={act} onNo={onNo} />}
    </div>
  );
}

/** @param {{kind: "guests"|"mods", people: object[], act: Function}} props `people` = some of `peopleOf` */
export default function People({ kind, people: all, act }) {
  const { t } = useI18n();
  // (said no to both questions about them: it is only asked once)
  const [settled, setSettled] = useKept("settled", []);
  const people = all.map((one) => (settled.includes(one.id) ? { ...one, before: null, bringsChat: false } : one));
  const awayFor = useAway(people);
  const { icon, closed } = LOOKS[kind];
  // Folded away, it still says whether somebody needs something.
  const has = (tone) => people.some((one) => newsOf(one).tone === tone || (tone === "warn" && one.bringsChat));
  const worst = ["warn", "note", "good"].find(has) ?? "off";
  const isFull = people.some((one) => newsOf(one).word === "noPlace");
  return (
    <FoldPart
      name={kind}
      closed={closed}
      icon={icon}
      title={t(`show.panel.${kind}`)}
      aside={
        <span className="flex items-center gap-1.5 font-semibold tabular-nums">
          <Dot tone={worst} /> {people.length}
        </span>
      }
    >
      <Glide className="flex flex-col">
        {people.map((one) => (
          <Person
            key={one.id}
            one={one}
            secs={awayFor(one.id)}
            act={act}
            onNo={() => setSettled([...settled, one.id])}
          />
        ))}
        {isFull && (
          <p key="full" className={`qn-arrive mt-1 ${SMALL}`}>
            {t("show.panel.news.noPlace.how")}
          </p>
        )}
      </Glide>
    </FoldPart>
  );
}
