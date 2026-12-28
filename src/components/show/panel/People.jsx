/* ====================================================================
   THE PANEL: who is in, and how they are doing
   --------------------------------------------------------------------
   Where the door is open, guests come in by themselves. Then there may be
   something left to ask: are they somebody who has a place already, and is
   the chat that they name to play?
   ==================================================================== */

import { Check, DoorOpen, HeartHandshake, UserX, Users } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { newsOf } from "../../../lib/stream/panel.js";
import Glide from "../../Glide.jsx";
import { Avatar, Button, colorAt } from "../../ui.jsx";
import { useAway } from "./clocks.js";
import { KEY, TONES } from "./looks.js";
import { Careful, Dot, FoldPart } from "./pieces.jsx";

const LOOKS = {
  guests: { icon: Users, closed: false },
  mods: { icon: HeartHandshake, closed: true },
};

/** What there is to ask about somebody who has come in by themselves. */
function Asks({ one: { id, channel, before }, act }) {
  const { t } = useI18n();
  return (
    <div className="qn-arrive mb-1.5 ml-9.5">
      {!before && <p className="mb-1.5 text-xs leading-snug">{t("show.panel.theirChat", { channel })}</p>}
      <Button
        type="button"
        variant="accent"
        className={KEY}
        onClick={() => act("admit", before ? { id, as: before.id } : { id })}
      >
        {before ? <DoorOpen size={15} /> : <Check size={15} />}
        {before ? t("show.panel.again", { name: before.name }) : t("show.panel.theirChat.yes")}
      </Button>
    </div>
  );
}

function Person({ one, secs, act }) {
  const { t } = useI18n();
  const { id, name, color, emoji, standing, lag, before, bringsChat } = one;
  const { tone, word } = newsOf(one);
  // (nobody has to know that to the second)
  const time = secs < 60 ? `${secs} s` : `${Math.floor(secs / 60)} min`;
  const sendAway = t("show.panel.sendAway", { name });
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
      <Careful
        bare
        variant="ghost"
        aria-label={sendAway}
        title={sendAway}
        className="h-8 px-2 py-0 text-xs"
        onClick={() => act("dismiss", { id })}
      >
        <UserX size={15} />
      </Careful>
    </div>
  );
  return (
    <div className="qn-arrive">
      {row}
      {(before || bringsChat) && <Asks one={one} act={act} />}
    </div>
  );
}

/** @param {{kind: "guests"|"mods", people: object[], act: (action: string, args: object) => void}} props of `peopleOf` */
export default function People({ kind, people, act }) {
  const { t } = useI18n();
  const awayFor = useAway(people);
  const { icon, closed } = LOOKS[kind];
  // Folded away, it still says whether somebody needs something.
  const has = (tone) => people.some((one) => newsOf(one).tone === tone || (tone === "warn" && one.bringsChat));
  const worst = ["warn", "note", "good"].find(has) ?? "off";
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
          <Person key={one.id} one={one} secs={awayFor(one.id)} act={act} />
        ))}
      </Glide>
    </FoldPart>
  );
}
