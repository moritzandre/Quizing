/* ====================================================================
   THE SCENERY, WITH HOLES IN IT
   --------------------------------------------------------------------
   In OBS, the cameras lie under the page. Where one of them is to be seen,
   there has to be nothing at all, so the scenery is cut out there. It fills
   the whole window, whatever its shape; the holes are where the picture has
   them that is laid out in it.
   ==================================================================== */

import { Backdrop } from "../../kit.jsx";

/**
 * @param {object} props
 * @param {{w: number, h: number}} props.window
 * @param {{scale: number, x: number, y: number}} props.place where the picture is in the window (`fitInto`)
 * @param {import("../../../lib/stream/layouts.js").Box[]} props.holes in the picture's pixels
 */
export default function Scenery({ window: { w, h }, place, holes }) {
  const cut = holes.map((hole) => {
    const width = hole.w * place.scale;
    return `M${place.x + hole.x * place.scale} ${place.y + hole.y * place.scale}h${width}v${hole.h * place.scale}h${-width}Z`;
  });
  return (
    <div
      className="qn-app-bg absolute inset-0"
      style={holes.length ? { clipPath: `path(evenodd, "M0 0H${w}V${h}H0Z${cut.join("")}")` } : undefined}
    >
      <Backdrop />
    </div>
  );
}
