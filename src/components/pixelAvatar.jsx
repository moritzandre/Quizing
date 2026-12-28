/* ====================================================================
   PIXEL AVATAR — render an 8-bit character sprite as crisp SVG
   --------------------------------------------------------------------
   Draws one curated pixel character (see pixelSprites.js) in <rect>
   pixels so it looks identical on every device (unlike emoji). Colours
   derive from the avatar tile colour passed in. The avatar identity is
   stored in the existing player `emoji` field (now a sprite KEY), so the
   rest of the app passes it through unchanged.
   ==================================================================== */

import { ALL_DRAWINGS, EYES, HATS, PAINTS, SPRITES, SPRITE_KEYS, shade, mirrorRow } from "./pixelSprites.js";
import { pixelUri } from "./pixelArt.js";

const DEFAULT_KEY = SPRITE_KEYS[0];

/** Where an edition's hat sits on a head. */
const PLACE = {
  xmas: "-top-[33%] left-[10%] w-[92%] -rotate-9",
  farm: "-top-[27%] left-[-3%] w-[106%] -rotate-7",
};

/**
 * What an avatar wears on its head in an edition: a Santa hat, a straw hat. Sits on the upper
 * rim of its parent, a square with a round tile in it, and overhangs it: nothing may clip.
 * @param {{edition: string}} props One that has hats (HATS in pixelSprites.js).
 */
export function Hat({ edition }) {
  return (
    <img
      src={pixelUri(HATS[edition], PAINTS)}
      alt=""
      draggable={false}
      className={`pointer-events-none absolute max-w-none select-none [image-rendering:pixelated] ${PLACE[edition]}`}
    />
  );
}

/**
 * Render one pixel-art character as an SVG. Colours are derived from `color`
 * (the avatar tile) so the sprite reads on top of it. It blinks now and then.
 * @param {object} props
 * @param {string} props.name A key of ALL_DRAWINGS.
 * @param {string} [props.color] The tile colour the sprite sits on.
 * @param {number|string} [props.size] Pixels or a CSS length.
 */
export function PixelSprite({ name, color = "#6366f1", size = 24 }) {
  const grid = ALL_DRAWINGS[name] || SPRITES[DEFAULT_KEY];
  const rows = grid.map(mirrorRow);
  const w = 11;
  const h = rows.length;
  const fill = { ...PAINTS, D: shade(color, -0.42), L: shade(color, 0.4) };
  const rects = [];
  const eyes = [];
  // a hair of overlap (1.02) avoids sub-pixel seams between rects
  const dot = (x, y, f) => <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={f} />;
  rows.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const eye = row[x] === "K" && EYES[name]?.rows.includes(y);
      const f = fill[eye ? EYES[name].lid : row[x]];
      if (f) rects.push(dot(x, y, f));
      if (eye) eyes.push(dot(x, y, fill.K));
    }
  });
  // not all of them at the same moment
  const blink = ((parseInt(color.slice(1), 16) + name.length * 7) % 53) / 10 || 0;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{ display: "block", width: size, height: size }}
    >
      {rects}
      <g className="qn-eyes" style={{ animationDelay: `${-blink}s` }}>
        {eyes}
      </g>
    </svg>
  );
}
