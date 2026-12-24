/* ====================================================================
   CHRISTMAS QUIZ (read-only built-in, listed in the Christmas Edition)
   --------------------------------------------------------------------
   Twelve rounds in twelve presents, each of them another kind of round,
   in German and in English. Quiz content is not translated by the i18n
   catalogs, so both languages live here side by side: `t(german, english)`
   picks one while building, and some questions simply differ (song lines,
   scrambled letters, the last categories).

   Rounds on the phones and rounds with the buzzer take turns, and the big
   points come late. The carols and the drawings are files of our own,
   baked into public/xmas/ by scripts/xmas-assets.mjs: they work offline and
   nothing can be blocked or taken down. Song lines are public domain.
   ==================================================================== */

const FILES = "xmas/";

/** Clip questions get harder to resist: 4 extensions, 20 points down to 4. */
const carol = (id, file, seconds, a, t) => ({
  id,
  url: `${FILES}${file}.wav`,
  q: t("Welches Weihnachtslied ist das?", "Which carol is this?"),
  a,
  points: 20,
  audioOnly: true,
  start: 0,
  end: seconds,
  steps: 4,
  minPoints: 4,
});

const drawing = (id, file, effect, a) => ({
  id,
  url: `${FILES}${file}.png`,
  a,
  points: 30,
  effect,
  steps: 4,
  minPoints: 5,
});

/** The letters of the answer in another order. */
const scrambled = (id, letters, answer, t) => ({
  id,
  q: t("Was steckt in diesen Buchstaben?", "What is hiding in these letters?"),
  letters,
  answer,
  points: 15,
});

/** Four things that have something in common; the last one nearly gives it away. */
const linked = (id, clues, answer) => ({ id, clues, answer, points: 30, minPoints: 9 });

/** A picture or a sound as a clue. */
const picture = (file) => ({ type: "image", url: `${FILES}${file}.png` });
const sound = (file, end) => ({ type: "audio", url: `${FILES}${file}.wav`, start: 0, end });

/** The words of a long list, written in one line. */
const words = (line) => line.split(", ");

/** A list to find, from the top: [name, what is shown with it]. */
const ranking = (rows) => rows.map(([name, value]) => ({ name, aliases: [], value }));

/** Most-streamed Christmas songs on Spotify, 30 November 2026. */
const SONGS = [
  ["All I Want for Christmas Is You", "Mariah Carey"],
  ["Last Christmas", "Wham!"],
  ["Santa Tell Me", "Ariana Grande"],
  ["Snowman", "Sia"],
  ["Jingle Bell Rock", "Bobby Helms"],
  ["Rockin' Around the Christmas Tree", "Brenda Lee"],
  ["It's Beginning to Look a Lot Like Christmas", "Michael Bublé"],
  ["It's the Most Wonderful Time of the Year", "Andy Williams"],
  ["Mistletoe", "Justin Bieber"],
  ["Underneath the Tree", "Kelly Clarkson"],
];

/** Highest-grossing Christmas films worldwide, December 2026: [German title, English title, year, millions of dollars]. */
const FILMS = [
  ["Der Grinch (Zeichentrick)", "The Grinch", 2018, 553],
  ["Kevin – Allein zu Haus", "Home Alone", 1990, 477],
  ["Alvin und die Chipmunks", "Alvin and the Chipmunks", 2007, 365],
  ["Kevin – Allein in New York", "Home Alone 2: Lost in New York", 1992, 359],
  ["Der Grinch (mit Jim Carrey)", "How the Grinch Stole Christmas", 2000, 350],
  ["Der Polarexpress", "The Polar Express", 2004, 336],
  ["Disneys Eine Weihnachtsgeschichte", "A Christmas Carol", 2009, 325],
  ["Batmans Rückkehr", "Batman Returns", 1992, 267],
  ["Tatsächlich… Liebe", "Love Actually", 2003, 245],
  ["Stirb langsam 2", "Die Hard 2", 1990, 240],
];

/**
 * “Merry Christmas” in other languages: [the language in German, in English, how it is said there, how an English
 * reader would spell that if it isn't the same].
 */
