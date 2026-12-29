/* ====================================================================
   FARM QUIZ (read-only built-in, listed in the Farm Edition)
   --------------------------------------------------------------------
   A year on a farm in twelve rounds, each of them another kind of round,
   in German and in English. The edition's seasons go by behind it three
   times (round 1 is in blossom, round 4 under snow, …), and the titles
   know it. Quiz content is not translated by the i18n catalogs, so both
   languages live here side by side: `t(german, english)` picks one while
   building, and what sounds different in the other language simply is
   different: the songs, the scrambled letters, the words with two
   meanings, two of the lists in the finale.

   Rounds on the phones and rounds with the buzzer take turns, and the big
   points come late. The songs, the animals' voices and the drawings are
   files of our own, baked into public/farm/ by scripts/farm-quiz-assets.mjs:
   they work offline and nothing can be blocked or taken down.

     1 choice      6 × 10   things people don't expect of a farm
     2 clip        6 × 20   country songs, the last one backwards
     3 truefalse   6 × 10   old wives' tales
     4 morph       5 × 30   five things from around the farm
     5 typeit      6 × 15   letters mixed up like cabbages and turnips
     6 connect     5 × 30   what four things have in common
     7 map         5 × 20   places that gave their name to an animal, a cheese, a spice
     8 jeopardy    4 × (5 + 10 + 15 + 20)   an evening around the kitchen table
     9 number      5 × 20   the biggest, the fastest, the most
    10 hints       4 × 50   who or what am I?
    11 toplist     2 × ten names at 10   the world's herds and harvests
    12 whoknows    5, 5, 10, 10, 10 for every answer   the auction
   ==================================================================== */

const FILES = "farm/";

/**
 * A tune that gets longer three times: 20, 15, 10 and 5 points. The songs are shorter than carols, so there is one
 * step less than at Christmas: every first slice lasts at least half a second, which is two or three notes.
 */
const song = (id, file, seconds, q, a, more) => ({
  ...{
    id,
    url: `${FILES}${file}.wav`,
    q,
    a,
    points: 20,
    audioOnly: true,
    start: 0,
    end: seconds,
    steps: 3,
    minPoints: 5,
  },
  ...more,
});

const drawing = (id, file, effect, a) => ({
  ...{ id, url: `${FILES}${file}.png`, a, points: 30, effect, steps: 4, minPoints: 5 },
});

/** The letters of the answer in another order, and a line that says where to look for it. */
const scrambled = (id, letters, answer, q) => ({ id, q, letters, answer, points: 15 });

/** Four things that have something in common; the last one nearly gives it away. */
const linked = (id, clues, answer) => ({ id, clues, answer, points: 30, minPoints: 9 });

/** An animal says something. */
const voice = (file, end) => ({ type: "audio", url: `${FILES}${file}.wav`, start: 0, end });

/** The words of a long list, written in one line. */
const words = (line) => line.split(", ");

/**
 * How many of them there are in the world, 2024 (FAO, live animals): [German, English, millions, other German names,
 * other English names]. The horse would be the eleventh, with 56 million.
 */
const HERDS = [
  ["Hühner", "Chickens", 27681, "Hennen, Hähne, Hähnchen", "Hens, Roosters, Broilers"],
  ["Rinder", "Cattle", 1579, "Kühe, Bullen, Kälber", "Cows, Bulls, Calves"],
  ["Schafe", "Sheep", 1363, "Lämmer", "Lambs"],
  ["Enten", "Ducks", 1275, "", ""],
  ["Ziegen", "Goats", 1188, "", ""],
  ["Schweine", "Pigs", 962, "Ferkel, Säue", "Hogs, Sows, Swine"],
  ["Gänse", "Geese", 383, "", ""],
  ["Puten", "Turkeys", 244, "Truthähne, Truthühner", ""],
  ["Büffel", "Buffaloes", 212, "Wasserbüffel", "Water buffaloes"],
  ["Kaninchen", "Rabbits", 210, "Hasen, Karnickel", "Hares"],
];

/**
 * The world's biggest harvests by weight, 2024 (FAO; single crops, no groups): [German, English, millions of tonnes,
 * other German names, other English names]. Barley (142) and bananas (139) come next.
 */
const HARVESTS = [
  ["Zuckerrohr", "Sugar cane", 1940, "", ""],
  ["Mais", "Maize (corn)", 1218, "", "Corn, Sweetcorn"],
  ["Reis", "Rice", 820, "", ""],
  ["Weizen", "Wheat", 798, "", ""],
  ["Früchte der Ölpalme", "Oil palm fruit", 419, "Ölpalmen, Palmfrüchte, Palmöl", "Palm oil, Oil palms"],
  ["Sojabohnen", "Soya beans", 398, "Soja", "Soybeans, Soy"],
  ["Kartoffeln", "Potatoes", 390, "", ""],
  ["Maniok", "Cassava", 342, "Cassava, Tapioka, Yuca", "Manioc, Tapioca, Yuca"],
  ["Zuckerrüben", "Sugar beet", 294, "Rüben", "Beets"],
  ["Tomaten", "Tomatoes", 188, "", ""],
];

