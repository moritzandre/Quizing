/* ====================================================================
   UI PRIMITIVES, THEME & ROUND-TYPE METADATA
   --------------------------------------------------------------------
   Multi-export module (the project's one default-export exception):
   shared style constants, primitives and the switches in the header.
   ==================================================================== */

import { useState, useEffect, useRef } from "react";
import { PixelSprite, Hat } from "./pixelAvatar.jsx";
import { ALL_DRAWINGS, FARM_SPRITE_KEYS, SPRITE_KEYS, XMAS_SPRITE_KEYS, wearsHat } from "./pixelSprites.js";
import { useEdition } from "./EditionProvider.jsx";
import {
  MessageSquare,
  LayoutGrid,
  Lightbulb,
  Share2,
  Video,
  FastForward,
  Image as ImageIcon,
  Sparkles,
  Blend,
  MapPin,
  ListChecks,
  ToggleLeft,
  ArrowUpDown,
  Hash,
  Gavel,
  Drama,
  Users,
  Keyboard,
  SlidersHorizontal,
  ListOrdered,
  Trash2,
  ChevronLeft,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Rocket,
  Sprout,
  Tractor,
  TreePine,
} from "lucide-react";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { isMuted, setMuted, playSound } from "../lib/sound.js";
import { isStill, isUnseen } from "../lib/still.js";

/**
 * Round-type metadata: icon + accent dot. Keys must match ROUND_TYPES in
 * lib/model.js. Labels and descriptions are localized via i18n keys
 * `round.<type>.label` / `round.<type>.desc`; the English `label`/`desc` here
 * are only a fallback for any non-localized consumer.
 */
export const TYPES = {
  classic: {
    label: "Classic",
    icon: MessageSquare,
    dot: "bg-stone-400",
    desc: "Read the question aloud, reveal the answer, then tap whoever got it right to award the points.",
  },
  jeopardy: {
    label: "Jeopardy",
    icon: LayoutGrid,
    dot: "bg-indigo-500",
    desc: "Players take turns picking tiles — higher value, harder question. Award the tile's points to whoever answers, or dock them on a miss.",
  },
  hints: {
    label: "Hint Ladder",
    icon: Lightbulb,
    dot: "bg-amber-500",
    desc: "The answer starts at full value. Every extra hint lowers it. Reveal when someone calls it out.",
  },
  connect: {
    label: "What Connects?",
    icon: Share2,
    dot: "bg-blue-500",
    desc: "Reveal clues (text, image, audio or video) one by one — players work out what they all have in common. Fewer points the more clues it takes.",
  },
  video: {
    label: "Video",
    icon: Video,
    dot: "bg-rose-500",
    desc: "Play the clip together, then reveal the answer and award the points.",
  },
  clip: {
    label: "Clip Ladder",
    icon: FastForward,
    dot: "bg-red-500",
    desc: "Play a short slice of a clip and extend it step by step — fewer points the longer it runs. Pauses when someone buzzes.",
  },
  image: {
    label: "Picture",
    icon: ImageIcon,
    dot: "bg-sky-500",
    desc: "Show the picture, let everyone study it, then reveal the answer and award the points.",
  },
  morph: {
    label: "Morph",
    icon: Sparkles,
    dot: "bg-fuchsia-500",
    desc: "The picture starts obscured and worth the most. Demorph it step by step — the longer it takes, the fewer points it's worth.",
  },
  fusion: {
    label: "Fusion",
    icon: Blend,
    dot: "bg-purple-500",
    desc: "Two images are blended into one. Guess both halves; defuse step by step to peek at each — fewer points the more you peek.",
  },
  map: {
    label: "Map",
    icon: MapPin,
    dot: "bg-emerald-500",
    desc: "Everyone drops a pin where they think it is. Reveal the real spot and the closest guess wins.",
  },
  choice: {
    label: "Multiple Choice",
    icon: ListChecks,
    dot: "bg-teal-500",
    desc: "Players tap A/B/C/D on their phones. Reveal the right answer and everyone who got it scores.",
  },
  truefalse: {
    label: "True / False",
    icon: ToggleLeft,
    dot: "bg-lime-500",
    desc: "Read a statement; players tap True or False on their phones. Auto-scored — everyone right scores.",
  },
  higherlower: {
    label: "Higher / Lower",
    icon: ArrowUpDown,
    dot: "bg-cyan-500",
    desc: "Players guess whether the answer is higher or lower than the clue. Auto-scored from their phones.",
  },
  number: {
    label: "Closest Guess",
    icon: Hash,
    dot: "bg-orange-500",
    desc: "Everyone submits a number from their phone. Reveal the answer — the closest guess wins.",
  },
  whoknows: {
    label: "Who Knows More",
    icon: Gavel,
    dot: "bg-violet-500",
    desc: "Auction a category: players claim how many they know; the winner must deliver that many answers against a per-answer clock, or bust.",
  },
  anythingle: {
    label: "Anythingle",
    icon: Drama,
    dot: "bg-pink-500",
    desc: "Guess the secret fictional character. Each guess reveals how its traits compare — Wordle-style. Players take turns by standings; first to name it wins.",
  },
  crowdsays: {
    label: "Crowd Says",
    icon: Users,
    dot: "bg-rose-500",
    desc: "An opinion question with no right answer — players vote from their phones and score by matching the crowd (majority), being the brave few (minority), or just for fun (poll).",
  },
  typeit: {
    label: "Type It",
    icon: Keyboard,
    dot: "bg-cyan-500",
    desc: "Players type their answer on their phones. Every correct spelling scores — auto-graded, no buzzer race. Great for spelling, names and one-word answers.",
  },
  spectrum: {
    label: "Spectrum",
    icon: SlidersHorizontal,
    dot: "bg-violet-500",
    desc: "A hidden point on a scale between two poles (Cold ↔ Hot, Overrated ↔ Underrated). Players slide to guess where it lands — the closer, the more points.",
  },
  toplist: {
    label: "Top List",
    icon: ListOrdered,
    dot: "bg-yellow-500",
    desc: "A hidden top-10 board (Tenable-style). Players take turns naming entries — a hit flips its rank and keeps their streak, a miss passes the turn.",
  },
};

