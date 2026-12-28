/* ====================================================================
   START
   --------------------------------------------------------------------
   Always in sight: how chat, picture and guests are doing, the one thing
   that is most worth a look, and the big button. The button never refuses:
   if something is missing without which there is no show, it leads there
   (StudioView.jsx).
   ==================================================================== */

import { ArrowRight, Play } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { chatNews } from "../../../lib/stream/channel.js";
import { guestNews, pictureNews } from "../../../lib/stream/ready.js";
import Swap from "../../Swap.jsx";
import { Button, FOCUS, SetOffIcon, cardCls } from "../../ui.jsx";
import { SMALL, counted, goTo } from "./looks.js";
import { Dot } from "./pieces.jsx";

/** How all guests together are doing: as well as the one who is worst off. */
function moodOfGuests(guests) {
  const moods = guests.map((guest) => guestNews(guest).mood);
  if (!moods.length) return "idle";
  return moods.includes("busy") ? "busy" : moods.includes("good") ? "good" : "idle";
}

/** A lamp that leads to its card. */
const Lamp = ({ mood, card, children }) => (
  <button
    type="button"
    onClick={() => goTo(card)}
    className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-stone-700 transition hover:bg-stone-100 active:scale-95 dark:text-stone-200 dark:hover:bg-stone-800 ${FOCUS}`}
  >
    <Dot mood={mood} />
    {children}
  </button>
);

/**
 * @param {object} props
 * @param {object} props.studio as useStudio makes it
 * @param {() => void} props.onStart
 * @param {() => void} props.onResume
 */
export default function StartBar({ studio, onStart, onResume }) {
  const { t } = useI18n();
  const { settings, snapshot, guests, picture, partOf, ready, game, quiz, rundown, elsewhere } = studio;
  const rehearsal = snapshot.rehearsal && !elsewhere;
  const running = !!game && !rehearsal && !elsewhere;
  const chat = chatNews(settings.channel, snapshot, partOf(settings.channel)).mood;
  const [missing] = ready.missing;
  const [look] = ready.look;
  const hint = running
    ? null
    : missing
      ? { ...missing, text: t(`show.studio.missing.${missing.key}`) }
      : look
        ? { ...look, text: t(`show.studio.notice.${look.key}`, { name: look.name }) }
        : { key: "ready", text: t("show.studio.start.ready") };

  return (
    <div
      className={`${cardCls} qn-arrive sticky bottom-3 z-20 mt-5 flex items-center gap-x-4 gap-y-1 py-2.5 pl-2.5 pr-3 shadow-xl max-lg:flex-wrap`}
      style={{ "--i": 6 }}
    >
      {!elsewhere && (
        <div className="flex shrink-0 items-center">
          <Lamp card="channel" mood={chat}>
            {t("show.studio.lamp.chat")}
          </Lamp>
          <Lamp card="obs" mood={pictureNews(picture).mood}>
            {t("show.studio.lamp.picture")}
          </Lamp>
          {settings.way === "guests" && (
            <Lamp card="guests" mood={moodOfGuests(guests.filter(({ role }) => role === "guest"))}>
              {t("show.studio.lamp.guests")}
            </Lamp>
          )}
        </div>
      )}
      <div className="min-w-0 flex-1 max-lg:order-3 max-lg:basis-full">
        <div role="status">
          {hint && (
            <Swap id={hint.key} box="">
              {hint.card ? (
                <button
                  type="button"
                  onClick={() => goTo(hint.card)}
                  className={`group flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-sm leading-snug ${FOCUS} ${
                    missing ? "font-semibold text-stone-900 dark:text-stone-100" : "text-stone-600 dark:text-stone-300"
                  }`}
                >
                  {hint.text}
                  <ArrowRight
                    size={15}
                    className="shrink-0 transition-transform duration-300 ease-spring motion-safe:group-hover:translate-x-1"
                  />
                </button>
              ) : (
                <p className="px-2 py-1.5 text-sm font-medium leading-snug text-emerald-800 dark:text-emerald-300">
                  {hint.text}
                </p>
              )}
            </Swap>
          )}
        </div>
        {hint && !missing && (
          <p className={`-mt-1 truncate px-2 pb-1 ${SMALL}`}>
            {quiz.title}: {counted(t, "show.studio.quiz.facts", rundown.many, { m: rundown.minutes })}
          </p>
        )}
      </div>
      {rehearsal && (
        <p className="qn-arrive shrink-0 text-sm text-stone-600 dark:text-stone-300">
          {t("show.studio.start.rehearsal")}
        </p>
      )}
      {running ? (
        <Button type="button" className="ml-auto shrink-0 px-8 py-3.5 text-lg" onClick={onResume}>
          <Play size={20} /> {t("show.studio.top.back")}
        </Button>
      ) : (
        <Button
          type="button"
          className={`ml-auto shrink-0 px-8 py-3.5 text-lg ${missing ? "saturate-[0.4]" : ""}`}
          onClick={onStart}
        >
          {t("show.studio.start")} <SetOffIcon />
        </Button>
      )}
    </div>
  );
}
