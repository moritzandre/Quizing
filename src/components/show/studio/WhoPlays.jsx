/* ====================================================================
   WHO PLAYS?
   --------------------------------------------------------------------
   The first question of the studio, and the one that decides about all
   others: three ways to play, each with a small stage on which it can be
   seen. Whoever is on it is who will be in the show: the streamer's own
   character, and the guests that are here already.
   ==================================================================== */

import { memo, useId } from "react";
import { Check } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { WAYS } from "../../../lib/stream/studio.js";
import { useEdition } from "../../EditionProvider.jsx";
import { PixelSprite } from "../../pixelAvatar.jsx";
import { Avatar, colorAt, spriteAt } from "../../ui.jsx";
import { inARow } from "./looks.js";
import { Card, Choice, Fold, Notice } from "./pieces.jsx";

const CROWD = ["#a855f7", "#0ea5e9", "#f59e0b", "#ec4899", "#10b981", "#f97316", "#6366f1"];
/** Whoever is alone on a stage is larger than those who share one. (With a hat, they have to fit under its top.) */
const [LARGE, SMALLER] = ["var(--face)", "calc(var(--face) * 0.84)"];
/** So large (px), but no more than this share (%) of the stage's width: there isn't always much of it. */
const upTo = (px, share) => `min(${px}px, ${share}cqw)`;

/** (Hundreds of small squares each, and the studio is drawn again whenever something is written in the chat.) */
const Sprite = memo(PixelSprite);

/** Somebody of the chat: a speech bubble with a face. */
const Viewer = ({ i, size, className = "", style }) => (
  <span className={`absolute ${className}`} style={style}>
    <span className="block drop-shadow-[0_2px_0_rgb(0_0_0/0.28)]">
      <Sprite name="chat" color={CROWD[i % CROWD.length]} size={size} />
    </span>
  </span>
);

/** What a chat says. It only rises where something is going on. */
const Letters = ({ at }) =>
  at.map((left, i) => (
    <span
      key={left}
      className="qn-rise-up absolute bottom-[52%] grid size-[18px] place-items-center rounded-[5px] bg-white font-pixel text-[8px] text-stone-900 shadow-[0_2px_0_0_rgb(0_0_0/0.3)]"
      style={{ left: `${left}%`, "--i": i }}
    >
      {"ABCD"[i]}
    </span>
  ));

/** Me on one side, everybody else on the other. */
const Duel = ({ me, on }) => (
  <>
    <span className={`absolute bottom-[17%] left-[11%] ${on ? "qn-float" : ""}`}>
      <Avatar {...me} size={LARGE} />
    </span>
    <span className="absolute bottom-[34%] left-[42%] -translate-x-1/2 rounded-md bg-stone-950/80 py-[0.5em] pl-[0.65em] pr-[0.5em] font-pixel leading-none text-white [font-size:min(12px,5cqw)]">
      VS
    </span>
    {[
      [58, 40, upTo(24, 11)],
      [70, 46, upTo(24, 11)],
      [82, 39, upTo(24, 11)],
      [52, 15, upTo(30, 13)],
      [65, 19, upTo(30, 13)],
      [78, 13, upTo(30, 13)],
    ].map(([left, bottom, size], i) => (
      <Viewer
        key={left}
        i={i}
        size={size}
        className={on ? "qn-float" : ""}
        style={{ left: `${left}%`, bottom: `${bottom}%`, "--i": i }}
      />
    ))}
    {on && <Letters at={[59, 69, 79, 88]} />}
  </>
);

/** Everybody with their chat beside them. */
const Table = ({ people, on }) =>
  people.map((one, i) => (
    <span
      key={i}
      className={`absolute bottom-[17%] ${on ? "qn-float" : ""}`}
      style={{ left: `${9 + i * 31}%`, "--i": i }}
    >
      <Avatar {...one} size={SMALLER} />
      <Viewer i={i} size={upTo(26, 10)} className="-right-[min(20px,8cqw)] -top-3" />
    </span>
  ));

/** One in front of them all, with a question. */
const Asking = ({ me, on }) => (
  <>
    <span className="absolute bottom-[34%] left-1/2 -translate-x-1/2 short:bottom-[22%]">
      <Avatar {...me} size={SMALLER} className={on ? "qn-float" : ""} />
      <span
        className={`absolute -right-7 -top-2.5 grid h-6 w-7 place-items-center rounded-lg rounded-bl-none bg-white font-pixel text-[11px] text-stone-900 shadow-[0_2px_0_0_rgb(0_0_0/0.3)] ${on ? "qn-bob [animation-duration:2.4s]" : ""}`}
      >
        ?
      </span>
    </span>
    {[4, 18, 32, 58, 72, 86].map((left, i) => (
      <Viewer
        key={left}
        i={i}
        size={upTo(28, 12)}
        className={on ? "qn-float" : ""}
        style={{ left: `${left}%`, bottom: `${i % 2 ? 6 : 12}%`, "--i": i }}
      />
    ))}
    {on && <Letters at={[7, 22, 75, 89]} />}
  </>
);

