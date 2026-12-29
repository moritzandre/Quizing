/* ====================================================================
   THE CRATE — what the farm's minigames are played in
   --------------------------------------------------------------------
   An old peep show instead of a monitor (the `Case` of the farm's cabinet):
   a painted wooden crate with a lantern on each side, a blind that goes up
   when the show begins, a mouse whose wheel drives it all, and a rooster who
   crows when somebody has won something. Title, names and scores are text on
   painted parchment. The page says where everything is, crate.js paints what
   stands still around it, crateLife.js what moves.
   ==================================================================== */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { playSound } from "../../../lib/sound.js";
import { clamp } from "../../scene/pixelTools.js";
import { playCanvas } from "../../scene/playCanvas.js";
import { seasonAt } from "../seasons.js";
import { OUT, RIM, paintBlind, paintCrate } from "./crate.js";
import { ROOSTER_WIDTH, lanternOf, roosterOf, treadmillOf } from "./crateLife.js";

const PICTURE = "pointer-events-none absolute max-w-none [image-rendering:pixelated]";

/** How the blind goes up: somebody pulls at it, it gives way a little, and off it goes. */
const PULL = [
  { transform: "none", easing: "ease-in-out" },
  { transform: "translateY(2.5%)", offset: 0.28, easing: "cubic-bezier(0.55, 0, 0.6, 1)" },
  { transform: "translateY(-101%)" },
];
const ABOVE = 8; // it starts that far above the opening, so that there is something to pull down

/* ---- day or night, whoever changes it ---- */
const isNight = () => document.documentElement.classList.contains("dark");
function watchNight(tell) {
  const eye = new MutationObserver(tell);
  eye.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => eye.disconnect();
}

/** Where everything is, in art pixels from the crate's upper left corner. */
function planOf(crate, sign, hole, list) {
  const [w, h] = [crate.offsetWidth, crate.offsetHeight]; // (offsets, because the page may still be flying in)
  const q = clamp(Math.round(Math.min(w, h * 1.7) / 360), 2, 8); // screen pixels per art pixel
  const rect = (el) => {
    const x = Math.ceil(el.offsetLeft / q) + OUT;
    const y = Math.ceil(el.offsetTop / q) + OUT;
    return {
      x,
      y,
      w: Math.floor((el.offsetLeft + el.offsetWidth) / q) + OUT - x,
      h: Math.floor((el.offsetTop + el.offsetHeight) / q) + OUT - y,
    };
  };
  const W = Math.ceil(w / q) + OUT * 2;
  const H = Math.ceil(h / q) + OUT * 2;
  // the room beside it (on the right, where it may be a little wider than its place); is there enough
  // for something to hang there?
  const room = Math.floor((document.documentElement.clientWidth + w) / 2 / q) - Math.ceil(w / q) - OUT;
  const beside = room >= 32;
  const y = beside ? 30 : rect(hole).y + 16;
  const lamps = [
    [beside ? -17 : 5, y],
    [beside ? W + 17 : W - 5, y],
  ];
  // the rooster: on a narrow screen the headline is above him, 24 px away from the crate's place
  const perch = Math.min(Math.round(W * 0.84), W + room - ROOSTER_WIDTH);
  const head = w < 560 ? Math.floor((crate.offsetTop + 24) / q) - 2 : 99;
  return { q, W, H, room, beside, lamps, perch, head, sign: rect(sign), hole: rect(hole), list: rect(list) };
}

/** Something that moves, with its upper left corner at x/y. */
function Piece({ piece, x, y, q, className = "z-10" }) {
  const canvas = useRef(null);
  useEffect(() => playCanvas(canvas.current, piece.W, piece.H, piece.draw), [piece]);
  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={`${PICTURE} ${className}`}
      style={{ left: (x - OUT) * q, top: (y - OUT) * q, width: piece.W * q, height: piece.H * q }}
    />
  );
}

/** A picture that has been painted once. */
function Still({ paint, q, ...rest }) {
  const canvas = useRef(null);
  useLayoutEffect(() => {
    const picture = paint();
    const el = canvas.current;
    el.width = picture.width;
    el.height = picture.height;
    Object.assign(el.style, { width: `${picture.width * q}px`, height: `${picture.height * q}px` });
    el.getContext("2d").drawImage(picture, 0, 0);
  }, [paint, q]);
  return <canvas ref={canvas} aria-hidden className={PICTURE} {...rest} />;
}

