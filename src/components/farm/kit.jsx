/* ====================================================================
   FARM KIT — this edition's version of every piece in ../kit.jsx
   ==================================================================== */

import PictureCanvas from "../scene/PictureCanvas.jsx";
import { BARN_WALL } from "./frameEngine.js";

/** The picture on the barn wall, with a bean that climbs around it. */
export const PictureStage = (props) => <PictureCanvas look={BARN_WALL} {...props} />;
