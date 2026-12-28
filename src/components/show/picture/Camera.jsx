/* ====================================================================
   A PLACE FOR A CAMERA
   --------------------------------------------------------------------
   Behind it is either a camera that lies under the page in OBS (then there
   is nothing here, and the scenery has a hole in the same place), or a guest
   who sends their picture through VDO.Ninja. In front of it are two shutters
   with the avatar on them. They only open when there is something to see: in
   a preview, in a break, or when a guest's camera fails, the place looks as
   if it were meant to be like that.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { FRAME } from "../../../lib/stream/layouts.js";
import { useEdition } from "../../EditionProvider.jsx";
import { Avatar } from "../../ui.jsx";
import { shutterOf } from "./shutters.js";

const NINJA = "https://vdo.ninja";

/**
 * What a guest's camera is asked for: small and without sound (the voices come from their call), and by way of a server
 * in between, or everybody in the show could find out where the others are at home.
 */
const SMALL = "solo&noaudio&cleanoutput&transparent&relay&qos=0&videobitrate=800";

/** A guest's camera. */
function Ninja({ id, onSeen }) {
  const frame = useRef(null);
  useEffect(() => {
    const hear = (e) => {
      if (e.origin !== NINJA || e.source !== frame.current?.contentWindow) return;
      if (e.data?.action === "view-connection") onSeen(e.data.value === true);
    };
    window.addEventListener("message", hear);
    return () => {
      window.removeEventListener("message", hear);
      onSeen(false);
    };
  }, [id, onSeen]);
  return (
    <iframe
      ref={frame}
      src={`${NINJA}/?view=${encodeURIComponent(id)}&${SMALL}`}
      title=""
      inert
      tabIndex={-1}
      allow="autoplay"
      referrerPolicy="no-referrer"
      className="absolute inset-0 h-full w-full border-0"
    />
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
  const { edition } = useEdition();
  const [seen, setSeen] = useState(false);
  const shown = open && (!who.cam || seen);
  const half = { backgroundImage: `url("${shutterOf(edition, width, height)}")` };
  const door =
    "qn-air-shutter absolute inset-y-0 w-1/2 bg-[length:100%_100%] bg-no-repeat [image-rendering:pixelated] will-change-[translate]";
  return (
    <div className="relative" style={{ width: width + 2 * FRAME, height: height + 2 * FRAME }}>
      <div className="absolute overflow-hidden" style={{ left: FRAME, top: FRAME, width, height }}>
        {who.cam && <Ninja id={who.cam} onSeen={setSeen} />}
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
      </div>
      <span className="qn-air-frame absolute inset-0" />
    </div>
  );
}
