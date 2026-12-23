/* ====================================================================
   TITLE DOT — the full stop after "Quiz Night" is a planet
   --------------------------------------------------------------------
   Ringed, and with a moon that keeps going round it: in front from left to
   right, behind on the way back (qn-orbit in space.css).
   ==================================================================== */

import { planetPicture, worldAt } from "./planets.js";

const MOON = planetPicture(
  { kind: "plain", colors: ["#ffffff", "#e8e4fa", "#c9c2ea", "#9d94cf", "#6f66a8"], seed: 7 },
  3,
);

/** Sized by the font around it. */
export default function TitleDot() {
  const { uri, size } = planetPicture(worldAt(0).planet, 9);
  return (
    <span aria-hidden className="relative ml-[0.34em] inline-block h-[0.3em] w-[0.5em]">
      <span className="qn-float absolute left-1/2 top-1/2 block">
        <img
          src={uri}
          alt=""
          draggable={false}
          className="absolute max-w-none -translate-1/2 [image-rendering:pixelated]"
          style={{ width: `${size / 26}em` }}
        />
        <img
          src={MOON.uri}
          alt=""
          draggable={false}
          className="qn-orbit absolute max-w-none [image-rendering:pixelated]"
          style={{ width: "0.17em", left: "-0.085em", top: "-0.085em" }}
        />
      </span>
    </span>
  );
}
