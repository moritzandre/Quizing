/* ====================================================================
   FARM KIT — this edition's version of every piece in ../kit.jsx
   ==================================================================== */

import FxCanvas from "../scene/FxCanvas.jsx";
import PictureCanvas from "../scene/PictureCanvas.jsx";
import SceneCanvas from "../scene/SceneCanvas.jsx";
import SongCanvas from "../scene/SongCanvas.jsx";
import Bunting from "./Bunting.jsx";
import { BARN_BAND } from "./bandEngine.js";
import { startFarmFx } from "./farmFx.js";
import { attachFarm } from "./farmScene.js";
import { BARN_WALL } from "./frameEngine.js";

/** A farm in its valley, in the season of the round. */
export const Backdrop = () => (
  <SceneCanvas attach={attachFarm}>
    <Bunting />
  </SceneCanvas>
);

/** Seeds that fly to a score, crows that steal, petals in the wind. */
export const Fx = () => <FxCanvas start={startFarmFx} />;

/** A barn on a hay wagon, its doors wide open: in it, five animals play whatever is to be heard. */
export const SongStage = (props) => <SongCanvas stage={BARN_BAND} {...props} />;

/** The picture on the barn wall, with a bean that climbs around it. */
export const PictureStage = (props) => <PictureCanvas look={BARN_WALL} {...props} />;

export { default as LetterTile } from "./LetterTile.jsx";
export { default as RoundGate } from "./RoundPlant.jsx";
export { default as RoundTrail } from "./BedTrail.jsx";
export { default as TimerGauge } from "./PetalClock.jsx";
export { default as BoardTile } from "./PlotTile.jsx";
export { default as BigBuzzer } from "./RadishBuzzer.jsx";
export { default as FirstBadge } from "./Rosette.jsx";
export { default as AvatarGlobe } from "./Meadow.jsx";
export { default as Confetti } from "./HarvestRain.jsx";
export { default as TitleDot } from "./TitleDot.jsx";
export { default as QuizEmblem } from "./CropEmblem.jsx";
