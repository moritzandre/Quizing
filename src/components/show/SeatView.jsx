/* ====================================================================
   A GUEST'S PAGE: the connection behind it
   --------------------------------------------------------------------
   All there is to see is in Seat.jsx, which has no idea how it is
   connected. So it can be tried without a room.
   ==================================================================== */

import LegalLinks from "../LegalLinks.jsx";
import Seat from "./Seat.jsx";
import { useSeat } from "./useSeat.js";

const FOOT = <LegalLinks newTab />;
const Connected = ({ code }) => <Seat room={useSeat(code)} foot={FOOT} />;

/** @param {{code: ?string}} props the key out of the address; null = the link has lost it */
export default function SeatView({ code }) {
  return code ? <Connected key={code} code={code} /> : <Seat room={null} foot={FOOT} />;
}
