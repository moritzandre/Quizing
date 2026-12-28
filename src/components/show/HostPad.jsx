/* ====================================================================
   THE HOST ANSWERS AS WELL
   --------------------------------------------------------------------
   With the same thing as the guests (ShowPad.jsx), on the page that asks the
   question. What it hears is what the room has been told, and what is
   answered goes the way of any other answer.
   ==================================================================== */

import { HOST_DEVICE } from "../../lib/model.js";
import ShowPad from "./ShowPad.jsx";

/**
 * @param {object} props
 * @param {object} props.room what useHostRoom returns
 * @param {{id: string, name: string, color?: string, emoji?: string}} props.me the host's player
 * @param {boolean} [props.covered] Nobody sees the question yet. The pad has its size already, but it listens to nothing.
 * @param {import("react").ReactNode} [props.children] What is there while nothing is asked.
 */
export default function HostPad({ room: { told, act }, me, covered = false, children }) {
  const on = {
    buzz: () => act({ type: "buzz" }),
    sendPin: (lat, lng) => act({ type: "pin", lat, lng }),
    sendAnswer: (value) => act({ type: "answer", value }),
  };
  // (A box of its own: the pad fills whatever it lies in, and here that is as high as what is in it, unless there is
  // less room. When the question opens it is a new one, which flies in like everything else, and can put the cursor
  // into its field.)
  return (
    <div className="flex min-h-0 flex-col">
      <ShowPad
        key={covered ? "covered" : "open"}
        state={told}
        deviceId={HOST_DEVICE}
        me={me}
        on={on}
        signs={told?.signs}
        keys={!covered}
        id="seen"
      >
        {children}
      </ShowPad>
    </div>
  );
}
