/* ====================================================================
   IMPRINT, in German (imprint.en.js says the same in English)
   --------------------------------------------------------------------
   Built like privacy.de.js: sections of {id, title, body}, see
   components/legal/Prose.jsx.
   ==================================================================== */

import { CONTENTS, PARTS, RIOT_NOTICE } from "./credits.js";

const creditsTable = (list) => ({
  table: {
    head: ["Was", "Wofür", "Lizenz"],
    rows: list.map(({ name, use, by }) => ({ name, cells: [use.de, by.de ?? by] })),
  },
});

/**
 * @param {object} site
 * @param {{email: string, missing: string[]}} site.operator see data/operator.js
 * @param {boolean} site.database Is there a player database?
 * @param {?string} [site.licences] where the full texts of all licences are, if they are there
 */
export function imprint({ operator, database, licences }) {
  const me = operator.email ? `an [${operator.email}](mailto:${operator.email})` : "an die Adresse oben";
  return [
    {
      id: "who",
      title: "Wer betreibt diese Seite?",
      body: [
        { slot: "operator" },
        ...(operator.missing.length ? [] : ["Das sind die Angaben nach § 18 Abs. 1 des Medienstaatsvertrags."]),
        "Quiz Night ist ein privates Projekt: Es kostet nichts, zeigt keine Werbung und verkauft nichts.",
        "Was mit deinen Daten passiert, steht unter [Datenschutz](#/privacy).",
      ],
    },
    {
      id: "twitch",
      title: "Gehört das zu Twitch?",
      body: [
        "Nein. Das Quiz funktioniert mit dem Twitch-Chat, kommt aber nicht von Twitch, wird von Twitch nicht unterstützt und gehört auch sonst nicht dazu. Twitch ist eine Marke der Twitch Interactive, Inc.",
        "Auch YouTube, Spotify, die NFL, Riot Games und alle anderen, um die es in einem Quiz geht, haben mit dieser Seite nichts zu tun. Ihre Namen und Marken gehören ihnen.",
      ],
    },
    {
      id: "notice",
      title: "Stimmt etwas nicht, oder gehört etwas dir?",
      body: [
        `Schreib ${me}. Ist in einem mitgelieferten Quiz etwas falsch, oder gehört dir etwas darin, ändere ich es oder nehme es heraus.`,
        `Quizze, die andere gebaut haben, stehen nicht auf dieser Seite, sondern auf deren Geräten. Wende dich dafür an die, die sie gemacht haben.${
          database
            ? " Von den Quizzen angemeldeter Hosts gibt es außerdem eine [Sicherung](#/privacy/database), die nur ich sehen kann."
            : ""
        }`,
      ],
    },
    {
      id: "credits",
      title: "Womit ist das gebaut?",
      body: [
        "Mit der Arbeit vieler Leute, die sie anderen kostenlos überlassen. Danke!",
        creditsTable(PARTS),
        ...(licences ? [`Die vollständigen Lizenztexte stehen in [einer eigenen Datei](${licences}).`] : []),
        { h: "Karten, Daten und Listen" },
        creditsTable(CONTENTS),
        `Riot Games möchte, dass hier steht: ${RIOT_NOTICE}`,
        "Die Zeichnungen, die Musik und die Geräusche sind für dieses Quiz gemacht. Die Weihnachtslieder darin sind alte Melodien, die niemandem mehr gehören.",
      ],
    },
  ];
}
