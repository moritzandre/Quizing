/* ====================================================================
   A BIG MOMENT
   --------------------------------------------------------------------
   The chat has the buzzer, takes the lead, overtakes somebody, or was wrong
   all at once: three seconds that people cut out and send to each other.
   It takes the place of the chat's line, because that is what it is about,
   and it never lies over the question or the answers.
   ==================================================================== */

import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { useEdition } from "../../EditionProvider.jsx";
import { BigBuzzer } from "../../kit.jsx";
import { shade } from "../../pixelSprites.js";
import { Avatar } from "../../ui.jsx";
import ChatFace from "./ChatFace.jsx";
import { BUBBLE } from "./chatFaces.js";
import { useFit } from "./useFit.js";

/** How many speech bubbles come flying. */
const MANY = 18;
/** The room for the thing on the right. */
const ART = 130;
/** The kit's buzzer is made for a thumb: 240 high, and a radish twice as much. */
const SMALLER = { classic: 0.62, xmas: 0.62, farm: 0.33 };

const LOOKS = { allWrong: "dizzy" };

/** Speech bubbles fly in from all sides and press the buzzer. It ends where the band does: below are names and points. */
function Buzzer({ color, at, picture }) {
  const { edition } = useEdition();
  return (
    <span className="relative block h-full shrink-0" style={{ width: ART }}>
      <span
        inert
        className="absolute -inset-x-20 inset-y-0 flex items-center justify-center [clip-path:inset(-5rem_0_0)]"
      >
        <span className="block -translate-y-3.5" style={{ scale: SMALLER[edition] }}>
          <span className="qn-air-hit block">
            <BigBuzzer color={color} label="" onClick={() => {}} />
          </span>
        </span>
      </span>
      {Array.from({ length: MANY }, (_, i) => {
        // a third of them from below, the others from both sides, but not from where the question is
        const side = i % 3;
        const along = ((i * 7) % MANY) / MANY;
        const x = side === 0 ? along * picture.width : side === 1 ? -60 : picture.width + 60;
        const y = side === 0 ? picture.height + 60 : at.y - 40 + along * (picture.height - at.y + 40);
        return (
          <img
            key={i}
            src={BUBBLE}
            alt=""
            className="qn-air-flying absolute left-1/2 top-1/2 -ml-[27px] -mt-[21px] h-[42px] w-[54px] max-w-none [image-rendering:pixelated]"
            style={{
              "--dx": `${Math.round(x - at.x)}px`,
              "--dy": `${Math.round(y - at.y)}px`,
              "--turn": `${side === 1 ? -30 : 30}deg`,
              "--after": `${(i * 0.075).toFixed(2)}s`,
            }}
          />
        );
      })}
    </span>
  );
}

/** "120 : 90", with the faces it is about. */
const Score = ({ score: [own, theirs], other }) => (
  <span className="flex shrink-0 items-center gap-5">
    <span className="qn-pop rounded-2xl bg-stone-950/45 px-5 pt-5 pb-3 font-pixel text-[56px] leading-none tabular-nums">
      {own}
      <span className="mx-1 text-[40px] opacity-80">:</span>
      {theirs}
    </span>
    <Avatar color={other.color} emoji={other.emoji} name={other.name} size={96} />
  </span>
);

/** One jumps over the other. */
const Leap = ({ other, color }) => (
  <span className="relative block h-full w-80 shrink-0" style={{ "--way": "130px" }}>
    <span className="absolute bottom-1 left-1/2 -ml-10">
      <Avatar color={other.color} emoji={other.emoji} name={other.name} size={80} />
    </span>
    <span className="qn-air-leap absolute bottom-1 left-1/2 -ml-10">
      <ChatFace color={color} size={80} look="happy" />
    </span>
  </span>
);

/** Everybody agreed, and one after the other falls over. */
const Topple = ({ color }) => (
  <span className="flex shrink-0 items-end gap-4 self-end pb-3 pr-10">
    {[0, 1, 2].map((i) => (
      <span key={i} className="qn-air-topple" style={{ animationDelay: `${0.7 + i * 0.16}s` }}>
        <ChatFace color={color} size={76} look="dizzy" />
      </span>
    ))}
  </span>
);

/**
 * @param {object} props
 * @param {NonNullable<ReturnType<typeof import("../broadcast.js").momentOf>>} props.moment
 * @param {import("../../../lib/stream/layouts.js").Box} props.box where the chat's line is
 * @param {{width: number, height: number}} props.picture
 * @param {boolean} props.leaving
 */
export default function Moment({ moment, box, picture, leaving }) {
  const { t } = useI18n();
  const { kind, id, vars, chat, other, score } = moment;
  const color = chat.color ?? "#6366f1";
  const text = useFit(`${id} ${JSON.stringify(vars)}`, { most: 80, least: 44 });
  const art =
    kind === "buzzer" ? (
      <Buzzer color={color} at={{ x: box.x + box.w - 40 - ART / 2, y: box.y + box.h / 2 }} picture={picture} />
    ) : kind === "overtakes" && other ? (
      <Leap other={other} color={color} />
    ) : kind === "allWrong" ? (
      <Topple color={color} />
    ) : score ? (
      <Score score={score} other={other} />
    ) : null;
  return (
    <div
      data-leaving={leaving}
      className="qn-air-moment absolute z-10"
      style={{ left: box.x, top: box.y - 6, width: box.w, height: box.h + 12 }}
    >
      <span className="qn-air-pixels absolute inset-0 translate-y-3 bg-stone-950/50" />
      <span className="qn-air-pixels absolute inset-0 bg-white" />
      <span className="qn-air-pixels absolute inset-2 bg-(--edge)" style={{ "--edge": shade(color, -0.38) }} />
      <div className="relative flex h-full items-center gap-6 pl-6 pr-10 text-white">
        <ChatFace
          color={color}
          size={Math.min(120, box.h - 4)}
          look={LOOKS[kind] ?? "happy"}
          className={kind === "allWrong" ? "qn-shake" : "qn-hop"}
        />
        <p
          ref={text}
          className="flex h-full min-w-0 flex-1 items-center overflow-hidden text-balance font-extrabold leading-[1.02] [text-shadow:0_4px_0_rgb(0_0_0/0.35)]"
        >
          <span className="pt-2">{t(`show.picture.${id}`, vars)}</span>
        </p>
        {art}
      </div>
    </div>
  );
}
