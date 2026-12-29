/* ====================================================================
   A PLACE FOR A CAMERA
   --------------------------------------------------------------------
   Behind it is either a camera that lies under the page in OBS (then there
   is nothing here, and the scenery has a hole in the same place), or a guest
   who sends their picture through VDO.Ninja. In front of it are two shutters
   with the avatar on them. They only open when there is something to see: in
   a preview, in a break, or when a guest's camera fails, the place looks as
   if it were meant to be like that. And only when it is theirs: VDO.Ninja
   takes a picture from anybody who knows the id, and everybody in the show
   does. So the guest's own page has to say that it is sending.
   ==================================================================== */

import { useEffect, useReducer, useRef, useState } from "react";
import { NINJA, viewerUrl, watched } from "../../../lib/stream/camera.js";
import { FRAME } from "../../../lib/stream/layouts.js";
import { useEdition } from "../../EditionProvider.jsx";
import { Avatar } from "../../ui.jsx";
import { useLong } from "../useLong.js";
import { shutterOf } from "./shutters.js";
import { useLinger } from "./useLinger.js";

/** So long (ms) after a line has come about there is a picture, even if we don't hear of it. */
const LATE = 3000;
/** So long (ms) a guest's word still counts: a host's page that has been loaded again has to hear it anew. */
const WORD = 1000;

/** A guest's camera. `on` = they say that they are sending, `onSeen` = whether there is anything to see of it. */
function Ninja({ id, on, onSeen }) {
  const frame = useRef(null);
  const [lines, hear] = useReducer(watched, {});
  const theirs = useLinger(on, WORD);
  useEffect(() => {
    const listen = ({ origin, source, data }) => {
      if (origin !== NINJA || source !== frame.current?.contentWindow) return;
      if (data && typeof data === "object") hear(data);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);
  const all = Object.values(lines);
  const late = useLong(all.length > 0, LATE);
  const seen = theirs && all.some(({ picture, covered }) => (picture || late) && !covered);
  useEffect(() => {
    onSeen(seen);
    return () => onSeen(false);
  }, [seen, onSeen]);
  return (
    <iframe
      ref={frame}
      src={viewerUrl(id)}
      title=""
      inert
      tabIndex={-1}
      allow="autoplay"
      referrerPolicy="no-referrer"
      className="absolute inset-0 h-full w-full border-0"
    />
  );
}

/** Both shutters, and who is behind them. */
function Shutters({ who, width, height, shown, i = 0 }) {
  const { edition } = useEdition();
  const half = { backgroundImage: `url("${shutterOf(edition, width, height)}")` };
  const door =
    "qn-air-shutter absolute inset-y-0 w-1/2 bg-[length:100%_100%] bg-no-repeat [image-rendering:pixelated] will-change-[translate]";
  return (
    <>
      <span data-open={shown} className={`${door} left-0`} style={{ ...half, "--aside": "-101%", "--i": i }} />
      <span data-open={shown} className={`${door} left-1/2`} style={{ "--aside": "101%", "--i": i }}>
        <span className="absolute inset-0 -scale-x-100 bg-[length:100%_100%] bg-no-repeat" style={half} />
      </span>
      <span
        className={`absolute inset-x-0 bottom-0 top-[10%] flex items-center justify-center transition duration-300 ${
          shown ? "translate-y-1/2 scale-50 opacity-0 delay-[calc(var(--i)*80ms)] ease-in" : "delay-150 ease-spring"
        }`}
        style={{ "--i": i }}
      >
        <Avatar color={who.color} emoji={who.emoji} name={who.name} size={Math.round(height * 0.52)} />
      </span>
    </>
  );
}

/**
 * @param {object} props
 * @param {object} props.who an entry of `show.cast`
 * @param {number} props.i whose turn it is to open
 * @param {number} props.width of the camera itself; the frame lies around it
 * @param {number} props.height
 * @param {boolean} props.open the scenery has a hole here, or a guest's picture may be seen
 */
export default function Camera({ who, i, width, height, open }) {
  const [seen, setSeen] = useState(false);
  const { cam, camOn } = who;
  return (
    <div className="relative" style={{ width: width + 2 * FRAME, height: height + 2 * FRAME }}>
      <div className="absolute overflow-hidden" style={{ left: FRAME, top: FRAME, width, height }}>
        {/* (behind a phone that is held upright there is room on both sides, and a line that breaks leaves nothing at all
            for a few seconds before we hear of it) */}
        {cam && <Shutters who={who} width={width} height={height} shown={false} />}
        {/* (what stands behind the # of an address doesn't load a frame again, so another id needs another one. And what
            somebody has said about the old one says nothing about the new one) */}
        {cam && <Ninja key={cam} id={cam} on={camOn} onSeen={setSeen} />}
        <Shutters who={who} width={width} height={height} shown={open && (!cam || seen)} i={i} />
      </div>
      <span className="qn-air-frame absolute inset-0" />
    </div>
  );
}
