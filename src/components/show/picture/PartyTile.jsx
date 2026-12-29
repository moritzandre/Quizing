/* ====================================================================
   WHO PLAYS: a streamer and their chat, on one tile
   --------------------------------------------------------------------
   Name, score, and how they are doing: has answered, has the buzzer, was
   wrong. Where a streamer's chat plays for itself, it sits on the other side
   of the tile with a score of its own. Two who play against each other, and
   nobody else, get a scoreboard.

   Nobody changes places here; whoever leads wears the crown (Crowns.jsx).
   Everything has its size in the picture's pixels: nothing below 32.
   ==================================================================== */

import { useI18n } from "../../../i18n/I18nProvider.jsx";
import "../../../i18n/show/table.js";
import { writeNumber } from "../../../lib/guess.js";
import { FRAME, PAD } from "../../../lib/stream/layouts.js";
import { AnimatedNumber, Avatar, POINTS_FLIGHT, ScoreGain } from "../../ui.jsx";
import Camera from "./Camera.jsx";
import Mark from "./Mark.jsx";
import Ring from "./Ring.jsx";
import Room from "./Room.jsx";
import {
  CORNER,
  DUEL,
  EDGE,
  FACED,
  LINE,
  THEIRS,
  TINY,
  kindOf,
  narrowOn,
  plateHas,
  pointsSize,
  wideOn,
} from "./tiles.js";
import { useFit } from "./useFit.js";
import { useLeaving } from "./useLeaving.js";

const ink = "text-stone-900 dark:text-stone-50";

const GAINS = {
  above: "bottom-full left-1/2 -translate-x-1/2",
  right: "left-full top-1/2 ml-2 -translate-y-1/2",
  left: "right-full top-1/2 mr-2 -translate-y-1/2",
};

/**
 * Points, wherever they are: the stars fly to it, and it counts up when they land. `gain` = on which side "+15" comes up
 * (without one it doesn't, because there it would hide a name, a face or what the chat is to do).
 */
export function Score({ who, size, gain, className = "", style }) {
  if (who?.score == null) return null;
  return (
    <span
      data-entity={who.id}
      className={`qn-air-score relative inline-flex font-extrabold leading-none tabular-nums ${ink} ${className}`}
      style={{ fontSize: size, ...style }}
    >
      <AnimatedNumber value={who.score} pop delay={POINTS_FLIGHT} />
      {gain && (
        <ScoreGain
          value={who.score}
          delay={POINTS_FLIGHT}
          className={`text-[32px] [text-shadow:0_4px_0_rgb(0_0_0/0.35)] ${GAINS[gain]}`}
        />
      )}
    </span>
  );
}

const isMarked = (who) => who.answered || who.waits;

const Portrait = ({ who, size }) => (
  <Avatar color={who.color} emoji={who.emoji} name={who.name} size={size} className={who.buzzes ? "qn-hop" : ""} />
);

/** How somebody is doing, stuck on something else. */
const Stuck = ({ who, size, style }) =>
  useLeaving(isMarked(who) ? [{ key: who.waits ? "waits" : "answered", who }] : [], 250).map(
    ({ key, who, leaving }) => (
      <Mark key={key} who={who} size={size} className={`absolute ${leaving ? "qn-leave" : "qn-pop"}`} style={style} />
    ),
  );

/** An avatar, and on its edge how somebody is doing. */
function Face({ who, size }) {
  const mark = Math.max(28, Math.round(size * 0.44));
  return (
    <span className="relative inline-flex shrink-0">
      <Portrait who={who} size={size} />
      <Stuck who={who} size={mark} style={{ right: -mark * 0.28, bottom: -mark * 0.18 }} />
    </span>
  );
}

/** Where a name can go on in the next line: Mondschein|Keks, Falter|2000, Oma_|77 (with a space of no width). */
const jointed = (name) => name.replace(/\p{Ll}(?=[\p{Lu}\d])|_/gu, "$&\u200b");

/** A name, not larger than `size`: at best so large that all of it is there, if there is room for that in two lines. */
function Name({ who, size, lines = 1, className = "" }) {
  const box = useFit(who.name, { most: size, least: 32 });
  return (
    <span
      ref={box}
      className={`flex min-w-0 items-center font-bold ${ink} ${className}`}
      style={{ height: size * LINE * lines, lineHeight: LINE }}
    >
      {lines > 1 ? (
        <span className="min-w-0 text-balance wrap-break-word">{jointed(who.name)}</span>
      ) : (
        <span className="truncate">{who.name}</span>
      )}
    </span>
  );
}

/** What somebody is who has no score: the host who asks. */
function Role({ size }) {
  const { t } = useI18n();
  return (
    <span className="font-semibold text-stone-500 dark:text-stone-300" style={{ fontSize: size }}>
      {t("show.host")}
    </span>
  );
}

/** What a chat has said, in a word; null = nothing yet, or nothing that can be said in one. */
function saidBy(votes, lang) {
  if (!votes?.voters) return null;
  if (votes.share !== null) return `${Math.round(votes.share * 100)} %`;
  return typeof votes.value === "number" ? writeNumber(votes.value, lang) : votes.value;
}

