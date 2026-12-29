/* ====================================================================
   START
   --------------------------------------------------------------------
   Always in sight: how chat, picture and guests are doing, what is most
   worth a look and how much more there is, what the viewers see until it
   starts, and the big button. The button never refuses. If something is
   missing without which there is no show, it leads there; if nobody could
   play along as things stand, it asks once more (StudioView.jsx).
   ==================================================================== */

import { useEffect, useState } from "react";
import { ArrowRight, ChevronUp, DoorOpen, Play, Timer } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { fmtClock } from "../../../lib/model.js";
import { chatNews } from "../../../lib/stream/channel.js";
import { guestNews, pictureNews } from "../../../lib/stream/ready.js";
import { everySecond } from "../../../lib/ticker.js";
import Glide from "../../Glide.jsx";
import Swap from "../../Swap.jsx";
import { Button, FOCUS, SetOffIcon, cardCls } from "../../ui.jsx";
import { useClickGuard } from "../../useClickGuard.js";
import Covers from "./Covers.jsx";
import { SMALL, counted, goTo, pictureWords } from "./looks.js";
import { Dot, Fold, Press } from "./pieces.jsx";

/** How all guests together are doing. */
function moodOfGuests(guests) {
  const moods = guests.filter(({ left }) => !left).map((guest) => guestNews(guest).mood);
  if (!moods.length) return "idle";
  return moods.every((mood) => mood === "good") ? "good" : "busy";
}

/** What is only worth a word before the start. */
const BEFORE = ["alone", "full", "picture"];