const GREETINGS = [
  ["Bulgarisch", "Bulgarian", "Vesela Koleda"],
  ["Dänisch", "Danish", "Glædelig jul"],
  ["Deutsch", "German", "Frohe Weihnachten"],
  ["Englisch", "English", "Merry Christmas"],
  ["Finnisch", "Finnish", "Hyvää joulua"],
  ["Französisch", "French", "Joyeux Noël"],
  ["Griechisch", "Greek", "Kala Christougenna"],
  ["Hawaiianisch", "Hawaiian", "Mele Kalikimaka"],
  ["Irisch", "Irish", "Nollaig Shona"],
  ["Italienisch", "Italian", "Buon Natale"],
  ["Japanisch", "Japanese", "Merī Kurisumasu"],
  ["Kroatisch", "Croatian", "Sretan Božić"],
  ["Latein", "Latin", "Natale hilare"],
  ["Niederländisch", "Dutch", "Vrolijk kerstfeest"],
  ["Norwegisch", "Norwegian", "God jul"],
  ["Polnisch", "Polish", "Wesołych Świąt"],
  ["Portugiesisch", "Portuguese", "Feliz Natal"],
  ["Rumänisch", "Romanian", "Crăciun fericit"],
  ["Russisch", "Russian", "S Roschdestwom", "S Rozhdestvom"],
  ["Schwedisch", "Swedish", "God jul"],
  ["Serbisch", "Serbian", "Srećan Božić"],
  ["Slowakisch", "Slovak", "Veselé Vianoce"],
  ["Spanisch", "Spanish", "Feliz Navidad"],
  ["Tschechisch", "Czech", "Veselé Vánoce"],
  ["Türkisch", "Turkish", "Mutlu Noeller"],
  ["Ukrainisch", "Ukrainian", "S Risdwom", "Z Rizdvom"],
  ["Ungarisch", "Hungarian", "Boldog karácsonyt"],
];

