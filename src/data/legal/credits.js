/* ====================================================================
   WHOSE WORK IS IN THIS APP
   --------------------------------------------------------------------
   For the end of the imprint. Each licence was read where it comes from:
   in the package itself, or on the page of whoever gives it. A new
   dependency gets a line here (legal.test.js compares the list with
   package.json, and the licences with the packages).
   ==================================================================== */

/** Where a licence can be read. */
const LICENCES = {
  MIT: "https://opensource.org/license/mit",
  ISC: "https://opensource.org/license/isc",
  "BSD-2-Clause": "https://opensource.org/license/bsd-2-clause",
  "OFL-1.1": "https://openfontlicense.org",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  ODbL: "https://opendatacommons.org/licenses/odbl/",
};
const licence = (name) => `[${name}](${LICENCES[name]})`;

/**
 * What the app is made of.
 * `packages` = what it is called in package.json, `license` = how the packages themselves name their licence.
 */
export const PARTS = [
  {
    packages: ["react", "react-dom"],
    license: "MIT",
    name: "[React](https://react.dev)",
    use: { en: "puts the pages together", de: "setzt die Seiten zusammen" },
    by: `${licence("MIT")}, © Meta Platforms, Inc. and affiliates`,
  },
  {
    packages: ["tailwindcss"],
    license: "MIT",
    name: "[Tailwind CSS](https://tailwindcss.com)",
    use: { en: "says what they look like", de: "bestimmt, wie sie aussehen" },
    by: `${licence("MIT")}, © Tailwind Labs, Inc.`,
  },
  {
    packages: ["lucide-react"],
    license: "ISC",
    name: "[Lucide](https://lucide.dev)",
    use: { en: "the small icons", de: "die kleinen Symbole" },
    by: `${licence("ISC")}, © Lucide Icons and Contributors; Feather: ${licence("MIT")}, © Cole Bemis`,
  },
  {
    packages: ["@fontsource-variable/baloo-2"],
    license: "OFL-1.1",
    name: "[Baloo 2](https://github.com/EkType/Baloo2)",
    use: { en: "the round font", de: "die runde Schrift" },
    by: `${licence("OFL-1.1")}, © The Baloo 2 Project Authors`,
  },
  {
    packages: ["@fontsource/press-start-2p"],
    license: "OFL-1.1",
    name: "[Press Start 2P](https://fontsource.org/fonts/press-start-2p)",
    use: { en: "the pixel font", de: "die Pixelschrift" },
    by: `${licence("OFL-1.1")}, © The Press Start 2P Project Authors`,
  },
  {
    packages: ["mqtt"],
    license: "MIT",
    name: "[MQTT.js](https://github.com/mqttjs/MQTT.js)",
    use: { en: "connects phones, TV and host", de: "verbindet Handys, Fernseher und Host" },
    by: `${licence("MIT")}, © MQTT.js contributors`,
  },
  {
    packages: ["@noble/ciphers", "@noble/curves", "@noble/hashes"],
    license: "MIT",
    name: "[noble](https://paulmillr.com/noble/)",
    use: { en: "encrypts shows", de: "verschlüsselt Shows" },
    by: `${licence("MIT")}, © Paul Miller, Thomas Pornin`,
  },
  {
    packages: ["leaflet"],
    license: "BSD-2-Clause",
    name: "[Leaflet](https://leafletjs.com)",
    use: { en: "shows maps", de: "zeigt Karten" },
    by: `${licence("BSD-2-Clause")}, © Volodymyr Agafonkin, CloudMade`,
  },
  {
    packages: ["qrcode"],
    license: "MIT",
    name: "[node-qrcode](https://github.com/soldair/node-qrcode)",
    use: { en: "draws QR codes", de: "zeichnet QR-Codes" },
    by: `${licence("MIT")}, © Ryan Day`,
  },
  {
    packages: ["cropperjs"],
    license: "MIT",
    name: "[Cropper.js](https://github.com/fengyuanchen/cropperjs)",
    use: { en: "crops pictures", de: "schneidet Bilder zu" },
    by: `${licence("MIT")}, © Chen Fengyuan`,
  },
  {
    packages: ["@supabase/supabase-js"],
    license: "MIT",
    name: "[supabase-js](https://github.com/supabase/supabase-js)",
    use: { en: "talks to the player database", de: "spricht mit der Spielerdatenbank" },
    by: `${licence("MIT")}, © Supabase`,
  },
];

