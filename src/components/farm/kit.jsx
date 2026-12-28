/* ====================================================================
   FARM KIT — this edition's version of every piece in ../kit.jsx
   ==================================================================== */

import SongCanvas from "../scene/SongCanvas.jsx";
import { BARN_BAND } from "./bandEngine.js";

/** A barn on a hay wagon, and in it a band of animals. */
export const SongStage = (props) => <SongCanvas stage={BARN_BAND} {...props} />;
