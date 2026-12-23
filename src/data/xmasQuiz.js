/* ====================================================================
   CHRISTMAS QUIZ (read-only built-in, listed in the Christmas Edition)
   --------------------------------------------------------------------
   Ten rounds behind ten Advent doors, in German and in English. Quiz
   content is not translated by the i18n catalogs, so both languages live
   here side by side: `t(german, english)` picks one while building, and a
   few questions simply differ (films, song lines, the last category).

   The carols and the drawings are files of our own, baked into
   public/xmas/ by scripts/xmas-assets.mjs: they work offline and nothing
   can be blocked or taken down. Song lines are public domain.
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

/** @param {"de"|"en"} lang */
function build(lang) {
  const de = lang === "de";
  const t = (german, english) => (de ? german : english);
  const clue = (id, points, text, answer) => ({ id, clue: text, answer, points });

  return {
    id: `xmas-${lang}`,
    sample: true,
    title: t("Weihnachten in zehn Türchen", "Christmas in Ten Doors"),
    rounds: [
      {
        id: "x1",
        type: "choice",
        title: t("Aufwärmen am Glühweinstand", "Warming Up with Mulled Wine"),
        timer: 25,
        questions: [
          {
            id: "x1a",
            q: t("Woraus wird Zimt gemacht?", "What is cinnamon made from?"),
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
              "In welcher Stadt findet der Striezelmarkt statt?",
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
            q: t("Wie viele Arme hat ein Schneekristall?", "How many arms does a snow crystal have?"),
            options: ["4", "5", "6", "8"],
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
        type: "crowdsays",
        title: t("Der Familienrat tagt", "The Family Council"),
        timer: 25,
        questions: [
          {
            id: "x4a",
            q: t("Was gehört an Heiligabend auf den Tisch?", "What belongs on the Christmas table?"),
            options: [
              t("Kartoffelsalat mit Würstchen", "Turkey"),
              t("Gans oder Ente", "Goose or duck"),
              t("Raclette oder Fondue", "Raclette or fondue"),
              t("Etwas ganz ohne Fleisch", "Something without any meat"),
            ],
            points: 10,
            mode: "majority",
          },
          {
            id: "x4b",
            q: t("Ab wann darf „Last Christmas“ laufen?", "When may “Last Christmas” be played?"),
            options: [
              t("Ab Oktober", "From October"),
              t("Ab dem 1. Advent", "From the first of December"),
              t("Nur an Weihnachten", "Only at Christmas"),
              t("Nie wieder", "Never again"),
            ],
            points: 10,
            mode: "majority",
          },
          {
            id: "x4c",
            q: t("Wann werden die Geschenke ausgepackt?", "When do you unwrap the presents?"),
            options: [
              t("Vor dem Essen", "Before dinner"),
              t("Nach dem Essen", "After dinner"),
              t("Erst am nächsten Morgen", "On Christmas morning"),
              t("Heimlich schon vorher", "Secretly, days before"),
            ],
            points: 10,
            mode: "majority",
          },
          {
            id: "x4d",
            q: t("Was passiert nach dem Festessen zuerst?", "What happens first after the big dinner?"),
            options: [
              t("Jemand schläft ein", "Someone falls asleep"),
              t("Jemand holt den Nachtisch", "Someone fetches dessert"),
              t("Jemand will etwas spielen", "Someone wants to play a game"),
              t("Jemand fängt mit dem Abwasch an", "Someone starts on the dishes"),
            ],
            points: 10,
            mode: "majority",
          },
          {
            id: "x4e",
            q: t(
              "Gedanken lesen: Welches Türchen nimmt sonst kaum jemand?",
              "Mind reading: which door will hardly anyone else pick?",
            ),
            options: ["6", "13", "17", "24"],
            points: 10,
            mode: "minority",
          },
        ],
      },
      {
        id: "x5",
        type: "jeopardy",
        title: t("Die große Adventswand", "The Big Advent Board"),
        timer: null,
        categories: [
          {
            id: "x5a",
            name: t("Plätzchen & Punsch", "Cookies & Punch"),
            questions: de
              ? [
                  clue(
                    "x5a1",
                    10,
                    "Kleine Halbmonde aus Mandeln oder Nüssen, noch warm in Vanillezucker gewälzt.",
                    "Vanillekipferl",
                  ),
                  clue("x5a2", 20, "Diese Hansestadt ist weltberühmt für ihr Marzipan.", "Lübeck"),
                  clue("x5a3", 30, "So heißt Glühwein in Schweden, dort gern mit Mandeln und Rosinen.", "Glögg"),
                  clue(
                    "x5a4",
                    40,
                    "Dieses Triebmittel für Lebkuchen wurde früher wirklich aus Geweihen gewonnen.",
                    "Hirschhornsalz",
                  ),
                ]
              : [
                  clue(
                    "x5a1",
                    10,
                    "This sweet runaway shouts “You can't catch me!” until he meets a fox.",
                    "The Gingerbread Man",
                  ),
                  clue("x5a2", 20, "Fruit bread from Dresden, hidden under a thick layer of icing sugar.", "Stollen"),
                  clue("x5a3", 30, "Swedish mulled wine, often served with almonds and raisins.", "Glögg"),
                  clue("x5a4", 40, "This city in northern Germany is world-famous for its marzipan.", "Lübeck"),
                ],
          },
          {
            id: "x5b",
            name: t("Film ab!", "Movie Night"),
            questions: [
              clue(
                "x5b1",
                10,
                t(
                  "Kevin bleibt allein zu Haus. In diese Stadt fliegt seine Familie ohne ihn.",
                  "Kevin is home alone. This is the city his family flies to without him.",
                ),
                "Paris",
              ),
              clue(
                "x5b2",
                20,
                t(
                  "Weihnachtsfeier im Hochhaus und John McClane ohne Schuhe: So heißt dieser Film von 1988.",
                  "A Christmas party in a skyscraper, and John McClane has no shoes: name this 1988 film.",
                ),
                t("Stirb langsam", "Die Hard"),
              ),
              clue(
                "x5b3",
                30,
                t("So heißt der treue Hund des Grinch.", "This is the name of the Grinch's loyal dog."),
                "Max",
              ),
              de
                ? clue(
                    "x5b4",
                    40,
                    "Auf der Treppe dieses sächsischen Schlosses verliert das Aschenbrödel mit den drei Haselnüssen seinen Schuh.",
                    "Schloss Moritzburg",
                  )
                : clue(
                    "x5b4",
                    40,
                    "An angel named Clarence has to help George Bailey to earn his wings in this 1946 film.",
                    "It's a Wonderful Life",
                  ),
            ],
          },
          {
            id: "x5c",
            name: t("Andere Länder", "Around the World"),
            questions: [
              clue(
                "x5c1",
                10,
                t(
                  "In Spanien kommen viele Geschenke erst am 6. Januar. Sie bringen sie.",
                  "In Spain, many presents only arrive on 6 January. They bring them.",
                ),
                t("Die Heiligen Drei Könige", "The Three Kings"),
              ),
              clue(
                "x5c2",
                20,
                t(
                  "In Schweden trägt am 13. Dezember ein Mädchen Kerzen auf dem Kopf. So heißt sie.",
                  "On 13 December a girl in Sweden wears a crown of candles. This is her name.",
                ),
                "Lucia",
              ),
              clue(
                "x5c3",
                30,
                t(
                  "Diese freundliche Hexe füllt italienischen Kindern in der Nacht zum 6. Januar die Strümpfe.",
                  "This kind witch fills Italian children's stockings on the night before 6 January.",
                ),
                "La Befana",
              ),
              clue(
                "x5c4",
                40,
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
            id: "x5d",
            name: t("Sing weiter!", "Finish the Line"),
            questions: de
              ? [
                  clue("x5d1", 10, "„Lasst mich ein, ihr Kinder, ist so kalt der …“", "Winter („Kling, Glöckchen“)"),
                  clue(
                    "x5d2",
                    20,
                    "„Still und starr ruht der See, weihnachtlich glänzet der …“",
                    "Wald („Leise rieselt der Schnee“)",
                  ),
                  clue(
                    "x5d3",
                    30,
                    "„O Tannenbaum, o Tannenbaum, wie … sind deine Blätter!“ Und nein, nicht „grün“.",
                    "treu",
                  ),
                  clue(
                    "x5d4",
                    40,
                    "„Einmal werden wir noch wach, …, dann ist Weihnachtstag!“",
                    "heißa („Morgen, Kinder, wird's was geben“)",
                  ),
                ]
              : [
                  clue("x5d1", 10, "“Deck the halls with boughs of …”", "holly"),
                  clue("x5d2", 20, "“Good King Wenceslas looked out on the feast of …”", "Stephen"),
                  clue("x5d3", 30, "“God rest ye merry, gentlemen, let nothing you …”", "dismay"),
                  clue(
                    "x5d4",
                    40,
                    "“In the bleak midwinter, frosty wind made …”",
                    "moan (from “In the Bleak Midwinter”)",
                  ),
                ],
          },
        ],
      },
      {
        id: "x6",
        type: "morph",
        title: t("Was taut denn da auf?", "What Is Thawing Out?"),
        timer: null,
        questions: [
          drawing("x6a", "gingerbread-house", "tiles", t("Ein Lebkuchenhaus", "A gingerbread house")),
          drawing("x6b", "ice-skate", "slices", t("Ein Schlittschuh", "An ice skate")),
          drawing("x6c", "advent-wreath", "blur", t("Ein Adventskranz", "An Advent wreath")),
          drawing("x6d", "snow-globe", "zoom", t("Eine Schneekugel", "A snow globe")),
          drawing("x6e", "rocking-horse", "pixelate", t("Ein Schaukelpferd", "A rocking horse")),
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
        type: "hints",
        title: t("Wer oder was bin ich?", "Who or What Am I?"),
        timer: null,
        questions: [
          {
            id: "x8a",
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
            id: "x8b",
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
            id: "x8c",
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
            id: "x8d",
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
              "Wie viele Kilometer sind es vom Nordpol bis nach Berlin?",
              "How many kilometres is it from the North Pole to London?",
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
        type: "whoknows",
        title: t("Das große Finale", "The Grand Finale"),
        timer: 15,
        questions: [
          {
            id: "x10a",
            q: t("Die Rentiere des Weihnachtsmanns", "Santa's reindeer"),
            answers: ["Dasher", "Dancer", "Prancer", "Vixen", "Comet", "Cupid", "Donner", "Blitzen", "Rudolph"],
            ordered: false,
            points: 5,
          },
          {
            id: "x10b",
            q: t("Länder, durch die der nördliche Polarkreis verläuft", "Countries crossed by the Arctic Circle"),
            answers: de
              ? [
                  "Norwegen",
                  "Schweden",
                  "Finnland",
                  "Russland",
                  "USA (Alaska)",
                  "Kanada",
                  "Dänemark (Grönland)",
                  "Island",
                ]
              : ["Norway", "Sweden", "Finland", "Russia", "USA (Alaska)", "Canada", "Denmark (Greenland)", "Iceland"],
            ordered: false,
            points: 5,
          },
          de
            ? {
                id: "x10c",
                q: "Gewürze, die in Lebkuchengewürz stecken können",
                answers: [
                  "Zimt",
                  "Nelken",
                  "Ingwer",
                  "Kardamom",
                  "Koriander",
                  "Piment",
                  "Muskatnuss",
                  "Muskatblüte (Macis)",
                  "Anis",
                  "Sternanis",
                  "Fenchel",
                ],
                ordered: false,
                points: 5,
              }
            : {
                id: "x10c",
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
                points: 5,
              },
        ],
      },
    ],
  };
}

/** The built-in Christmas quiz in every language. */
export const XMAS_QUIZZES = { de: build("de"), en: build("en") };
