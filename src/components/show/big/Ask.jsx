/* ====================================================================
   THE QUESTION, on a board of its own (for viewers)
   --------------------------------------------------------------------
   Whoever has just come in sees at a glance what this is about: on the upper
   edge of the board it says which round it is, what the question is worth, how
   many hints there have been. While the votes are counted it says that.
   ==================================================================== */

import { Avatar, Words } from "../../ui.jsx";
import { SHRINKS } from "./Fit.jsx";
import InnerGlide from "./InnerGlide.jsx";

const LOOKS = {
  plain: "bg-stone-800 text-white dark:bg-stone-700",
  gold: "bg-amber-400 text-stone-950",
  key: "bg-(--key) text-white",
  red: "bg-red-600 text-white",
  right: "qn-right bg-emerald-600 text-white",
};

/** Three dots that wait for something. */
const Dots = () =>
  [0, 1, 2].map((i) => (
    <span key={i} className="qn-count-dot" style={{ "--i": i }}>
      .
    </span>
  ));

/** A title needs a board that is so wide, or another word stands there: [the title, the word]. */
const ROOM = {
  narrow: ["@max-[34rem]:hidden", "hidden @max-[34rem]:inline"],
  middle: ["@max-[44rem]:hidden", "hidden @max-[44rem]:inline"],
};
/** So many letters have room on a narrow board, and so many on a middle one. */
const LETTERS = { narrow: 15, middle: 28 };

/**
 * @typedef {object} Label
 * @property {string} id
 * @property {string} text
 * @property {string} [short] instead of it where the board is too narrow for it
 * @property {boolean} [spare] where the board is narrow, there is only room for the others
 * @property {"plain"|"gold"|"key"|"red"|"right"} [look]
 * @property {React.ElementType} [icon]
 * @property {{name: string, color?: string, emoji?: string}} [who] whom it is about
 * @property {boolean} [dots] it goes on
 * @property {boolean} [beats] a new text is worth a look
 */

/** What stands on the edge of a board. @param {{labels: Label[], className?: string}} props */
function Labels({ labels, className = "" }) {
  return (
    <InnerGlide
      className={`@container flex justify-center gap-3 whitespace-nowrap transition-opacity duration-300 group-data-plain/fit:opacity-0 ${className}`}
    >
      {labels.map(({ id, text, short, spare, look = "plain", icon: Icon, who, dots, beats }) => {
        const [long, instead] =
          short && text.length > LETTERS.narrow ? ROOM[text.length > LETTERS.middle ? "middle" : "narrow"] : [""];
        return (
          <span
            key={id}
            className={`qn-pop flex h-14 min-w-0 items-center gap-3 rounded-full border-[5px] border-white pt-1 text-[2.25rem] leading-[1.2] dark:border-stone-900 @max-[24rem]:text-[2rem] ${who ? "pl-1 pr-6" : "px-6 @max-[24rem]:px-5"} ${spare ? "@max-[34rem]:hidden" : ""} ${LOOKS[look]}`}
            style={{ animationDelay: "0.2s" }} // (by then the one that was in its place has gone)
          >
            {Icon && <Icon className="-mt-1 size-9 shrink-0 @max-[24rem]:hidden" strokeWidth={2.75} />}
            {who && (
              <span data-loose className="-mt-1 flex shrink-0">
                <Avatar {...who} size="2.75rem" />
              </span>
            )}
            <span key={beats ? text : ""} className={`truncate ${beats ? "qn-beat" : ""} ${long}`}>
              {text}
            </span>
            {instead && <span className={`truncate ${instead}`}>{short}</span>}
            {dots && (
              <span className="-ml-2.5">
                <Dots />
              </span>
            )}
          </span>
        );
      })}
    </InnerGlide>
  );
}

/**
 * @param {object} props
 * @param {string} props.text
 * @param {Label[]} [props.labels]
 * @param {?string} [props.answer] The question was only "what is it?", and this is what it was: it takes its place.
 * @param {string} [props.className]
 * @param {import("react").ReactNode} [props.children] below it, on the same board
 */
export default function Ask({ text, labels = [], answer = null, className = "", children }) {
  const solved = answer != null;
  // where a question had room, there is room for more than a whisper (beside something else only for a word)
  const larger = solved && answer.length * 1.5 < text.length;
  const scale = !larger ? "" : answer.length < 9 ? "scale-140" : "scale-140 group-data-side/fit:scale-100";
  const line = "text-balance leading-[1.08] tracking-[-0.01em] [grid-area:1/1]"; // (as every headline has it)
  const asked = `text-(length:--ask) group-data-settled/fit:transition-[font-size] ${SHRINKS}`;
  return (
    <div
      className={`relative shrink-0 pt-7 group-data-plain/fit:pt-0 group-data-settled/fit:transition-[padding] ${SHRINKS} ${className}`}
    >
      <div className={`rounded-[2rem] ${solved ? "qn-win" : ""}`}>
        <div
          className={`qn-panel rounded-[2rem] border-4 px-10 pb-4 pt-11 text-center transition-colors duration-500 group-data-plain/fit:pb-3 group-data-plain/fit:pt-5 group-data-settled/fit:transition-[padding,color,background-color,border-color] ${
            solved
              ? "border-emerald-500 bg-emerald-100 text-stone-950 dark:border-emerald-500 dark:bg-emerald-950 dark:text-white"
              : "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900"
          }`}
        >
          {/* (not wider than the board, or useFit would never notice a word that is) */}
          <InnerGlide className="grid grid-cols-[minmax(0,1fr)] items-center">
            {/* (it still takes up its room, line by line, so that nothing moves; also when the board has got wider for the answer) */}
            {solved && (
              <p aria-hidden className={`invisible max-w-[calc((100%+5.5rem)*var(--was)-5.5rem)] ${asked} ${line}`}>
                <Words text={text} />
              </p>
            )}
            <h2
              key={solved ? "answer" : "question"}
              data-type={solved ? "answer" : "question"}
              data-lines={solved ? "reply" : "ask"}
              className={`${solved ? "text-(length:--reply,var(--ask))" : asked} ${line}`}
              style={solved ? { "--after": "0.2s" } : undefined} // (by then the question has gone, and the board is wide enough)
            >
              <span className={larger ? `inline-block ${scale}` : ""}>
                <Words text={solved ? answer : text} />
              </span>
            </h2>
          </InnerGlide>
          {children}
        </div>
      </div>
      <Labels labels={labels} className="absolute! inset-x-6 top-0 z-1" />
    </div>
  );
}
