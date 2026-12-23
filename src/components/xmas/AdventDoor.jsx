/* ====================================================================
   ADVENT DOOR — a round opens like a door in an Advent calendar
   --------------------------------------------------------------------
   Every round is a numbered door. It drops in, swings open and lets the
   light out, with the round type's icon inside. The motion is CSS
   (`qn-door*` in xmas.css); under reduced motion the door stands open.
   The host's door makes a sound, the TV's only tells its scenery.
   ==================================================================== */

import { useEffect } from "react";
import { emitCue } from "../../lib/cues.js";
import { playSound } from "../../lib/sound.js";
import { TYPES, accentFor } from "../ui.jsx";
import Ornament from "./Ornament.jsx";
import { PLANKS } from "./art.js";

const OPENS_AFTER = 800; // ms, matches the delay of qn-door-leaf

const CANDY = "repeating-linear-gradient(135deg, #fff 0 9px, #dc2626 9px 18px)";
const LIGHT = "radial-gradient(circle at 50% 55%, #fff7d6 0%, #fcd34d 34%, #d97706 72%, #7c2d12 100%)";
const RAYS = "repeating-conic-gradient(rgb(255 255 255 / 0.5) 0 9deg, transparent 9deg 22.5deg)";

/**
 * @param {object} props
 * @param {string} props.type Round type (a TYPES key).
 * @param {number} props.n The door's number (1-based round).
 * @param {boolean} [props.present] Larger and silent, for the TV.
 */
export default function AdventDoor({ type, n, present = false }) {
  const Icon = TYPES[type]?.icon;
  useEffect(() => {
    const id = setTimeout(() => (present ? emitCue("door") : playSound("door")), OPENS_AFTER);
    return () => clearTimeout(id);
  }, [n, present]);

  const size = present ? "h-[34vh] w-[28vh]" : "h-52 w-44";
  return (
    <div key={n} className={`qn-door relative mx-auto ${size}`} style={{ perspective: 900 }}>
      {/* the frame: a candy-cane border with snow on top */}
      <div className="qn-snowcap h-full w-full rounded-lg p-2.5 shadow-xl" style={{ background: CANDY }}>
        <div className="relative h-full w-full">
          {/* what's behind the door */}
          <div className="absolute inset-0 overflow-hidden rounded-sm" style={{ background: "#3b1208" }}>
            <div className="qn-door-light absolute inset-0" style={{ background: LIGHT }}>
              <div className="qn-rays absolute -inset-1/2" style={{ background: RAYS }} />
            </div>
            <div className="absolute inset-0 flex items-center justify-center">
              {Icon && (
                <div
                  className={`qn-door-prize flex aspect-square w-1/2 items-center justify-center rounded-2xl shadow-lg ring-4 ring-white/70 ${accentFor(type).solid}`}
                >
                  <Icon className="h-1/2 w-1/2 text-white" />
                </div>
              )}
            </div>
          </div>
          {/* the door itself, hinged on the left */}
          <div className="qn-door-leaf absolute inset-0">
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-sm border-2 border-green-950/40"
              style={{ background: `${PLANKS}, linear-gradient(#1d7a43, #14532d)` }}
            >
              <span
                className={`font-pixel text-amber-300 [text-shadow:0_3px_0_rgb(0_0_0/0.45)] ${present ? "text-[9vh]" : "text-5xl"}`}
              >
                {n}
              </span>
              <Ornament name="holly" size={present ? 40 : 24} />
              <span className="absolute right-2.5 top-1/2 h-3 w-3 rounded-full bg-amber-300 shadow-[0_2px_0_0_#b45309]" />
            </div>
            <div
              className="absolute inset-0 rounded-sm border-2 border-black/20 [transform:rotateY(180deg)]"
              style={{ background: `${PLANKS}, linear-gradient(#c58a4e, #8a5626)` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
