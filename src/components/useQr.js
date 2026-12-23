import { useEffect, useState } from "react";
import QRCode from "qrcode";

/**
 * A link as a QR code.
 * @param {string} link Nothing = no code.
 * @param {number} width In pixels.
 * @returns {string} The picture as a data URL, "" until it is there.
 */
export function useQr(link, width) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    let alive = true;
    setQr("");
    if (link)
      QRCode.toDataURL(link, { margin: 1, width }).then(
        (url) => alive && setQr(url),
        () => {},
      );
    return () => {
      alive = false;
    };
  }, [link, width]);
  return qr;
}
