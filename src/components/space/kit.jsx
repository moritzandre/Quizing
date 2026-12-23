/* ====================================================================
   SPACE KIT — the standard edition's version of every piece in ../kit.jsx
   ==================================================================== */

import FxCanvas from "../scene/FxCanvas.jsx";
import SceneCanvas from "../scene/SceneCanvas.jsx";
import PictureCanvas from "../scene/PictureCanvas.jsx";
import SongCanvas from "../scene/SongCanvas.jsx";
import LightRail from "./LightRail.jsx";
import { GOLDEN_RECORD } from "./recordEngine.js";
import { BIG_SCREEN } from "./screenEngine.js";
import { startSpaceFx } from "./spaceFx.js";
import { attachSpace } from "./spaceScene.js";

/** A travelling moon base, under a rail of lamps. */
export const Backdrop = () => (
  <SceneCanvas attach={attachSpace}>
    <LightRail />
  </SceneCanvas>
);

/** Sparks, meteors and red alert. */
export const Fx = () => <FxCanvas start={startSpaceFx} />;

/** The golden record from aboard the Voyager. */
export const SongStage = (props) => <SongCanvas stage={GOLDEN_RECORD} {...props} />;

/** The base's big screen, with somebody sitting on top of it. */
export const PictureStage = (props) => <PictureCanvas look={BIG_SCREEN} {...props} />;

export { default as LetterTile } from "./LetterTile.jsx";
export { default as RoundGate } from "./WarpGate.jsx";
export { default as RoundTrail } from "./RouteMap.jsx";
export { default as TimerGauge } from "./FuelRocket.jsx";
export { default as BigBuzzer } from "./PlanetBuzzer.jsx";
export { default as FirstBadge } from "./MoonLanding.jsx";
export { default as AvatarGlobe } from "./HomePlanet.jsx";
export { default as BoardTile } from "./HoloTile.jsx";
export { default as Confetti } from "./StarRain.jsx";
export { default as TitleDot } from "./TitleDot.jsx";
export { default as QuizEmblem } from "./QuizWorld.jsx";
