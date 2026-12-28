/* ====================================================================
   USE PICTURE — a picture that is there before it is shown
   --------------------------------------------------------------------
   A frame needs to know the shape of what it goes around, and a canvas a
   picture it can draw at any time. And where people play from home, their
   pages say when they have it (`useSeen`): nobody is to see it earlier.
   ==================================================================== */

import { useEffect, useState } from "react";

/** A picture that has loaded can be painted after so long (ms) at the latest. (A browser may put off the work for that as
    long as nobody looks at the page, and nobody else should have to wait for it.) */
const PAINTABLE = 1000;

/**
 * @param {string} url Image URL or data URL.
 * @returns {{img: HTMLImageElement|null, shape: number, failed: boolean}} `img` once it is
 *   loaded, and its width / height.
 */
export function usePicture(url) {
  const [got, setGot] = useState({});
  useEffect(() => {
    if (!url) return;
    let here = true;
    const img = new Image();
    img.onload = () => here && setGot({ url, img });
    img.onerror = () => here && setGot({ url, failed: true });
    img.src = url;
    return () => {
      here = false;
    };
  }, [url]);
  const { img = null, failed = false } = got.url === url ? got : {};
  return { img, failed, shape: img ? img.naturalWidth / Math.max(1, img.naturalHeight) || 1 : 16 / 9 };
}

/**
 * Says when the pictures of a question can be seen, or that one of them never will.
 * @param {(HTMLImageElement|null)[]} imgs null = still on its way
 * @param {boolean} failed
 * @param {{onThere?: () => void, onFailed?: (what: "picture") => void}} tell
 */
export function useSeen(imgs, failed, { onThere, onFailed }) {
  const there = !failed && imgs.every(Boolean);
  useEffect(() => {
    if (failed) onFailed?.("picture");
    if (!there || !onThere) return;
    let here = true;
    const seen = () => here && onThere();
    const anyway = setTimeout(seen, PAINTABLE);
    // (it has loaded, but before it can be painted it has to be decoded)
    Promise.allSettled(imgs.map((img) => img.decode())).then(seen);
    return () => {
      here = false;
      clearTimeout(anyway);
    };
  }, [there, failed]); // eslint-disable-line react-hooks/exhaustive-deps
}