/** @param {"de"|"en"} lang */
function build(lang) {
  const de = lang === "de";
  const t = (german, english) => (de ? german : english);
  const clue = (id, points, text, answer) => ({ id, clue: text, answer, points });
  /** Millions of something, the way one says it. */
  const many = (millions) => {
    const [n, unit] = millions >= 1000 ? [millions / 1000, t(" Mrd.", "bn")] : [millions, t(" Mio.", "m")];
    return n.toLocaleString(lang, { maximumSignificantDigits: 3 }) + unit;
  };
  /** A list to find, from the top. */
  const ranking = (rows, of = "") =>
    rows.map(([german, english, millions, others, otherwise]) => ({
      name: t(german, english),
      aliases: words(t(others, otherwise)).filter(Boolean),
      value: many(millions) + of,
    }));

  return {
    id: `farm-${lang}`,
    sample: true,
    title: t("Bauernschlau: Ein Jahr auf dem Hof", "Horse Sense: A Year on the Farm"),
    rounds: [
      {
        id: "f1",
        type: "choice",
        title: t("Frisch aus dem Ei", "Fresh Out of the Shell"),
        timer: 25,
        questions: [
          {
            id: "f1a",
            q: t(
              "Beim Kuhfladen-Bingo ist die Wiese in nummerierte Felder aufgeteilt, und auf jedes kann man setzen. Welches Feld gewinnt?",
              "For a game of cow pie bingo, a field is marked out in numbered squares, and people buy one each. Which square wins?",
            ),
            options: [
              t("Das, das die Kuh zuerst leer frisst", "The first one the cow grazes bare"),
              t("Das, auf dem die Kuh einschläft", "The one the cow falls asleep on"),
              t("Das, auf das der erste Fladen fällt", "The one the first cow pie lands on"),
              t("Das, das man mit einem Fladen trifft", "The one you hit with a cow pie"),
            ],
            correct: 2,
            points: 10,
            note: t(
              "In Bußmannshausen in Oberschwaben gab es auch ein Los für den Fall, dass die Kuh gar nicht muss.",
              "Schools and youth clubs in America raise money with it. The cow takes as long as it takes.",
            ),
          },
          {
            id: "f1b",
            q: t(
              "Junge Sonnenblumen drehen den Kopf mit der Sonne. Und wohin schauen die ausgewachsenen?",
              "Young sunflowers turn their heads with the sun. Which way do the fully grown ones face?",
            ),
            options: [
              t("Nach Osten", "East"),
              t("Nach Süden", "South"),
              t("Nach Westen", "West"),
              t("Immer noch der Sonne nach", "Still wherever the sun is"),
            ],
            correct: 0,
            points: 10,
            note: t(
              "Da wärmt sie die Morgensonne, und warme Blüten bekommen viel mehr Besuch von Bienen.",
              "That's where the morning sun warms them up, and warm flowers get many more visits from bees.",
            ),
          },
          {
            id: "f1c",
            q: t(
              "Welche dieser Pflanzen ist die nächste Verwandte der Kartoffel?",
              "Which of these plants is the potato's closest relative?",
            ),
            options: [
              t("Die Süßkartoffel", "The sweet potato"),
              t("Der Topinambur", "The Jerusalem artichoke"),
              t("Die Rote Bete", "The beetroot"),
              t("Die Tomate", "The tomato"),
            ],
            correct: 3,
            points: 10,
            note: t(
              "Man kann sie sogar aufeinanderpfropfen: unten Kartoffeln, oben Tomaten. Die Süßkartoffel gehört zu den Winden.",
              "You can even graft one onto the other: potatoes below, tomatoes above. The sweet potato belongs to the bindweeds.",
            ),
          },
          {
            id: "f1d",
            q: t(
              "Manche Kühe tragen ihr Leben lang einen Magneten im Bauch. Wozu?",
              "Some cows carry a magnet in their stomach all their life. What is it for?",
            ),
            options: [
              t("Damit der Melkroboter sie erkennt", "It tells the milking robot which cow it is"),
              t("Er hält verschluckte Nägel fest", "It holds on to the nails they swallow"),
              t("Damit sie nach Norden schauen", "It makes them face north"),
              t("Er hält sie vom Weidezaun fern", "It keeps them away from the fence"),
            ],
            correct: 1,
            points: 10,
            note: t(
              "Kühe schlucken erst und kauen später. So landet auch Draht im Magen, und dort soll er bleiben, wo er ist.",
              "Cows swallow first and chew later. That way wire gets into the stomach as well, and there it had better stay put.",
            ),
          },
          {
            id: "f1e",
            q: t(
              "Der Ig-Nobelpreis ehrt Forschung, über die man erst lacht und dann nachdenkt. Was war 2009 einen wert?",
              "The Ig Nobel Prize honours research that makes people laugh, then think. What was worth one in 2009?",
            ),
            options: [
              t("Kühe mit Namen geben mehr Milch", "Cows with names give more milk"),
              t("Schafe werden beim Zählen müde", "Sheep get sleepy when counted"),
              t("Hühner legen bei Walzer rundere Eier", "Hens lay rounder eggs to a waltz"),
              t("Schweine erkennen ihren Bauern am Gang", "Pigs know their farmer by his walk"),
            ],
            correct: 0,
            points: 10,
            note: t(
              "Bis zu 258 Liter im Jahr macht es aus. Gefragt wurden 516 Milchbauern in Großbritannien.",
              "It makes up to 258 litres a year. The question went out to 516 dairy farmers in Britain.",
            ),
          },
          {
            id: "f1f",
            q: t(
              "Welche Form haben die Pupillen einer Ziege, wenn die Sonne scheint?",
              "What shape are a goat's pupils when the sun is out?",
            ),
            options: [
              t("Ein Kreis, wie bei uns", "A circle, like ours"),
              t("Ein Schlitz, der senkrecht steht", "A slit, standing upright"),
              t("Ein Balken, der quer liegt", "A bar, lying flat"),
              t("Ein Stern mit vier Spitzen", "A star with four points"),
            ],
            correct: 2,
            points: 10,
            note: t(
              "So hat sie beim Grasen fast rundum alles im Blick. Senkt sie den Kopf, drehen sich die Augen mit.",
              "It lets her see almost all the way round while she grazes. When she lowers her head, the eyes turn to stay level.",
            ),
          },
        ],
      },
      {
        id: "f2",
        type: "clip",
        title: t("8-Bit-Dorfdisco", "8-Bit Barn Dance"),
        timer: null,
        questions: de
          ? [
              song(
                "f2a",
                "muehle",
                11.4,
                "Hier steht das Rad nie still: Welches Lied ist das?",
                "Es klappert die Mühle (am rauschenden Bach)",
              ),
              song(
                "f2b",
                "fuchs",
                11.8,
                "Nicht zu früh drücken, so fängt mehr als eins an: Welches Lied ist das?",
                "Fuchs, du hast die Gans gestohlen",
              ),
              song(
                "f2c",
                "maerzen",
                14.1,
                "Eins für alle, die früh aufstehen: Welches Lied ist das?",
                "Im Märzen der Bauer",
              ),
              song(
                "f2d",
                "spring",
                12.7,
                "Mal kein Volkslied: Wie heißt es, und von wem ist es?",
                "Vivaldi – Die vier Jahreszeiten – Der Frühling",
              ),
              song(
                "f2e",
                "eisenbahn",
                12.4,
                "Ein Bauer geht auf Reisen: Welches Lied ist das?",
                "Auf de schwäb’sche Eisebahne",
              ),
              song(
                "f2f",
                "entchen",
                8.8,
                "Beim Traktor klemmt der Rückwärtsgang: Welches Lied läuft hier rückwärts?",
                "Alle meine Entchen",
                { reverse: true },
              ),
            ]
          : [
              song(
                "f2a",
                "farmer",
                8.1,
                "Somebody ends up all alone in this one. Which song is it?",
                "The Farmer in the Dell / A-Hunting We Will Go (same tune)",
              ),
              song("f2b", "weasel", 8.1, "This one goes off with a bang. Which song is it?", "Pop! Goes the Weasel"),
              song(
                "f2c",
                "mice",
                14.1,
                "Nobody in this song sees what is coming. Which one is it?",
                "Three Blind Mice",
              ),
              song(
                "f2d",
                "spring",
                12.7,
                "No folk song this time. What is it called, and who wrote it?",
                "Vivaldi – The Four Seasons – Spring",
              ),
              song("f2e", "range", 14.5, "One for people with plenty of land. Which song is it?", "Home on the Range"),
              song(
                "f2f",
                "lamb",
                7.9,
                "The tractor is stuck in reverse, and so is the band. Which song is it?",
                "Mary Had a Little Lamb / Merrily We Roll Along (same tune)",
                { reverse: true },
              ),
            ],
      },
      {
        id: "f3",
        type: "truefalse",
        title: t("Bauernregel oder Bauernfänger?", "Country Wisdom or Hogwash?"),
        timer: 20,
        questions: [
          {
            id: "f3a",
            q: t(
              "Leben mehrere Hähne auf einem Hof, dann kräht am Morgen der ranghöchste zuerst.",
              "If a farm has several roosters, the top-ranking one gets to crow first in the morning.",
            ),
            correct: 0,
            points: 10,
            note: t(
              "Die anderen warten, bis sie dran sind, schön der Rangordnung nach.",
              "The others wait for their turn, strictly in order of rank.",
            ),
          },
          {
            id: "f3b",
            q: t(
              "Die Hundstage heißen so, weil es dann selbst den Hunden zu heiß ist.",
              "The dog days of summer got their name because even the dogs find it too hot.",
            ),
            correct: 1,
            points: 10,
            note: t(
              "Sie heißen nach dem Hundsstern Sirius, der in der Antike zu dieser Zeit wieder am Morgenhimmel auftauchte.",
              "They are named after Sirius, the Dog Star, which in ancient times rose with the sun at this time of year.",
            ),
          },
          {
            id: "f3c",
            q: t(
              "Teilt man beim Umgraben einen Regenwurm, kriechen am Ende zwei gesunde Würmer davon.",
              "Cut an earthworm in two with your spade, and two healthy worms will crawl away.",
            ),
            correct: 1,
            points: 10,
            note: t(
              "Mit viel Glück überlebt das vordere Stück. Zwei werden daraus nicht.",
              "With a lot of luck, the front end survives. It never turns into two.",
            ),
          },
          {
            id: "f3d",
            q: t(
              "1930 flog in Amerika eine Kuh im Flugzeug mit und wurde unterwegs gemolken.",
              "In 1930, a cow in America went up in an aeroplane and was milked on the way.",
            ),
            correct: 0,
            points: 10,
            note: t(
              "Sie hieß Elm Farm Ollie. Ihre Milch schwebte in Tüten aus Papier am Fallschirm zu den Zuschauern hinunter.",
              "Her name was Elm Farm Ollie. The milk came down to the spectators in paper cartons, by parachute.",
            ),
          },
          {
            id: "f3e",
            q: t("Honigbienen halten Winterschlaf.", "Honeybees sleep through the winter."),
            correct: 1,
            points: 10,
            note: t(
              "Sie rücken zu einer Kugel zusammen und zittern sich warm. In der Mitte sind es selbst bei Frost über 20 Grad.",
              "They huddle into a ball and shiver to keep warm. Even in a frost it's more than 20 °C in the middle.",
            ),
          },
          {
            id: "f3f",
            q: t(
              "Der amerikanische Murmeltiertag geht auf eine deutsche Bauernregel zurück, in der ein Dachs vorkommt.",
              "Groundhog Day goes back to an old German country rule about a badger.",
            ),
            correct: 0,
            points: 10,
            note: t(
              "Auswanderer brachten sie nach Pennsylvania mit. Dort nahm man das Tier, das man zur Hand hatte.",
              "Settlers took the rule along to Pennsylvania, and made do with the animal they found there.",
            ),
          },
        ],
      },
      {
        id: "f4",
        type: "morph",
        // (whoever comes in from the cold sees everything like that at first)
        title: t("Mit beschlagener Brille", "Foggy Glasses"),
        timer: null,
        questions: [
          drawing("f4a", "watering-can", "tiles", t("Gießkanne", "Watering can")),
          drawing("f4b", "horseshoe", "slices", t("Hufeisen", "Horseshoe")),
          drawing("f4c", "fried-egg", "blur", t("Spiegelei", "Fried egg")),
          drawing("f4d", "snail", "zoom", t("Schnecke", "Snail")),
          drawing("f4e", "rubber-boots", "pixelate", t("Gummistiefel", "Rubber boots / wellies")),
        ],
      },
      {
        id: "f5",
        type: "typeit",
        title: t("Kraut und Rüben", "Higgledy-Piggledy"),
        timer: 45,
        questions: de
          ? [
              scrambled("f5a", "WURM, LAUF!", "Maulwurf", "Wer kommt denn da durch den Garten?"),
              scrambled("f5b", "GEL-HAUBE", "Heugabel", "Das braucht man im Stall jeden Morgen."),
              scrambled("f5c", "BARBAR, HER!", "Rhabarber", "Das kommt im Frühling vom Beet in den Kuchen."),
              scrambled("f5d", "HOCKE KLUG!", "Kuhglocke", "Das hört man auf der Alm von Weitem."),
              scrambled("f5e", "LEITPREISE", "Petersilie", "Das wächst im Kräuterbeet."),
              scrambled("f5f", "KUR-BARSCHE", "Schubkarre", "Damit fährt man und geht trotzdem zu Fuß."),
            ]
          : [
              scrambled("f5a", "PLAYERS", "Parsley", "It grows in the herb bed."),
              scrambled("f5b", "THICK PROF", "Pitchfork", "No stable gets by without one."),
              scrambled("f5c", "ROBOT TEE", "Beetroot", "It grows in the dark and turns everything pink."),
              scrambled("f5d", "NO IDLE DAN", "Dandelion", "Nobody plants it, and it's all over the lawn."),
              scrambled("f5e", "WHERE, LOW BAR?", "Wheelbarrow", "You take it for a drive and still have to walk."),
              scrambled("f5f", "HIS HARD ROSE", "Horseradish", "A root that can bring tears to your eyes."),
            ],
      },
      {
        id: "f6",
        type: "connect",
        title: t("Die Nadel im Heuhaufen", "A Needle in the Haystack"),
        timer: null,
        questions: [
          de
            ? linked(
                "f6a",
                ["Storch", "Hahn", "Löwe", "Gans"],
                "Blumen (Storchschnabel, Hahnenfuß, Löwenzahn, Gänseblümchen)",
              )
            : linked("f6a", ["Lark", "Cow", "Fox", "Dragon"], "Flowers (larkspur, cowslip, foxglove, snapdragon)"),
          linked(
            "f6b",
            ["Seitan", "Bulgur", "Couscous", t("Grießbrei", "Semolina pudding")],
            t("Weizen (alles wird daraus gemacht)", "Wheat (they are all made from it)"),
          ),
          linked(
            "f6c",
            [voice("donkey", 2.1), voice("dog", 1.25), voice("cat", 1.1), voice("rooster", 1.35)],
            t(
              "Die Bremer Stadtmusikanten (Esel, Hund, Katze, Hahn)",
              "The Bremen Town Musicians (donkey, dog, cat, rooster)",
            ),
          ),
          de
            ? linked(
                "f6d",
                ["Würfel", "Hühnerbrühe", "Kartoffel", "Wirbelsturm"],
                "Augen (in der Brühe sind es Fettaugen)",
              )
            : linked(
                "f6d",
                ["Peacock feather", "Potato", "Needle", "Hurricane"],
                "Eyes (each of them has at least one)",
              ),
          linked(
            "f6e",
            de ? ["Napoleon", "Babe", "Rudi Rüssel", "Miss Piggy"] : ["Napoleon", "Wilbur", "Babe", "Miss Piggy"],
            t("Schweine (Napoleon regiert die „Farm der Tiere“)", "Pigs (Napoleon runs “Animal Farm”)"),
          ),
        ],
      },
      {
        id: "f7",
        type: "map",
        title: t("Wo der Pfeffer wächst", "Where the Grass Is Greener"),
        timer: null,
        questions: [
          {
            id: "f7a",
            q: t(
              "Eine Kuh und ein Pulli heißen wie diese Insel: Wo liegt Jersey?",
              "A cow and a jumper are named after this island: Where is Jersey?",
            ),
            name: t("Jersey (im Ärmelkanal)", "Jersey (in the English Channel)"),
            lat: 49.21,
            lng: -2.13,
            points: 20,
          },
          {
            id: "f7b",
            q: t(
              "Den Ort gibt es wirklich, und er hat sogar eine eigene U-Bahn-Station: Wo liegt Gorgonzola?",
              "It's a real town, and it even has its own metro station: Where is Gorgonzola?",
            ),
            name: t("Gorgonzola (bei Mailand)", "Gorgonzola (near Milan)"),
            lat: 45.53,
            lng: 9.4,
            points: 20,
          },
          {
            id: "f7c",
            q: t(
              "Nach diesem Dorf heißen die weißen Pferde, die in Wien Ballett tanzen: Wo liegt Lipica?",
              "Vienna's dancing white horses are named after this village: Where is Lipica?",
            ),
            name: t("Lipica (Slowenien), Heimat der Lipizzaner", "Lipica (Slovenia), home of the Lipizzaners"),
            lat: 45.67,
            lng: 13.88,
            points: 20,
          },
          {
            id: "f7d",
            q: t(
              "Ziege, Kaninchen und Katze heißen nach dieser Stadt. Nur sie selbst heißt heute anders: Wo lag Angora?",
              "A goat, a rabbit and a cat are named after this city, but the city itself has changed its name: Where was Angora?",
            ),
            name: t("Ankara, die Hauptstadt der Türkei", "Ankara, the capital of Turkey"),
            lat: 39.93,
            lng: 32.85,
            points: 20,
          },
          {
            id: "f7e",
            q: t(
              "Hier heißt nicht nur der Pfeffer so, sondern auch die Hauptstadt: Wo liegt Cayenne?",
              "It isn't only a pepper, it's a capital as well: Where is Cayenne?",
            ),
            name: t("Cayenne (Französisch-Guayana)", "Cayenne (French Guiana)"),
            lat: 4.94,
            lng: -52.33,
            points: 20,
          },
        ],
      },
      {
        id: "f8",
        type: "jeopardy",
        title: t("Abends in der guten Stube", "Round the Kitchen Table"),
        timer: null,
        categories: [
          {
            id: "f8a",
            name: t("Fremdsprachen im Stall", "Farmyard Abroad"),
            questions: [
              clue(
                "f8a1",
                5,
                t("In Frankreich weckt es einen so: „Cocorico!“", "In France, it wakes you up with “Cocorico!”"),
                t("Hahn", "Rooster / cockerel"),
              ),
              clue(
                "f8a2",
                10,
                t(
                  "In Dänemark macht es auf dem Teich „rap, rap, rap“.",
                  "On a pond in Denmark, it says “rap, rap, rap”.",
                ),
                t("Ente", "Duck"),
              ),
              clue(
                "f8a3",
                15,
                t(
                  "In Indonesien kommt es ans Hoftor gelaufen und macht „guk guk“.",
                  "In Indonesia, it runs up to the gate and says “guk guk”.",
                ),
                t("Hund", "Dog"),
              ),
              clue(
                "f8a4",
                20,
                t(
                  "In Japan liegt es im Schlamm und macht „buu buu“.",
                  "In Japan, it lies in the mud and says “buu buu”.",
                ),
                t("Schwein", "Pig"),
              ),
            ],
          },
          {
            id: "f8b",
            name: t("Teekesselchen", "Same Word, Different Field"),
            questions: de
              ? [
                  clue("f8b1", 5, "Sie frisst den Kohl an, und auf der Baustelle schiebt sie Erde weg.", "Raupe"),
                  clue("f8b2", 10, "Es macht Kühe satt und Mäntel warm.", "Futter"),
                  clue("f8b3", 15, "Er steht weiß im Stall und wächst grün auf dem Brot.", "Schimmel"),
                  clue("f8b4", 20, "Beim Schach geht er voran, und der Kanarienvogel sitzt darin.", "Bauer"),
                ]
              : [
                  clue("f8b1", 5, "Pigs live in one, and you sign your name with one.", "Pen"),
                  clue(
                    "f8b2",
                    10,
                    "One follows its mother across the field, two of them follow you wherever you go.",
                    "Calf",
                  ),
                  clue("f8b3", 15, "It ruins the lawn, works for the other side and sits on your cheek.", "Mole"),
                  clue(
                    "f8b4",
                    20,
                    "One stands in a wet meadow, on one leg. Another stands on a building site.",
                    "Crane",
                  ),
                ],
          },
          {
            id: "f8c",
            name: t("Aus der Speisekammer", "From the Pantry"),
            questions: [
              clue(
                "f8c1",
                5,
                t(
                  "Das kommt heraus, wenn man die Sahne zu lange schlägt.",
                  "This is what you get when you whip the cream for too long.",
                ),
                t("Butter", "Butter"),
              ),
              clue(
                "f8c2",
                10,
                t(
                  "Davon steckt in jedem Maiskorn ein wenig. In der heißen Pfanne sprengt es das Korn, und fertig ist das Popcorn.",
                  "There is a little of it in every grain of corn. In a hot pan it blows the grain apart, and that's your popcorn.",
                ),
                t("Wasser", "Water"),
              ),
              clue(
                "f8c3",
                15,
                t(
                  "Im Wasserglas gehen die frischen unter, und die alten schwimmen.",
                  "In a glass of water, the fresh ones sink and the old ones float.",
                ),
                t("Eier", "Eggs"),
              ),
              clue(
                "f8c4",
                20,
                t(
                  "Es stammt aus dem Magen junger Kälber, und Milch wird davon zu Käse.",
                  "It comes from the stomachs of young calves, and it turns milk into cheese.",
                ),
                t("Lab", "Rennet"),
              ),
            ],
          },
          {
            id: "f8d",
            name: t("Stars aus dem Stall", "Barnyard Stars"),
            questions: [
              clue(
                "f8d1",
                5,
                t(
                  "Der halbe Hof hat ihn ausgelacht. Dabei war er gar keine Ente.",
                  "Half the farmyard laughed at him. But then he wasn't a duck at all.",
                ),
                t("Das hässliche Entlein", "The Ugly Duckling"),
              ),
              clue(
                "f8d2",
                10,
                t(
                  "Er führt die ganze Herde an der Nase herum, den Hütehund auch, und sagt dabei kein einziges Wort.",
                  "He leads the whole flock astray, and the sheepdog too, and never says a single word.",
                ),
                t("Shaun das Schaf", "Shaun the Sheep"),
              ),
              clue(
                "f8d3",
                15,
                t(
                  "In diesem Film wollen die Insassen nicht als Pastete enden und bauen heimlich ein Flugzeug.",
                  "The inmates in this film don't want to end up in a pie, so they secretly build a plane.",
                ),
                "Chicken Run",
              ),
              clue(
                "f8d4",
                20,
                t(
                  "Er sollte in Madrid gegen den Torero kämpfen, setzte sich aber hin und schnupperte an den Blumen.",
                  "He was meant to fight in Madrid, but he sat down in the ring and smelled the flowers.",
                ),
                t("Ferdinand (der Stier)", "Ferdinand (the bull)"),
              ),
            ],
          },
        ],
      },
      {
        id: "f9",
        type: "number",
        title: t("Die dicksten Kartoffeln", "Bumper Crop"),
        timer: 45,
        questions: [
          {
            id: "f9a",
            q: t(
              "Wie viele Eier hat die fleißigste Henne der Welt in 364 Tagen gelegt?",
              "How many eggs did the world's hardest-working hen lay in 364 days?",
            ),
            answer: 371,
            unit: t("Eier", "eggs"),
            points: 20,
            note: t(
              "Das war 1979 in Amerika. An manchen Tagen war mit einem Ei also noch nicht Schluss.",
              "That was in America in 1979. So on some days, one egg just wasn't enough.",
            ),
          },
          {
            id: "f9b",
            q: t(
              "Wie hoch wurde die höchste Sonnenblume der Welt? (Rekord von 2025)",
              "How tall did the world's tallest sunflower get? (Record set in 2025)",
            ),
            answer: 10.9,
            unit: "m",
            points: 20,
            note: t(
              "So hoch wie ein Haus mit drei Stockwerken. Sie stand in einem Garten in Fort Wayne in Indiana.",
              "As high as a three-storey house. It grew in a back garden in Fort Wayne, Indiana.",
            ),
          },
          {
            id: "f9c",
            q: t(
              "Schaf Chris lief jahrelang ungeschoren durch Australien. Wie viel Wolle kam 2015 von ihm herunter?",
              "Chris the sheep roamed Australia unshorn for years. How much wool came off him in 2015?",
            ),
            answer: 41,
            unit: "kg",
            points: 20,
            note: t("Genug für ungefähr dreißig Pullover.", "Enough for about thirty jumpers."),
          },
          {
            id: "f9d",
            q: t(
              "Wie schnell war der schnellste Traktor der Welt? (Rekord von 2019)",
              "How fast did the world's fastest tractor go? (Record set in 2019)",
            ),
            answer: 218,
            unit: "km/h",
            points: 20,
            note: t(
              "Am Steuer saß ein Mann, der sonst Motorradrennen fährt: Guy Martin.",
              "At the wheel was a man better known for racing motorbikes: Guy Martin.",
            ),
          },
          {
            id: "f9e",
            q: t(
              "Wie schwer war der schwerste Kürbis der Welt? (Stand Oktober 2026)",
              "How heavy was the world's heaviest pumpkin? (As of October 2026)",
            ),
            answer: 1432,
            unit: "kg",
            points: 20,
            note: t("Das ist mehr, als so mancher Kleinwagen wiegt.", "That is more than many a small car weighs."),
          },
        ],
      },
      {
        id: "f10",
        type: "hints",
        title: t("Im Maislabyrinth", "Lost in the Corn Maze"),
        timer: null,
        questions: [
          {
            id: "f10a",
            answer: t("Das Schaf", "The sheep"),
            points: 50,
            minPoints: 10,
            hints: [
              t(
                "1783 flog ich mit einem Heißluftballon über Versailles, und der König sah zu.",
                "In 1783, I went up over Versailles in a hot-air balloon while the king looked on.",
              ),
              t(
                "Man hält mich für dumm. Dabei merke ich mir fünfzig Gesichter, und das zwei Jahre lang.",
                "People think I'm dim. But I can remember fifty faces, and for two years at that.",
              ),
              t("1996 kam ich in Schottland als Kopie zur Welt.", "In 1996, I was born in Scotland as a copy."),
              t(
                "Wer nicht einschlafen kann, lässt mich über einen Zaun springen.",
                "People who can't get to sleep make me jump over a fence.",
              ),
              t(
                "Ohne mich hätte der Winter keine Socken aus Wolle.",
                "Without me, there would be no woolly socks in winter.",
              ),
            ],
          },
          {
            id: "f10b",
            answer: t("Der Traktor oder Trecker (im Süden: Bulldog)", "The tractor"),
            points: 50,
            minPoints: 10,
            hints: [
              t("Mich gab es auch von Porsche.", "Porsche used to make me as well."),
              t(
                "Ferruccio Lamborghini wurde mit mir reich. Erst danach kamen die Sportwagen.",
                "I made Ferruccio Lamborghini rich. The sports cars came later.",
              ),
              t(
                "Auf der Landstraße habe ich viele Begleiter, und keiner freut sich darüber.",
                "On a country road I always have a lot of company, and nobody enjoys it.",
              ),
              t("In Süddeutschland heiße ich wie ein Hund.", "My back wheels are taller than most children."),
              t(
                "Früher zog das Pferd den Pflug. Dann kam ich.",
                "It used to be the horse that pulled the plough. Then I came along.",
              ),
            ],
          },
          {
            id: "f10c",
            answer: t("Der Regenwurm", "The earthworm"),
            points: 50,
            minPoints: 10,
            hints: [
              t(
                "Charles Darwin ließ mir auf dem Fagott vorspielen. Es war mir gleich.",
                "Charles Darwin had the bassoon played to me. I took no notice.",
              ),
              t("Ich habe keine Augen, keine Ohren und keine Lunge.", "I have no eyes, no ears and no lungs."),
              t(
                "Ich pflüge den ganzen Garten um und will nichts dafür.",
                "I plough up the whole garden and never ask for anything.",
              ),
              t(
                "Ist das Wetter schlecht, trifft man mich auf dem Gehweg.",
                "In bad weather, you may meet me on the pavement.",
              ),
              t(
                "Die Amsel mag mich. Leider zum Frühstück.",
                "The early bird is fond of me. For breakfast, I'm afraid.",
              ),
            ],
          },
          {
            id: "f10d",
            answer: t("Die Kartoffel", "The potato"),
            points: 50,
            minPoints: 10,
            hints: [
              t(
                "1995 bin ich im Weltraum gewachsen, in einem Spaceshuttle.",
                "In 1995, I grew in space, on board a space shuttle.",
              ),
              t(
                "Ein König soll Soldaten neben mich gestellt haben, damit man mich für kostbar hält und stiehlt.",
                "Legend has it that a king put soldiers next to me, so that people would think me precious and steal me.",
              ),
              t(
                "In Frankreich bin ich ein Apfel, dabei hing ich nie an einem Baum.",
                "In France I'm an apple, though I never hung on a tree.",
              ),
              t(
                "Die dümmsten Bauern sollen die dicksten von mir haben.",
                "People who never leave the sofa are named after me.",
              ),
              t("Püree, Puffer, Pommes: alles ich.", "Mash, crisps, chips, wedges: all me."),
            ],
          },
        ],
      },
      {
        id: "f11",
        type: "toplist",
        title: t("Die Weltmeister von Stall und Acker", "World Champions of Barn and Field"),
        timer: null,
        questions: [
          {
            id: "f11a",
            q: t(
              "Die zehn häufigsten Nutztiere der Welt (Säugetiere und Vögel, 2024)",
              "The world's ten most numerous farm animals (mammals and birds, 2024)",
            ),
            points: 10,
            entries: ranking(HERDS),
          },
          {
            id: "f11b",
            q: t(
              "Die zehn größten Ernten der Welt, nach Gewicht (2024)",
              "The world's ten biggest harvests, by weight (2024)",
            ),
            points: 10,
            entries: ranking(HARVESTS, " t"),
          },
        ],
      },
      {
        id: "f12",
        type: "whoknows",
        title: t("Zum Ersten, zum Zweiten, zum Dritten!", "Going, Going, Gone!"),
        timer: 15,
        // Closed lists that everybody has met as a child, so nobody can argue about what counts. The last three
        // count double.
        questions: [
          de
            ? {
                id: "f12a",
                q: "Die sieben Sachen aus „Backe, backe Kuchen“",
                answers: ["Eier", "Schmalz", "Zucker (mancherorts: Butter)", "Salz", "Milch", "Mehl", "Safran"],
                ordered: false,
                points: 5,
              }
            : {
                id: "f12a",
                q: "Everybody and everything in “Hey Diddle Diddle”",
                answers: ["Cat", "Fiddle", "Cow", "Moon", "Little dog", "Dish", "Spoon"],
                ordered: false,
                points: 5,
              },
          {
            id: "f12b",
            q: t(
              "Die langen Monate im Bauernjahr: alle mit 31 Tagen",
              "The farmer's long months: all those with 31 days",
            ),
            answers: words(
              t(
                "Januar, März, Mai, Juli, August, Oktober, Dezember",
                "January, March, May, July, August, October, December",
              ),
            ),
            ordered: false,
            points: 5,
          },
          de
            ? {
                id: "f12c",
                q: "Die Verstecke der sieben Geißlein, als der Wolf kommt",
                answers: [
                  "Unter dem Tisch",
                  "Im Bett",
                  "Im Ofen",
                  "In der Küche",
                  "Im Schrank",
                  "Unter der Waschschüssel",
                  "Im Kasten der Wanduhr",
                ],
                ordered: false,
                points: 10,
              }
            : {
                id: "f12c",
                q: "Everything the old lady swallowed, the fly included",
                answers: ["Fly", "Spider", "Bird", "Cat", "Dog", "Goat", "Cow", "Horse"],
                ordered: true,
                points: 10,
              },
          {
            id: "f12d",
            q: t("Die zwölf Tiere des chinesischen Horoskops", "The twelve animals of the Chinese zodiac"),
            answers: words(
              t(
                "Ratte, Büffel (Ochse), Tiger, Hase (Kaninchen), Drache, Schlange, Pferd, Ziege (Schaf), Affe, Hahn, Hund, Schwein",
                "Rat, Ox, Tiger, Rabbit, Dragon, Snake, Horse, Goat (sheep), Monkey, Rooster, Dog, Pig",
              ),
            ),
            ordered: true,
            points: 10,
          },
          {
            id: "f12e",
            q: t("Alles, was die kleine Raupe Nimmersatt frisst", "Everything the Very Hungry Caterpillar eats"),
            answers: words(
              t(
                "Apfel, Birnen, Pflaumen, Erdbeeren, Orangen, Schokoladenkuchen, Eiswaffel, Saure Gurke, Käse, Wurst, Lolli, Früchtebrot, Würstchen, Törtchen, Melone, Grünes Blatt",
                "Apple, Pears, Plums, Strawberries, Oranges, Chocolate cake, Ice-cream cone, Pickle, Swiss cheese, Salami, Lollipop, Cherry pie, Sausage, Cupcake, Watermelon, Green leaf",
              ),
            ),
            ordered: true,
            points: 10,
          },
        ],
      },
    ],
  };
}

/** The built-in farm quiz in every language. */
export const FARM_QUIZZES = { de: build("de"), en: build("en") };
