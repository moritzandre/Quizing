/* ====================================================================
   THE MONITOR a recap's minigame runs on (for viewers)
   --------------------------------------------------------------------
   The same machine as on the TV (recap/ArcadeRecap.jsx). But it is as wide as
   the stage, its names are large enough for a phone, and it does without the
   lines of an old screen, which a stream would only turn into dirt. Where an
   edition has a housing of its own for its games, they are played in that.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { emitCue } from "../../../lib/cues.js";
import { playGame } from "../../recap/arcade/machine.js";
import { rankRecap } from "../../recap/recapShared.js";
import Name from "./Name.jsx";

const rem = (px) => `${px / 16}rem`;
/** So much of the stage is the line above the game, and so much is what is around both: the frame of a screen; or a housing,
    which is painted around its box, with lanterns at its sides (`around` = room for all of that). That one has a sign that
    is less wide, where a sentence needs two lines. And somebody likes to look over its upper edge, but a low stage has no
    room for that (`qn-low`). */
const SCREEN = { line: 64, edge: 40, around: "", look: "" };
const HOUSED = { line: 72, edge: 76, around: "px-9 pb-2 pt-6", look: "qn-low gap-1.5 p-3.5 pt-2" };
const HOUSED_HIGH = { line: 72, edge: 146, around: "px-9 pb-2 pt-23", look: "gap-1.5 p-3.5 pt-2" };
const HIGH = 640;

/** How large everything gets below the game: [n of them at the most, a name, the room for it, a score]. */
const COLUMNS = {
  wide: [
    [6, 44, 64, 40],
    [99, 36, 60, 32],
  ],
  narrow: [
    [4, 38, 60, 40],
    [6, 32, 56, 32],
    [99, 28, 52, 24],
  ],
};
/** And beside it, by the height of a lane: [at least so high, a name, a score]. In the first ones the score is below the name. */
const LANES = [
  [92, 42, 40],
  [60, 38, 32],
  [44, 32, 32],
  [-Infinity, 26, 24],
];

/** The name of a game. There are ornaments beside it, but not where they would have to go into a second line. */
function titleOf(text, room) {
  return [...text].length * 32 > room ? text.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "") : text;
}

/** The usual housing: a screen in a frame. */
function Screen({ cabinet, className, lanes, title, names, children }) {
  return (
    <div
      className={`qn-panel rounded-[2rem] border-4 px-4 pb-3.5 text-white ${className} ${cabinet.frame}`}
      style={{ "--hud": cabinet.hud }}
    >
      {title}
      <div className={`flex min-h-0 flex-1 ${lanes ? "gap-4" : "flex-col gap-2"}`}>
        {lanes && names}
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl">{children}</div>
        {!lanes && names}
      </div>
    </div>
  );
}

/**
 * @param {object} props See recap/ArcadeRecap.jsx.
 * @param {import("../../recap/arcade/machine.js").Cabinet} props.cabinet
 * @param {string} props.variant which of its games
 * @param {Array<{id: string, name: string, streamer?: ?string, color?: string, emoji?: string, from: number, to: number}>}
 *   props.entities `streamer` = it is a chat, and whose
 * @param {number} props.round
 * @param {?string} props.caption what there is to say about it
 * @param {() => number} props.clock how far the game is, 0…1
 * @param {{w: number, h: number}} props.space pixels on the screen
 * @param {number} [props.smaller] so many times smaller than that is it drawn. What is painted isn't, or its pixels
 *   wouldn't be whole ones any more: it is laid out for the room there really is.
 */
