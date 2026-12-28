import { Hash, Keyboard, ListChecks, MapPin, Mic, SlidersHorizontal, Zap } from "lucide-react";

/** What somebody answers with (`handsOf` in seatSteps.js), as a picture. */
export const HAND_ICONS = {
  buzz: Zap,
  choice: ListChecks,
  number: Hash,
  text: Keyboard,
  slider: SlidersHorizontal,
  map: MapPin,
  talk: Mic,
};
