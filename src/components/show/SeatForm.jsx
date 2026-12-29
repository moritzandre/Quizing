/* ====================================================================
   "WHO ARE YOU?" — before a guest is let in
   --------------------------------------------------------------------
   Ten seconds: a name is all it takes, everything else is there already
   (as it was the last time, or thrown with the dice).
   ==================================================================== */

import { useEffect, useId, useRef, useState } from "react";
import { Dices } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { channelOf } from "../../lib/stream/irc.js";
import { MAX_NAME } from "../../lib/stream/names.js";
import { useEdition } from "../EditionProvider.jsx";
import { Avatar, FOCUS, IconButton, PLAYER_COLORS, Words, cardCls, inputCls, spritesFor } from "../ui.jsx";
import KnockButton from "./KnockButton.jsx";
import { useDesk } from "./useFront.js";

const anyOf = (list, but) => {
  const others = list.filter((one) => one !== but);
  return others[Math.floor(Math.random() * others.length)];
};
const LABEL = "mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200";
const SMALL = "text-xs leading-snug text-stone-600 dark:text-stone-300";

/**
 * @param {object} props
 * @param {object} props.kept What this browser remembers (`readSeat` in seatSteps.js).
 * @param {boolean} props.busy They have just asked to come in.
 * @param {?number} props.deaf See KnockButton.jsx.
 * @param {(look: {color: string, emoji: string}) => void} props.onLook How they would look right now.
 * @param {(card: {name: string, channel: ?string, color: string, emoji: string}) => void} props.onAsk
 */
export default function SeatForm({ kept, busy, deaf, onLook, onAsk }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const desk = useDesk();
  const sprites = spritesFor(edition);
  const [name, setName] = useState(kept.name);
  const [channel, setChannel] = useState(kept.channel);
  const [look, setLook] = useState(() => ({
    color: kept.color ?? anyOf(PLAYER_COLORS),
    emoji: kept.emoji ?? anyOf(sprites),
  }));
  const id = useId();
  const login = channelOf(channel);
  // What is wrong is only said once they are done with it: an address looks like nothing until the last letter is there.
  const [wrong, setWrong] = useState({});
  const says = { name: !name.trim(), channel: !!channel.trim() && !login };
  const fields = { name: useRef(null), channel: useRef(null) };

  useEffect(() => onLook(look), [look, onLook]);
  const ask = (e) => {
    e.preventDefault();
    const first = ["name", "channel"].find((field) => says[field]);
    setWrong(says);
    if (first) fields[first].current.focus();
    else if (!busy) onAsk({ name: name.trim(), channel: login || null, ...look });
  };

  return (
    <form
      onSubmit={ask}
      className={`${cardCls} grid w-full gap-x-7 gap-y-4 p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]`}
    >
      <div className="md:col-span-2">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          <Words text={t("show.seat.hello")} />
        </h2>
        <p className="mt-1 text-pretty text-sm text-stone-600 sm:text-base dark:text-stone-300">
          {t("show.seat.helloWhy")}
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <label className={`block ${wrong.name ? "qn-shake" : ""}`}>
          <span className={LABEL}>{t("show.seat.name")}</span>
          <input
            type="text"
            ref={fields.name}
            autoFocus={desk} // (on a phone, the keyboard would cover everything else)
            autoComplete="nickname"
            aria-invalid={!!wrong.name}
            placeholder={wrong.name ? t("show.seat.nameBad") : ""}
            maxLength={MAX_NAME}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setWrong({ ...wrong, name: false });
            }}
            className={`${inputCls} h-12 px-4 text-lg font-semibold placeholder:text-red-700! dark:placeholder:text-red-300!`}
          />
        </label>
        <label className="block">
          <span className={LABEL}>{t("show.seat.channel")}</span>
          <input
            type="text"
            ref={fields.channel}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby={id}
            aria-invalid={!!wrong.channel}
            maxLength={200}
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value);
              setWrong({ ...wrong, channel: false });
            }}
            onBlur={() => {
              if (login) setChannel(login);
              setWrong({ ...wrong, channel: says.channel });
            }}
            className={`${inputCls} h-12 px-4 text-lg`}
          />
          {/* (what was there keeps its room, so nothing moves) */}
          <span id={id} className="mt-1.5 grid text-pretty *:[grid-area:1/1]">
            <span className={`${SMALL} ${wrong.channel ? "invisible" : ""}`}>{t("show.seat.channelWhy")}</span>
            {wrong.channel && (
              <span className="qn-pop origin-left text-[13px] font-semibold leading-tight text-red-700 dark:text-red-300">
                {t("show.seat.channelBad")}
              </span>
            )}
          </span>
        </label>
      </div>

      {/* (some of the characters wear tall hats) */}
      <fieldset aria-labelledby={`${id}-look`} className="min-w-0 max-md:mt-3 md:row-span-2">
        <div className="mb-3 flex items-center gap-3">
          {/* it hops whenever it gets a new look */}
          <Avatar key={look.emoji + look.color} {...look} name={name} size={60} className="qn-hop shadow-sm" />
          <span id={`${id}-look`} className="flex-1 text-sm font-semibold text-stone-700 dark:text-stone-200">
            {t("show.seat.look")}
          </span>
          <IconButton
            type="button"
            label={t("show.seat.dice")}
            className="bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-100"
            onClick={() => setLook({ color: anyOf(PLAYER_COLORS, look.color), emoji: anyOf(sprites, look.emoji) })}
          >
            <Dices size={22} />
          </IconButton>
        </div>
        <div className="flex flex-wrap gap-1.5 xmas:gap-y-2.5 farm:gap-y-2.5">
          {sprites.map((key) => (
            <button
              type="button"
              key={key}
              onClick={() => setLook({ ...look, emoji: key })}
              aria-label={key}
              aria-pressed={look.emoji === key}
              className={`rounded-xl p-0.5 transition duration-300 ease-spring active:scale-75 ${FOCUS} ${
                look.emoji === key
                  ? "scale-110 bg-stone-900 ring-2 ring-stone-900 dark:bg-stone-100 dark:ring-stone-100"
                  : "bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700"
              }`}
            >
              <Avatar color={look.color} emoji={key} name="" size={34} />
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {PLAYER_COLORS.map((color, i) => (
            <button
              type="button"
              key={color}
              onClick={() => setLook({ ...look, color })}
              aria-label={t("join.colorN", { n: i + 1 })}
              aria-pressed={look.color === color}
              style={{ backgroundColor: color }}
              className={`size-8 rounded-full transition duration-300 ease-spring active:scale-75 ${FOCUS} ${
                look.color === color
                  ? "scale-105 ring-2 ring-stone-900 ring-offset-2 ring-offset-white dark:ring-stone-100 dark:ring-offset-stone-900"
                  : ""
              }`}
            />
          ))}
        </div>
      </fieldset>

      <div className="self-end">
        <KnockButton type="submit" busy={busy} deaf={deaf}>
          {t("show.seat.ask")}
        </KnockButton>
        <p className={`mt-3 text-pretty ${SMALL}`}>{t("show.seat.data")}</p>
      </div>
    </form>
  );
}
