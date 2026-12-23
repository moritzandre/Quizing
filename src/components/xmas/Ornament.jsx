/* ====================================================================
   ORNAMENT — one Christmas motif as a crisp little picture
   ==================================================================== */

import { pixelUri } from "../pixelArt.js";
import { ORNAMENTS } from "./art.js";

/**
 * @param {object} props
 * @param {keyof typeof ORNAMENTS} props.name
 * @param {number} [props.size] Height in px (the width follows the drawing).
 */
export default function Ornament({ name, size = 20, className = "", style }) {
  const rows = ORNAMENTS[name];
  return (
    <img
      src={pixelUri(rows)}
      alt=""
      draggable={false}
      className={`shrink-0 select-none [image-rendering:pixelated] ${className}`}
      style={{ height: size, width: (size * rows[0].length) / rows.length, ...style }}
    />
  );
}
