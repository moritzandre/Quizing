/* ====================================================================
   A GUEST IN A LITTLE WORLD OF THEIR OWN
   --------------------------------------------------------------------
   The toy of the edition, to play with until there is something to do. And
   whoever has won gets their trophy here, too, not only on the stage.
   ==================================================================== */

import { AvatarGlobe } from "../kit.jsx";
import Shrink from "./Shrink.jsx";

/** So many screen pixels has an art pixel of these toys, if nobody asks for another size. */
const ART = 3;

/**
 * @param {object} props
 * @param {{name: string, color: ?string, emoji: ?string}} props.look
 * @param {boolean} [props.won]
 * @param {boolean} [props.stands] See Shrink.jsx.
 * @param {string} [props.className] It is as large as there is room for: `max-h-…` leaves it less.
 */
export default function SeatGlobe({ look, won = false, stands, className }) {
  return (
    <Shrink steps={ART} stands={stands} className={className}>
      {/* (on the farm, only a trophy comes in a size that somebody has asked for) */}
      <AvatarGlobe {...look} zoom={won ? ART : undefined} />
    </Shrink>
  );
}