/** Per-round accent classes (full literals so Tailwind keeps them). */
const ACCENT = {
  classic: { soft: "bg-stone-100 text-stone-700 dark:bg-stone-700/60 dark:text-stone-200", solid: "bg-stone-500" },
  jeopardy: {
    soft: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
    solid: "bg-indigo-500",
  },
  hints: { soft: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300", solid: "bg-amber-500" },
  connect: { soft: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300", solid: "bg-blue-500" },
  video: { soft: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300", solid: "bg-rose-500" },
  clip: { soft: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300", solid: "bg-red-500" },
  image: { soft: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300", solid: "bg-sky-500" },
  morph: {
    soft: "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300",
    solid: "bg-fuchsia-500",
  },
  fusion: { soft: "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300", solid: "bg-purple-500" },
  map: {
    soft: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
    solid: "bg-emerald-500",
  },
  choice: { soft: "bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300", solid: "bg-teal-500" },
  crowdsays: { soft: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300", solid: "bg-rose-500" },
  truefalse: { soft: "bg-lime-100 text-lime-700 dark:bg-lime-500/20 dark:text-lime-300", solid: "bg-lime-500" },
  higherlower: { soft: "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300", solid: "bg-cyan-500" },
  number: { soft: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300", solid: "bg-orange-500" },
  whoknows: {
    soft: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
    solid: "bg-violet-500",
  },
  anythingle: { soft: "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300", solid: "bg-pink-500" },
  typeit: { soft: "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300", solid: "bg-cyan-500" },
  spectrum: {
    soft: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
    solid: "bg-violet-500",
  },
  toplist: {
    soft: "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-300",
    solid: "bg-yellow-500",
  },
};
/** Accent class set for a round type (soft chip bg/text + solid dot). */
export const accentFor = (type) => ACCENT[type] || ACCENT.classic;

/**
 * The answer options for a binary auto-scored round (true/false, higher/lower):
 * fixed, localized UI labels. Returns null for other types. `t` is the i18n fn.
 */
export const binaryOptions = (type, t) =>
  type === "truefalse"
    ? [t("round.truefalse.opt0"), t("round.truefalse.opt1")]
    : type === "higherlower"
      ? [t("round.higherlower.opt0"), t("round.higherlower.opt1")]
      : null;

/** Display options for a choice-style round: synthesized for binary types, else the question's own. */
export const optionsFor = (type, q, t) => binaryOptions(type, t) || (Array.isArray(q?.options) ? q.options : []);

/** Player avatar palette — colors + pixel-art character sprites, cycled by index. */
export const PLAYER_COLORS = [
  "#6366f1",
  "#f43f5e",
  "#10b981",
  "#f59e0b",
  "#0ea5e9",
  "#a855f7",
  "#ec4899",
  "#84cc16",
  "#f97316",
  "#14b8a6",
  "#eab308",
  "#ef4444",
];
// An avatar's character is a pixel-sprite KEY (see pixelAvatar.jsx). It rides
// the player `emoji` field for back-compat, so PLAYER_EMOJI/emojiAt are kept as
// aliases of the sprite list/cycler (the value is a sprite key, not an emoji).
export const PLAYER_SPRITES = SPRITE_KEYS;
export const PLAYER_EMOJI = SPRITE_KEYS;
/** Every character an avatar can be, whichever edition is on (a Santa picked in December stays one). */
export const ALL_SPRITES = [...SPRITE_KEYS, ...XMAS_SPRITE_KEYS, ...FARM_SPRITE_KEYS];
const OWN_SPRITES = { xmas: XMAS_SPRITE_KEYS, farm: FARM_SPRITE_KEYS };
/** The characters to offer: an edition that has some of its own puts them first. */
export const spritesFor = (edition) => [...(OWN_SPRITES[edition] || []), ...SPRITE_KEYS];
export const colorAt = (i) => PLAYER_COLORS[((i % PLAYER_COLORS.length) + PLAYER_COLORS.length) % PLAYER_COLORS.length];
export const spriteAt = (i, edition) => {
  const keys = spritesFor(edition);
  return keys[((i % keys.length) + keys.length) % keys.length];
};
export const emojiAt = spriteAt;

/**
 * Player avatar: a pixel-art character (sprite key in `emoji`) on a colored tile,
 * else the name's initial. At Christmas everyone gets a Santa hat, on the farm one of straw.
 * `size` is a number of pixels, or a CSS length for one that grows with the text ("1.6em").
 */
export function Avatar({ color, emoji, name, size = 28, className = "" }) {
  const part = (share) => (typeof size === "number" ? Math.round(size * share) : `calc(${size} * ${share})`);
  const { edition } = useEdition();
  const hat = wearsHat(edition, emoji);
  const tile = color || "#78716c";
  const base = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full leading-none shadow-sm ring-2 ring-white/70 dark:ring-white/15 ${hat ? "" : className}`;
  const disc = (
    <span aria-hidden className={base} style={{ width: size, height: size, backgroundColor: tile }}>
      {Object.hasOwn(ALL_DRAWINGS, emoji) ? (
        <PixelSprite name={emoji} color={tile} size={part(0.82)} />
      ) : (
        <span className="font-semibold text-white" style={{ fontSize: part(0.5) }}>
          {name ? name.trim().charAt(0).toUpperCase() : "?"}
        </span>
      )}
    </span>
  );
  if (!hat) return disc;
  // The hat overhangs the round tile, so it lives in a wrapper that doesn't clip
  // (and carries `className`, so hops and shadows move both together).
  return (
    <span
      aria-hidden
      className={`relative inline-flex shrink-0 rounded-full ${className}`}
      style={{ width: size, height: size }}
    >
      {disc}
      <Hat edition={edition} />
    </span>
  );
}

/** True when nothing may move here (so animations can no-op). */
export const prefersReducedMotion = isStill;

/** How long the stars take that carry points to a score (ms): it starts counting when they land. */
export const POINTS_FLIGHT = 650;

/**
 * A number that smoothly counts to `value` whenever it changes (e.g. on a score
 * award). Honors prefers-reduced-motion (snaps instantly). With `pop`, it gives
 * an arcade "punch" (scale bounce) each time the value increases.
 * @param {object} props
 * @param {number} props.value Target number.
 * @param {string} [props.className]
 * @param {boolean} [props.pop] Bounce on increase.
 * @param {number} [props.delay] Wait this long (ms) before a gain counts up.
 * @param {number} [props.from] Start here when it first appears.
 */
export function AnimatedNumber({ value, className = "", pop = false, delay = 0, from: first = value }) {
  const [display, setDisplay] = useState(first);
  const [popping, setPopping] = useState(false);
  const prevRef = useRef(first);
  useEffect(() => {
    const gained = value > prevRef.current;
    prevRef.current = value;
    if (display === value) return;
    if (prefersReducedMotion() || isUnseen()) return setDisplay(value);
    const from = display;
    let raf;
    let start;
    const dur = 600;
    const digits = 10 ** (String(value).split(".")[1] || "").length; // 3.14 counts in hundredths
    const tick = (now) => {
      if (start == null) start = now + (gained ? delay : 0);
      if (now >= start) {
        const p = Math.min(1, (now - start) / dur);
        if (pop && gained) setPopping(true);
        if (p >= 1) return setDisplay(value);
        setDisplay(Math.round((from + (value - from) * (1 - Math.pow(1 - p, 3))) * digits) / digits);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Only re-run when the target changes; `display` is the live start point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <span
      className={`${pop ? "inline-block" : ""} ${popping ? "qn-score-pop" : ""} ${className}`}
      onAnimationEnd={() => setPopping(false)}
    >
      {display}
    </span>
  );
}

/**
 * A "+10" that floats up from a score whenever it grows. The parent has to be positioned.
 * @param {object} props
 * @param {number} props.value The score.
 * @param {number} [props.delay] See AnimatedNumber.
 * @param {string} [props.className] Where it starts, how big it is.
 */
export function ScoreGain({ value, delay = 0, className = "" }) {
  const before = useRef(value);
  const [gain, setGain] = useState(null);
  useEffect(() => {
    const delta = value - before.current;
    before.current = value;
    if (delta <= 0) return setGain(null);
    setGain((g) => ({ delta, n: (g?.n || 0) + 1 }));
    const id = setTimeout(() => setGain(null), delay + 2500); // (without motion it would stand there for good)
    return () => clearTimeout(id);
  }, [value, delay]);
  if (!gain) return null;
  return (
    <span
      key={gain.n}
      aria-hidden
      className={`qn-float-up pointer-events-none absolute z-10 font-pixel text-emerald-600 dark:text-emerald-300 ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      +{gain.delta}
    </span>
  );
}

/** A headline whose words arrive one after the other (a long one takes no longer than a short one). */
export function Words({ text }) {
  const parts = String(text ?? "").split(/(\s+)/); // word, space, word, …
  const step = Math.min(0.05, 1.2 / parts.length);
  return parts.map((part, i) =>
    i % 2 || !part ? (
      part
    ) : (
      <span
        key={i}
        className="qn-word max-w-full"
        style={{ animationDelay: `calc(var(--after, 0s) + ${((i / 2) * step).toFixed(3)}s)` }}
      >
        {part}
      </span>
    ),
  );
}

/** Shared focus-visible ring classes for interactive elements. */
export const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-stone-50 dark:focus-visible:ring-offset-stone-950";

/** Shared text-input classes. An input may bring its own width, padding and size of type. */
export const inputCls =
  "soft:w-full soft:px-3 soft:py-2 soft:text-sm rounded-xl border border-stone-200 bg-white text-stone-900 placeholder-stone-400 transition focus:border-stone-400 focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:placeholder-stone-500 dark:focus:border-stone-500";

/** Shared card surface (border + background, both themes). `qn-panel` is what an edition dresses
    up further: corner brackets in space, a cap of snow at Christmas. */
export const cardCls = "qn-panel rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900";

const PLATE_BG = "qn-plate w-fit rounded-2xl bg-white/80 px-3 py-1 dark:bg-stone-950/70";
/** Small print that lies directly on the scenery gets a plate, so it stays readable. Comes with its text color. */
export const PLATE = `${PLATE_BG} text-stone-600 dark:text-stone-200`;
/** The same, centered. */
export const ON_SCENE = `mx-auto ${PLATE}`;
/** A centered plate under text that has its own color. */
export const SCENE_PLATE = `mx-auto ${PLATE_BG}`;
/** A pane of glass under controls that lie directly on the scenery. */
export const PANE =
  "qn-plate rounded-xl border border-stone-900/10 bg-white/80 dark:border-white/10 dark:bg-stone-950/75";
/** The bar along the top of a screen: one pane under everything in it. */
export const BAR = `flex items-center justify-between gap-2 px-1 py-0.5 sm:px-2 ${PANE}`;
/** A question that mustn't be seen yet, in a show with people at home: it is all there already, and flies in as soon as
    this is taken away. (For whatever carries `qn-swap-in`.) */
export const COVERED = "invisible [animation-play-state:paused]! **:[animation-play-state:paused]!";

/** Standard button with dark / accent / outline / ghost / danger variants.
    Subtly 8-bit: blocky corners + a hard "arcade" shadow that presses flat.
    In space they glow violet / blue, at Christmas they are Santa red / fir green, on the
    farm terracotta / leaf green; what else an edition does to them is in its style sheet
    (`qn-key`). */
export function Button({ variant = "dark", className = "", children, ...props }) {
  const off =
    "disabled:bg-stone-200 disabled:bg-none disabled:text-stone-400 disabled:shadow-none dark:disabled:bg-stone-800 dark:disabled:text-stone-500";
  const variants = {
    dark: "qn-key text-white hover:brightness-115 space:bg-linear-to-b space:from-violet-500 space:to-violet-700 space:shadow-[0_4px_0_0_#3b1a91] xmas:bg-red-700 xmas:shadow-[0_4px_0_0_#7f1d1d] farm:bg-linear-to-b farm:from-[#c9592f] farm:via-[#b04a26] farm:via-30% farm:to-[#963a1c] farm:shadow-[0_4px_0_0_#6d2814] farm:hover:brightness-106",
    accent:
      "qn-key text-white hover:brightness-115 bg-linear-to-b from-sky-500 to-blue-700 shadow-[0_4px_0_0_#173a8f] xmas:from-green-600 xmas:to-green-800 xmas:shadow-[0_4px_0_0_#14532d] farm:from-[#4b801d] farm:to-[#3b6914] farm:shadow-[0_4px_0_0_#2f5311] farm:hover:brightness-106",
    outline:
      "border border-stone-300 bg-white/90 text-stone-900 hover:bg-white dark:border-stone-600 dark:bg-stone-900/90 dark:text-stone-100 dark:hover:bg-stone-800",
    ghost: "text-stone-500 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200",
    danger: "bg-red-600 text-white shadow-[0_4px_0_0_#7f1d1d] hover:bg-red-500",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg soft:px-5 soft:py-3 soft:text-sm font-semibold transition-[translate,box-shadow,filter,background-color] duration-200 ease-spring [&>svg]:shrink-0 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-1 active:shadow-none active:duration-75 disabled:pointer-events-none ${off} ${FOCUS} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/** Small icon-only button with an accessible label. */
export function IconButton({ label, className = "", children, ...props }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`rounded-lg p-2 transition duration-200 ease-spring hover:scale-110 hover:bg-stone-100 active:scale-90 dark:hover:bg-stone-800 soft:text-stone-400 soft:hover:text-stone-700 soft:dark:text-stone-500 soft:dark:hover:text-stone-200 ${FOCUS} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/** The way back, at the top of a page. */
export function BackButton({ onClick, children }) {
  const { t } = useI18n();
  return (
    <button
      onClick={onClick}
      className={`group inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-stone-600 transition hover:text-stone-900 active:scale-95 dark:text-stone-200 dark:hover:text-white ${PANE} ${FOCUS}`}
    >
      <ChevronLeft
        size={16}
        className="transition-transform duration-300 ease-spring motion-safe:group-hover:-translate-x-1"
      />
      {children || t("common.back")}
    </button>
  );
}

/**
 * A few options side by side; the highlight slides over to the one that is picked.
 * @param {object} props
 * @param {{key: string, label: string, icon?: React.ElementType}[]} props.options
 * @param {string} props.value The key of the one that is on.
 * @param {(key: string) => void} props.onChange
 * @param {string} [props.label] What this is about, for screen readers.
 * @param {string} [props.className]
 */
export function Segments({ options, value, onChange, label, className = "" }) {
  const at = options.findIndex((o) => o.key === value);
  return (
    <div
      role="group"
      aria-label={label}
      className={`relative inline-grid auto-cols-fr grid-flow-col rounded-xl border border-stone-200 bg-stone-100 p-1 dark:border-stone-700 dark:bg-stone-800 ${className}`}
    >
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-lg bg-violet-600 transition-transform duration-500 ease-spring xmas:bg-red-700 farm:bg-linear-to-b farm:from-[#c04f28] farm:via-[#ad4824] farm:via-30% farm:to-[#963a1c] farm:shadow-[inset_0_2px_0_rgb(255_240_205/0.35),inset_0_-2px_0_#6d2814]"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${at * 100}%)` }}
      />
      {options.map(({ key, label: text, icon: Icon }) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`relative inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-300 ${options.length > 2 ? "max-sm:px-2.5 max-sm:[&>svg]:hidden" : ""} ${FOCUS} ${
            value === key
              ? "text-white"
              : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-100"
          }`}
        >
          {Icon && <Icon size={16} className="shrink-0" />}
          {text}
        </button>
      ))}
    </div>
  );
}

const MEDALS = [
  "bg-amber-400 text-amber-950 ring-amber-200",
  "bg-slate-300 text-slate-800 ring-white",
  "bg-orange-500 text-orange-950 ring-orange-300",
];
/** A place in a ranking (0 = first); the first three get a medal, unless nothing is decided yet (`plain`). */
export const Rank = ({ i, plain = false, className = "size-7 text-[10px]" }) => (
  <span
    className={`inline-flex shrink-0 items-center justify-center rounded-full font-pixel tabular-nums ${className} ${
      MEDALS[i] && !plain ? `shadow-sm ring-2 ring-inset ${MEDALS[i]}` : "text-stone-500 dark:text-stone-400"
    }`}
  >
    {i + 1}
  </span>
);

/** Blocky 8-bit tag showing a round type's accent pixel + localized label. */
export function TypeBadge({ type }) {
  const { t } = useI18n();
  const meta = TYPES[type];
  if (!meta) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[5px] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ring-black/5 dark:ring-white/10 ${accentFor(type).soft}`}
    >
      <span className={`h-1.5 w-1.5 ${meta.dot}`} />
      {t(`round.${type}.label`)}
    </span>
  );
}

/** Two-tap delete button: first tap arms it ("Sure?"), second confirms. */
export function ConfirmDelete({ onConfirm, label }) {
  const { t } = useI18n();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 2500);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button
      aria-label={armed ? t("common.confirm", { what: label }) : label}
      title={label}
      onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition active:scale-95 ${FOCUS} ${
        armed
          ? "bg-red-600 text-white"
          : "text-stone-400 hover:bg-stone-100 hover:text-red-600 dark:text-stone-500 dark:hover:bg-stone-800"
      }`}
    >
      <Trash2 size={14} />
      {armed ? t("common.sure") : ""}
    </button>
  );
}

/* ---- theme ---- */

const THEME_KEY = "quiznight.theme";

/**
 * Read/toggle the manual color theme. The initial class on <html> is set by a
 * bootstrap script in index.html to avoid a flash; this hook stays in sync.
 * @returns {[("dark"|"light"), () => void]} Current theme and a toggle.
 */
export function useTheme() {
  const [theme, setTheme] = useState(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light",
  );
  const toggle = () =>
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        /* private mode / disabled storage — theme just won't persist */
      }
      return next;
    });
  return [theme, toggle];
}

