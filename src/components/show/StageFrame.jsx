/* ====================================================================
   A FRAME WITH THE STAGE IN IT
   --------------------------------------------------------------------
   What there is to see of a game (question, answers, the reveal, standings,
   recap, podium), in a window of its own size. The page around it brings
   the ground it stands on, since the scenery shows through, and everything
   that is about more than the question: cameras, the chat's line, buttons.

   What happens in the game (lib/cues.js) is noticed in there and announced
   out here, so the page around must not call useLiveCues itself. Its scenery
   and its effects react as if everything were on this page: what comes out
   of the answer finds it where it is on the screen, and flies to wherever
   `data-entity="<id>"` is, out here or in there.

   It has to stay where it is in the DOM: a frame that is moved starts all over
   again, and inside of something with `display: none` it has no size. To hide
   it, use `visibility` or opacity.
   ==================================================================== */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { emitCue } from "../../lib/cues.js";
import { hushSound, ignoreMute, playSound } from "../../lib/sound.js";
import { useEdition } from "../EditionProvider.jsx";
import { Confetti } from "../kit.jsx";
import { useElementWidth } from "../scene/useElementWidth.js";
import { useNight } from "../useNight.js";
import { createFeed, feedFrame, seenOf } from "./stageFeed.js";

/** Relative, so it is found wherever the app lies. With a query, because no page may be put into itself. */
const ADDRESS = "?stage#/stage";

/** What the editions' effects come out of or keep clear of (scene/fxStage.js looks for these classes), and what that is in the
    frame. (`qn-right` = what was right, without any look of its own.) */
const LANDMARKS = [
  ["qn-answer", ".qn-answer, .qn-win, .qn-right"],
  ["qn-gate", ".qn-gate"],
  ["qn-gift", ".qn-gift"],
  ["qn-plant", ".qn-plant"],
  ["qn-crown", ".qn-crown"],
];
const CLOCK = ["qn-beat", ".qn-beat"];

/** At least so wide (px) is the stage of a guest in its own window. Below 640, the TV's layout has only one column for options
    and lists, and on a phone there is no room for one that is so long. */
const LEAST = 648;

/** So long (ms) it may take until there is something to see in there. Then it is loaded once more, and has twice as long. */
const PATIENCE = 10_000;

/** Where something in the frame is on this page, however much that is scaled. */
function placeIn(frame, selector) {
  const it = frame?.contentDocument?.querySelector(selector)?.getBoundingClientRect();
  if (!it) return new DOMRect();
  const box = frame.getBoundingClientRect();
  const k = box.width / (frame.offsetWidth || 1);
  return new DOMRect(box.x + it.x * k, box.y + it.y * k, it.width * k, it.height * k);
}

/** Not to be seen; but whoever asks where it is hears where the thing in the frame is right now. */
function StandIn({ frame, selector, canvas = false, ...look }) {
  const stands = (what) => (it) => {
    if (it) it.getBoundingClientRect = () => placeIn(frame.current, what);
  };
  return (
    <i hidden ref={stands(selector)} {...look}>
      {canvas && <canvas ref={stands(`${selector} canvas`)} />}
    </i>
  );
}

/**
 * @param {object} props
 * @param {object} props.room What usePresenterRoom or useSeat returns.
 * @param {"picture"|"seat"} props.view "picture" is for viewers, who read it on a phone: large, without scores or
 *   clock, in the host's language and theme, and it always moves. "seat" is for somebody who sits in front of it: with
 *   the quiz's title, the clock, the scores and who has the buzzer, in the look of the page around it.
 *   Neither shows anything before the first round.
 * @param {string} props.className Its box on this page, with a size.
 * @param {number} [props.scale] It is drawn so much larger than its own window has it. (The sizes that view "picture"
 *   promises are those on the screen in any case. And a seat gets smaller than that where there is little room.)
 * @param {boolean} [props.loud] Its clips can be heard, and in view "picture" the game's sounds as well. If left out:
 *   in the picture what the host has chosen (`room.show.sound`), in a seat always.
 * @param {boolean|((kind: string, detail: any) => void)} [props.cues] false = it is just there for a look (the studio's
 *   small one): nothing out here hears of it or reacts to it. A function = whoever has put it here announces what
 *   happens in the game (`emitCue` or `playSound`), because they have made some of its sounds already.
 * @param {boolean} [props.covered] The question is there, but nobody sees it yet (useOpening.js).
 * @param {?{there: (qKey: string, open: number) => void, heard: () => void, failed?: (what: string) => void}} [props.on]
 *   Wants to know how far the question has got, see useThere.js.
 */
