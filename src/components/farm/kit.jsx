/* ====================================================================
   FARM KIT — this edition's version of every piece in ../kit.jsx
   ==================================================================== */

import SceneCanvas from "../scene/SceneCanvas.jsx";
import { attachFarm } from "./farmScene.js";

/** A farm in its valley, in the season of the round. */
export const Backdrop = () => <SceneCanvas attach={attachFarm} />;
