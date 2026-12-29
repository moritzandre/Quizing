/* ====================================================================
   A GUEST'S PAGE: the connection behind it
   --------------------------------------------------------------------
   All there is to see is in Seat.jsx, which has no idea how it is
   connected. So it can be tried without a room.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import LegalLinks from "../LegalLinks.jsx";
import Swap from "../Swap.jsx";
import Seat from "./Seat.jsx";
import { takeSeat } from "./oneTab.js";
import { useSeat } from "./useSeat.js";

const FOOT = <LegalLinks newTab />;

/** `onTaken(room)` = another tab has our seat now, and this is how things stood until then. */
function Connected({ code, onTaken }) {
  const room = useSeat(code);
  const latest = useRef(room);
  latest.current = room;
  const { id } = room.me;
  useEffect(() => (id ? takeSeat(id, () => onTaken(latest.current)) : undefined), [id, onTaken]);
  return <Seat room={room} foot={FOOT} />;
}

/** @param {{code: ?string}} props the key out of the address; null = the link has lost it */
export default function SeatView({ code }) {
  const [taken, setTaken] = useState(null);
  return (
    // (what comes in here flies in by itself, but it couldn't leave)
    <Swap id={taken ? "taken" : "here"} box="h-[100dvh] overflow-clip" className="animate-none!">
      {code && !taken ? (
        <Connected key={code} code={code} onTaken={setTaken} />
      ) : (
        <Seat room={taken} onHere={taken && (() => setTaken(null))} foot={FOOT} />
      )}
    </Swap>
  );
}