/** A lamp that leads to its card. Where there is little room, only its sign is there, and the rest when asked for. */
const Lamp = ({ mood, card, name, says }) => (
  <button
    type="button"
    onClick={() => goTo(card)}
    title={`${name}: ${says}`}
    className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-100 active:scale-95 max-lg:gap-0 max-lg:px-2 dark:text-stone-200 dark:hover:bg-stone-800 ${FOCUS}`}
  >
    <Dot mood={mood} />
    <span>
      <span className="max-lg:sr-only">{name}</span>
      <span className="sr-only">: {says}</span>
    </span>
  </button>
);

/** Something that is worth a look, and the way there. */
const Hint = ({ hint, says, onGo, strong = false }) => (
  <button
    type="button"
    onClick={() => {
      goTo(hint.card);
      onGo();
    }}
    className={`group flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-sm leading-snug wrap-anywhere ${FOCUS} ${
      strong ? "font-semibold text-stone-900 dark:text-stone-100" : "text-stone-700 dark:text-stone-200"
    }`}
  >
    {says}
    <ArrowRight
      size={15}
      className="shrink-0 transition-transform duration-300 ease-spring motion-safe:group-hover:translate-x-1"
    />
  </button>
);

/** Whoever knocks can be let in right here. */
function LetIn({ id, room }) {
  const { t } = useI18n();
  return (
    <span className="qn-pop shrink-0">
      <Press main tiny onClick={() => room.panel("admit", { id })}>
        <DoorOpen size={14} /> {t("show.studio.guests.letIn")}
      </Press>
    </span>
  );
}

/** What the viewers see until it starts: how much longer, once the host has said so. */
function CoverButton({ cover, open, onClick }) {
  const { t } = useI18n();
  const { card = "soon", until = null } = (!cover?.auto && cover) || {};
  const [, setBeat] = useState(0);
  useEffect(() => {
    if (until) return everySecond(() => setBeat((n) => n + 1));
  }, [until]);
  const left = until && Math.max(0, Math.round((until - Date.now()) / 1000));
  const name = t(card === "soon" ? "show.studio.cover" : `show.studio.cover.${card}`);
  return (
    <Button
      type="button"
      variant="outline"
      aria-expanded={open}
      onClick={onClick}
      className={`shrink-0 px-3 py-2.5 text-sm tabular-nums ${
        until || card !== "soon" ? "border-amber-500! bg-amber-100! text-amber-950!" : ""
      }`}
    >
      <Timer size={16} />
      <span key={left === 0} className={left === 0 ? "qn-beat" : ""}>
        {left === 0 ? t("show.studio.cover.over") : [name, left && fmtClock(left)].filter(Boolean).join(" ")}
      </span>
      <ChevronUp size={15} className={`transition-transform duration-300 ease-spring ${open ? "rotate-180" : ""}`} />
    </Button>
  );
}

/**
 * @param {object} props
 * @param {object} props.studio as useStudio makes it
 * @param {boolean} props.sure The streamer has been told what is wrong: the next press starts all the same.
 * @param {(e: React.MouseEvent) => void} props.onStart
 * @param {() => void} props.onResume
 */
export default function StartBar({ studio, sure, onStart, onResume }) {
  const { t } = useI18n();
  const { settings, snapshot, room, guests, picture, partOf, ready, game, quiz, rundown, elsewhere } = studio;
  const [open, setOpen] = useState(null); // "hints" | "cover"
  const turn = (what) => setOpen(open === what ? null : what);
  const rehearsal = snapshot.rehearsal && !elsewhere;
  const running = !!game && !rehearsal && !elsewhere;
  const waits = !game && !elsewhere;

  const chat = chatNews(settings.channel, snapshot, partOf(settings.channel));
  const guestsMood = moodOfGuests(guests.filter(({ role }) => role === "guest"));

  const missing = !running && ready.missing.length > 0;
  const look = running ? ready.look.filter(({ key }) => !BEFORE.includes(key)) : ready.look;
  const [first, ...others] = missing ? ready.missing : look;
  const more = missing || rehearsal ? [] : others;
  const saysOf = ({ key, name, id, n }) => {
    const channel = id && guests.find((one) => one.id === id)?.channel; // (whose chat it would be: anybody can say that)
    const who = channel ? `${name} (${channel})` : name;
    return t(`show.studio.${missing ? "missing" : "notice"}.${key}`, { name: who, n });
  };
  const idOf = ({ key, id, name = "" }) => [key, id ?? name].join();
  const shut = () => setOpen(null);
  // (somebody else comes first now: a click that is on its way was meant for the one before)
  const guard = useClickGuard([first, ...more].map((hint) => hint && idOf(hint)).join());

  return (
    <div
      id="studio-start"
      className={`${cardCls} qn-arrive sticky bottom-3 z-20 mt-5 p-2.5 shadow-xl`}
      style={{ "--i": 6 }}
    >
      <Fold open={open === "hints" && more.length > 0} className="pb-1.5">
        <ul className="flex flex-col" onClickCapture={guard}>
          {more.map((hint) => (
            <li key={idOf(hint)} className="flex flex-wrap items-center gap-x-2">
              <Hint hint={hint} says={saysOf(hint)} onGo={shut} />
              {hint.id && <LetIn id={hint.id} room={room} />}
            </li>
          ))}
        </ul>
      </Fold>
      <Fold open={open === "cover" && waits} className="pb-2.5">
        <Covers room={room} />
      </Fold>

      <div className="flex items-center gap-x-3 gap-y-1 max-[880px]:flex-wrap">
        {!elsewhere && (
          <div className="flex shrink-0 items-center">
            {/* (what there is to say about a chat often begins with the word) */}
            <Lamp
              card="channel"
              mood={chat.mood}
              name={t("show.studio.lamp.chat")}
              says={t(`show.studio.chat.${chat.key}`).replace(/^Chat /, "")}
            />
            <Lamp
              card="obs"
              mood={pictureNews(picture).mood}
              name={t("show.studio.lamp.picture")}
              says={pictureWords(t, picture)}
            />
            {settings.way === "guests" && (
              <Lamp
                card="guests"
                mood={guestsMood}
                name={t("show.studio.lamp.guests")}
                says={t(`show.studio.lamp.guests.${guestsMood}`)}
              />
            )}
          </div>
        )}
        <div className="min-w-0 flex-1 max-[880px]:order-3 max-[880px]:basis-full" onClickCapture={guard}>
          <Glide className="flex items-center gap-x-2">
            <div key="says" className="min-w-0">
              <div role="status">
                <Swap id={first ? idOf(first) : "ready"} box="">
                  {first ? (
                    <Hint hint={first} says={saysOf(first)} strong={missing} onGo={shut} />
                  ) : (
                    !running && (
                      <p className="px-2 py-1.5 text-sm font-medium leading-snug text-emerald-800 dark:text-emerald-300">
                        {t("show.studio.start.ready")}
                      </p>
                    )
                  )}
                </Swap>
              </div>
              {more.length > 0 ? (
                <button
                  type="button"
                  aria-expanded={open === "hints"}
                  onClick={() => turn("hints")}
                  className={`-mt-2 flex items-center gap-1 rounded-md px-2 py-1 ${SMALL} hover:text-stone-900 dark:hover:text-stone-100 ${FOCUS}`}
                >
                  {counted(t, "show.studio.notice.more", more.length)}
                  <ChevronUp
                    size={13}
                    className={`transition-transform duration-300 ease-spring ${open === "hints" ? "rotate-180" : ""}`}
                  />
                </button>
              ) : (
                !running &&
                !missing && (
                  <p className={`-mt-1 truncate px-2 pb-1 ${SMALL}`}>
                    {rehearsal
                      ? t("show.studio.start.rehearsal")
                      : `${quiz.title} · ${counted(t, "show.studio.quiz.facts", rundown.many, { m: rundown.minutes })}`}
                  </p>
                )
              )}
            </div>
            {first?.id && <LetIn key={first.id} id={first.id} room={room} />}
          </Glide>
        </div>
        {waits && <CoverButton cover={room.cover} open={open === "cover"} onClick={() => turn("cover")} />}
        {running ? (
          <Button type="button" className="ml-auto shrink-0 px-7 py-3 text-xl font-bold" onClick={onResume}>
            <Play size={20} /> {t("show.studio.top.back")}
          </Button>
        ) : (
          <Button
            type="button"
            className={`ml-auto shrink-0 px-7 py-3 text-xl font-bold ${missing ? "saturate-[0.4]" : ""}`}
            onClick={onStart}
            onKeyDown={(e) => e.repeat && e.preventDefault()}
          >
            {/* (both lie on one another, so the button keeps its width) */}
            <span className="grid">
              {["start", "start.anyway"].map((key, i) => (
                <span key={key} className={`[grid-area:1/1] ${!!i === sure ? "" : "invisible"}`}>
                  {t(`show.studio.${key}`)}
                </span>
              ))}
            </span>
            <SetOffIcon />
          </Button>
        )}
      </div>
    </div>
  );
}
