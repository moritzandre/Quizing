/* ====================================================================
   SOMETHING THAT LIVES OUTSIDE OF REACT
   --------------------------------------------------------------------
   The chats of a show go on while pages come and go (lib/stream/chats.js).
   This is how a component looks at such a thing: it gets how it is now,
   and is drawn again when that has changed.
   ==================================================================== */

import { useSyncExternalStore } from "react";

const silent = () => () => {};
const nothing = () => null;

/**
 * How something stands right now.
 * @param {?{get: () => object, subscribe: (changed: () => void) => () => void}} store `get` gives the same object
 *   until something has changed.
 * @returns {?object} null = there is no such thing
 */
export const useStore = (store) => useSyncExternalStore(store?.subscribe ?? silent, store?.get ?? nothing);
