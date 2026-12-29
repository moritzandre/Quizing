/* ====================================================================
   BEFORE THE FIRST ROUND — who is there, and what to know
   --------------------------------------------------------------------
   Everything a guest would otherwise ask in their call: does my buzzer
   work, do I need my microphone, what goes into my OBS, when does it start?
   Below it is free: that is where everybody climbs aboard.
   ==================================================================== */

import {
  Cable,
  EyeOff,
  Headphones,
  MessageSquareOff,
  MessageSquareWarning,
  MessagesSquare,
  SearchX,
  Volume2,
  Zap,
} from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { fmtClock } from "../../lib/model.js";
import Glide from "../Glide.jsx";
import { Avatar, Button, PLATE, Words, cardCls } from "../ui.jsx";
import CopyPicture from "./CopyPicture.jsx";
import Lamp from "./Lamp.jsx";
import { useLong } from "./useLong.js";
import { useUntil } from "./useUntil.js";

/** If a message there and back takes so long (ms), that isn't only the distance (as in lib/stream/panel.js) … */
const LONG_WAY = 250;
/** … and only worth a word if it stays like that (ms): while a page is being loaded, everything takes its time. */
const FOR_A_WHILE = 12_000;

const RULES = [
  ["chat", MessageSquareOff],
  ["call", Headphones],
  ["search", SearchX],
  ["stream", EyeOff],
];

/** Everybody who is there, each with their chat, if that plays along. */
function Crew({ cast, row }) {
  const { t } = useI18n();
  const chats = cast.filter(({ chat }) => chat);
  const hasChat = ({ channel, missing, together }) =>
    !missing && (together || (!!channel && chats.some((chat) => chat.channel === channel)));
  const people = cast.filter((one) => !one.chat);
  const alone = chats.filter(({ channel }) => !people.some((one) => one.channel === channel)); // (their streamer only asks)
  return (
    <Glide className="mt-3 flex flex-wrap gap-2 xmas:gap-y-3 farm:gap-y-3">
      {[...people, ...alone].map((one) => (
        <span
          key={one.id}
          className="qn-pop inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white py-1 pl-1 pr-3 text-sm font-bold dark:border-stone-700 dark:bg-stone-900"
        >
          <Avatar color={one.color} emoji={one.emoji} name={one.name} size={30} />
          <span className="max-w-40 truncate">{one.name}</span>
          {(one.host || one.id === row) && (
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-300">
              {t(one.id === row ? "show.seat.you" : "show.seat.host")}
            </span>
          )}
          {hasChat(one) && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-200">
              <MessagesSquare size={16} aria-label={t("show.seat.withChat")} />
              {one.id === row && one.channel}
            </span>
          )}
        </span>
      ))}
    </Glide>
  );
}

/** Something that mostly isn't there, and is more important than all the rest: `children` = what to do about it. */
function News({ icon: Icon, title, why, children }) {
  return (
    <section role="status" className={`${cardCls} qn-arrive flex flex-wrap items-center gap-3 px-4 py-3`}>
      <Icon size={22} className="shrink-0 text-indigo-600 dark:text-indigo-300" />
      <p className="min-w-52 flex-1 text-pretty leading-snug wrap-anywhere">
        <b className="block">{title}</b>
        {why}
      </p>
      {children}
    </section>
  );
}

/**
 * @param {object} props
 * @param {object} props.room What useSeat returns.
 * @param {?string} props.row Our place in it.
 * @param {ReturnType<typeof import("./useSeatCheck.js").useSeatCheck>} props.check
 * @param {import("react").ReactNode} [props.camera] A line of the check list about it (CameraLine.jsx).
 * @param {object} props.picture The one for our own stream, see CopyPicture.jsx.
 * @param {() => void} props.onChange They want to introduce themselves anew.
 */
