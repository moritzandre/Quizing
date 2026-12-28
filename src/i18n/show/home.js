/* The way from the home page into the studio (components/show/StudioEntry.jsx). The studio's own texts are only loaded
   with the studio. */

import { addStrings } from "../strings.js";

export const HOME = {
  en: {
    "show.home.streamers": "For streamers",
    "show.home.how": "with chat and guests",
    "show.home.open": "Your show is open",
  },
  de: {
    "show.home.streamers": "Für Streamer",
    "show.home.how": "mit Chat und Gästen",
    "show.home.open": "Show ist offen",
  },
};

addStrings(HOME);