/** @param {"de"|"en"} lang */
function build(lang) {
  const de = lang === "de";
  const t = (german, english) => (de ? german : english);
  const clue = (id, points, text, answer) => ({ id, clue: text, answer, points });

  return {
    id: `xmas-${lang}`,
    sample: true,
    title: t("Weihnachten in zwölf Päckchen", "Christmas in Twelve Presents"),
    rounds: [
      {
        id: "x1",
        type: "choice",
        title: t("Aufwärmen am Glühweinstand", "Warming Up with Mulled Wine"),
        timer: 25,
        questions: [
          {
            id: "x1a",
            q: t(
              "Ohne Zimt kein Zimtstern. Woraus wird er gemacht?",
              "Christmas smells of cinnamon. What is it made from?",
            ),
            options: [
              t("Aus Wurzeln", "Roots"),
              t("Aus Baumrinde", "Tree bark"),
              t("Aus Samenkörnern", "Seeds"),
              t("Aus getrockneten Blüten", "Dried flowers"),
            ],
            correct: 1,
            points: 10,
          },
          {
            id: "x1b",
            q: t(
              "Der Striezelmarkt ist einer der ältesten Weihnachtsmärkte Deutschlands. In welcher Stadt findet er statt?",
              "The Striezelmarkt is one of Germany's oldest Christmas markets. Which city is it in?",
            ),
            options: [t("Nürnberg", "Nuremberg"), t("Köln", "Cologne"), "Dresden", t("München", "Munich")],
            correct: 2,
            points: 10,
          },
          {
            id: "x1c",
            q: t("Was brennt bei einer Feuerzangenbowle?", "What burns on top of a German Feuerzangenbowle punch?"),
            options: [
              t("Eine Orange mit Nelken", "An orange with cloves"),
              t("Der Rotwein selbst", "The red wine itself"),
              t("Eine Zimtstange", "A cinnamon stick"),
              t("Ein Zuckerhut mit Rum", "A sugarloaf soaked in rum"),
            ],
            correct: 3,
            points: 10,
          },
          {
            id: "x1d",
            q: t(
              "Im schwedischen Gävle steht jeden Advent ein riesiger Ziegenbock aus Stroh. Was passiert ihm immer wieder?",
              "Every Advent, the Swedish town of Gävle puts up a giant goat made of straw. What keeps happening to it?",
            ),
            options: [
              t("Elche fressen ihn auf", "Moose eat it"),
              t("Er wird nach Norwegen verschenkt", "It is given away to Norway"),
              t("Er wird angezündet", "It gets set on fire"),
              t("Kinder verkleiden ihn als Rentier", "Children dress it up as a reindeer"),
            ],
            correct: 2,
            points: 10,
          },
          {
            id: "x1e",
            q: t("Was essen in Japan viele Menschen an Weihnachten?", "What do many people in Japan eat at Christmas?"),
            options: [
              t("Frittiertes Hähnchen von KFC", "Fried chicken from KFC"),
              t("Käsefondue", "Cheese fondue"),
              t("Pizza mit Ananas", "Pizza with pineapple"),
              t("Currywurst", "Fish and chips"),
            ],
            correct: 0,
            points: 10,
          },
          {
            id: "x1f",
            q: t(
              "Woher stammt der Weihnachtsstern, die Pflanze mit den roten Blättern?",
              "Where does the poinsettia originally come from?",
            ),
            options: [
              t("Aus Norwegen", "Norway"),
              t("Aus Mexiko", "Mexico"),
              t("Aus Indien", "India"),
              t("Aus Südafrika", "South Africa"),
            ],
            correct: 1,
            points: 10,
          },
        ],
      },
      {
        id: "x2",
        type: "clip",
        title: t("8-Bit-Hitparade", "8-Bit Carols"),
        timer: null,
        questions: [
          carol("x2a", "jingle", 17.7, "Jingle Bells", t),
          carol("x2b", "wish", 15.3, "We Wish You a Merry Christmas", t),
          carol("x2c", "tannenbaum", 21.3, t("O Tannenbaum", "O Christmas Tree (O Tannenbaum)"), t),
          carol("x2d", "deck", 17.7, "Deck the Halls", t),
          ...(de ? [carol("x2e", "kinderlein", 15.8, "Ihr Kinderlein, kommet", t)] : []),
          carol("x2f", "silent", 21.3, t("Stille Nacht, heilige Nacht", "Silent Night"), t),
          carol("x2g", "joy", 19.4, "Joy to the World", t),
        ],
      },
      {
        id: "x3",
        type: "truefalse",
        title: t("Echt oder Weihnachtsmärchen?", "True or Tall Tale?"),
        timer: 20,
        questions: [
          {
            id: "x3a",
            q: t("Coca-Cola hat den Weihnachtsmann im roten Mantel erfunden.", "Coca-Cola invented Santa's red suit."),
            correct: 1,
            points: 10,
            note: t(
              "Rot trug er schon im 19. Jahrhundert. Coca-Cola machte ihn ab 1931 nur weltberühmt.",
              "He already wore red in the 19th century. Coca-Cola only made him world-famous from 1931 on.",
            ),
          },
          {
            id: "x3b",
            q: t("Auch weibliche Rentiere tragen ein Geweih.", "Female reindeer have antlers too."),
            correct: 0,
            points: 10,
            note: t(
              "Die Männchen werfen ihres meist schon vor Weihnachten ab. Den Schlitten ziehen also wohl die Damen.",
              "Males usually shed theirs before Christmas, so it is probably the ladies who pull the sleigh.",
            ),
          },
          {
            id: "x3c",
            q: t(
              "Auf der Weihnachtsinsel liegt an Weihnachten oft Schnee.",
              "Christmas Island often has a white Christmas.",
            ),
            correct: 1,
            points: 10,
            note: t(
              "Sie liegt in den Tropen. Ihr Name kommt von einem Kapitän, der am 25. Dezember 1643 vorbeisegelte.",
              "It lies in the tropics. It owes its name to a captain who sailed past on 25 December 1643.",
            ),
          },
          {
            id: "x3d",
            q: t(
              "„Jingle Bells“ war das erste Lied, das im Weltall auf Instrumenten gespielt wurde.",
              "“Jingle Bells” was the first song played on instruments in space.",
            ),
            correct: 0,
            points: 10,
            note: t(
              "Im Dezember 1965 an Bord von Gemini 6, mit einer Mundharmonika und kleinen Glocken.",
              "In December 1965 aboard Gemini 6, with a harmonica and a handful of small bells.",
            ),
          },
          {
            id: "x3e",
            q: t(
              "In England war Weihnachten einmal jahrelang verboten.",
              "Christmas was once banned in England for years.",
            ),
            correct: 0,
            points: 10,
            note: t(
              "Das Parlament schaffte das Fest 1647 ab. Offiziell zurück war es erst 1660.",
              "Parliament abolished the feast in 1647. It was not officially back until 1660.",
            ),
          },
          {
            id: "x3f",
            q: t(
              "Der große Weihnachtsbaum am Londoner Trafalgar Square kommt jedes Jahr aus Deutschland.",
              "The big Christmas tree in London's Trafalgar Square comes from Germany every year.",
            ),
            correct: 1,
            points: 10,
            note: t(
              "Er kommt aus Norwegen: Oslo schickt ihn seit 1947 als Dank für die Hilfe im Zweiten Weltkrieg.",
              "It comes from Norway: Oslo has sent it since 1947 as thanks for Britain's help in the Second World War.",
            ),
          },
        ],
      },
      {
        id: "x4",
        type: "morph",
        title: t("Was taut denn da auf?", "What Is Thawing Out?"),
        timer: null,
        questions: [
          drawing("x4a", "gingerbread-house", "tiles", t("Ein Lebkuchenhaus", "A gingerbread house")),
          drawing(
            "x4b",
            "fireplace",
            "slices",
            t("Ein Kamin mit Weihnachtssocken", "A fireplace with Christmas stockings"),
          ),
          drawing("x4c", "advent-wreath", "blur", t("Ein Adventskranz", "An Advent wreath")),
          drawing("x4d", "snow-globe", "zoom", t("Eine Schneekugel", "A snow globe")),
          drawing("x4e", "rocking-horse", "pixelate", t("Ein Schaukelpferd", "A rocking horse")),
        ],
      },
      {
        id: "x5",
        type: "typeit",
        title: t("Buchstabensalat mit Würstchen", "Christmas Alphabet Soup"),
        timer: 45,
        questions: de
          ? [
              scrambled("x5a", "TERRINE", "Rentier", t),
              scrambled("x5b", "SOLLTEN", "Stollen", t),
              scrambled("x5c", "BATMAN NEUN", "Tannenbaum", t),
              scrambled("x5d", "BUSCHREGEN", "Bescherung", t),
              scrambled("x5e", "NASCH, MENNE!", "Schneemann", t),
              scrambled("x5f", "WANN NACHTS HEIM?", "Weihnachtsmann", t),
            ]
          : [
              scrambled("x5a", "LISTEN", "Tinsel", t),
              scrambled("x5b", "KING COTS", "Stocking", t),
              scrambled("x5c", "WOLF SNAKE", "Snowflake", t),
              scrambled("x5d", "CYAN DANCE", "Candy cane", t),
              scrambled("x5e", "BARGED REIGN", "Gingerbread", t),
              scrambled("x5f", "RICH FAT HAMSTERS", "Father Christmas", t),
            ],
      },
      {
        id: "x6",
        type: "connect",
        title: t("Der rote Faden im Lametta", "The Thread in the Tinsel"),
        timer: null,
        questions: [
          de
            ? linked(
                "x6a",
                ["Der deutsche Michel", "Ein Gartenzwerg", "Ein Schlumpf", "Der Weihnachtsmann"],
                "Sie tragen eine Zipfelmütze",
              )
            : linked(
                "x6a",
                ["One of Snow White's friends", "A garden gnome", "A Smurf", "Santa Claus"],
                "They wear a floppy, pointed hat",
              ),
          de
            ? linked(
                "x6b",
                ["Eine Wahrsagerin", "Eine Eisdiele", "Eine Bowlingbahn", "Ein Weihnachtsbaum"],
                "Kugeln (aus Glas, aus Eis, zum Rollen, zum Aufhängen)",
              )
            : linked(
                "x6b",
                ["A sheriff", "A very good restaurant", "A pavement in Hollywood", "The top of the Christmas tree"],
                "Stars",
              ),
          linked(
            "x6c",
            [
              t("Ein Taucher", "A boxing match"),
              t("Quasimodo", "Quasimodo"),
              t("Eine Kuh auf der Alm", "Big Ben"),
              sound("jingle", 8.9),
            ],
            t("Glocken", "Bells"),
          ),
          linked(
            "x6d",
            [
              t("Reines Gold", "Pure gold"),
              t("Agent Jack Bauer", "Agent Jack Bauer"),
              t("Ein ganzer Tag", "One whole day"),
              t("Ein Adventskalender", "An Advent calendar"),
            ],
            t(
              "Die Zahl 24 (Karat, die Serie, Stunden, Türchen)",
              "The number 24 (carats, the TV series, hours, doors)",
            ),
          ),
          de
            ? linked(
                "x6e",
                ["Ein Schaukelstuhl", "Ein Hubschrauber", picture("ice-skate"), "Der Schlitten vom Weihnachtsmann"],
                "Kufen",
              )
            : linked(
                "x6e",
                ["A power cut", "A romantic dinner", "A birthday cake", picture("advent-wreath")],
                "Candles",
              ),
        ],
      },
      {
        id: "x7",
        type: "map",
        title: t("Dem Schlitten hinterher", "Follow That Sleigh"),
        timer: null,
        questions: [
          {
            id: "x7a",
            q: t(
              "Hier empfängt der Weihnachtsmann das ganze Jahr Besuch, direkt am Polarkreis. Wo?",
              "Santa receives visitors here all year round, right on the Arctic Circle. Where?",
            ),
            name: t("Rovaniemi, Finnland", "Rovaniemi, Finland"),
            lat: 66.5436,
            lng: 25.8473,
            points: 20,
          },
          {
            id: "x7b",
            q: t(
              "Wo wurde 1818 zum ersten Mal „Stille Nacht“ gesungen?",
              "Where was “Silent Night” first sung, in 1818?",
            ),
            name: t("Oberndorf bei Salzburg, Österreich", "Oberndorf near Salzburg, Austria"),
            lat: 47.9461,
            lng: 12.9364,
            points: 20,
          },
          {
            id: "x7c",
            q: t("Wo liegt die Weihnachtsinsel?", "Where is Christmas Island?"),
            name: t("Weihnachtsinsel (Australien), Indischer Ozean", "Christmas Island (Australia), Indian Ocean"),
            lat: -10.49,
            lng: 105.63,
            points: 20,
          },
          {
            id: "x7d",
            q: t("Und wo liegt Bethlehem?", "And where is Bethlehem?"),
            name: t("Bethlehem, Westjordanland", "Bethlehem, West Bank"),
            lat: 31.7054,
            lng: 35.2024,
            points: 20,
          },
          {
            id: "x7e",
            q: t(
              "Diese Stadt heißt North Pole und hat Straßenlaternen wie Zuckerstangen. Am Nordpol liegt sie nicht. Wo dann?",
              "This town is called North Pole and its street lights look like candy canes. It is not at the pole, though. So where is it?",
            ),
            name: t("North Pole, Alaska (USA)", "North Pole, Alaska, USA"),
            lat: 64.7511,
            lng: -147.3494,
            points: 20,
          },
        ],
      },
      {
        id: "x8",
        type: "jeopardy",
        title: t("Die große Adventswand", "The Big Advent Board"),
        timer: null,
        categories: [
          {
            id: "x8a",
            name: t("Plätzchen & Punsch", "Cookies & Punch"),
            questions: de
              ? [
                  clue(
                    "x8a1",
                    5,
                    "Kleine Halbmonde aus Mandeln oder Nüssen, noch warm in Vanillezucker gewälzt.",
                    "Vanillekipferl",
                  ),
                  clue(
                    "x8a2",
                    10,
                    "Marzipankartoffeln auf dem bunten Teller? Für Marzipan ist diese Hansestadt weltberühmt.",
                    "Lübeck",
                  ),
                  clue("x8a3", 15, "So heißt Glühwein in Schweden, dort gern mit Mandeln und Rosinen.", "Glögg"),
                  clue(
                    "x8a4",
                    20,
                    "Dieses Triebmittel für Lebkuchen wurde früher wirklich aus Geweihen gewonnen.",
                    "Hirschhornsalz",
                  ),
                ]
              : [
                  clue(
                    "x8a1",
                    5,
                    "This sweet runaway shouts “You can't catch me!” until he meets a fox.",
                    "The Gingerbread Man",
                  ),
                  clue("x8a2", 10, "Fruit bread from Dresden, hidden under a thick layer of icing sugar.", "Stollen"),
                  clue("x8a3", 15, "Swedish mulled wine, often served with almonds and raisins.", "Glögg"),
                  clue(
                    "x8a4",
                    20,
                    "Marzipan is a Christmas treat, and this city in northern Germany is world-famous for it.",
                    "Lübeck",
                  ),
                ],
          },
          {
            id: "x8b",
            name: t("Film ab!", "Movie Night"),
            questions: [
              clue(
                "x8b1",
                5,
                t(
                  "Kevin bleibt allein zu Haus. In diese Stadt fliegt seine Familie ohne ihn.",
                  "Kevin is home alone. This is the city his family flies to without him.",
                ),
                "Paris",
              ),
              clue(
                "x8b2",
                10,
                t(
                  "Weihnachtsfeier im Hochhaus und John McClane ohne Schuhe: So heißt dieser Film von 1988.",
                  "A Christmas party in a skyscraper, and John McClane has no shoes: name this 1988 film.",
                ),
                t("Stirb langsam", "Die Hard"),
              ),
              clue(
                "x8b3",
                15,
                t("So heißt der treue Hund des Grinch.", "This is the name of the Grinch's loyal dog."),
                "Max",
              ),
              de
                ? clue(
                    "x8b4",
                    20,
                    "Auf der Treppe dieses sächsischen Schlosses verliert das Aschenbrödel mit den drei Haselnüssen seinen Schuh.",
                    "Schloss Moritzburg",
                  )
                : clue(
                    "x8b4",
                    20,
                    "An angel named Clarence has to help George Bailey to earn his wings in this 1946 film.",
                    "It's a Wonderful Life",
                  ),
            ],
          },
          {
            id: "x8c",
            name: t("Andere Länder", "Around the World"),
            questions: [
              clue(
                "x8c1",
                5,
                t(
                  "In Spanien kommen viele Geschenke erst am 6. Januar. Sie bringen sie.",
                  "In Spain, many presents only arrive on 6 January. They bring them.",
                ),
                t("Die Heiligen Drei Könige", "The Three Kings"),
              ),
              clue(
                "x8c2",
                10,
                t(
                  "In Schweden trägt am 13. Dezember ein Mädchen Kerzen auf dem Kopf. So heißt sie.",
                  "On 13 December a girl in Sweden wears a crown of candles. This is her name.",
                ),
                "Lucia",
              ),
              clue(
                "x8c3",
                15,
                t(
                  "Diese freundliche Hexe füllt italienischen Kindern in der Nacht zum 6. Januar die Strümpfe.",
                  "This kind witch fills Italian children's stockings on the night before 6 January.",
                ),
                "La Befana",
              ),
              clue(
                "x8c4",
                20,
                t(
                  "Das schenkt man sich in Island an Heiligabend am liebsten. Danach wird es sehr still im Haus.",
                  "Icelanders love to give each other these on Christmas Eve. After that, the house goes very quiet.",
                ),
                t(
                  "Bücher („Jólabókaflóð“, die Weihnachtsbücherflut)",
                  "Books (“Jólabókaflóð”, the Christmas book flood)",
                ),
              ),
            ],
          },
          {
            id: "x8d",
            name: t("Sing weiter!", "Finish the Line"),
            questions: de
              ? [
                  clue("x8d1", 5, "„Lasst mich ein, ihr Kinder, ist so kalt der …“", "Winter („Kling, Glöckchen“)"),
                  clue(
                    "x8d2",
                    10,
                    "„Still und starr ruht der See, weihnachtlich glänzet der …“",
                    "Wald („Leise rieselt der Schnee“)",
                  ),
                  clue(
                    "x8d3",
                    15,
                    "„O Tannenbaum, o Tannenbaum, wie … sind deine Blätter!“ Und nein, nicht „grün“.",
                    "treu",
                  ),
                  clue(
                    "x8d4",
                    20,
                    "„Einmal werden wir noch wach, …, dann ist Weihnachtstag!“",
                    "heißa („Morgen, Kinder, wird's was geben“)",
                  ),
                ]
              : [
                  clue("x8d1", 5, "“Deck the halls with boughs of …”", "holly"),
                  clue("x8d2", 10, "“Good King Wenceslas looked out on the feast of …”", "Stephen"),
                  clue("x8d3", 15, "“God rest ye merry, gentlemen, let nothing you …”", "dismay"),
                  clue(
                    "x8d4",
                    20,
                    "“In the bleak midwinter, frosty wind made …”",
                    "moan (from “In the Bleak Midwinter”)",
                  ),
                ],
          },
        ],
      },
      {
        id: "x9",
        type: "number",
        title: t("Haarscharf geschätzt", "Closest Guess Wins"),
        timer: 45,
        questions: [
          {
            id: "x9a",
            q: t(
              "In welchem Jahr kam „Last Christmas“ von Wham! heraus?",
              "In which year did Wham! release “Last Christmas”?",
            ),
            answer: 1984,
            unit: "",
            points: 20,
          },
          {
            id: "x9b",
            q: t(
              "Der Schlitten startet am Nordpol und fliegt geradewegs nach Berlin. Wie viele Kilometer sind das?",
              "The sleigh takes off at the North Pole and flies straight to London. How many kilometres is that?",
            ),
            answer: de ? 4180 : 4290,
            unit: "km",
            points: 20,
          },
          {
            id: "x9c",
            q: t(
              "„The Twelve Days of Christmas“: Jeden Tag kommt alles Bisherige noch einmal und etwas Neues dazu. Wie viele Geschenke sind das am Ende?",
              "“The Twelve Days of Christmas”: every day brings all the earlier gifts again plus something new. How many gifts is that in the end?",
            ),
            answer: 364,
            unit: t("Geschenke", "gifts"),
            points: 20,
          },
          {
            id: "x9d",
            q: t(
              "Der höchste gefällte Weihnachtsbaum der Welt stand 1950 in Seattle. Wie viele Meter war er hoch?",
              "The tallest cut Christmas tree ever stood in Seattle in 1950. How many metres tall was it?",
            ),
            answer: 65,
            unit: "m",
            points: 20,
          },
          {
            id: "x9e",
            q: t(
              "August der Starke ließ 1730 einen Riesenstollen backen. Wie viele Kilogramm wog er?",
              "In 1730, Augustus the Strong of Saxony had a giant stollen baked. How many kilograms did it weigh?",
            ),
            answer: 1800,
            unit: "kg",
            points: 20,
          },
        ],
      },
      {
        id: "x10",
        type: "hints",
        title: t("Wer oder was bin ich?", "Who or What Am I?"),
        timer: null,
        questions: [
          {
            id: "x10a",
            answer: t("Rudolph mit der roten Nase", "Rudolph the Red-Nosed Reindeer"),
            points: 50,
            minPoints: 10,
            hints: de
              ? [
                  "Ich wurde 1939 für ein Werbeheft erfunden, das ein Kaufhaus verschenkte.",
                  "Meine Kollegen haben mich lange ausgelacht.",
                  "Bei Nebel darf ich ganz nach vorne.",
                  "Ich bin die Nummer neun im Team.",
                  "Meine Nase leuchtet.",
                ]
              : [
                  "I was invented in 1939 for a booklet that a department store gave away.",
                  "My colleagues used to laugh at me.",
                  "When it is foggy, I go right to the front.",
                  "I am number nine on the team.",
                  "My nose glows.",
                ],
          },
          {
            id: "x10b",
            answer: t("Der Nussknacker", "The Nutcracker"),
            points: 50,
            minPoints: 10,
            hints: de
              ? [
                  "Ich habe kräftige Zähne und war noch nie beim Zahnarzt.",
                  "Ich trage Uniform und komme oft aus dem Erzgebirge.",
                  "E. T. A. Hoffmann ließ mich gegen den Mäusekönig kämpfen.",
                  "Tschaikowski schrieb die Musik zu meinem Ballett.",
                  "Leg mir eine Walnuss in den Mund und drück den Hebel.",
                ]
              : [
                  "I have strong teeth and have never seen a dentist.",
                  "I wear a uniform and often come from the Ore Mountains in Germany.",
                  "E. T. A. Hoffmann made me fight the Mouse King.",
                  "Tchaikovsky wrote the music for my ballet.",
                  "Put a walnut in my mouth and push the lever.",
                ],
          },
          {
            id: "x10c",
            answer: t("Der Mistelzweig", "Mistletoe"),
            points: 50,
            minPoints: 10,
            hints: de
              ? [
                  "Ich wachse hoch oben in den Bäumen und habe keine Wurzeln in der Erde.",
                  "In der Biologie nennt man mich einen Halbschmarotzer.",
                  "Miraculix schneidet mich mit einer goldenen Sichel.",
                  "Meine Beeren sind weiß, klebrig und nichts zum Naschen.",
                  "Wer sich unter mir trifft, darf sich küssen.",
                ]
              : [
                  "I grow high up in the trees and have no roots in the ground.",
                  "Biologists call me a hemiparasite.",
                  "Getafix, the druid in the Asterix comics, cuts me with a golden sickle.",
                  "My berries are white, sticky and not for eating.",
                  "People who meet under me may kiss.",
                ],
          },
          {
            id: "x10d",
            answer: "Ebenezer Scrooge",
            points: 50,
            minPoints: 10,
            hints: de
              ? [
                  "Ich habe ein Büro in London und zähle dort jedes Stück Kohle.",
                  "Zu Weihnachten fällt mir nur ein Wort ein: „Humbug!“",
                  "Charles Dickens hat mich 1843 erfunden.",
                  "In einer einzigen Nacht besuchen mich drei Geister.",
                  "Auf Englisch hat Dagobert Duck meinen Nachnamen als Vornamen.",
                ]
              : [
                  "I have an office in London, where I count every single lump of coal.",
                  "All I have to say about Christmas is one word: “Humbug!”",
                  "Charles Dickens invented me in 1843.",
                  "Three spirits visit me in a single night.",
                  "A very rich cartoon duck has my last name as his first name.",
                ],
          },
        ],
      },
      {
        id: "x11",
        type: "toplist",
        title: t("Die Weihnachts-Charts", "The Christmas Charts"),
        timer: null,
        questions: [
          {
            id: "x11a",
            q: t(
              "Die zehn meistgestreamten Weihnachtslieder auf Spotify",
              "The ten most-streamed Christmas songs on Spotify",
            ),
            points: 10,
            entries: ranking(SONGS),
          },
          {
            id: "x11b",
            q: t(
              "Die zehn erfolgreichsten Weihnachtsfilme an den Kinokassen der Welt",
              "The ten highest-grossing Christmas films at the world's box office",
            ),
            points: 10,
            entries: ranking(
              FILMS.map(([german, english, year, takings]) => [
                t(german, english),
                `${year} · ${t(`${takings} Mio. $`, `$${takings}m`)}`,
              ]),
            ),
          },
        ],
      },
      {
        id: "x12",
        type: "whoknows",
        title: t("Die große Bescherung", "The Big Unwrapping"),
        timer: 15,
        // Lists that leave nothing to argue about, short enough to find an answer while the clock runs. The last
        // three count double.
        questions: [
          {
            id: "x12a",
            q: t(
              "Zutaten aus dem Lied „In der Weihnachtsbäckerei“",
              "What the singer of “Santa Baby” wants for Christmas",
            ),
            answers: de
              ? [
                  "Mehl",
                  "Milch",
                  "Schokolade",
                  "Honig (manche singen „Zucker“)",
                  "Nüsse",
                  "Sukkade (Zitronat)",
                  "Zimt",
                  "Butter",
                  "Ei",
                ]
              : [
                  "A sable coat",
                  "A convertible",
                  "A yacht",
                  "The deed to a platinum mine",
                  "A duplex",
                  "Cheques",
                  "Decorations from Tiffany's",
                  "A ring",
                ],
            ordered: false,
            points: 5,
          },
          {
            id: "x12b",
            q: t(
              "Womit Kevin „allein zu Haus“ die Einbrecher ärgert",
              "What Kevin has in store for the burglars in “Home Alone”",
            ),
            answers: [
              t("Farbeimer", "Paint cans"),
              t("Bügeleisen", "Falling iron"),
              t("Glühender Türknauf", "Red-hot doorknob"),
              t("Spielzeugautos", "Toy cars"),
              t("Christbaumkugeln", "Christmas baubles"),
              t("Vereiste Stufen", "Icy steps"),
              t("Lötlampe (Flamme)", "Blowtorch"),
              t("Teer auf der Treppe", "Tar on the stairs"),
              t("Nagel auf der Treppe", "Nail on the stairs"),
              t("Folie voller Kleber", "Sticky cling film"),
              t("Ladung Federn", "Shower of feathers"),
              t("Luftgewehr", "BB gun"),
              t("Stolperdraht", "Tripwire"),
              t("Vogelspinne", "Tarantula"),
              t("Gekapptes Seil", "Cut rope"),
              t("Party mit Puppen", "Mannequin party"),
              t("Gangsterfilm, Böller", "Gangster film, firecrackers"),
              t("Licht im Haus", "Lights on"),
            ],
            ordered: false,
            points: 5,
          },
          {
            id: "x12c",
            q: t("Die Rentiere des Weihnachtsmanns", "Santa's reindeer"),
            answers: ["Dasher", "Dancer", "Prancer", "Vixen", "Comet", "Cupid", "Donner", "Blitzen", "Rudolph"],
            ordered: false,
            points: 10,
          },
          de
            ? {
                id: "x12d",
                q: "Figuren in der Weihnachtskrippe",
                answers: words(
                  "Maria, Josef, Jesuskind, Ochse, Esel, Schaf, Hirte, Engel, Caspar, Melchior, Balthasar, Kamel",
                ),
                ordered: false,
                points: 10,
              }
            : {
                id: "x12d",
                q: "The gifts from “The Twelve Days of Christmas”",
                answers: [
                  "A partridge in a pear tree",
                  "Turtle doves",
                  "French hens",
                  "Calling birds",
                  "Gold rings",
                  "Geese a-laying",
                  "Swans a-swimming",
                  "Maids a-milking",
                  "Ladies dancing",
                  "Lords a-leaping",
                  "Pipers piping",
                  "Drummers drumming",
                ],
                ordered: true,
                points: 10,
              },
          {
            id: "x12e",
            q: t("„Frohe Weihnachten“ in anderen Sprachen", "“Merry Christmas” in other languages"),
            // (by language: that is what the host looks for)
            answers: GREETINGS.filter(([, language]) => language !== t("German", "English"))
              .map(([german, english, said, spelt = said]) => t(`${german}: ${said}`, `${english}: ${spelt}`))
              .sort((a, b) => a.localeCompare(b, lang)),
            ordered: false,
            points: 10,
          },
        ],
      },
    ],
  };
}

/** The built-in Christmas quiz in every language. */
export const XMAS_QUIZZES = { de: build("de"), en: build("en") };