/** Speaker button that mutes/unmutes sound effects. */
export function SoundToggle({ className = "" }) {
  const { t } = useI18n();
  const [m, setM] = useState(isMuted());
  const toggle = () => {
    const next = !m;
    setMuted(next);
    setM(next);
    if (!next) playSound("reveal"); // confirm audio is back
  };
  return (
    <IconButton label={m ? t("sound.unmute") : t("sound.mute")} onClick={toggle} className={className}>
      {m ? <VolumeX size={18} /> : <Volume2 size={18} />}
    </IconButton>
  );
}

/** On the button that starts the quiz: what everybody travels with. (Santa's sleigh has no icon.) */
export const SetOffIcon = () => (
  <>
    <Rocket size={22} className="hidden space:block" />
    <Tractor size={22} className="hidden farm:block" />
  </>
);

/** Sun/moon button that flips the app between light and dark. */
export function ThemeToggle({ className = "" }) {
  const { t } = useI18n();
  const [theme, toggle] = useTheme();
  const dark = theme === "dark";
  return (
    <IconButton label={dark ? t("theme.toLight") : t("theme.toDark")} onClick={toggle} className={className}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </IconButton>
  );
}

/** The versions of the app, as they appear in the switch. */
const VERSIONS = [
  { key: "classic", icon: Rocket },
  { key: "xmas", icon: TreePine },
  { key: "farm", icon: Sprout },
];

/** Switches between the versions of the app. */
export function EditionSwitch({ className = "" }) {
  const { t } = useI18n();
  const { edition, setEdition } = useEdition();
  return (
    <Segments
      label={t("edition.label")}
      options={VERSIONS.map((v) => ({ ...v, label: t(`edition.${v.key}`) }))}
      value={edition}
      onChange={setEdition}
      className={className}
    />
  );
}
