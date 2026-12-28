/* ====================================================================
   A HELPER'S PAGE: the connection behind it (#/host/<link>)
   --------------------------------------------------------------------
   All there is to see is in Helper.jsx, which has no idea how it is
   connected. So it can be tried without a room.
   ==================================================================== */

import { usePresenterRoom } from "../useRoom.js";
import Helper from "./Helper.jsx";

const Connected = ({ code }) => <Helper room={usePresenterRoom(code, { host: true })} />;

/** @param {{code: ?string}} props the key out of the address; null = the link has lost it */
export default function HelperView({ code }) {
  return code ? <Connected key={code} code={code} /> : <Helper room={null} />;
}