export default function StageFrame(props) {
  const { room, view, className = "", scale = 1, loud, cues = true, covered = false, on = null } = props;
  const { lang } = useI18n();
  const { edition } = useEdition();
  const dark = useNight();
  const frame = useRef(null);
  const [ready, setReady] = useState(false);
  const [tries, setTries] = useState(0);
  const [rain, setRain] = useState(0);
  const [box, width] = useElementWidth();

  const picture = view === "picture";
  const drawn = picture || !width ? scale : Math.min(scale, width / LEAST);
  const host = picture ? room.show : null; // (whose look counts)
  const heard = loud ?? (picture ? cues && host?.sound === "picture" : true);
  const shown = {
    room: seenOf(room),
    view,
    scale: cues ? drawn : 1, // (a small copy looks like the large one, only smaller)
    loud: heard,
    covered,
    dark: host?.dark ?? dark,
    lang: host?.lang ?? lang,
    edition: (picture && room.edition) || edition,
  };
  const sounds = picture && heard && cues; // those of the game
  const announce = useRef(null);
  announce.current = typeof cues === "function" ? cues : !cues ? null : sounds ? playSound : emitCue;
  const asks = useRef(null);
  asks.current = on;

  const [feed] = useState(() =>
    createFeed(shown, {
      // (a copy, so that nothing of a page that has gone stays behind in this one)
      cue: (kind, detail) => announce.current?.(kind, detail && structuredClone(detail)),
      ready: setReady,
      rain: setRain,
      there: (qKey, open) => asks.current?.there(qKey, open),
      heard: () => asks.current?.heard(),
      failed: (what) => asks.current?.failed?.(what),
    }),
  );
  useLayoutEffect(() => feedFrame(frame.current, feed), [feed, tries]);
  useLayoutEffect(() => feed.set(shown));

  // A page stays without a part of it that hasn't come through, and a picture that goes on to viewers has nobody who loads
  // it again. (While this page is hidden, nothing is painted in there either: that is no reason to.)
  useEffect(() => {
    if (ready) return;
    const id = setInterval(() => document.hidden || setTries(tries + 1), PATIENCE * 2 ** Math.min(tries, 3));
    return () => clearInterval(id);
  }, [ready, tries]);

  useEffect(() => {
    if (sounds) ignoreMute();
  }, [sounds]);
  const flying = sounds && !!room.launching;
  useEffect(() => {
    if (flying) return hushSound; // (the only sound that would go on when it is broken off)
  }, [flying]);

  const { present, live } = room;
  const asked = present?.stage === "question" ? present.q?.q || present.q?.clue || "" : "";
  return (
    <div className={`pointer-events-none ${className}`}>
      <div ref={box} className="relative h-full w-full overflow-hidden">
        {/* (its ground is transparent as soon as it is ready, and also when it is sent off: see ghost.js) */}
        <iframe
          key={tries}
          ref={frame}
          src={ADDRESS}
          inert
          aria-hidden
          tabIndex={-1}
          allow="autoplay; encrypted-media"
          className={`absolute left-0 top-0 origin-top-left border-0 bg-transparent! ${ready ? "transition-opacity duration-500" : "opacity-0"}`}
          style={{
            width: `${100 / drawn}%`,
            height: `${100 / drawn}%`,
            transform: drawn === 1 ? undefined : `scale(${drawn})`,
            colorScheme: "normal", // the same on both sides, or the browser puts a ground behind the page
          }}
        />
      </div>
      {cues &&
        (picture ? LANDMARKS : [...LANDMARKS, CLOCK]).map(([name, selector]) => (
          <StandIn key={name} frame={frame} selector={selector} canvas={name === "qn-plant"} className={name} />
        ))}
      {cues &&
        !picture &&
        live?.standings?.map(({ id }) => (
          <StandIn key={id} frame={frame} selector={`[data-entity="${CSS.escape(id)}"]`} data-entity={id} />
        ))}
      {/* (on a guest's phone, as much as on a TV would hide who has won) */}
      {cues && rain > 0 && <Confetti count={picture ? rain : Math.round(Math.min(rain, window.innerWidth / 10))} />}
      {/* The frame itself says nothing to a screen reader, or the Tab key would lead into it as well. */}
      {!picture && (
        <p aria-live="polite" className="sr-only">
          {!covered && asked}
        </p>
      )}
    </div>
  );
}
