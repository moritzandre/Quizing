/* ====================================================================
   SURVEY CARD — what the audience sees while the host asks the chat
   --------------------------------------------------------------------
   The question, what to do, and how long there is. Many viewers watch on a
   phone, where the whole picture is as wide as a hand, so there is nothing
   small on it. Nothing that somebody has written is ever shown here, only
   that they have: everybody who answers joins the crowd along the bottom,
   and a crowd that keeps talking is what makes others join in.

   It fills its parent (which has to have a size), and everything on it is
   as big as that allows. The clock and what to do have 8.5 % of the height:
   that makes 56 px in the place that a stream has for cards (1728 x 660),
   and what viewers have to read isn't smaller there. In a box that isn't
   clearly wider than high (an upright picture for phones, or beside a
   camera) the crowd gets the whole width, and the number a line of its own.
   ==================================================================== */

import { memo, useEffect, useRef, useState } from "react";
import { MessageCircle, TimerReset } from "lucide-react";
import { fmtClock } from "../../lib/model.js";
import { translate } from "../../i18n/strings.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/survey.js";
import { useEdition } from "../EditionProvider.jsx";
import Glide from "../Glide.jsx";
import { TimerGauge } from "../kit.jsx";
import { AnimatedNumber, Avatar, Words, cardCls, colorAt, prefersReducedMotion, spriteAt } from "../ui.jsx";

/** So many heads fit in a row. */
const CROWD = 10;
/** So many of them have something to say at once. */
const TALKING = 3;

/** The question, and later the thanks in the same place. */
const PAGE = "absolute inset-0 flex flex-col items-center px-[4cqw] py-[2cqh]";

/**
 * For something that stays until it has made its exit. (Swap and Glide let a copy leave, and place that in the pixels of
 * the window. But a picture for a stream may be scaled as a whole, and then the copy would be somewhere else.)
 * @param {boolean} over It is to go.
 * @returns {{hidden: boolean, onAnimationEnd: (e: object) => void}} for the element, which wears its exit while `over`
 */
function useExit(over) {
  const [gone, setGone] = useState(over);
  if (gone && !over) setGone(false);
  return {
    hidden: over && (gone || prefersReducedMotion()),
    onAnimationEnd: (e) => over && e.target === e.currentTarget && setGone(true),
  };
}

/**
 * The biggest type in which a text fits into its place, for any shape of the box: with every line more the type may be
 * wider, but not as high. (The place is 86 % of the box's width and 40 % of its height; a letter is about 0.54 em wide,
 * and a line that is broken loses about four.)
 */
function sizeOf(text) {
  const wide = (letters) => `${(86 / (0.54 * letters)).toFixed(2)}cqw`;
  const longest = Math.max(1, ...text.split(/\s+/).map((word) => word.length));
  const fits = [1, 2, 3, 4, 5, 6].map(
    (lines) =>
      `min(${wide(lines > 1 ? text.length / lines + 4 : Math.max(1, text.length))}, ${(40 / (1.1 * lines)).toFixed(2)}cqh)`,
  );
  return `min(17cqh, ${wide(longest + 1)}, max(${fits.join(", ")}))`;
}

/**
 * The edition's candle or rocket is made for the host's page and only knows pixels: here it grows with the type. One that
 * is wider, or reaches below its row, gets the room for it. (Where there is none, it takes no room.)
 */
function Gauge(props) {
  const box = useRef(null);
  const [room, setRoom] = useState("48 84");
  useEffect(() => {
    const { current } = box;
    const measure = () => setRoom(`${Math.max(48, current.offsetWidth)} ${Math.max(84, current.scrollHeight)}`);
    const seen = new ResizeObserver(measure);
    seen.observe(current);
    return () => seen.disconnect();
  }, []);
  return (
    <svg viewBox={`0 0 ${room}`} aria-hidden className="h-[1.65em] shrink-0 overflow-visible has-[>*>:empty]:hidden">
      <foreignObject width="100%" height="100%" className="overflow-visible">
        <div ref={box} className="mx-auto flex h-[84px] w-max items-end">
          <TimerGauge {...props} />
        </div>
      </foreignObject>
    </svg>
  );
}

/** One of the crowd. (Made of a hundred little squares and more: too many to go through whenever somebody answers.) */
const Head = memo(({ i, edition }) => (
  <Avatar color={colorAt(i * 5)} emoji={spriteAt(i * 7, edition)} size="var(--head)" />
));

/** Somebody is saying something, but not what. */
const Mumble = () => (
  <span
    aria-hidden
    className="qn-float-up absolute bottom-[96%] left-1/2 flex gap-[0.22em] rounded-[0.7em] rounded-bl-none bg-indigo-600 px-[0.55em] py-[0.5em] text-[calc(var(--head)*0.42)] shadow-md"
  >
    {[0, 1, 2].map((i) => (
      <span key={i} className="qn-bob size-[0.34em] rounded-full bg-white" style={{ animationDelay: `${i * 0.15}s` }} />
    ))}
  </span>
);

/**
 * @param {object} props
 * @param {string} props.question
 * @param {number} props.left How many seconds there are; 0 = it is over, and the chat is thanked.
 * @param {number} props.seconds How many there were.
 * @param {number} props.people How many have answered.
 * @param {string} [props.lang] The language of the chat, if it isn't the one of the page.
 */
