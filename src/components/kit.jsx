/* ====================================================================
   EDITION KIT — the pieces every edition brings in its own design
   --------------------------------------------------------------------
   The game asks for "the round gate" or "the buzzer" and gets a present
   and a bauble at Christmas, a plant and a radish on the farm, a warp gate
   and a planet otherwise. Each edition exports the same names from its own
   kit (space/kit.jsx, xmas/kit.jsx and farm/kit.jsx), which is one chunk
   that only that edition downloads.

   A piece must never take the game down with it: until the chunk is there,
   and for good when it can't be loaded (offline, or replaced by a new
   deploy), decorations are simply missing and what the game needs has a
   plain stand-in.
   ==================================================================== */

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useEdition } from "./EditionProvider.jsx";
import PlainPicture from "./PlainPicture.jsx";
import Rain from "./scene/Rain.jsx";
import { Avatar, FOCUS, PLAYER_COLORS, TYPES, accentFor } from "./ui.jsx";

const SOURCES = {
  classic: () => import("./space/kit.jsx"),
  xmas: () => import("./xmas/kit.jsx"),
  farm: () => import("./farm/kit.jsx"),
};

const loading = {}; // edition → promise
const kits = {}; // edition → its pieces, once they are here

function load(edition) {
  loading[edition] ??= SOURCES[edition]().then(
    (kit) => (kits[edition] = kit),
    () => (kits[edition] = {}),
  );
  return loading[edition];
}

/** The pieces of the edition that is on, or undefined while they are on their way. */
function useKit() {
  const { edition } = useEdition();
  const [, arrived] = useState(null);
  useEffect(() => {
    if (kits[edition]) return;
    let here = true;
    load(edition).then(() => here && arrived(edition));
    return () => {
      here = false;
    };
  }, [edition]);
  return kits[edition];
}

/** Are the pieces of the edition that is on here? Until then, the decorations take up no room at all, so whoever measures
    something with a piece in it has to do it again. */
export const useKitHere = () => !!useKit();

const Nothing = () => null;

/** The piece of that name from whichever edition is on; `Plain` stands in for a missing one. */
function piece(name, Plain = Nothing) {
  return function Piece(props) {
    const Version = useKit()?.[name] || Plain;
    return <Version {...props} />;
  };
}

const PlainBuzzer = ({ color = "#dc2626", label, onClick }) => (
  <div className="flex w-full flex-1 items-center justify-center">
    <button
      onClick={onClick}
      className={`h-60 w-60 rounded-full font-pixel text-2xl uppercase text-white shadow-2xl active:scale-95 ${FOCUS}`}
      style={{ backgroundColor: color }}
    >
      {label}
    </button>
  </div>
);

const PlainFirst = () => (
  <div className="mx-auto mb-4 flex h-28 w-28 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg">
    <Check size={56} />
  </div>
);

const PlainGate = ({ type }) => {
  const Icon = TYPES[type]?.icon;
  if (!Icon) return null;
  return (
    <div className={`mx-auto flex h-20 w-20 items-center justify-center rounded-3xl shadow-sm ${accentFor(type).soft}`}>
      <Icon size={36} />
    </div>
  );
};

const PlainTile = ({ points, used }) => (
  <span className="absolute inset-0 flex items-center justify-center rounded-xl border border-stone-200 bg-white text-xl font-bold text-indigo-600 dark:border-stone-700 dark:bg-stone-800 dark:text-indigo-300">
    {!used && points}
  </span>
);

const PlainGlobe = ({ color, emoji, name }) => <Avatar color={color} emoji={emoji} name={name} size={96} />;

const paper = ({ i, scale }) => ({
  width: `${Math.round(10 * scale)}px`,
  height: `${Math.round(14 * scale)}px`,
  backgroundColor: PLAYER_COLORS[i % PLAYER_COLORS.length],
  borderRadius: i % 3 ? "2px" : "50%",
});
const PlainConfetti = ({ count }) => <Rain count={count} look={paper} />;

