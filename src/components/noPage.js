/* ====================================================================
   HOOKS WITHOUT A PAGE (for tests only)
   --------------------------------------------------------------------
   The real React, with nowhere to draw: enough to try out a hook together
   with its effects, in the order in which they happen in a browser.
   ==================================================================== */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

const nothing = () => {};
const listens = { addEventListener: nothing, removeEventListener: nothing };

/** As much of a page as React looks at when nothing is drawn. */
const emptyPage = () => ({
  ...listens,
  ...{ nodeType: 1, nodeName: "DIV", tagName: "DIV" },
  ownerDocument: { ...listens, nodeType: 9, activeElement: null, defaultView: { HTMLIFrameElement: class {} } },
});

/**
 * Use a hook the way a component would.
 * @param {() => any} hook called on every render
 * @returns {Promise<{now: any, act: (change: () => any) => Promise<void>, leave: () => Promise<void>}>} `now` = what it
 *   has returned last, `act` = do something, and wait until everything that follows from it has happened
 */
export async function using(hook) {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.window ??= { ...listens, location: { origin: "http://nowhere", pathname: "/", hash: "" } };
  const root = createRoot(emptyPage());
  const it = {
    now: null,
    act: (change) => act(async () => void (await change())),
    leave: () => act(async () => root.unmount()),
  };
  const Probe = () => {
    it.now = hook();
    return null;
  };
  await act(async () => root.render(createElement(Probe)));
  return it;
}
