/* ====================================================================
   THE HOST ANSWERS AS WELL
   --------------------------------------------------------------------
   With the same thing as everybody else (Pad.jsx), on the page that asks the
   question. What it hears is what the room has been told, and what is
   answered goes the way of any other answer.
   ==================================================================== */

import { HOST_DEVICE } from "../../lib/model.js";
import Pad from "../Pad.jsx";

/**
 * @param {object} props
 * @param {object} props.room what useHostRoom returns
 * @param {{id: string, name: string, color?: string, emoji?: string}} props.me the host's player
 * @param {import("react").ReactNode} [props.children] What is there while nothing is asked.
 */
export default function HostPad({ room: { told, act }, me, children }) {
  const on = {
    buzz: () => act({ type: "buzz" }),
    sendPin: (lat, lng) => act({ type: "pin", lat, lng }),
    sendAnswer: (value) => act({ type: "answer", value }),
  };
  // (a box of its own: the pad fills whatever it lies in, and here that is as high as what is in it)
  return (
    <div>
      <Pad state={told} deviceId={HOST_DEVICE} me={me} on={on} signs={told?.signs} keys id="seen">
        {children}
      </Pad>
    </div>
  );
}