/** The blind in the opening, until the show begins. */
function Blind({ hole, q, night, clock }) {
  const cloth = useRef(null);
  const [gone, setGone] = useState(false);
  const [w, h] = [hole.w + 2, hole.h + ABOVE];
  const paint = useMemo(() => () => paintBlind(w, h, night), [w, h, night]);
  useEffect(() => {
    let wait = 5; // tenths of a second; the title card is still in front of it then
    let move = null;
    const timer = setInterval(() => {
      if (!cloth.current) return; // (the page is hidden for a moment, because the next one is still being loaded)
      if (wait-- > 0 && !clock()) return;
      clearInterval(timer);
      move = cloth.current.animate(PULL, { duration: 620, fill: "forwards" });
      move.onfinish = () => setGone(true);
    }, 100);
    return () => {
      clearInterval(timer);
      move?.cancel();
    };
  }, [clock]);
  if (gone) return null;
  return (
    <div ref={cloth} className="absolute left-0" style={{ top: -ABOVE * q, height: h * q }}>
      <Still paint={paint} q={q} />
    </div>
  );
}

/** What moves around the crate. */
function Life({ plan, night, clock, won, present }) {
  const { q, W, H, room, beside, lamps, perch, head } = plan;
  const lanterns = useMemo(() => [-1, 1].map((dir) => lanternOf(night, beside ? dir : 0, room)), [night, beside, room]);
  const wheel = useMemo(() => beside && treadmillOf(night, clock, room), [night, clock, beside, room]);
  const sound = present ? null : playSound;
  const rooster = useMemo(() => roosterOf(night, clock, won, head, sound), [night, clock, won, head, sound]);
  return (
    <>
      {lanterns.map((piece, i) => (
        <Piece key={i} piece={piece} x={lamps[i][0] - piece.flame[0]} y={lamps[i][1] - piece.flame[1]} q={q} />
      ))}
      {wheel && <Piece piece={wheel} x={W} y={Math.round(H * 0.6)} q={q} />}
      <Piece piece={rooster} x={perch} y={-rooster.H + 1} q={q} className="-z-10" />
    </>
  );
}

/**
 * @param {object} props See the Cabinet in recap/arcade/machine.js.
 * @param {string} props.className How big it is.
 * @param {boolean} props.lanes The names stand on the left, not below.
 * @param {number} props.round The number of the round that is over (0 = unknown).
 * @param {() => number} props.clock How far the game is, 0…1.
 * @param {boolean} props.won Somebody has scored.
 * @param {boolean} props.present On the TV, where nothing is to be heard: the host's screen makes the sounds.
 * @param {React.ReactNode} props.title
 * @param {React.ReactNode} props.names
 * @param {React.ReactNode} props.children The game.
 */
export default function Crate({ className, lanes, round, clock, won, present, title, names, children }) {
  const crate = useRef(null);
  const sign = useRef(null);
  const hole = useRef(null);
  const list = useRef(null);
  const [plan, setPlan] = useState(null);
  const night = useSyncExternalStore(watchNight, isNight);
  const day = round ? seasonAt(round - 1).key : "sunflower";

  useLayoutEffect(() => {
    const parts = [crate, sign, hole, list].map((ref) => ref.current);
    const measure = () => {
      const next = planOf(...parts);
      setPlan((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    const resize = new ResizeObserver(measure);
    for (const el of parts) resize.observe(el);
    measure();
    return () => resize.disconnect();
  }, [lanes]);

  const front = useMemo(() => plan && (() => paintCrate({ ...plan, day, night })), [plan, day, night]);
  const text = (
    <div ref={list} className={`z-10 flex shrink-0 ${lanes ? "pl-1.5 pr-2 sm:px-3" : "flex-col px-1 py-1 sm:px-5"}`}>
      {names}
    </div>
  );
  return (
    <div ref={crate} className={`isolate text-[#3a2212] ${className}`}>
      <div ref={sign} className="z-10 w-full self-center px-4 py-2 sm:w-[64%] sm:px-7 sm:py-1.5">
        {title}
      </div>
      <div className={`flex min-h-0 flex-1 ${lanes ? "gap-2 sm:gap-3" : "flex-col gap-1.5"}`}>
        {lanes && text}
        <div ref={hole} className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          {children}
          {plan && <Blind hole={plan.hole} q={plan.q} night={night} clock={clock} />}
        </div>
        {!lanes && text}
      </div>
      {plan && (
        <>
          <Still paint={front} q={plan.q} style={{ left: -OUT * plan.q, top: -(OUT + RIM) * plan.q }} />
          <Life {...{ plan, night, clock, won, present }} />
        </>
      )}
    </div>
  );
}
