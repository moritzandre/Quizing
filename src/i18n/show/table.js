/* What the players of a show are called (components/show/table.js), and the window of the host's page. */

import { addStrings } from "../strings.js";

export const TABLE = {
  en: {
    "show.host": "Host",
    "show.chat": "Chat",
    "show.chatOf": "{name}'s chat",
    "show.between": "{n} of 100, between “{left}” and “{right}”",
    "show.window": "Quiz Night: the host's own page",
  },
  de: {
    "show.host": "Host",
    "show.chat": "Chat",
    "show.chatOf": "Chat von {name}",
    "show.between": "{n} von 100, zwischen „{left}“ und „{right}“",
    "show.window": "Quiz Night: nur für den Host",
  },
};

addStrings(TABLE);
