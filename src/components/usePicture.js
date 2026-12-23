/* ====================================================================
   USE PICTURE — a picture that is there before it is shown
   --------------------------------------------------------------------
   A frame needs to know the shape of what it goes around, and a canvas a
   picture it can draw at any time.
   ==================================================================== */

import { useEffect, useState } from "react";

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
