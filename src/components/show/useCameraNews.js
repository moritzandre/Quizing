/* What a guest doesn't know about their camera yet. */

import { useState } from "react";
import { useLong } from "./useLong.js";

/** So long (ms) there is to read what is new. */
const NOTE = 8000;

/**
 * Whatever happens to a camera without the guest's doing, for as long as it takes to read it. What they have in front of
 * them in its dialog isn't news, nor that it is on again before anybody has read that it wasn't.
 * @param {{live: boolean, at: string, ended: boolean, open: boolean}} camera what useSeatCamera returns
 * @returns {?("on"|"stuck"|"starting"|"ended")} "starting" = it takes unusually long
 */
export function useCameraNews({ live, at, ended, open }) {
  const is = ended ? "ended" : live ? at : "off";
  const old = useLong(is, NOTE);
  const [known, know] = useState("off");
  const starts = is === "starting";
  if (is !== known && !starts && (is === "off" || open || old)) know(is);
  return open || is === known || (starts && !old) ? null : is;
}