/** What it shows and knows that others have made. */
export const CONTENTS = [
  {
    name: "[OpenStreetMap](https://www.openstreetmap.org/copyright)",
    use: { en: "map data, and the search for places", de: "Kartendaten und die Suche nach Orten" },
    by: {
      en: `${licence("ODbL")}, © OpenStreetMap contributors`,
      de: `${licence("ODbL")}, © OpenStreetMap-Mitwirkende`,
    },
  },
  {
    name: "[Esri](https://www.esri.com)",
    use: { en: "the pictures of maps and satellites", de: "die Karten- und Satellitenbilder" },
    by: {
      en: "Maps: Esri, HERE, Garmin, © OpenStreetMap contributors, and the GIS user community. Satellite: Esri, Vantor, Earthstar Geographics, and the GIS User Community",
      de: "Karten: Esri, HERE, Garmin, © OpenStreetMap-Mitwirkende und die GIS User Community. Satellit: Esri, Vantor, Earthstar Geographics und die GIS User Community",
    },
  },
  {
    name: "[Mapillary](https://www.mapillary.com)",
    use: { en: "street views", de: "Straßenansichten" },
    by: {
      en: `${licence("CC BY-SA 4.0")}, © whoever took the pictures`,
      de: `${licence("CC BY-SA 4.0")}, © wer die Bilder aufgenommen hat`,
    },
  },
  {
    name: "[nflverse](https://github.com/nflverse/nflverse-data)",
    use: { en: "NFL statistics", de: "NFL-Statistiken" },
    by: {
      en: `${licence("CC BY 4.0")}, © nflverse. Changed: selected and added up`,
      de: `${licence("CC BY 4.0")}, © nflverse. Verändert: ausgewählt und zusammengezählt`,
    },
  },
  {
    name: "[List of Dirty, Naughty, Obscene, and Otherwise Bad Words](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words)",
    use: { en: "keeps ugly names out of shows", de: "hält hässliche Namen aus Shows heraus" },
    by: {
      en: `${licence("CC BY 4.0")}, © 2012–2020 Shutterstock, Inc. Changed: joined with the next list and written without accents`,
      de: `${licence("CC BY 4.0")}, © 2012–2020 Shutterstock, Inc. Verändert: mit der nächsten Liste vereint und ohne Akzente geschrieben`,
    },
  },
  {
    name: "[@2toad/profanity](https://github.com/2Toad/Profanity)",
    use: { en: "keeps them out as well", de: "hält sie ebenfalls heraus" },
    by: `${licence("MIT")}, © 2019 2Toad`,
  },
  {
    name: "[Flagpedia](https://flagpedia.net)",
    use: { en: "flags in a built-in quiz", de: "Flaggen in einem mitgelieferten Quiz" },
    by: { en: "free to use", de: "frei zu verwenden" },
  },
  {
    name: "[Riot Games](https://www.riotgames.com/en/legal)",
    use: {
      en: "League of Legends pictures in a built-in quiz",
      de: "Bilder zu League of Legends in einem mitgelieferten Quiz",
    },
    by: { en: "allowed for free fan projects, see below", de: "für kostenlose Fanprojekte erlaubt, siehe unten" },
  },
  {
    name: "[ESPN](https://www.espn.com/nfl/), [NFL](https://www.nfl.com)",
    use: { en: "portraits of NFL players", de: "Porträts von NFL-Spielern" },
    by: {
      en: "only linked, all rights remain with their owners",
      de: "nur verlinkt, alle Rechte bleiben bei den Inhabern",
    },
  },
];

/** What Riot Games wants to be read wherever its pictures are used. Their words, so in no other language. */
export const RIOT_NOTICE =
  'Quiz Night was created under Riot Games\' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.';