export default function SurveyCard({ question, left, seconds, people, lang }) {
  const page = useI18n();
  const { edition } = useEdition();
  const t = lang ? (key, vars) => translate(lang, key, vars) : page.t;
  const over = left <= 0;
  const asked = useExit(over);
  const counted = useExit(over);
  // What leaves stays as it was: a clock that is stopped early doesn't jump to zero.
  const [clock, setClock] = useState(left);
  if (!over && clock !== left) setClock(left);
  const late = clock <= 10;

  // Whoever is new says something.
  const [heard, setHeard] = useState({ people, news: 0 });
  if (heard.people !== people) setHeard({ people, news: Math.max(0, people - heard.people) });
  const talkers = Array.from({ length: Math.min(TALKING, heard.news) }, (_, k) =>
    people > CROWD ? ((people + k) * 7) % CROWD : people - 1 - k,
  );

  const count = (
    <>
      {people > 0 && <AnimatedNumber value={people} pop className="font-pixel text-[0.85em] tabular-nums" />}
      {t(`survey.card.${["first", "one"][people] ?? "many"}`)}
    </>
  );

  return (
    <div className="relative h-full w-full [container-type:size]">
      <div className="absolute inset-0 flex flex-col p-[3cqmin] text-stone-900 dark:text-stone-100">
        <div className={`relative min-h-0 flex-1 text-center shadow-2xl ${cardCls}`}>
          <div {...asked} inert={over} className={`${PAGE} justify-evenly ${over ? "qn-swap-out" : "qn-swap-in"}`}>
            <div className="flex items-center gap-[0.35em] text-[min(8.5cqh,5cqw)] leading-tight">
              <Gauge left={clock / seconds} hurry={late} />
              <span
                key={late ? clock : "calm"} // the last seconds are counted out
                className={`inline-flex items-center gap-[0.35em] rounded-full px-[0.6em] py-[0.1em] font-bold tabular-nums ${
                  late
                    ? "qn-beat bg-red-600 text-white"
                    : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-100"
                }`}
              >
                <TimerReset className="size-[0.9em]" />
                {fmtClock(clock)}
              </span>
            </div>
            <h2
              className="max-w-full text-balance font-bold [overflow-wrap:anywhere]"
              style={{ fontSize: sizeOf(question), lineHeight: 1.1 }}
            >
              <Words text={question} />
            </h2>
            <p
              className="qn-arrive flex items-center gap-[0.45em] whitespace-nowrap rounded-[0.5em] bg-indigo-600 px-[0.7em] py-[0.3em] text-[min(8.5cqh,4.6cqw)] font-bold leading-tight text-white shadow-lg"
              style={{ "--after": "0.5s" }}
            >
              <MessageCircle className="qn-float size-[1.05em] shrink-0" strokeWidth={2.6} />
              {t("survey.card.write")}
            </p>
          </div>
          {over && (
            <div className={`${PAGE} qn-swap-in justify-center`}>
              <h2 className="font-bold" style={{ fontSize: "min(24cqh, 15cqw)", lineHeight: 1.1 }}>
                <Words text={t("survey.card.thanks")} />
              </h2>
              {people > 0 && (
                <p
                  className="qn-arrive flex items-center gap-[0.45em] text-[min(8.5cqh,4.6cqw)] font-bold leading-tight text-stone-600 dark:text-stone-300"
                  style={{ "--after": "0.4s" }}
                >
                  {count}
                </p>
              )}
            </div>
          )}
        </div>
        {/* (3/2: up to there, a box isn't clearly wider than high) */}
        <Glide className="z-10 -mt-[2cqh] flex h-[18cqh] shrink-0 content-end items-end justify-center gap-[0.4cqw] [--count:min(6.8cqh,3cqw)] [--head:min(10cqh,4.5cqw)] [@container(max-aspect-ratio:3/2)]:h-[21cqh] [@container(max-aspect-ratio:3/2)]:flex-wrap [@container(max-aspect-ratio:3/2)]:[--count:min(4.6cqh,4.8cqw)] [@container(max-aspect-ratio:3/2)]:[--head:min(8cqh,8.4cqw)]">
          {Array.from({ length: Math.min(CROWD, people) }, (_, i) => (
            <span
              key={i}
              className={`relative ${over ? "qn-hop" : "qn-pop"}`}
              style={{ animationDelay: over ? `${i * 60}ms` : "" }}
            >
              <span className="qn-float block" style={{ "--i": i * 1.7 }}>
                <Head i={i} edition={edition} />
              </span>
              {!over && talkers.includes(i) && <Mumble key={people} />}
            </span>
          ))}
          <span key="new line" className="hidden basis-full [@container(max-aspect-ratio:3/2)]:block" />
          <p
            key="count"
            {...counted}
            className={`mx-[1cqw] mb-[1cqh] flex shrink-0 items-center gap-[0.45em] whitespace-nowrap rounded-[0.6em] bg-white/85 px-[0.7em] py-[0.3em] text-[length:var(--count)] font-bold leading-tight dark:bg-stone-950/75 ${over ? "qn-leave" : ""}`}
          >
            {count}
          </p>
        </Glide>
      </div>
    </div>
  );
}
