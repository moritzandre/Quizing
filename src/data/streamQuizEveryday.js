/* ====================================================================
   "TOTALLY NORMAL, RIGHT?", A QUIZ FOR SHOWS (read-only built-in, offered in the studio)
   --------------------------------------------------------------------
   About everyday life, which gets strange as soon as one looks closely: food,
   words, inventions, records, and what is lying around at home. Nobody has to
   know anything special for it. As long and as hard as the first one
   (streamQuiz.js), and the finale is about things that everybody has seen a
   thousand times without knowing what they are for.

   Every answer has been looked up twice (12/2026), and what may change has
   its date in the question or in the note.
   ==================================================================== */

import { amount, bothLanguages, choice, percent, puzzle, statement, worth } from "./streamQuestions.js";

export const STREAM_EVERYDAY = bothLanguages((t) => ({
  id: "stream-everyday",
  title: t("Völlig normal, oder?", "Totally Normal, Right?"),
  sample: true,
  rounds: [
    {
      id: "se1",
      type: "choice",
      title: t("Mit vollem Mund", "With Your Mouth Full"),
      timer: 25,
      questions: worth(10, [
        choice(
          "se1a",
          t(
            "Pizza Hawaii kommt weder aus Hawaii noch aus Italien. In welchem Land wurde sie erfunden?",
            "Hawaiian pizza comes from neither Hawaii nor Italy. In which country was it invented?",
          ),
          t(["Australien", "Kanada", "Deutschland", "Brasilien"], ["Australia", "Canada", "Germany", "Brazil"]),
          1,
          t(
            "Ein Grieche legte 1962 in seinem Lokal in Kanada Dosenananas darauf. „Hawaiian“ war einfach die Marke.",
            "In 1962, a Greek cook in Canada put tinned pineapple on top. “Hawaiian” was simply the brand.",
          ),
        ),
        choice(
          "se1b",
          t(
            "Der Urahn vom Ketchup kommt aus Asien und war ganz ohne Tomaten. Woraus wurde er gemacht?",
            "Ketchup's ancestor comes from Asia and had no tomatoes in it at all. What was it made from?",
          ),
          t(["Kürbis", "Honig", "Fisch", "Senf"], ["Pumpkin", "Honey", "Fish", "Mustard"]),
          2,
          t(
            "Es war eine salzige Fischsoße namens „kê-tsiap“. Das erste Rezept mit Tomaten erschien erst 1812.",
            "It was a salty fish sauce called “kê-tsiap”. The first recipe with tomatoes only appeared in 1812.",
          ),
        ),
        choice(
          "se1c",
          t(
            "Zwei Männer erfanden 1897 die Zuckerwattemaschine. Einer von ihnen war ausgerechnet …",
            "In 1897, two men invented the candyfloss machine. One of them was, of all things, a …",
          ),
          t(["Zahnarzt", "Imker", "Friseur", "Feuerwehrmann"], ["Dentist", "Beekeeper", "Barber", "Firefighter"]),
          0,
          t(
            "Auf der Weltausstellung 1904 gingen fast 70.000 Portionen weg. Für seine Praxis war also gesorgt.",
            "At the 1904 World's Fair they sold almost 70,000 boxes of cotton candy. Good for his practice, too.",
          ),
        ),
        choice(
          "se1d",
          t(
            "Für Fotos sagt man in China nicht „Cheese“, sondern den Namen eines Gemüses. Welches ist es?",
            "For photos, people in China don't say “cheese”, they say the name of a vegetable. Which one?",
          ),
          t(["Brokkoli", "Knoblauch", "Rettich", "Aubergine"], ["Broccoli", "Garlic", "Radish", "Eggplant"]),
          3,
          t(
            "Sie heißt „qiezi“, ungefähr „tschiä-dse“. Sagt es mal laut, und schon grinst ihr.",
            "It's called “qiezi”, roughly “chyeh-dzuh”. Say it out loud, and you're already grinning.",
          ),
        ),
        choice(
          "se1e",
          t(
            "Für uns ist das @ ein Klammeraffe. Was sehen die Tschechen darin?",
            "The @ sign has funny names all over the world. What do the Czechs call it?",
          ),
          t(
            ["Strudel", "Rollmops", "Brezel", "Zimtschnecke"],
            ["Strudel", "Pickled herring", "Pretzel", "Cinnamon bun"],
          ),
          1,
          t(
            "In Israel ist es ein Strudel, in Schweden manchmal eine Zimtschnecke. Hunger haben offenbar alle.",
            "In Israel it's a strudel, and in Sweden sometimes a cinnamon bun. Everybody must have been hungry.",
          ),
        ),
      ]),
    },
    {
      id: "se2",
      type: "higherlower",
      title: t("Im Ernst?", "You Can't Be Serious"),
      timer: 20,
      questions: worth(10, [
        statement(
          "se2a",
          t(
            "1896 wurde in England erstmals ein Autofahrer fürs Rasen bestraft. Über oder unter 20 km/h?",
            "In 1896, England fined the first driver ever for speeding. Was he doing over or under 12 mph?",
          ),
          1,
          t(
            "13 km/h, und das bei erlaubten 3! Ein Polizist holte ihn mit dem Fahrrad ein.",
            "He did 8 mph where 2 was the limit. A policeman caught up with him on a bicycle.",
          ),
        ),
        statement(
          "se2b",
          t(
            "Die Konservendose war zuerst da, der Dosenöffner kam später. Mehr oder weniger als 20 Jahre?",
            "The tin can came first, the tin opener came later. More or less than 20 years later?",
          ),
          0,
          t(
            "Etwa 45 Jahre! Bis dahin halfen nur Hammer und Meißel, und genau so stand es auch auf den Dosen.",
            "About 45 years later! Until then it took a hammer and chisel, and that's what it said on the tins.",
          ),
        ),
        statement(
          "se2c",
          t(
            "Londons U-Bahn heißt „Underground“. Liegt mehr oder weniger als die Hälfte davon unter der Erde?",
            "London calls it the Underground. Is more or less than half of it actually under the ground?",
          ),
          1,
          t(
            "Nur rund 45 Prozent. Auf dem größeren Teil der Strecke sieht man den Himmel, meistens in Grau.",
            "Only about 45 percent. Most of the way, you can see the sky, usually a grey one.",
          ),
        ),
        statement(
          "se2d",
          t(
            "Eine Schönwetterwolke, einen Kilometer breit: Wiegt sie mehr oder weniger als ein Elefant?",
            "A fluffy cloud, one kilometre (0.6 miles) wide: does it weigh more or less than an elephant?",
          ),
          0,
          t(
            "Rund 500 Tonnen Wasser, so viel wie 100 Elefanten. Es sind eben nur sehr kleine Tröpfchen.",
            "About 500 tonnes of water, as much as 100 elephants. The drops are just very, very small.",
          ),
        ),
        statement(
          "se2e",
          t(
            "Sechs gleiche Legosteine mit acht Noppen: mehr oder weniger als eine Million Kombinationen?",
            "Six identical eight-stud LEGO bricks: more or fewer than a million ways to combine them?",
          ),
          0,
          t(
            "915.103.765! Mit einer pro Sekunde wärst du in 29 Jahren durch, ohne Schlaf.",
            "915,103,765! At one per second you'd be done in 29 years, without any sleep.",
          ),
        ),
      ]),
    },
    {
      id: "se3",
      type: "number",
      title: t("Zahlen, die keiner braucht", "Numbers Nobody Needs"),
      timer: 25,
      questions: worth(10, [
        amount(
          "se3a",
          t(
            "Angeblich kann man Papier nur siebenmal falten. Wie oft hat es eine Schülerin 2002 geschafft?",
            "They say you can only fold paper seven times. How often did a schoolgirl manage it in 2002?",
          ),
          12,
          t(
            "Mit 1,2 Kilometern Klopapier. Die passende Formel hatte sie vorher selbst ausgerechnet.",
            "With 1.2 km (4,000 feet) of toilet paper. She had worked out the formula for it herself.",
          ),
        ),
        amount(
          "se3b",
          t(
            "Reutlingen hat die engste Straße der Welt. Wie viele Zentimeter sind es an der schmalsten Stelle?",
            "The world's narrowest street is in Reutlingen, Germany. How many centimetres at its tightest?",
          ),
          31,
          t(
            "Das Straßenschild wurde rund 20 Mal geklaut. Jetzt hält es mit Spezialschrauben.",
            "The street sign was stolen about 20 times. Now it's held on with special screws.",
          ),
          "cm",
        ),
        amount(
          "se3c",
          t(
            "Wie viele Drehungen reichen immer, um einen Zauberwürfel zu lösen, egal wie verdreht er ist?",
            "How many turns are always enough to solve a Rubik's Cube, no matter how scrambled it is?",
          ),
          20,
          t(
            "Dabei gibt es 43 Trillionen Stellungen. Geprüft haben das 2010 Computer von Google.",
            "And there are 43 quintillion positions. In 2010, Google's computers checked them all.",
          ),
        ),
        amount(
          "se3d",
          t(
            "Für einen Weltrekord zog ein Vater 2019 T-Shirts übereinander an. Wie viele hat er geschafft?",
            "In 2019, a dad put on T-shirts for a world record, all at once. How many did he manage?",
          ),
          260,
          t(
            "Die Idee kam von seinem Sohn. Die letzten Shirts hatten Größe 20XL und kamen aus Indien.",
            "It was his son's idea. The last ones were size 20XL and had to be ordered from India.",
          ),
        ),
        amount(
          "se3e",
          t(
            "Auf wie viele Arten kann man eine Krawatte binden? Zwei Physiker haben es ausgerechnet.",
            "How many ways are there to knot a tie? Two physicists have worked it out.",
          ),
          85,
          t(
            "Das war 1999 in Cambridge. Später lockerte jemand die Regeln und kam auf 177.147.",
            "That was in Cambridge in 1999. Later, somebody loosened the rules and got to 177,147.",
          ),
        ),
      ]),
    },
    {
      id: "se4",
      type: "truefalse",
      title: t("Klingt wie ausgedacht", "Sounds Made Up"),
      timer: 20,
      questions: worth(10, [
        statement(
          "se4a",
          t(
            "1957 fragten Zuschauer bei der BBC nach, wie man einen eigenen Spaghettibaum zieht.",
            "In 1957, viewers asked the BBC how to grow their own spaghetti tree.",
          ),
          0,
          t(
            "Am 1. April lief dort ein Film über die Spaghetti-Ernte. Der Rat der BBC: Nudel in Tomatensoße stecken.",
            "On 1 April, it had shown a film about the spaghetti harvest. Its advice: put a sprig in tomato sauce.",
          ),
        ),
        statement(
          "se4b",
          t(
            "Über 30 Jahre lang spülte das Meer in Frankreich Garfield-Telefone an den Strand.",
            "For more than 30 years, the sea kept washing up Garfield phones in France.",
          ),
          0,
          t(
            "Sie kamen aus einem Container, der in einer Höhle klemmte. Gefunden wurde er erst 2019.",
            "They came from a shipping container stuck in a sea cave. It was only found in 2019.",
          ),
        ),
        statement(
          "se4c",
          t(
            "Die Mikrowelle macht das Essen von innen nach außen heiß.",
            "A microwave heats your food from the inside out.",
          ),
          1,
          t(
            "Die Wellen kommen nur ein paar Zentimeter weit. Deshalb ist die Lasagne außen Lava und in der Mitte Eis.",
            "The waves only get a few centimetres in. That's why lasagne is lava outside and ice in the middle.",
          ),
        ),
        statement(
          "se4d",
          t(
            "1935 warb eine Firma stolz damit, dass in ihrem Klopapier keine Splitter sind.",
            "In 1935, a company proudly advertised its toilet paper as splinter-free.",
          ),
          0,
          t(
            "Die Marke hieß Northern und kam aus den USA. An die der Konkurrenz wollen wir lieber nicht denken.",
            "The brand was Northern, from the US. We'd rather not think about the other ones.",
          ),
        ),
        statement(
          "se4e",
          t("Sudoku kommt aus Japan, wie der Name schon sagt.", "Sudoku comes from Japan, as the name tells you."),
          1,
          t(
            "1979 stand es zuerst in einem Rätselheft aus den USA, als „Number Place“. Sudoku heißt es erst seit Japan.",
            "It first appeared in an American puzzle magazine in 1979, as “Number Place”. Japan gave it its name.",
          ),
        ),
      ]),
    },
    {
      id: "se5",
      type: "spectrum",
      title: t("Krümel zählen", "Counting Crumbs"),
      timer: 25,
      questions: worth(10, [
        percent(
          "se5a",
          t(
            "Nutella ist eine Nuss-Nougat-Creme. Aber wie viel Prozent davon sind wirklich Haselnüsse?",
            "Nutella is a hazelnut spread. But what percentage of it is actually hazelnuts?",
          ),
          [t("0 %: keine Nuss", "0%: not one nut"), t("100 %: nur Nüsse", "100%: all nuts")],
          13,
          6,
          t(
            "So stand es 2026 auf dem Glas. Ganz vorn in der Liste: Zucker und Palmöl.",
            "That's what it said on the jar in 2026. Top of the list: sugar and palm oil.",
          ),
        ),
        percent(
          "se5b",
          t(
            "2001 ließen 1.000 Schulkinder Toast vom Teller rutschen. Wie viel Prozent landeten auf der Butter?",
            "In 2001, 1,000 schoolchildren let toast slide off a plate. What percentage landed butter side down?",
          ),
          [t("0 %: nie", "0%: never"), t("100 %: immer", "100%: always")],
          62,
          7,
          t(
            "Schuld ist nicht das Pech, sondern der Tisch: Von dort oben reicht es nur für eine halbe Drehung.",
            "It isn't bad luck, it's the table: from up there, the toast only has time for half a turn.",
          ),
        ),
        percent(
          "se5c",
          t(
            "Wie viel Prozent Blei stecken in der Mine von einem Bleistift?",
            "What percentage of a pencil lead is actually lead?",
          ),
          [t("0 %: gar nichts", "0%: none at all"), t("100 %: reines Blei", "100%: pure lead")],
          0,
          5,
          t(
            "Kein Krümel! Drin sind Grafit und Ton. Früher hielt man Grafit einfach für eine Art Blei.",
            "Not a crumb! It's graphite and clay. People just used to think graphite was a kind of lead.",
          ),
        ),
        percent(
          "se5d",
          t(
            "Sind Pringles Chips? Das musste ein Gericht klären. Wie viel Prozent davon sind Kartoffel?",
            "Are Pringles crisps? A court had to decide. What percentage of them is potato?",
          ),
          [t("0 %: keine Kartoffel", "0%: no potato"), t("100 %: nur Kartoffel", "100%: all potato")],
          42,
          7,
          t(
            "Urteil aus London, 2009: ja. Der Hersteller hatte das bestritten, denn auf Chips fällt dort Steuer an.",
            "In London in 2009, the verdict was yes. The makers had said no, because there's tax on crisps.",
          ),
        ),
        percent(
          "se5e",
          t(
            "Ein Institut markierte heimlich 70 Teelöffel. Wie viel Prozent waren nach fünf Monaten weg?",
            "An institute secretly marked 70 teaspoons. What percentage were gone after five months?",
          ),
          [t("0 %: alle noch da", "0%: all still there"), t("100 %: alle weg", "100%: all gone")],
          80,
          7,
          t(
            "Nach 81 Tagen war die Hälfte weg. Die Studie aus Melbourne stand wirklich in einer Ärztezeitschrift.",
            "Half of them were gone after 81 days. The study from Melbourne really was in a medical journal.",
          ),
        ),
      ]),
    },
    {
      id: "se6",
      type: "typeit",
      title: t("Die Kramschublade", "The Junk Drawer"),
      timer: 40,
      questions: worth(15, [
        puzzle(
          "se6a",
          t("Klingt tiefenentspannt, macht aber sauer. Was ist es?", "It doesn't spin, it pops. What is it?"),
          t("ZEN-TRIO", "ROTATES"),
          t("Zitrone", "Toaster"),
          t(
            "Zitronen, Citrone, Citronen, Zitronne, Zittrone, Zitrohne, Zitrones, Zitorne, Zitron, Zirtone",
            "Toasters, Toster, Toastr, Toaser, Toastar, Tostar, Toastter, Taoster, Toatser, Toaster oven, Bread toaster",
          ),
          t(
            "Im Wasser schwimmt sie, eine Limette geht unter. Probiert es aus!",
            "A student once built one from scratch. It took him nine months and £1,187.54. The original cost under £4.",
          ),
        ),
        puzzle(
          "se6b",
          t(
            "Klingt nach Fußball mit Hund. Gesucht ist etwas, das man rot-weiß bestellt. Was ist es?",
            "Ready, steady, squeak! You're looking for something cold that comes in a cone. What is it?",
          ),
          t("EM-MOPS", "MICE RACE"),
          t("Pommes", "Ice cream"),
          t(
            "Pommes frites, Pommes rot-weiß, Pommfrites, Pomfrites, Pommes Frittes, Pommes Fritz, Pomes, Pommess, Pommis, Pommies, Pomms, Pomems",
            "Ice creme, Ice creams, Ice cram, Ice crem, Ice cream cone, Ice crea, Ice craem, Ice ceam, Icre cream, Iced cream, Ice cream cones",
          ),
          t(
            "In Brügge gibt es ein ganzes Museum über Pommes. Essen kann man sie dort zum Glück auch.",
            "The proper name for brain freeze is sphenopalatine ganglioneuralgia. Go on, say it five times fast.",
          ),
        ),
        puzzle(
          "se6c",
          t(
            "So schminkt sich ein Lama. Gesucht ist aber etwas Gefülltes aus Schwaben. Was ist es?",
            "Breakfast for a hungry gorilla? Sort out the letters, and it's breakfast for you. What is it?",
          ),
          t("LAMA-TUSCHE", "SNACK APE"),
          t("Maultasche", "Pancakes"),
          t(
            "Maultaschen, Maultache, Maultachen, Maultasch, Maultashe, Maultaschn, Mautasche, Mautaschen, Mauldasche, Maultaschle, Maulltasche, Maultasce",
            "Pancake, Pancaks, Pancackes, Panckakes, Pankakes, Pancaces, Pamcakes, Panecakes, Pancaeks, Pacnakes, Panncakes, Pancace",
          ),
          t(
            "Der Legende nach versteckten Mönche darin in der Fastenzeit Fleisch, damit der liebe Gott es nicht sieht.",
            "Olney in England holds a pancake race. Legend has it that in 1445, a woman was running late for church.",
          ),
        ),
        puzzle(
          "se6d",
          t(
            "Hält den Doktor wach, dabei schläft man darauf. Was ist es?",
            "The cleverest thing in the bedroom, and you lie on it every night. What is it?",
          ),
          t("ARZT-MATE", "SMARTEST"),
          t("Matratze", "Mattress"),
          t(
            "Matratzen, Matraze, Matrazen, Mattratze, Mattraze, Matratz, Madratze, Matretze, Martratze, Matratsche, Matrtaze, Matartze",
            "Matress, Mattres, Matres, Mattresses, Mattrass, Matrass, Matteress, Mattess, Matterss, Mattrasse, Mattrees, Mattriss",
          ),
          t(
            "Das Wort kommt aus dem Arabischen und heißt: Ort, an den man etwas hinwirft. Meistens sich selbst.",
            "The word comes from Arabic: a place where something is thrown down. Usually yourself.",
          ),
        ),
        puzzle(
          "se6e",
          t(
            "Ausrede Nummer sieben, warum das Hemd so zerknittert ist. Was hätte geholfen?",
            "Every lamb should carry one when it rains. What is it?",
          ),
          t("LÜGE SIEBEN", "LAMB RULE"),
          t("Bügeleisen", "Umbrella"),
          t(
            "Bügeleissen, Bügeleise, Bügleisen, Bügeleisn, Bügeleiesn, Bügeleien, Dampfbügeleisen, Bügeleisens",
            "Umbrela, Umberella, Umbrellas, Umbella, Unbrella, Umbrealla, Umbrlla, Umbrellar, Umbralla, Umbrell, Umbarella, Ombrella",
          ),
          t(
            "Extrembügeln gibt es wirklich. Bei der ersten WM 2002 in Bayern bügelte man im Wald, im Wasser und beim Klettern.",
            "The name comes from the Latin word for shade. The first ones kept off the sun, not the rain.",
          ),
        ),
      ]),
    },
    {
      id: "se7",
      type: "choice",
      title: t("Wozu ist das denn da?", "What's That Even For?"),
      timer: 25,
      questions: worth(20, [
        choice(
          "se7a",
          t(
            "Viele Jeans haben in der Tasche noch eine winzige Tasche. Was sollte da früher hinein?",
            "Many jeans have a tiny pocket inside the front pocket. What was it made for?",
          ),
          t(
            ["Kleingeld", "Taschenuhr", "Feuerzeug", "Kaugummi"],
            ["Loose change", "Pocket watch", "Lighter", "Chewing gum"],
          ),
          1,
          t(
            "Im 19. Jahrhundert trug man die Uhr an einer Kette in der Hose. Die Uhr ist weg, die Tasche blieb.",
            "In the 19th century, men carried their watch on a chain. The watch is gone, the pocket stayed.",
          ),
        ),
        choice(
          "se7b",
          t(
            "Viele Rucksäcke haben eine Raute mit zwei Schlitzen. Was band man da ursprünglich fest?",
            "Many backpacks have a diamond patch with two slits. What did people originally tie to it?",
          ),
          t(["Brotdose", "Kompass", "Namensschild", "Eispickel"], ["Lunchbox", "Compass", "Name tag", "Ice axe"]),
          3,
          t(
            "Durch die Schlitze kam ein Seil. Heute steigen die meisten dieser Rucksäcke höchstens in den Bus.",
            "A cord went through the slits. These days, most of these backpacks only ever climb onto a bus.",
          ),
        ),
        choice(
          "se7c",
          t(
            "Unten auf vielen Zahnpastatuben ist ein farbiger Balken. Für wen ist der gedacht?",
            "Many toothpaste tubes have a coloured bar at the bottom. Who is it for?",
          ),
          t(
            ["Maschinen", "Zahnärzte", "Kinder", "Ladendetektive"],
            ["Machines", "Dentists", "Children", "Shop detectives"],
          ),
          0,
          t(
            "Ein Sensor erkennt daran, wo die Tube verschlossen und abgeschnitten wird. Ein Geheimcode ist es nicht.",
            "It tells a sensor where to seal and cut the tube. It isn't a secret code.",
          ),
        ),
        choice(
          "se7d",
          t(
            "An vielen Rolltreppen sind unten an der Seite Bürsten. Wofür sind die wirklich da?",
            "Many escalators have brushes along the sides. What are they really for?",
          ),
          t(
            ["Schuhe putzen", "Lärm dämpfen", "Abstand halten", "Staub fangen"],
            ["Cleaning shoes", "Muffling noise", "Keeping distance", "Catching dust"],
          ),
          2,
          t(
            "Sie halten die Füße vom Spalt am Rand fern. Die Schuhe putzen sich daran trotzdem alle.",
            "They keep your feet away from the gap at the side. Everybody polishes their shoes on them anyway.",
          ),
        ),
        choice(
          "se7e",
          t(
            "Viele Münzen haben feine Rillen am Rand. Wovon sollten die früher abhalten?",
            "Many coins have fine ridges around the edge. What were they meant to stop people from doing?",
          ),
          t(["Stapeln", "Abfeilen", "Durchbeißen", "Einschmelzen"], ["Stacking", "Shaving", "Biting", "Melting"]),
          1,
          t(
            "Von Gold und Silber ließ sich heimlich etwas abkratzen. Mit Rillen am Rand fiel das sofort auf.",
            "People used to scrape bits off gold and silver coins. With ridges, everybody could see it at once.",
          ),
        ),
      ]),
    },
  ],
}));
