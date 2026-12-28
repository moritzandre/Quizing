/* ====================================================================
   FARM KIT — this edition's version of every piece in ../kit.jsx
   ==================================================================== */

import FxCanvas from "../scene/FxCanvas.jsx";
import { startFarmFx } from "./farmFx.js";

export const Fx = () => <FxCanvas start={startFarmFx} />;
export { default as Confetti } from "./HarvestRain.jsx";
export { default as QuizEmblem } from "./CropEmblem.jsx";
