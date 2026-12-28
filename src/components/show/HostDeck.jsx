/* ====================================================================
   WHAT A HOST PRESSES at a question of a show
   --------------------------------------------------------------------
   A row at the foot of the page, at every question in the same place: a
   host who plays along needs all the room above it for the answer, and
   nobody who is live wants to look for the way on. On its left stands who
   has answered already, on its right what the chats still have.
   ==================================================================== */

import Glide from "../Glide.jsx";

/**
 * @param {object} props
 * @param {import("react").ReactNode} [props.left]
 * @param {import("react").ReactNode} [props.right]
 * @param {import("react").ReactNode} props.children the buttons
 */
export default function HostDeck({ left, right, children }) {
  const both = !!(left || right); // (as wide as each other, so that the buttons stay in the middle)
  return (
    <div className="z-10 mx-auto flex w-full max-w-6xl shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 pb-3 pt-2 short:pb-2 short:pt-1">
      {both && <div className="flex min-w-0 flex-1 basis-28 flex-wrap items-center gap-1.5">{left}</div>}
      <Glide key="buttons" className="flex flex-wrap items-center justify-center gap-3">
        {children}
      </Glide>
      {both && <div className="flex flex-1 basis-28 justify-end">{right}</div>}
    </div>
  );
}