// the bars of an equalizer; they move by themselves, not to the music
const PlainStage = ({ playing }) => (
  <div aria-hidden className="absolute inset-0 m-auto flex h-3/5 max-h-60 items-end justify-center gap-[2%]">
    {[40, 65, 100, 75, 90, 50, 30].map((height, i) => (
      <span
        key={i}
        className={`w-[4%] max-w-5 origin-bottom rounded-full bg-rose-500 ${playing ? "qn-eq-bar" : "scale-y-[0.35]"}`}
        style={{ height: `${height}%`, animationDelay: `${i * -0.17}s` }}
      />
    ))}
  </div>
);

const PlainLetter = ({ letter, solved }) => (
  <span
    className={`absolute inset-[4%] flex items-center justify-center rounded-[0.16em] border-[0.05em] transition-colors duration-500 ${
      solved
        ? "border-emerald-500 bg-emerald-100 text-emerald-800"
        : "border-stone-400 bg-white text-stone-900 dark:bg-stone-100"
    }`}
  >
    <span className="text-[0.62em] font-bold leading-none">{letter}</span>
  </span>
);

const PlainDot = () => <span className="text-indigo-600 dark:text-indigo-400">.</span>;

/** The living scenery behind a screen. Put it first inside every `.qn-app-bg` surface. */
export const Backdrop = piece("Backdrop");
/** Effects in front of everything, set off by the game's cues. Mounted once, at the root. */
export const Fx = piece("Fx");
/** Opens a round: `{type, n, present?}`. What follows it on screen wears `qn-after-gate`. */
export const RoundGate = piece("RoundGate", PlainGate);
/** How far the quiz has come: `{current, total, present?}`. */
export const RoundTrail = piece("RoundTrail");
/** The question timer as a thing: `{left, hurry}`, `left` = 1 → 0. */
export const TimerGauge = piece("TimerGauge");
/** A tile of the jeopardy board; it fills its (positioned) parent:
    `{points, used, opening, ci, qi, turn, rows, digits, size}`, `opening` = this one was just played, `turn` = when it is
    this one's turn to pop up (0, 1, …), `rows` = how many there are below each other, `digits` = how long the longest
    number on the board is. */
export const BoardTile = piece("BoardTile", PlainTile);
/** The phone's big button: `{color, label, onClick}`. */
export const BigBuzzer = piece("BigBuzzer", PlainBuzzer);
/** On the phone that buzzed first. */
export const FirstBadge = piece("FirstBadge", PlainFirst);
/** A player's avatar in a little world of its own: the winner's trophy, and a toy while a
    phone waits (`toy.<edition>` says what it does). `{color, emoji, name, zoom?, wait?, every?}`;
    it moves of its own accord after `wait` seconds, and then again `every` so many. */
export const AvatarGlobe = piece("AvatarGlobe", PlainGlobe);
/** Where a song is to be heard, it dances to it and fills its (positioned) parent. Takes what
    SongCanvas takes, except for the `stage`: `{read, playing, backwards?, revealed?}`. */
export const SongStage = piece("SongStage", PlainStage);
/** A picture in the edition's frame, and what hides it until it is guessed. Fills the nearest size
    container; takes what PictureCanvas takes, except for the `look`:
    `{shape, img?, effect?, progress?, running?, revealed?, left?, value?, note?, children}`. */
export const PictureStage = piece("PictureStage", PlainPicture);
/** One tile of a word puzzle or a number; it fills its (positioned) parent, which is 1em wide: `{letter,
    n, solved, delay?}`, `n` = which tile it is, `delay` = when it lights up after it is solved (seconds). */
export const LetterTile = piece("LetterTile", PlainLetter);
/** Rains down once when somebody has won: `{count?}`. */
export const Confetti = piece("Confetti", PlainConfetti);
/** The full stop after the app's name. */
export const TitleDot = piece("TitleDot", PlainDot);
/** A picture for the `n`-th quiz in the list (0-based), about as big as its parent. */
export const QuizEmblem = piece("QuizEmblem");
