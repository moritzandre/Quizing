/* What a button says that copies something, and how a show went, the way it is copied. Both are needed in the studio and
   below the podium, where the rest of the studio's texts isn't loaded (CopyButton in components/show/studio/pieces.jsx,
   components/show/useResult.js). */

import { addStrings } from "../strings.js";

export const COPY = {
  en: {
    "show.copy.done": "Copied",
    "show.copy.failed": "Didn't work. Again?",
    "show.copy.failed.how": "Copying didn't work. Press the button once more.",
    "show.copy.result": "Copy the result",
    "show.copy.resultNamed": "Copy it with the top viewers",
    // the text itself
    "show.copy.head": "Quiz night on {day} at twitch.tv/{channel}",
    "show.copy.headAlone": "Quiz night on {day}",
    "show.copy.best": "Top viewers",
  },
  de: {
    "show.copy.done": "Kopiert",
    "show.copy.failed": "Ging nicht. Nochmal?",
    "show.copy.failed.how": "Das Kopieren hat nicht geklappt. Drück nochmal auf den Knopf.",
    "show.copy.result": "Ergebnis kopieren",
    "show.copy.resultNamed": "Mit Top-Zuschauern kopieren",
    "show.copy.head": "Quizabend am {day} auf twitch.tv/{channel}",
    "show.copy.headAlone": "Quizabend am {day}",
    "show.copy.best": "Top-Zuschauer",
  },
};

addStrings(COPY);
