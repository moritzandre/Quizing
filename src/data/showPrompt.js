/* ====================================================================
   THE PROMPT FOR A QUIZ THAT A CHAT CAN PLAY
   --------------------------------------------------------------------
   What the studio hands a streamer who wants an AI to write their next quiz.
   It asks for less than the app can do: only rounds that viewers can play by
   typing, nothing that belongs to somebody else, and only questions that have
   an answer. The one on the home page (AI_SCHEMA_HELP in templates.js) offers
   everything.

   What is right is asked for as words ("Merkur", "wahr") and not as a number:
   an AI miscounts more often than it misspells, and nobody would notice before
   the show. lib/readQuiz.js understands both.
   ==================================================================== */

/** One round of each kind, with a question that shows what it looks like. All of it is true, and will be next year. */
const example = (t) => ({
  title: t("Titel des Quiz", "Title of the quiz"),
  rounds: [
    {
      type: "choice",
      title: t("Titel der Runde", "Title of the round"),
      timer: 25,
      questions: [
        {
          q: t("Welcher Planet ist der Sonne am nächsten?", "Which planet is closest to the Sun?"),
          options: t(["Venus", "Merkur", "Mars", "Jupiter"], ["Venus", "Mercury", "Mars", "Jupiter"]),
          correct: t("Merkur", "Mercury"),
          points: 10,
          note: t("Ein Jahr dauert dort nur 88 Tage.", "A year there lasts only 88 days."),
        },
      ],
    },
    {
      type: "truefalse",
      title: t("Titel der Runde", "Title of the round"),
      timer: 20,
      questions: [
        {
          q: t("Eine Banane ist für Botaniker eine Beere.", "To a botanist, a banana is a berry."),
          correct: t("wahr", "true"),
          points: 10,
          note: t("Eine Erdbeere ist dafür keine.", "A strawberry isn't one."),
        },
      ],
    },
    {
      type: "higherlower",
      title: t("Titel der Runde", "Title of the round"),
      timer: 20,
      questions: [
        {
          q: t(
            "Hat ein Schachbrett mehr oder weniger als 60 Felder?",
            "Does a chessboard have more or fewer than 60 squares?",
          ),
          correct: t("mehr", "more"),
          points: 10,
          note: t("64, nämlich acht mal acht.", "64, that is eight times eight."),
        },
      ],
    },
    {
      type: "number",
      title: t("Titel der Runde", "Title of the round"),
      timer: 25,
      questions: [
        {
          q: t("Wie viele Tasten hat ein normales Klavier?", "How many keys does a standard piano have?"),
          answer: 88,
          unit: t("Tasten", "keys"),
          points: 10,
          note: t("52 weiße und 36 schwarze.", "52 white ones and 36 black ones."),
        },
      ],
    },
    {
      type: "spectrum",
      title: t("Titel der Runde", "Title of the round"),
      timer: 25,
      questions: [
        {
          q: t(
            "Wie viel Prozent der Erde sind von Wasser bedeckt?",
            "What percentage of the Earth is covered by water?",
          ),
          left: "0 %",
          right: "100 %",
          target: 71,
          band: 7,
          points: 10,
          note: t("Fast alles davon ist Salzwasser.", "Nearly all of it is salt water."),
        },
      ],
    },
    {
      type: "typeit",
      title: t("Titel der Runde", "Title of the round"),
      timer: 40,
      questions: [
        {
          q: t("Wie heißt die Hauptstadt von Australien?", "What is the capital of Australia?"),
          answer: "Canberra",
          accept: ["Canbera", "Camberra", "Kanberra"],
          points: 10,
          note: t("Die Stadt wurde extra dafür gebaut.", "The city was built for that very purpose."),
        },
      ],
    },
  ],
});

/** A line for each round, so that an AI sees at a glance how it hangs together. */
const inLines = ({ title, rounds }) =>
  [
    "{",
    `  "title": ${JSON.stringify(title)},`,
    '  "rounds": [',
    rounds.map((round) => `    ${JSON.stringify(round)}`).join(",\n"),
    "  ]",
    "}",
  ].join("\n");

