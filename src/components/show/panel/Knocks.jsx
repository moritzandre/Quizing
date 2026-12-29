/* ====================================================================
   THE PANEL: somebody is knocking
   --------------------------------------------------------------------
   Everybody at the table is waiting for them, so this is close to the top,
   and letting them in takes one tap. Whoever has been in before, and comes
   back with another device, gets their own place back; if they may only say
   that they are the same, that takes two. "No" asks back: for a minute after
   that, they couldn't even knock again.

   When several come at once, everybody only gets one line. That may be the
   guests, five minutes before the show; or somebody has shown the link
   around, and then one press is rid of all of them.
   ==================================================================== */

import { useState } from "react";
import { DoorOpen, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Glide from "../../Glide.jsx";
import { Avatar, Button, colorAt } from "../../ui.jsx";
import { BOXES, KEY } from "./looks.js";
import { Again, Careful, Doubt } from "./pieces.jsx";

/** So many who knock at once are a crowd. */
const CROWD = 3;
/** Of a crowd, so many stand there at the most: with a card, because there is more to say about them, and with a line. */
const CARDS = 2;
const LINES = 5;

/** Between two lines of a crowd. */
const RULE = "border-t border-amber-300/70 dark:border-amber-500/25";

/** For whoever wants to get to the first of them: see Calls.jsx. */
const KNOCKS = { "data-knocks": "" };

const Picture = ({ one: { name, color, emoji }, size }) => (
  <Avatar color={color || colorAt(name.length)} emoji={emoji} name={name} size={size} />
);

/** `isBack` = they have been sent away before. */
function Knock({ one, isBack, act }) {
  const { t } = useI18n();
  const { id, role, name, channel, word, before } = one;
  const sure = !!before?.sure;
  // (of the three, the likeliest one is the main one, and has a line of its own)
  const again = before && (
    <Again before={before} className={sure ? "w-full" : "flex-1"} onClick={() => act("admit", { id, as: before.id })} />
  );
  return (
    <div {...KNOCKS} className={`qn-arrive border-2! border-amber-400! ${BOXES.warn}`}>
      <div className="flex gap-2.5">
        <Picture one={one} size={34} />
        <div className="min-w-0 flex-1">
          <p role="status" className="text-sm font-semibold leading-snug wrap-anywhere">
            {t(role === "helper" ? "show.panel.knocks.helper" : "show.panel.knocks", { name })}
            {channel && <span className="font-normal opacity-75"> · {channel}</span>}
          </p>
          {word && <p className="mt-0.5 text-xs leading-snug">{t("show.panel.word", { word })}</p>}
        </div>
      </div>
      {before && !sure && <Doubt before={before} />}
      {isBack && <p className="mt-1.5 text-xs leading-snug">{t("show.panel.link")}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {sure && again}
        <Button
          type="button"
          variant={sure ? "outline" : "accent"}
          aria-label={t("show.panel.letIn.who", { name })}
          className={`${KEY} ${before && !sure ? "w-full" : "flex-1"}`}
          onClick={() => act("admit", { id })}
        >
          {!sure && <DoorOpen size={15} />} {t("show.panel.letIn")}
        </Button>
        {!sure && again}
        <Careful aria-label={t("show.panel.no.who", { name })} onClick={() => act("refuse", { id })}>
          <X size={15} /> {t("show.panel.no")}
        </Careful>
      </div>
    </div>
  );
}

/** The same in one line. */
function Line({ one, act }) {
  const { t } = useI18n();
  const { id, name, channel, word } = one;
  return (
    <div {...KNOCKS} className={`qn-arrive flex min-h-11 items-center gap-2 ${RULE}`}>
      <Picture one={one} size={26} />
      <p className="min-w-0 flex-1 leading-tight">
        <span title={name} className="block truncate font-semibold">
          {name} {channel && <span className="font-normal opacity-75">· {channel}</span>}
        </span>
        <span className="block text-xs">{word}</span>
      </p>
      <Button
        type="button"
        variant="outline"
        aria-label={t("show.panel.letIn.who", { name })}
        className={KEY}
        onClick={() => act("admit", { id })}
      >
        {t("show.panel.letIn")}
      </Button>
      <Careful variant="ghost" label={t("show.panel.no.who", { name })} onClick={() => act("refuse", { id })}>
        <X size={15} />
      </Careful>
    </div>
  );
}

/**
 * @param {object} props
 * @param {object[]} props.knocks see `knocksOf`
 * @param {boolean} props.isHost only the host gets to the studio, where new links are made
 * @param {string[]} props.sentAway the ids of those whom this page has sent away before
 * @param {(action: string, args: object) => void} props.act
 */
export default function Knocks({ knocks, isHost, sentAway, act }) {
  const { t, lang } = useI18n();
  // (it stays one until there is only one of them left: nothing changes its shape under the finger)
  const [crowd, setCrowd] = useState(false);
  if (crowd ? knocks.length < 2 : knocks.length >= CROWD) setCrowd(!crowd);
  // Whoever is to help gets to see the answers, and whoever was here before a place: that isn't done in passing.
  const isPlain = ({ role, before }) => role === "guest" && !before;
  const cards = crowd ? knocks.filter((one) => !isPlain(one)).slice(0, CARDS) : knocks;
  const lines = crowd ? knocks.filter(isPlain).slice(0, LINES) : [];
  const others = knocks.filter((one) => !cards.includes(one) && !lines.includes(one)).map(({ name }) => name);
  return (
    <>
      {cards.map((one) => (
        <Knock key={one.id} one={one} isBack={isHost && sentAway.includes(one.id)} act={act} />
      ))}
      {crowd && (
        <div key="crowd" className={`qn-arrive ${BOXES.warn}`}>
          <div className="flex items-center justify-between gap-2">
            <p role="status" className="text-sm font-semibold">
              {t("show.panel.crowd", { n: knocks.length })}
            </p>
            <Careful onClick={() => act("refuseAll", {})}>{t("show.panel.refuseAll")}</Careful>
          </div>
          <p className="mb-2 mt-1.5 text-xs leading-snug">{t("show.panel.crowd.words")}</p>
          <Glide className="flex flex-col">
            {lines.map((one) => (
              <Line key={one.id} one={one} act={act} />
            ))}
            {/* (their names may be anything, and as long as somebody likes) */}
            {others.length > 0 && (
              <p key="others" className={`qn-arrive line-clamp-3 pt-2 text-xs leading-snug wrap-anywhere ${RULE}`}>
                {t("show.panel.crowd.others", { names: new Intl.ListFormat(lang).format(others) })}
              </p>
            )}
            {others.length > 0 && isHost && (
              <p key="link" className="qn-arrive pt-1.5 text-xs leading-snug">
                {t("show.panel.link")}
              </p>
            )}
          </Glide>
        </div>
      )}
    </>
  );
}