/** … on a chip, once the answer is out. */
function Said({ votes, short }) {
  const { lang } = useI18n();
  const text = saidBy(votes, lang);
  const look = votes?.share === null ? "bg-stone-600" : votes?.knew ? "bg-emerald-600" : "bg-rose-600";
  return (
    <Room id={text ?? ""}>
      {text && (
        <span
          className={`block truncate rounded-lg px-2.5 pt-1 text-[32px] leading-[1.05] text-white ${short ? "max-w-[5.2em]" : "max-w-[7em]"} ${look}`}
        >
          {text}
        </span>
      )}
    </Room>
  );
}

/** … and stuck to the tile's upper edge, where there is no other room for it. (The shadow of the chat's line falls there.) */
const Tab = ({ votes, short, className }) => (
  <span className={`absolute -top-6 z-10 ${className}`}>
    <Said votes={votes} short={short} />
  </span>
);

/** One side of the scoreboard; the other one is its mirror image. */
function Side({ who, votes, size, points, mirrored }) {
  return (
    <div className={`flex h-full min-w-0 flex-1 items-center gap-4 ${mirrored ? "flex-row-reverse" : ""}`}>
      <Face who={who} size={DUEL} />
      <div className="relative flex h-full min-w-0 flex-1 flex-col justify-center">
        <Tab votes={votes} className={mirrored ? "right-0" : "left-0"} />
        <Name who={who} size={size} lines={2} className={mirrored ? "justify-end text-right" : ""} />
        {who.asks && <Role size={34} />}
      </div>
      <Score who={who} size={points} gain="above" className="min-w-[1.1em] justify-center" />
    </div>
  );
}

/** Two against each other: like the scoreboard of a match. */
function Duel({ first, second, votes, width }) {
  const size = width < 1100 ? 38 : 44;
  const points = Math.min(...[first, second].map((one) => pointsSize([one.score], 170, 84)));
  return (
    <div className="flex h-full items-center gap-4" style={{ padding: `0 ${EDGE}px` }}>
      <Side who={first} size={size} points={points} />
      {first.score !== null && second.score !== null && (
        <span className="qn-air-score pb-3 text-[72px] font-extrabold leading-none text-stone-500 dark:text-stone-400">
          :
        </span>
      )}
      <Side who={second} votes={votes} size={size} points={points} mirrored />
    </div>
  );
}

/**
 * The line below a name: the points (or that somebody asks), and at its end their chat with its own.
 * `room` and `high` = how large it is, `most` = how large the points may be, `face` = the chat's
 */
function Points({ first, second, votes, room, high, most = high, face }) {
  const role = first.asks && (!second || room >= 200);
  const gains = !second || room >= 370;
  const size = pointsSize([first.score, second?.score], room - (role ? 76 : 0) - (second ? face + 20 : 0), most);
  return (
    <div className="flex items-center justify-between" style={{ height: high }}>
      {role ? <Role size={32} /> : <Score who={first} size={size} gain={gains && "right"} />}
      {second ? (
        <span className="ml-auto flex items-center gap-2">
          <Score who={second} size={size} gain={gains && "left"} />
          <Face who={second} size={face} />
        </span>
      ) : (
        <Said votes={votes} />
      )}
    </div>
  );
}

/** A wide tile: the avatar at the edge, name and points beside it. */
function Wide({ first, second, votes, width, height }) {
  const { face, gap, chat, name, points } = wideOn(height);
  return (
    <div className="relative flex h-full items-center gap-4" style={{ padding: `0 ${EDGE}px` }}>
      <Face who={first} size={face} />
      <div className="flex min-w-0 flex-1 flex-col" style={{ gap }}>
        <Name who={first} size={name} />
        <Points {...{ first, second, votes }} room={width - 2 * EDGE - face - 16} high={points} face={chat} />
      </div>
      {second && <Tab votes={votes} className="right-3" />}
    </div>
  );
}

/** A narrow one: the name above, the points below. */
function Narrow({ first, second, votes, width, height }) {
  const { top, face, gap, chat, name, points } = narrowOn(height);
  const faced = width >= FACED;
  return (
    <div className="relative flex h-full flex-col" style={{ padding: `${top}px ${PAD}px 0`, gap }}>
      <div className="flex items-center" style={{ height: face, gap: face / 4 }}>
        {faced && <Face who={first} size={face} />}
        <Name who={first} size={name} className="flex-1 pt-1" />
      </div>
      <Points
        {...{ first, second, votes }}
        room={width - 2 * PAD}
        high={points}
        most={second && !faced ? TINY.points : points}
        face={faced ? chat : TINY.chat}
      />
      {!faced && <Stuck who={first} size={34} style={{ right: -6, top: -12 }} />}
      {second && <Tab votes={votes} short className="right-3" />}
    </div>
  );
}

