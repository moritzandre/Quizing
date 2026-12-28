/* ====================================================================
   HOST REMOTE (phone) — drive the game from a phone (#/host/<code>)
   --------------------------------------------------------------------
   A second device the HOST holds to reveal answers, advance, award
   points, etc. — distinct from the read-only TV presenter. Whoever holds
   this URL controls the game, so it's a host-only QR (same trust model as
   the room). This is its connection; what it looks like is in Remote.jsx.
   ==================================================================== */

import Remote from "./Remote.jsx";
import { usePresenterRoom } from "./useRoom.js";

/**
 * @param {object} props
 * @param {string} props.code Room code from the URL (#/host/<code>).
 */
export default function HostRemoteView({ code }) {
  const room = usePresenterRoom(code, { host: true });
  return <Remote room={room} code={code} />;
}