export default function SeatLobby({ room, row, check, camera = null, picture, onChange }) {
  const { t } = useI18n();
  const { present, show, hostNow, lag } = room;
  const cast = show?.cast ?? [];
  const me = cast.find(({ id }) => id === row);
  const cover = show?.cover;
  const left = useUntil(cover?.card === "soon" ? cover.until : null, hostNow); // (ads end as well, but nothing starts then)
  const slow = lag >= LONG_WAY;
  const isSlow = useLong(slow, FOR_A_WHILE) && slow;
  return (
    <div className="@container flex flex-col items-start pb-4 pt-5 max-sm:pt-0">
      <p className={`text-sm font-semibold ${PLATE}`}>
        {left ? t("show.seat.startsIn", { time: fmtClock(left) }) : t("start.soon")}
      </p>
      {/* (on a phone, all kinds of scenery scroll by behind it) */}
      <h1 className="mt-2 text-balance text-3xl font-bold leading-tight tracking-tight wrap-anywhere max-sm:rounded-2xl max-sm:bg-white/80 max-sm:px-3 max-sm:py-1 sm:text-4xl max-sm:dark:bg-stone-950/70">
        <Words text={present?.quizTitle || show?.title || "Quiz Night"} />
      </h1>
      {cast.length > 0 && <Crew cast={cast} row={row} />}

      <Glide className="mt-4 flex w-full max-w-4xl flex-col gap-3 xmas:gap-y-5">
        {/* (whoever reads the answers in the chat now knows them when that round is played) */}
        {cover?.card === "survey" && (
          <News
            key="hush"
            icon={MessageSquareOff}
            title={t("show.seat.pause.survey")}
            why={t("show.seat.pause.survey.why")}
          />
        )}
        {me?.missing && (
          <News
            key="typo"
            icon={MessageSquareWarning}
            title={t("show.seat.noChannel", { channel: me.channel })}
            why={t("show.seat.noChannel.why")}
          >
            <Button variant="outline" className="px-3 py-2 text-sm" onClick={onChange}>
              {t("show.seat.changeYes")}
            </Button>
          </News>
        )}
        {isSlow && <News key="slow" icon={Cable} title={t("show.seat.slow")} why={t("show.seat.slow.why")} />}
        {/* (side by side; in half a small window even if it is tight, or nobody would see that there are rules) */}
        <div key="lists" className="grid gap-3 max-lg:@2xl:grid-cols-2 @3xl:grid-cols-2 xmas:gap-y-5">
          <section className={`${cardCls} qn-arrive px-4 py-2`} style={{ "--after": "0.15s" }}>
            <ul className="divide-y divide-stone-200 dark:divide-stone-700">
              <Lamp
                on={check.tried}
                icon={Zap}
                title={t(check.tried ? "show.seat.buzzerWorks" : "show.seat.tryBuzzer")}
              />
              <Lamp
                on={check.heard === true}
                icon={Volume2}
                title={t(check.heard ? "show.seat.hearsUs" : "show.seat.hearUs")}
                why={t("show.seat.headphones")}
              >
                {check.tried && (
                  <Button variant="outline" className="px-3 py-2 text-sm" onClick={check.press}>
                    <Volume2 size={16} />
                    {t("show.seat.playSound")}
                  </Button>
                )}
              </Lamp>
              {camera}
              <CopyPicture {...picture} />
            </ul>
          </section>
          <section className={`${cardCls} qn-arrive px-4 py-3`} style={{ "--after": "0.25s" }}>
            <h2 className="font-bold">{t("show.seat.fair")}</h2>
            <ul className="mt-1.5 flex flex-col gap-2">
              {RULES.map(([key, Icon]) => (
                <li key={key} className="flex items-start gap-2.5 text-pretty text-sm leading-snug">
                  <Icon size={18} className="mt-px shrink-0 text-indigo-600 dark:text-indigo-300" />
                  <span className={key === "chat" ? "font-bold" : ""}>{t(`show.seat.fair.${key}`)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </Glide>
    </div>
  );
}
