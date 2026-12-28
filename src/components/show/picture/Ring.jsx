/* ====================================================================
   A RING AROUND WHOEVER HAS THE BUZZER
   --------------------------------------------------------------------
   Lies in something with round corners, and has the colour of whom it is
   about (`--who`). What it looks like is in picture.css.
   ==================================================================== */

import { useLeaving } from "./useLeaving.js";

/** @param {{on: boolean}} props */
export default function Ring({ on }) {
  return useLeaving(on ? [{ key: "ring" }] : [], 280).map(({ key, leaving }) => (
    <span key={key} data-leaving={leaving} className="qn-air-ring absolute inset-0 rounded-2xl" />
  ));
}
