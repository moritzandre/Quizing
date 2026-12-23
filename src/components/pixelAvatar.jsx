/* ====================================================================
   PIXEL AVATAR — render an 8-bit character sprite as crisp SVG
   --------------------------------------------------------------------
   Draws one curated pixel character (see pixelSprites.js) in <rect>
   pixels so it looks identical on every device (unlike emoji). Colours
   derive from the avatar tile colour passed in. The avatar identity is
   stored in the existing player `emoji` field (now a sprite KEY), so the
   rest of the app passes it through unchanged.
   ==================================================================== */

import { SPRITES, SPRITE_KEYS, XMAS_SPRITES, FESTIVE, SANTA_HAT, shade, mirrorRow } from "./pixelSprites.js";
import { pixelUri } from "./pixelArt.js";

const DEFAULT_KEY = SPRITE_KEYS[0];

/**
 * The Santa hat an avatar wears in the Christmas Edition. Sits on the upper rim
 * of a round tile of `size` px and overhangs it, so the parent must not clip.
 */
export function SantaHat({ size }) {
  return (
    <img
      src={pixelUri(SANTA_HAT)}
      alt=""
      draggable={false}
      className="pointer-events-none absolute max-w-none select-none"
      style={{
        width: size * 0.92,
        left: size * 0.1,
        top: size * -0.33,
        transform: "rotate(-9deg)",
        imageRendering: "pixelated",
      }}
    />
  );
}

/**
 * Render one pixel-art character as an SVG. Colours are derived from `color`
 * (the avatar tile) so the sprite reads on top of it.
 * @param {object} props
 * @param {string} props.name A key from SPRITE_KEYS or XMAS_SPRITE_KEYS.
 * @param {string} [props.color] The tile colour the sprite sits on.
 * @param {number} [props.size]
 */
export function PixelSprite({ name, color = "#6366f1", size = 24 }) {
  const grid = SPRITES[name] || XMAS_SPRITES[name] || SPRITES[DEFAULT_KEY];
  const rows = grid.map(mirrorRow);
  const w = 11;
  const h = rows.length;
  const fill = { ...FESTIVE, D: shade(color, -0.42), L: shade(color, 0.4) };
  const rects = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const f = fill[row[x]];
      // a hair of overlap (1.02) avoids sub-pixel seams between rects
      if (f) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={f} />);
    }
  });
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{ display: "block" }}
    >
      {rects}
    </svg>
  );
}
