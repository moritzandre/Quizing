/* ====================================================================
   THE CHAT'S LINE
   --------------------------------------------------------------------
   Somebody opens the stream on a phone, in the middle of a question. Within
   two seconds they have to know that they can play, and what to type. That
   is what this line is for: a speech bubble that is always in the same place
   and shines when there is something to do. When there isn't, it says what
   comes next, in a low voice.

   What it says is decided in broadcast.js. The lower edge of the bubble is
   the time that is left, for those who can't read the seconds.
   ==================================================================== */

import { Fragment, useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/picture.js";
import { TimerGauge } from "../kit.jsx";
import { shade } from "../pixelSprites.js";
import { AnimatedNumber, Avatar, binaryOptions } from "../ui.jsx";
import { clockOf, lineOf, onlyChat } from "./broadcast.js";
import ChatFace from "./picture/ChatFace.jsx";
import { BUBBLE } from "./picture/chatFaces.js";
import { useFit } from "./picture/useFit.js";
import { useLeaving } from "./picture/useLeaving.js";
import { useSaying } from "./picture/useSaying.js";
import { useSecondsLeft } from "./picture/useSecondsLeft.js";
import { useSize } from "./picture/useSize.js";
import "./picture/picture.css";

/** From here on the seconds are counted out. */
const LAST_SECONDS = 5;
/** A line this high has room for two rows. */
const TALL = 120;
/** More names than this can't be read in passing. */
const NAMES = 3;
/** With a long name in them, these need two rows, however low the line is. */
const LONG = ["greet", "greetOnly"];
/** Several chats speak with one voice; that one has the edition's colour. */
const EVERYBODY = "var(--air)";

const LOOKS = { wait: "think", good: "happy", gold: "happy", bad: "sad" };

/** What can be typed, each on a key of its own: A, B or C. They stay together: where the line has two rows, they get the second one. */
function Keys({ said: { type, signs } }) {
  const { t } = useI18n();
  const words = binaryOptions(type, t)?.map((word) => word.toUpperCase()) ?? signs;
  return (
    <span className="inline-block whitespace-nowrap">
      {words.map((word, i) => (
        <Fragment key={word}>
          {i > 0 && (i < words.length - 1 ? ", " : ` ${t("show.picture.or")} `)}
          <span className="qn-air-key" style={{ "--i": i }}>
            {/* (a letter looks like the one it stands for on the stage) */}
            {word.length === 1 ? <span className="relative top-[0.07em] font-pixel text-[0.72em]">{word}</span> : word}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/** The viewers who were first, or are the best. */
const Names = ({ said }) =>
  said.names.slice(0, NAMES).map(({ name, points }, i, names) => {
    const comma = i < names.length - 1 && ",";
    return (
      <Fragment key={name}>
        {" "}
        <span className="whitespace-nowrap">
          <span className="inline-block max-w-[9.5em] truncate align-bottom text-(--named)">
            {name}
            {/* (where a name is cut, it is cut as well: there would be a gap between the dots and the comma) */}
            {points === undefined && comma}
          </span>
          {points !== undefined && (
            <span className="ml-[0.3em] opacity-75">
              {points}
              {comma}
            </span>
          )}
        </span>
      </Fragment>
    );
  });

/** One thing the line says, as large as it gets. `crowd` = whom it speaks to. */
function Phrase({ said, crowd, tall, width, leaving }) {
  const { t } = useI18n();
  const box = useFit(`${said.id} ${crowd} ${JSON.stringify(said.vars)} ${said.names?.length} ${width}`, {
    most: (tall ? 62 : 68) - (said.signs ? 8 : 0), // (a key is higher than a letter)
    least: 36,
  });
  // (what stands in a sentence is marked, to be found in it again and set apart)
  const marked = Object.fromEntries(Object.entries(said.vars).map(([name, value]) => [name, `\u0001${value}\u0001`]));
  const parts = t(`show.picture.${said.id}`, { who: crowd, signs: "\u0001signs\u0001", ...marked }).split("\u0001");
  const wraps = tall || LONG.includes(said.id);
  return (
    <p
      ref={box}
      data-leaving={leaving}
      className={`qn-air-said absolute inset-y-0 left-0 flex items-center overflow-hidden ${wraps ? "" : "whitespace-nowrap"}`}
      style={{ width }}
    >
      <span className={`pt-[0.06em] leading-[1.12] ${wraps ? "text-balance" : ""}`}>
        {parts.map((part, i) =>
          i % 2 === 0 ? (
            part
          ) : part === "signs" ? (
            <Keys key={i} said={said} />
          ) : (
            <span key={i} className="qn-air-fact">
              {part}
            </span>
          ),
        )}
        {said.names && (
          <>
            :<Names said={said} />
          </>
        )}
        {["counting", "moment"].includes(said.id) && (
          <span className="ml-[0.1em]">
            {[0, 1, 2].map((i) => (
              <span key={i} className="qn-air-dot" style={{ "--i": i }}>
                .
              </span>
            ))}
          </span>
        )}
      </span>
    </p>
  );
}

/** How many have voted. With each news a little speech bubble goes up. Before the first one, there is only room for it. */
function Votes({ n, inRow }) {
  const { t } = useI18n();
  const before = useRef(n);
  const [news, setNews] = useState(0);
  useEffect(() => {
    if (n > before.current) setNews((many) => many + 1);
    before.current = n;
  }, [n]);
  return (
    <span
      className={`relative flex items-center whitespace-nowrap leading-none tabular-nums ${inRow ? "gap-2.5" : "flex-col"} ${n ? "qn-pop" : "invisible"}`}
    >
      {news > 0 && (
        <img
          key={news}
          src={BUBBLE}
          alt=""
          className="qn-air-vote absolute -top-7 left-1/2 -ml-[18px] h-7 w-9 [image-rendering:pixelated]"
        />
      )}
      {n > 0 && <AnimatedNumber value={n} className={`font-extrabold ${inRow ? "text-[40px]" : "text-[46px]"}`} />}
      <span className={`text-[32px] ${inRow ? "" : "-mt-0.5"}`}>
        {t(n === 1 ? "show.picture.vote" : "show.picture.votes")}
      </span>
    </span>
  );
}

/** The seconds that are left. The last ones are counted out. Their place is as wide as the first ones were. */
function Seconds({ left, secs, className = "" }) {
  const hurry = left <= LAST_SECONDS;
  return (
    <span
      key={hurry ? left : "calm"}
      className={`flex items-baseline justify-end font-pixel text-[48px] leading-none ${hurry ? "qn-beat text-red-600" : ""} ${className}`}
      style={{ minWidth: `calc(${String(secs).length}em + 36px)` }}
    >
      {left}
      <span className="ml-1 text-[32px]">s</span>
    </span>
  );
}

/** Beside the words: the time, in the edition's own way and in seconds, and how many have voted. */
function Beside({ now: { mood, left, secs, voters }, running, tall }) {
  const votes = (mood === "ask" || voters > 0) && <Votes n={voters} inRow={running && tall} />;
  if (!running) return votes;
  return (
    <span className="flex items-center gap-3">
      <TimerGauge left={left / secs} hurry={left <= LAST_SECONDS} />
      <span className={`flex items-center ${tall ? "flex-col gap-1.5" : "gap-6"}`}>
        {/* (in the middle, until there is something below it) */}
        <Seconds
          left={left}
          secs={secs}
          className={`transition-[translate] duration-500 ease-glide ${tall && votes && !voters ? "translate-y-[23px]" : ""}`}
        />
        {votes}
      </span>
    </span>
  );
}

/**
 * The room for what stands beside the words, in steps, and while it is about the same thing it only ever grows: the words
 * mustn't change their size with every vote.
 */
function useRoomBeside(topic, width) {
  const taken = useRef({ topic, width: 0 });
  const wanted = Math.ceil(width / 24) * 24;
  if (taken.current.topic !== topic || !width || wanted > taken.current.width) taken.current = { topic, width: wanted };
  return taken.current.width;
}

/**
 * @param {object} props
 * @param {object} props.room what usePresenterRoom returns; `present` and `show` have to be there
 * @param {import("../../lib/stream/layouts.js").Box} props.box its place
 * @param {boolean} [props.out] it isn't needed right now, and has stepped out of the picture
 */
export default function ChatLine({ room, box, out = false }) {
  const { lang, t } = useI18n();
  const crowd = t(room.show.regulars ? "show.picture.toRegulars" : "show.picture.toChat");
  const clock = clockOf(room);
  const seconds = useSecondsLeft(clock, room.hostNow);
  const { stage, qKey } = room.present;
  const now = useSaying(
    { ...lineOf(room, { left: seconds, lang }), left: seconds, secs: clock?.secs ?? 1 },
    `${stage} ${qKey}`,
  );
  const { mood, said, left, secs, topic } = now;

  const tall = box.h > TALL;
  const face = Math.min(116, box.h - 12); // (at the lower edge: a hat needs some room, and above is the question)
  const running = left > 0 && ["ask", "quiet"].includes(mood);
  const [beside, size] = useSize();
  const taken = useRoomBeside(topic, size.w);
  const width = box.w - face - 92 - (taken && taken + 20);
  // (an upright picture has little room beside a clock, and somebody's name may be long)
  const words = said.id === "greet" && tall && running ? { ...said, id: "greetShort" } : said;
  // (the same call for the next question is a new one, but nobody needs to be told twice that there is nothing to do)
  const phrases = useLeaving([{ key: `${mood === "quiet" ? mood : topic} ${words.id}`, said: words, width }], 220);

  const color = onlyChat(room)?.color ?? EVERYBODY;
  const who = said.who?.color ?? "#6366f1";
  return (
    <div
      data-mood={mood}
      data-tone={mood === "news" ? said.tone : undefined}
      data-out={out}
      className="qn-air-line qn-air-piece absolute flex items-end"
      style={{ left: box.x, top: box.y, width: box.w, height: box.h, "--who": who, "--who-deep": shade(who, -0.45) }}
    >
      {said.who ? (
        <Avatar key={said.who.id} {...said.who} size={face} className="qn-hop" />
      ) : (
        <ChatFace
          color={color}
          size={face}
          look={LOOKS[mood] ?? LOOKS[said.tone]}
          says={mood === "ask" ? topic : ""}
          className={mood === "news" && said.tone === "good" ? "qn-hop" : ""}
        />
      )}
      <div className="qn-air-bubble relative ml-9 h-full flex-1 origin-left">
        {/* the shadow, the edge with the tail, the time that is left, the paper */}
        {mood !== "quiet" && <span className="qn-air-pixels absolute inset-0 translate-y-2 bg-stone-950/40" />}
        <svg
          viewBox="0 0 4 5"
          shapeRendering="crispEdges"
          aria-hidden
          className="absolute -left-6 top-1/2 h-10 w-8 -translate-y-1/2"
        >
          <path d="M3 0h1v5h-1v-1h-1v-1h-1v-1h1v-1h1z" fill={mood === "quiet" ? "var(--paper)" : "var(--edge)"} />
        </svg>
        <span className="qn-air-pixels absolute inset-0 overflow-hidden bg-(--edge)">
          {running && mood === "ask" && (
            <span
              className="absolute inset-x-0 bottom-0 h-2 origin-right bg-(--air-pale) transition-transform duration-1000 ease-linear"
              style={{ transform: `scaleX(${1 - left / secs})` }}
            />
          )}
        </span>
        <span className={`qn-air-pixels absolute bg-(--paper) ${mood === "quiet" ? "inset-0" : "inset-2"}`} />
        <div className="absolute inset-y-2 left-7 right-6">
          {phrases.map(({ key, ...phrase }) => (
            <Phrase key={key} {...phrase} crowd={crowd} tall={tall} />
          ))}
          <div ref={beside} className="absolute inset-y-0 right-0 flex items-center">
            <Beside now={now} running={running} tall={tall} />
          </div>
        </div>
      </div>
    </div>
  );
}