/** Above a camera: what has to be read, in one row. (Above a small one there is only room for a name and the points.) */
function Plate({ first, second, votes, width }) {
  const has = plateHas(width, !!second);
  const size = second ? 36 : 40;
  const mark = has.avatar && isMarked(first) && <Mark who={first} size={34} />;
  return (
    <div className="flex h-full items-center gap-3 [--gap:12px]" style={{ padding: `0 ${PAD}px` }}>
      {has.avatar && <Portrait who={first} size={38} />}
      <Name who={first} size={has.avatar ? 36 : 32} className="flex-1" />
      <Room id={first.waits ? "waits" : "answered"}>{mark}</Room>
      {!second && <Said votes={votes} />}
      {first.asks ? has.avatar && <Role size={32} /> : <Score who={first} size={has.chat || has.avatar ? size : 34} />}
      {has.chat && (
        <span className="flex shrink-0 items-center" style={{ gap: THEIRS.gap }}>
          <Face who={second} size={THEIRS.face} />
          <Score who={second} size={size} className="justify-end" style={{ minWidth: THEIRS.points }} />
        </span>
      )}
    </div>
  );
}

/**
 * In the corner of a streamer's camera, beside their face: what their chat has said, and below the plate that has no room
 * for it (`who`) the chat itself, with its points.
 */
function Corner({ who, votes, top }) {
  return (
    <span className="absolute flex flex-col items-end gap-1" style={{ top, right: FRAME }}>
      {who && (
        <span
          className="flex flex-col items-center gap-0.5 rounded-bl-xl border-b-4 border-l-4 border-(--who) bg-white dark:bg-stone-900"
          style={{ minWidth: CORNER.width, paddingTop: CORNER.top }}
        >
          <Face who={who} size={CORNER.face} />
          <Score who={who} size={32} />
        </span>
      )}
      <span className={who ? "mr-1" : "m-1"}>
        <Said votes={votes} short />
      </span>
    </span>
  );
}

/** Who has the buzzer, below the chin of whoever is about to speak: on a small camera (`height`) it hangs over the edge. */
function AtBuzzer({ on, height }) {
  const { t } = useI18n();
  const bottom = Math.min(FRAME + 10, Math.round(height * 0.28) - 44);
  return useLeaving(on ? [{ key: "buzzer" }] : [], 280).map(({ key, leaving }) => (
    <span key={key} className="absolute inset-x-0 flex justify-center" style={{ bottom }}>
      <span
        className={`rounded-full border-4 border-white bg-(--who) px-5 pt-1 text-[32px] leading-tight text-white [text-shadow:0_2px_0_rgb(0_0_0/0.4)] ${leaving ? "qn-leave" : "qn-pop"}`}
      >
        {t("show.picture.atBuzzer")}
      </span>
    </span>
  ));
}

const KINDS = { plate: Plate, duel: Duel, wide: Wide, narrow: Narrow };

/**
 * @param {object} props
 * @param {object} props.tile from `tilesOf`
 * @param {import("../../../lib/stream/layouts.js").Tile} props.place
 * @param {number} props.i whose turn it is to come in
 * @param {boolean} props.out it has left the picture
 * @param {boolean} props.open the camera may be seen
 * @param {boolean} props.alone nobody else plays: the two of them get a scoreboard
 * @param {boolean} props.apart the chat has a card of its own elsewhere
 */
export default function PartyTile({ tile, place, i, out, open, alone, apart }) {
  const { person, votes } = tile;
  const chat = apart ? null : tile.chat;
  const { box, plate, cam } = place;
  const both = !!person && !!chat;
  const has = plateHas(plate.w, both);
  const who = person ?? chat;
  const here = [person, chat].filter(Boolean);
  const holder = here.find((one) => one.buzzes);
  const waits = here.every((one) => one.waits);

  const Inside = KINDS[kindOf({ person, chat }, place, alone)];
  return (
    <div
      data-out={out}
      data-buzzes={!!holder}
      data-cam={!!cam}
      className="qn-air-tile qn-air-piece absolute"
      style={{
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h,
        "--i": i,
        "--who": holder?.color ?? who.color ?? "#6366f1",
      }}
    >
      <Ring on={!!holder} />
      <div
        className={`qn-panel relative rounded-2xl border border-stone-200 bg-white transition-[filter] duration-500 dark:border-stone-700 dark:bg-stone-900 ${waits ? "brightness-90 saturate-[0.25]" : ""}`}
        style={{ height: plate.h }}
      >
        <Inside first={who} second={person && chat} votes={apart ? null : votes} width={plate.w} height={box.h} />
        {/* everybody has a colour: it is the one of their avatar, of their buzzer, and of the camera's frame */}
        <span className="absolute inset-x-3 bottom-0 h-1.5 rounded-t-full bg-(--who)" />
      </div>
      {cam && (
        <>
          <Camera who={who} i={i} width={cam.w} height={cam.h} open={open} />
          {!has.avatar && <Stuck who={who} size={40} style={{ left: FRAME + 8, top: plate.h + FRAME + 8 }} />}
          {both && <Corner who={has.chat ? null : chat} votes={votes} top={plate.h + FRAME} />}
          {/* (Without a camera, the chat's line says so right beside the tile.) */}
          <AtBuzzer on={!!holder} height={cam.h} />
        </>
      )}
    </div>
  );
}
