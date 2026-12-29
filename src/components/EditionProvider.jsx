/* ====================================================================
   EDITION PROVIDER — which version of the app is on right now
   --------------------------------------------------------------------
   React binding over lib/edition.js. Holds this device's choice
   (quiznight.edition: classic | xmas | farm, classic by default) and, on
   phones / TV / host remote, the edition the HOST broadcasts, which wins
   while in a room. What an edition wears may have to be fetched first
   (wardrobe.js); until then the one before stays on.
   Puts the edition's class on <html> (like `dark`): `space` for the
   standard one, `xmas` and `farm` for the others. The variants of the same
   name and the colours in the stylesheets of the same name hang off it. Also
   picks the sound set.
   ==================================================================== */

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { EDITIONS, EDITION_CLASS, normalizeEdition } from "../lib/edition.js";
import { setSoundEdition } from "../lib/sound.js";
import { fetchClothes, isReady } from "./wardrobe.js";

const EDITION_KEY = "quiznight.edition";

/** The edition that has been chosen on this device. */
export function chosenEdition() {
  try {
    return normalizeEdition(localStorage.getItem(EDITION_KEY));
  } catch {
    return normalizeEdition(null);
  }
}

export const EditionContext = createContext({
  edition: "classic",
  xmas: false,
  setEdition: () => {},
  follow: () => {},
});

/**
 * The edition that is on while another one is wanted: that one as soon as its clothes are there, until then the one
 * before (at the very beginning the standard one).
 */
export function useWorn(wanted) {
  const [before, setBefore] = useState(() => (isReady(wanted) ? wanted : normalizeEdition(null)));
  const [, haveCome] = useState(0);
  const worn = isReady(wanted) ? wanted : before;
  if (worn !== before) setBefore(worn);
  useEffect(() => {
    if (isReady(wanted)) return;
    let still = true;
    fetchClothes(wanted).then(() => still && haveCome((n) => n + 1));
    return () => {
      still = false;
    };
  }, [wanted]);
  return worn;
}

/** Wrap the app so any component can ask which edition is on. */
export function EditionProvider({ children }) {
  const [choice, setChoice] = useState(chosenEdition);
  const [followed, setFollowed] = useState(null); // the host's edition while in a room, else null
  const edition = useWorn(followed || choice);

  useLayoutEffect(() => {
    for (const e of EDITIONS) document.documentElement.classList.toggle(EDITION_CLASS[e], e === edition);
    setSoundEdition(edition);
  }, [edition]);

  const setEdition = useCallback((next) => {
    const e = normalizeEdition(next);
    setChoice(e);
    try {
      localStorage.setItem(EDITION_KEY, e);
    } catch {
      /* private mode / disabled storage: the choice just won't persist */
    }
  }, []);

  const value = useMemo(
    () => ({ edition, xmas: edition === "xmas", setEdition, follow: setFollowed }),
    [edition, setEdition],
  );
  return <EditionContext.Provider value={value}>{children}</EditionContext.Provider>;
}

/** Access { edition, xmas, setEdition, follow }. */
export function useEdition() {
  return useContext(EditionContext);
}

/**
 * Wear the host's edition while this page is in a room (null = not known yet, so
 * the device's own setting applies). Reverts when the page is left.
 * @param {"classic"|"xmas"|"farm"|null} edition
 */
export function useFollowEdition(edition) {
  const { follow } = useEdition();
  useEffect(() => {
    follow(edition || null);
  }, [edition, follow]);
  useEffect(() => () => follow(null), [follow]);
}
