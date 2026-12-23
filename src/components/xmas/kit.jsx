/* ====================================================================
   CHRISTMAS KIT — this edition's version of every piece in ../kit.jsx
   ==================================================================== */

import FxCanvas from "../scene/FxCanvas.jsx";
import SceneCanvas from "../scene/SceneCanvas.jsx";
import PictureCanvas from "../scene/PictureCanvas.jsx";
import SongCanvas from "../scene/SongCanvas.jsx";
import Ornament from "./Ornament.jsx";
import StringLights from "./StringLights.jsx";
import { ORNAMENTS } from "./art.js";
import { MUSIC_BOX } from "./musicBoxEngine.js";
import { WINDOW } from "./windowEngine.js";
import { startWinterFx } from "./winterFx.js";
import { attachWinter } from "./winterScene.js";

/** A village in the snow, under a string of lights. */
export const Backdrop = () => (
  <SceneCanvas attach={attachWinter}>
    <StringLights />
  </SceneCanvas>
);

/** Snowballs, frost and sparkles. */
export const Fx = () => <FxCanvas start={startWinterFx} />;

/** A wind-up music box with skaters on it. */
export const SongStage = (props) => <SongCanvas stage={MUSIC_BOX} {...props} />;

/** A window in the snow, with a garland around it. */
export const PictureStage = (props) => <PictureCanvas look={WINDOW} {...props} />;

/** A ringing bell for the fastest finger. */
export const FirstBadge = () => (
  <div className="qn-ring mx-auto mb-6 w-fit drop-shadow-[0_0_26px_rgb(251_191_36/0.8)]">
    <Ornament name="bell" size={135} />
  </div>
);

const HANGING = ["bauble", "stocking", "star", "cane", "bell", "mitten", "holly", "gift"];
/** An ornament that dangles in the draught. */
export const QuizEmblem = ({ n }) => {
  const name = HANGING[n % HANGING.length];
  return (
    <span className="qn-sway flex h-full items-center justify-center" style={{ animationDelay: `${-0.7 * n}s` }}>
      <Ornament name={name} size={ORNAMENTS[name].length * 5} />
    </span>
  );
};

export { default as LetterTile } from "./LetterTile.jsx";
export { default as RoundGate } from "./RoundGift.jsx";
export { default as RoundTrail } from "./GiftTrail.jsx";
export { default as TimerGauge } from "./Candle.jsx";
export { default as BigBuzzer } from "./BaubleBuzzer.jsx";
export { default as AvatarGlobe } from "./SnowGlobe.jsx";
export { default as BoardTile } from "./AdventTile.jsx";
export { default as Confetti } from "./GiftRain.jsx";
