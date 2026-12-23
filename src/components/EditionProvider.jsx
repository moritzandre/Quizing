/* ====================================================================
   EDITION PROVIDER — which version of the app is on right now
   --------------------------------------------------------------------
   React binding over lib/edition.js. Holds this device's choice
   (quiznight.edition: classic | xmas, classic by default) and, on phones /
   TV / host remote, the edition the HOST broadcasts, which wins while in a
   room.
   Puts the edition's class on <html> (like `dark`): `space` for the
   standard one, `xmas` for Christmas. The variants of the same name and the
   colours in space.css / xmas.css hang off it. Also picks the sound set.
   ==================================================================== */

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { normalizeEdition } from "../lib/edition.js";
import { setSoundEdition } from "../lib/sound.js";

const EDITION_KEY = "quiznight.edition";

function readChoice() {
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

/** Wrap the app so any component can ask which edition is on. */
export function EditionProvider({ children }) {
  const [choice, setChoice] = useState(readChoice);
  const [followed, setFollowed] = useState(null); // the host's edition while in a room, else null
  const edition = followed || choice;

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("xmas", edition === "xmas");
    document.documentElement.classList.toggle("space", edition !== "xmas");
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
 * @param {"classic"|"xmas"|null} edition
 */
export function useFollowEdition(edition) {
  const { follow } = useEdition();
  useEffect(() => {
    follow(edition || null);
  }, [edition, follow]);
  useEffect(() => () => follow(null), [follow]);
}