export default function Monitor({ cabinet, variant, entities, round, caption, clock, space, smaller = 1 }) {
  const { t } = useI18n();
  const canvas = useRef(null);
  const numbers = useRef([]);
  const game = cabinet.games[variant] ? variant : Object.keys(cabinet.games)[0];
  const { ranked } = rankRecap(entities);
  const cast = JSON.stringify(ranked); // a new list on every render, but only what's in it counts

  useEffect(() => {
    let last = 0;
    return playGame(canvas.current, cabinet.games[game], JSON.parse(cast), {
      cabinet,
      clock,
      round,
      onScore(i, score) {
        const el = numbers.current[i];
        if (!el) return;
        el.textContent = score;
        // (not so large that it bumps into the name beside it)
        el.animate([{ transform: "scale(1.25)" }, { transform: "none" }], { duration: 280, easing: "ease-out" });
      },
      onSound(kind) {
        const now = performance.now();
        if (now - last < 70) return; // (not all at once)
        last = now;
        emitCue(kind); // (whether anybody hears it is up to the page around)
      },
    });
  }, [cabinet, game, cast, clock, round]);

  const { Case = Screen, voice = "text-amber-300" } = cabinet;
  const { line, edge, around, look } = Case === Screen ? SCREEN : space.h > HIGH ? HOUSED_HIGH : HOUSED;
  const lanes = cabinet.games[game].layout === "lanes";
  const lane = (space.h - edge * smaller - line) / ranked.length;
  const [least, name, score] = LANES.find(([from]) => lane >= from);
  const wide = space.w > 1100;
  const below = COLUMNS[wide ? "wide" : "narrow"].find(([most]) => ranked.length <= most);
  const stacked = least === LANES[0][0];

  /** Whose place this is. (There isn't room for much: next to its face, "Mara's chat" gets by with a sign and "Mara".) */
  const label = ({ name: full, streamer }, most, className, sign = true) => (
    <Name text={streamer ?? full} chat={!!streamer && sign} most={most} className={className} />
  );
  const count = (from, i, size) => (
    <span className={`shrink-0 pt-[0.1em] font-pixel leading-[1.1] ${cabinet.ink}`} style={{ fontSize: rem(size) }}>
      <span
        ref={(el) => {
          numbers.current[i] = el;
        }}
        className="inline-block"
      >
        {Math.round(from)}
      </span>
    </span>
  );
  const zoom = 1 / smaller;
  const title = (
    <div
      key={caption ? "caption" : "title"}
      className="qn-pop flex shrink-0 flex-col"
      style={{ height: rem(line), zoom }}
    >
      {caption ? (
        <Name text={caption} most={44} className={`text-center ${voice}`} />
      ) : (
        // (at Christmas, there is snow hanging down from the edge)
        <p className={`m-auto pt-1 font-pixel text-[2rem] leading-none xmas:pt-3.5 ${cabinet.ink}`}>
          {titleOf(t(`recap.${game}`), space.w * (Case === Screen ? 0.95 : 0.52))}
        </p>
      )}
    </div>
  );
  const names = lanes ? (
    <div className="grid shrink-0 auto-rows-fr" style={{ width: rem(name * 6 + (stacked ? 40 : score * 4)), zoom }}>
      {ranked.map((one, i) => (
        <div
          key={one.id}
          className={`flex min-h-0 min-w-0 text-right ${stacked ? "flex-col items-end justify-center" : "items-center gap-4"}`}
        >
          {stacked ? (
            <span className="flex h-13 flex-col self-stretch">{label(one, name)}</span>
          ) : (
            <span className="flex min-w-0 flex-1 self-stretch">{label(one, name, "w-full")}</span>
          )}
          {count(one.from, i, score)}
        </div>
      ))}
    </div>
  ) : (
    <div
      className={`grid shrink-0 auto-cols-fr grid-flow-col ${ranked.length > 8 ? "gap-x-1" : "gap-x-3"}`}
      style={{ zoom }}
    >
      {ranked.map((one, i) => (
        <div key={one.id} className="flex min-w-0 flex-col items-center text-center">
          <span className="flex flex-col self-stretch" style={{ height: rem(below[2]) }}>
            {label(one, below[1], "", wide || "above")}
          </span>
          {count(one.from, i, below[3])}
        </div>
      ))}
    </div>
  );
  const won = ranked.some((one) => one.to > one.from);
  return (
    <div className={`flex min-h-0 flex-1 flex-col ${around}`}>
      <div className={`flex min-h-0 flex-1 flex-col ${smaller > 1 ? "qn-lifesize" : ""}`} style={{ zoom: smaller }}>
        <Case
          {...{ cabinet, lanes, round, clock, won, title, names }}
          onSound={emitCue}
          className={`relative flex min-h-0 flex-1 flex-col ${look}`}
        >
          <canvas ref={canvas} aria-hidden className="absolute left-0 top-0 max-w-none [image-rendering:pixelated]" />
        </Case>
      </div>
    </div>
  );
}