const STAGES = { chat: Duel, guests: Table, host: Asking };

/** @param {object} props the studio, as useStudio makes it */
export default function WhoPlays({ studio }) {
  const { t, lang } = useI18n();
  const { edition } = useEdition();
  const { settings, set, me, guests, unseated } = studio;
  const { way, hostPlays, myChat, guestChats, channel } = settings;
  const name = useId();
  const title = t("show.studio.who");

  // Whoever isn't here yet is played by somebody else.
  const here = guests.filter(({ role, standing, left }) => role === "guest" && standing !== "waiting" && !left);
  const people = [me, ...[0, 1].map((i) => here[i] ?? { color: colorAt(i + 1), emoji: spriteAt(i + 1, edition) })];
  const told = (what, key) => ({
    key,
    label: t(`show.studio.${what}.${key}`),
    how: t(`show.studio.${what}.${key}.how`),
  });

  return (
    <Card id="ways" n={1} done title={title}>
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="sr-only">{title}</legend>
        {WAYS.map((key) => {
          const on = way === key;
          const Stage = STAGES[key];
          return (
            <label
              key={key}
              className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border-2 transition-[border-color,translate,box-shadow] duration-300 ease-spring has-focus-visible:ring-2 has-focus-visible:ring-indigo-500 has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-white motion-safe:hover:-translate-y-0.5 dark:has-focus-visible:ring-offset-stone-900 ${
                on
                  ? "border-indigo-600 shadow-md dark:border-indigo-400"
                  : "border-stone-200 hover:border-stone-400 dark:border-stone-700 dark:hover:border-stone-500"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={key}
                checked={on}
                onChange={() => set({ way: key })}
                className="sr-only"
              />
              <span
                aria-hidden
                className={`qn-land relative block h-24 overflow-hidden transition-[filter] duration-500 [--face:min(50px,22cqw)] [container-type:size] short:h-[74px] short:[--face:min(41px,22cqw)] ${on ? "" : "saturate-[0.55] group-hover:saturate-100"}`}
              >
                <Stage me={me} people={people} on={on} />
              </span>
              <span
                className={`flex-1 px-3.5 py-2.5 transition-colors duration-300 short:py-2 ${on ? "bg-indigo-50 dark:bg-indigo-500/15" : ""}`}
              >
                <span className="flex items-start justify-between gap-2 font-semibold leading-snug">
                  {t(`show.studio.way.${key}`)}
                  <span
                    aria-hidden
                    className={`mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border-2 transition-colors duration-300 ${
                      on
                        ? "border-indigo-600 bg-indigo-600 dark:border-indigo-400"
                        : "border-stone-300 dark:border-stone-600"
                    }`}
                  >
                    {on && <Check size={11} strokeWidth={4.5} className="qn-pop text-white" />}
                  </span>
                </span>
                <span className="mt-0.5 block text-sm leading-snug text-stone-600 dark:text-stone-300">
                  {t(`show.studio.way.${key}.how`)}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>

      <Fold open={way === "guests"} className="grid gap-x-6 gap-y-4 pb-1.5 pt-5 md:grid-cols-3">
        <Choice
          title={t("show.studio.me")}
          options={["asks", "plays"].map((key) => told("me", key))}
          value={hostPlays ? "plays" : "asks"}
          onChange={(key) => set({ hostPlays: key === "plays" })}
        />
        <Choice
          title={t("show.studio.mine")}
          options={[
            channel ? told("mine", "yes") : { ...told("mine", "yes"), how: t("show.studio.missing.channel") },
            told("mine", "no"),
          ]}
          value={myChat ? "yes" : "no"}
          onChange={(key) => set({ myChat: key === "yes" })}
        />
        <Choice
          title={t("show.studio.theirs")}
          options={["own", "team", "off"].map((key) => told("theirs", key))}
          value={guestChats}
          onChange={(key) => set({ guestChats: key })}
        />
      </Fold>
      <Fold open={unseated.length > 0} className="pt-3">
        <Notice>{t("show.studio.full", { names: inARow(lang, unseated) })}</Notice>
      </Fold>
    </Card>
  );
}