const TEXTS = {
  de: (topic, json) => `Schreib ein Quiz, das ein Streamer live mit seinem Chat spielt.
Die Zuschauer lesen die Fragen im Stream, viele davon auf dem Handy, und tippen ihre Antworten in den Chat.

${
  topic
    ? `Thema: ${topic}
Geht es dabei um mich, meinen Kanal oder meine Community, dann frag mich zuerst, was du dafür wissen musst. Erfinde nichts.`
    : "Frag mich zuerst, worum es gehen soll."
}

Das Quiz:
- 7 Runden mit je 5 Fragen, alles auf Deutsch. Locker und freundlich, das Publikum wird mit „ihr“ angesprochen.
- Nur diese Typen, keiner öfter als zweimal: choice, truefalse, higherlower, number, spectrum, typeit.
- Alle Runden drehen sich um das Thema. Die erste ist leicht, die letzte ist das Finale: 20 Punkte pro Frage statt 10.
- Keine Bilder, keine Videos, keine Musik, keine Links.

Jede Frage:
- hat genau eine richtige Antwort, die man nachschlagen kann und die auch nächstes Jahr noch stimmt. Keine Meinungen, keine schwammigen Kategorien.
- stimmt wirklich. Viele beliebte „Fakten“ sind falsch: Bist du nicht sicher, nimm eine andere Frage.
- ist kurz, höchstens 110 Zeichen, und macht neugierig. Am besten ist die Antwort eine Überraschung.
- hat in "note" einen Satz, den man nach der Auflösung erzählen kann, höchstens 140 Zeichen.

Die Typen:
- choice: vier kurze Antworten, die mit verschiedenen Wörtern anfangen. "correct" ist der Text der richtigen, genauso geschrieben wie oben. Sie steht nicht immer an derselben Stelle.
- truefalse: eine Behauptung. "correct" ist "wahr" oder "falsch".
- higherlower: eine Frage mit „mehr oder weniger als“ und einer Zahl. "correct" ist "mehr" oder "weniger".
- number: "answer" ist eine Zahl ohne Punkte und ohne Einheit, die Einheit steht in "unit".
- spectrum: nur Fragen, auf die man mit Prozent antwortet. "target" ist eine ganze Zahl von 0 bis 100.
- typeit: Die Antwort ist ein Name oder ein Wort. In "accept" steht, wie man sie sonst noch schreibt: Kurzformen, englische Namen, übliche Tippfehler.

Antworte nur mit JSON, genau in dieser Form. Das Beispiel zeigt von jedem Typ eine Frage, ins Quiz kommen andere.
Anführungszeichen in einem Text schreibst du „so“, nie mit dem Zeichen ".

${json}`,
  en: (topic, json) => `Write a quiz that a streamer plays live with their chat.
The viewers read the questions on the stream, many of them on a phone, and type their answers into the chat.

${
  topic
    ? `Topic: ${topic}
If that is about me, my channel or my community, first ask me what you need to know. Don't make anything up.`
    : "First ask me what it should be about."
}

The quiz:
- 7 rounds of 5 questions each, all in English. Relaxed and friendly.
- Only these types, none of them more than twice: choice, truefalse, higherlower, number, spectrum, typeit.
- All rounds are about the topic. The first one is easy, the last one is the final: 20 points per question instead of 10.
- No pictures, no videos, no music, no links.

Every question:
- has exactly one right answer that can be looked up and will still be right next year. No opinions, no vague categories.
- is really true. Many popular "facts" are wrong: if you aren't sure, take another question.
- is short, 110 characters at most, and makes people curious. Best of all, the answer is a surprise.
- has a sentence in "note" that can be told after the answer, 140 characters at most.

The types:
- choice: four short answers that begin with different words. "correct" is the text of the right one, spelled exactly as above. It isn't always in the same place.
- truefalse: a statement. "correct" is "true" or "false".
- higherlower: a question with "more or fewer than" and a number. "correct" is "more" or "less".
- number: "answer" is a number without commas and without its unit, the unit goes into "unit".
- spectrum: only questions that are answered with a percentage. "target" is a whole number from 0 to 100.
- typeit: the answer is a name or a word. "accept" says how else it may be written: short forms, other names, usual typing mistakes.

Answer with JSON only, exactly in this form. The example shows one question of each type, the quiz gets others.
Quotation marks inside of a text are ‘like this’, never the character ".

${json}`,
};

/**
 * @param {{topic: string, lang: "de"|"en"}} what `topic` = what it should be about, in the streamer's own words. Without
 *   one, the AI is told to ask
 * @returns {string}
 */
export const showPrompt = ({ topic, lang }) =>
  TEXTS[lang](topic.trim(), inLines(example((german, english) => (lang === "de" ? german : english))));
