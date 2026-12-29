/* ====================================================================
   THE OBS AROUND THIS PAGE, for components
   ==================================================================== */

import { watchObs } from "../../../lib/stream/obs.js";
import { useStore } from "../../useStore.js";

let obs = null; // one for the whole page
const own = () => (obs ??= watchObs());

/** @returns {ReturnType<ReturnType<typeof watchObs>["get"]>} is this OBS, can anybody see it, is it on air? */
export const useObs = () => useStore(own());

/** Change OBS to another scene, if this page may do that. */
export const showScene = (name) => own().showScene(name);
/** … and what is missing if it doesn't work. */
export const watchScenes = (names, tell) => own().watchScenes(names, tell);
