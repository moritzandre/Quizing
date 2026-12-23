/* ====================================================================
   BACKDROP — the edition's scenery behind a full-screen surface
   --------------------------------------------------------------------
   Put it first inside every `.qn-app-bg` surface (pages and full-screen
   overlays alike). The classic edition has nothing to add to the gradient;
   the Christmas Edition brings its winter scene.
   ==================================================================== */

import { useEdition } from "./EditionProvider.jsx";
import { XmasBackdrop } from "./xmas/extras.jsx";

export default function Backdrop() {
  const { xmas } = useEdition();
  return xmas ? <XmasBackdrop /> : null;
}
