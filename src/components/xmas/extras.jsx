/* ====================================================================
   CHRISTMAS EXTRAS — the big pieces, each loaded when first shown
   --------------------------------------------------------------------
   The classic edition never downloads any of this. An extra must never
   take the game down with it: when its chunk can't be loaded (offline, or
   replaced by a new deploy), it simply isn't there.
   ==================================================================== */

import { lazy, Suspense } from "react";

const nothing = () => ({ default: () => null });
const Scenery = lazy(() => import("./XmasBackdrop.jsx").catch(nothing));
const Globe = lazy(() => import("./SnowGlobe.jsx").catch(nothing));
const Fx = lazy(() => import("./XmasFx.jsx").catch(nothing));

/** Winter scene and string lights, behind a `.qn-app-bg` surface. */
export const XmasBackdrop = () => (
  <Suspense fallback={null}>
    <Scenery />
  </Suspense>
);

/** An avatar in a snow globe; see SnowGlobe.jsx for the props. */
export const SnowGlobe = (props) => (
  <Suspense fallback={null}>
    <Globe {...props} />
  </Suspense>
);

/** Snowballs, frost and sparkles in front of everything, set off by the game. */
export const XmasFx = () => (
  <Suspense fallback={null}>
    <Fx />
  </Suspense>
);
