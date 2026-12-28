/**
 * The names of the two pages about privacy and about who runs this app. They stand on the home page and on the phones,
 * so they are apart from everything else that belongs to these pages (legal.js).
 */
import { addStrings } from "../strings.js";

export const legalLinks = {
  en: { "legal.privacy": "Privacy", "legal.imprint": "Imprint" },
  de: { "legal.privacy": "Datenschutz", "legal.imprint": "Impressum" },
};
addStrings(legalLinks);
