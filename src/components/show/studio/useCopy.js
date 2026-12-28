/* ====================================================================
   COPYING, and saying whether it has worked
   ==================================================================== */

import { useCallback, useEffect, useState } from "react";

/** How long (ms) a button says that it has copied something. */
const SAY = 2200;

/** Copy a text, also over plain http (a LAN address), where there is no `navigator.clipboard`. */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* the old way, then */
  }
  const box = document.createElement("textarea");
  box.value = text;
  box.style.cssText = "position:fixed;top:-1000px";
  document.body.append(box);
  box.focus();
  box.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    box.remove();
  }
}

/** @returns {[null|"copied"|"failed", (text: string) => Promise<void>]} how it went, for a moment */
export function useCopy() {
  const [went, setWent] = useState(null);
  useEffect(() => {
    if (!went) return;
    const id = setTimeout(() => setWent(null), SAY);
    return () => clearTimeout(id);
  }, [went]);
  const copy = useCallback(async (text) => setWent((await copyText(text)) ? "copied" : "failed"), []);
  return [went, copy];
}
