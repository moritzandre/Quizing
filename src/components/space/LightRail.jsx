/* ====================================================================
   LIGHT RAIL — the lamps along the top of the base, wired to the game
   --------------------------------------------------------------------
   A slim truss with coloured lamps that shine downwards. A spark keeps
   running along it, and the lamps react to cues (lib/cues.js): a buzz makes
   them flash, a right answer sends a wave outwards, a miss trips the fuse,
   fanfares set off a chase. The motion is CSS (scene.css, space.css); this
   file only places the lamps.
   ==================================================================== */

import { pixelUri } from "../pixelArt.js";
import { useElementWidth } from "../scene/useElementWidth.js";
import { lampVars, useLightShow } from "../scene/useLightShow.js";
import { COSMIC } from "./art.js";

const COLORS = ["#4fe3ff", "#b07cff", "#ff6bd0", "#ffc94d"];
const ART = 2; // screen pixels per art pixel

const TRUSS = pixelUri(
  ["MMMMMMMMMMMMMMMM", "mM    mMMm    Mm", " mM  mM  Mm  Mm ", "  mMmM    MmMm  ", "mmmmmmmmmmmmmmmm"],
  COSMIC,
);
const LAMP = pixelUri([" mMMm ", "mMwwMm", "mKKKKm"], COSMIC);

export default function LightRail() {
  const [ref, width] = useElementWidth();
  const mode = useLightShow();
  const gap = width < 640 ? 39 : 62; // px between lamps
  const n = Math.max(1, Math.round(width / gap));

  return (
    <div ref={ref} data-mode={mode} className="absolute inset-x-0 top-0 h-12">
      <span
        className="absolute inset-x-0 top-0 h-2.5 [image-rendering:pixelated]"
        style={{ background: `url("${TRUSS}") 0 0 / ${16 * ART}px ${5 * ART}px repeat-x` }}
      />
      <span className="absolute inset-x-0 top-0 h-2.5 overflow-hidden">
        <span className="qn-runner absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-cyan-200/80 to-transparent" />
      </span>
      {width > 0 &&
        Array.from({ length: n }, (_, i) => {
          const color = COLORS[i % COLORS.length];
          return (
            <span
              key={i}
              className="qn-bulb absolute top-2 h-1.5 w-3"
              style={{ left: ((i + 0.5) * width) / n - 6, ...lampVars(i, n) }}
            >
              <img src={LAMP} alt="" className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
              <span className="qn-lamp absolute inset-x-0 top-1 origin-top">
                <span
                  className="absolute -inset-x-5 top-0 h-14 [clip-path:polygon(43%_0,57%_0,100%_100%,0_100%)]"
                  style={{ background: `linear-gradient(${color}aa, ${color}00 90%)` }}
                />
                <span
                  className="absolute inset-x-0.5 top-0 h-1 shadow-[0_0_8px_2px_var(--glow)]"
                  style={{ background: "#fff", "--glow": color }}
                />
              </span>
            </span>
          );
        })}
    </div>
  );
}
