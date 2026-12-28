/* ====================================================================
   IMPRINT, in English (imprint.de.js says the same in German)
   --------------------------------------------------------------------
   Built like privacy.en.js: sections of {id, title, body}, see
   components/legal/Prose.jsx.
   ==================================================================== */

import { CONTENTS, PARTS, RIOT_NOTICE } from "./credits.js";

const creditsTable = (list) => ({
  table: {
    head: ["What", "What for", "Licence"],
    rows: list.map(({ name, use, by }) => ({ name, cells: [use.en, by.en ?? by] })),
  },
});

/**
 * @param {object} site
 * @param {{email: string, missing: string[]}} site.operator see data/operator.js
 * @param {boolean} site.database Is there a player database?
 * @param {?string} [site.licences] where the full texts of all licences are, if they are there
 */
export function imprint({ operator, database, licences }) {
  const me = operator.email ? `[${operator.email}](mailto:${operator.email})` : "the address above";
  return [
    {
      id: "who",
      title: "Who runs this page?",
      body: [
        { slot: "operator" },
        ...(operator.missing.length
          ? []
          : [
              "These are the details that section 18(1) of Germany's Interstate Media Treaty (Medienstaatsvertrag) asks for.",
            ]),
        "Quiz Night is a private project: it costs nothing, shows no ads and sells nothing.",
        "What happens to your data is on the page [Privacy](#/privacy).",
      ],
    },
    {
      id: "twitch",
      title: "Does this belong to Twitch?",
      body: [
        "No. The quiz works with Twitch chat, but it isn't made or supported by Twitch, and it isn't affiliated with Twitch in any other way. Twitch is a trademark of Twitch Interactive, Inc.",
        "YouTube, Spotify, the NFL, Riot Games and everybody else a quiz may be about have nothing to do with this page either. Their names and trademarks belong to them.",
      ],
    },
    {
      id: "notice",
      title: "Is something wrong, or does something belong to you?",
      body: [
        `Write to ${me}. If something in a built-in quiz is wrong, or something in it is yours, I change it or take it out.`,
        `Quizzes that other people have built aren't on this page but on their devices. For those, turn to whoever has made them.${
          database
            ? " There is also a [backup](#/privacy/database) of the quizzes of signed-in hosts, which only I can see."
            : ""
        }`,
      ],
    },
    {
      id: "credits",
      title: "What is this made of?",
      body: [
        "Of the work of many people who let others use it for free. Thank you!",
        creditsTable(PARTS),
        ...(licences ? [`The full texts of the licences are in [a file of their own](${licences}).`] : []),
        { h: "Maps, data and lists" },
        creditsTable(CONTENTS),
        `Riot Games wants this to be read here: ${RIOT_NOTICE}`,
        "The drawings, the music and the sounds were made for this quiz. The Christmas carols in it are old tunes that belong to nobody any more.",
      ],
    },
  ];
}
