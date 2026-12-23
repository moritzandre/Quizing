/* ====================================================================
   SPACE KIT — the standard edition's version of every piece in ../kit.jsx
   ==================================================================== */

import FxCanvas from "../scene/FxCanvas.jsx";
import SceneCanvas from "../scene/SceneCanvas.jsx";
import LightRail from "./LightRail.jsx";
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
