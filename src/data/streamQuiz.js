/* ====================================================================
   A QUIZ FOR THE FIRST SHOW (read-only built-in, offered in the studio)
   --------------------------------------------------------------------
   Seven short rounds in about 25 minutes, for a streamer who plays against
   their own chat, perhaps with a guest or two. Every round is one that a chat
   can play by typing: a letter, a number, a word. No clips and no pictures,
   so there is nothing in it that a stream may not show.

   In German and in English: quiz content is not translated by the i18n
   catalogs, so both live here side by side, and `t(german, english)` picks
   one while building. The word puzzles differ, of course.

   Every answer has been looked up twice (12/2026). Whoever changes a question
   looks at what a chat would type: lib/stream/votes.js reads an option, its
   letter or its number, and the first word that fits.
   ==================================================================== */

const choice = (id, q, options, correct, note) => ({ id, q, options, correct, note });
/** True or false, more or less: 0 is the first of the two. */
const statement = (id, q, correct, note) => ({ id, q, correct, note });
const year = (id, q, answer, note) => ({ id, q, answer, unit: "", note });
const percent = (id, q, [left, right], target, band, note) => ({ id, q, left, right, target, band, note });
/** The letters of the answer in another order, and how else it may be written. */
const puzzle = (id, q, letters, answer, spellings, note) => ({
  id,
  q,
  letters,
  answer,
  accept: spellings.split(", "),
  note,
});
const worth = (points, questions) => questions.map((q) => ({ ...q, points }));

const build = (id, t) => ({
  id,
  title: t("Chat, stimmt das?", "Chat, Is This Real?"),
  sample: true,
  rounds: [
    {
      id: "st1",
      type: "choice",
      title: t("Tierisch schräg", "Animals Being Weird"),
      timer: 25,
      questions: worth(10, [
        choice(
          "s1a",
          t(
            "Eines dieser Tiere kommt ganz ohne Gehirn durchs Leben. Welches?",
            "One of these animals gets through life without a brain. Which one?",
          ),
          t(["Eichhörnchen", "Krabbe", "Seestern", "Tintenfisch"], ["Squirrel", "Crab", "Starfish", "Octopus"]),
          2,
          t(
            "Seesterne haben Nerven in jedem Arm, aber kein Gehirn. Schöne Grüße von Patrick aus Bikini Bottom!",
            "Starfish have nerves in every arm, but no brain. Patrick from Bikini Bottom says hi!",
          ),
        ),
        choice(
          "s1b",
          t(
            "Ein Dreifinger-Faultier klettert nur etwa einmal die Woche vom Baum. Was will es da unten?",
            "A three-toed sloth only climbs down from its tree about once a week. What does it do down there?",
          ),
          t(["Trinken", "Aufs Klo", "Baden", "Gras fressen"], ["Drink", "Poop", "Bathe", "Eat grass"]),
          1,
          t(
            "Warum es das nicht einfach von oben erledigt, darüber streitet die Wissenschaft bis heute.",
            "Why doesn't it just go from up there? Scientists are still arguing about that.",
          ),
        ),
        choice(
          "s1c",
          t(
            "Zucker ist an dieses Haustier verschwendet: Es kann Süßes gar nicht schmecken. Welches ist es?",
            "Sugar is wasted on this pet: it can't taste anything sweet. Which one is it?",
          ),
          t(["Hund", "Hamster", "Kaninchen", "Katze"], ["Dog", "Hamster", "Rabbit", "Cat"]),
          3,
          t(
            "Katzen fehlt der Sensor für Zucker. Wenn deine trotzdem Eis liebt, dann wohl wegen des Fetts.",
            "Cats lack the sensor for sugar. If yours loves ice cream, it's probably after the fat.",
          ),
        ),
        choice(
          "s1d",
          t(
            "Bauern in Afrika schützen ihre Felder mit winzigen Tieren vor Elefanten. Welche sind das?",
            "Which tiny animals do farmers in Africa use to keep elephants off their fields?",
          ),
          t(["Bienen", "Mäuse", "Frösche", "Geckos"], ["Bees", "Mice", "Frogs", "Geckos"]),
          0,
          t(
            "Rund ums Feld hängen Bienenstöcke am Zaun. Elefanten hassen Bienen, und den Honig gibt es gratis dazu.",
            "Beehives hang along the fence. Elephants hate bees, and the farmers get free honey on top.",
          ),
        ),
        choice(
          "s1e",
          t(
            "Forscher in Botswana sagen: Wildhunde stimmen ab, ob das Rudel jagen geht. Was zählt als Stimme?",
            "Researchers in Botswana say wild dogs vote on whether to go hunting. What counts as a vote?",
          ),
          t(
            ["Gähnen", "Pfote heben", "Niesen", "Schwanzwedeln"],
            ["Yawning", "Raising a paw", "Sneezing", "Tail wagging"],
          ),
          2,
          t(
            "Je mehr geniest wird, desto eher geht es los. Macht der Chef mit, reichen schon ein paar Nieser.",
            "The more sneezes, the more likely they are to go. If the boss joins in, just a few will do.",
          ),
        ),
      ]),
    },
    {
      id: "st2",
      type: "truefalse",
      title: t("Mensch, echt jetzt?", "Are Humans for Real?"),
      timer: 20,
      questions: worth(10, [
        statement(
          "s2a",
          t(
            "Nase zuhalten, Mund zu: Man kann trotzdem zehn Sekunden lang einen Ton summen.",
            "Pinch your nose and shut your mouth: you can still hum a note for ten seconds.",
          ),
          1,
          t(
            "Probiert es aus: Beim Summen muss die Luft durch die Nase raus. Nach ein paar Sekunden ist Schluss.",
            "Try it: when you hum, the air has to leave through your nose. After a few seconds, it's over.",
          ),
        ),
        statement(
          "s2b",
          t("Ein Mann hatte einmal 68 Jahre lang Schluckauf.", "A man once had the hiccups for 68 years."),
          0,
          t(
            "Charles Osborne aus den USA, von 1922 bis 1990. Dann hörte es plötzlich auf, und keiner weiß, warum.",
            "Charles Osborne of Iowa had them from 1922 to 1990. Then they suddenly stopped, and nobody knows why.",
          ),
        ),
        statement(
          "s2c",
          t(
            "Babys haben schon bei der Geburt genauso große Augen wie Erwachsene.",
            "Babies are born with eyes just as big as an adult's.",
          ),
          1,
          t(
            "Das hört man oft, aber die Augen wachsen mit: von knapp 17 auf etwa 24 Millimeter.",
            "You hear that a lot, but eyes do grow: from about 17 to 24 millimetres.",
          ),
        ),
        statement(
          "s2d",
          t("Zähne sind Knochen.", "Teeth are bones."),
          1,
          t(
            "Sie sind vor allem aus Dentin und Zahnschmelz. Ein gebrochener Knochen heilt, Zahnschmelz wächst nie nach.",
            "They're mostly dentine and enamel. A broken bone heals, but lost enamel never grows back.",
          ),
        ),
        statement(
          "s2e",
          t(
            "Wer eine neue Niere bekommt, hat danach meistens drei.",
            "After a kidney transplant, you usually have three kidneys.",
          ),
          0,
          t(
            "Die alten bleiben einfach drin. Die neue kommt weiter unten in den Bauch.",
            "The old ones simply stay in. The new one goes lower down in the belly.",
          ),
        ),
      ]),
    },
    {
      id: "st3",
      type: "number",
      title: t("Zeitreise für Nerds", "Time Travel for Nerds"),
      timer: 25,
      questions: worth(10, [
        year(
          "s3a",
          t(
            "Für zwei Pizzen hat jemand mal 10.000 Bitcoin bezahlt. In welchem Jahr war das?",
            "Somebody once paid 10,000 bitcoins for two pizzas. What year was that?",
          ),
          2010,
          t(
            "Am 22. Mai 2010 in Florida. Damals waren die Coins zusammen rund 40 Dollar wert.",
            "On 22 May 2010 in Florida. Back then, all those coins were worth about $40.",
          ),
        ),
        year(
          "s3b",
          t(
            "Über eine Million Leute haben per Twitch-Chat gemeinsam Pokémon durchgespielt. In welchem Jahr war das?",
            "Over a million people in one Twitch chat beat a Pokémon game together. What year was that?",
          ),
          2014,
          t(
            "Ab Februar 2014 tippten alle durcheinander Befehle. Nach gut 16 Tagen war das Spiel geschafft.",
            "From February 2014 on, everybody typed commands at once. After 16 days, the game was beaten.",
          ),
        ),
        year(
          "s3c",
          t(
            "Das Erste, was auf eBay verkauft wurde, war ein kaputter Laserpointer. In welchem Jahr war das?",
            "The first thing ever sold on eBay was a broken laser pointer. What year was that?",
          ),
          1995,
          t(
            "Für 14,83 Dollar. Und ja, der Käufer wusste, dass das Ding kaputt war.",
            "It went for $14.83. And yes, the buyer knew it was broken.",
          ),
        ),
        year(
          "s3d",
          t(
            "Der allererste Anruf mit einem Handy ging an die Konkurrenz. In welchem Jahr war das?",
            "The very first call from a handheld mobile phone went to a rival company. What year was that?",
          ),
          1973,
          t(
            "Am 3. April 1973 in New York. Das Telefon wog über ein Kilo.",
            "On 3 April 1973 in New York. The phone weighed more than a kilo.",
          ),
        ),
        year(
          "s3e",
          t(
            "Das Fax ist älter als das Telefon. In welchem Jahr wurde das erste Faxgerät patentiert?",
            "The fax is older than the telephone. In which year was the first fax machine patented?",
          ),
          1843,
          t(
            "Von Alexander Bain aus Schottland, 33 Jahre vor Bells Telefon. Theoretisch hätte ein Samurai Abraham Lincoln ein Fax schicken können.",
            "By Alexander Bain of Scotland, 33 years before Bell's telephone. In theory, a samurai could have faxed Abraham Lincoln.",
          ),
        ),
      ]),
    },
    {
      id: "st4",
      type: "higherlower",
      title: t("Mehr oder weniger Erde", "Earth, More or Less"),
      timer: 20,
      questions: worth(10, [
        statement(
          "s4a",
          t(
            "Einer der längsten Ortsnamen der Welt kommt aus Neuseeland. Mehr oder weniger als 40 Buchstaben?",
            "One of the longest place names in the world is in New Zealand. Over or under 40 letters?",
          ),
          0,
          t(
            "85! So heißt ein Hügel. Taumatawhakatangihanga ist nur der Anfang. Selbst die kürzere amtliche Form hat 57.",
            "85! It's the name of a hill. Taumatawhakatangihanga is only the beginning. Even the shorter official form has 57.",
          ),
        ),
        statement(
          "s4b",
          t(
            "Einmal um die Erde sind es rund 40.000 km. Hat Kanada mehr oder weniger Küste?",
            "Once around the Earth is about 40,000 km (25,000 miles). Does Canada have more or less coastline?",
          ),
          0,
          t(
            "Über 200.000 km, so viel wie kein anderes Land. Das reicht mindestens fünfmal um die Erde.",
            "Over 200,000 km, more than any other country. That's at least five times around the Earth.",
          ),
        ),
        statement(
          "s4c",
          t(
            "Der kürzeste Linienflug der Welt verbindet zwei schottische Inseln. Mehr oder weniger als 5 Minuten?",
            "The world's shortest scheduled flight links two Scottish islands. Over or under 5 minutes?",
          ),
          1,
          t(
            "Etwa zwei Minuten für 2,7 km. Mit gutem Rückenwind dauert der Flug nicht mal eine.",
            "About two minutes for 2.7 km (1.7 miles). With a good tailwind, it takes less than one.",
          ),
        ),
        statement(
          "s4d",
          t(
            "Frankreich und Brasilien haben eine gemeinsame Grenze, kein Witz. Mehr oder weniger als 300 km?",
            "France shares a border with Brazil, no joke. Is it more or less than 300 km (190 miles) long?",
          ),
          0,
          t(
            "Rund 700 km, in Französisch-Guayana in Südamerika. Das ist Frankreichs längste Landgrenze.",
            "About 700 km (430 miles), in French Guiana in South America. It's France's longest land border.",
          ),
        ),
        statement(
          "s4e",
          t(
            "Der Amazonas fließt quer durch Südamerika. Führen mehr oder weniger als 10 Brücken darüber?",
            "The Amazon runs right across South America. How many bridges cross it: over or under 10?",
          ),
          1,
          t(
            "Keine einzige! Ringsum ist Regenwald, man nimmt das Boot. Die Brücke bei Manaus führt über einen Nebenfluss.",
            "Not a single one! It's rainforest all around, so people go by boat. The bridge at Manaus crosses a tributary.",
          ),
        ),
      ]),
    },
    {
      id: "st5",
      type: "spectrum",
      title: t("100 Prozent geraten", "100 Percent Guesswork"),
      timer: 25,
      questions: worth(10, [
        percent(
          "s5a",
          t("Wie viel Prozent aller Menschen sind Linkshänder?", "What percentage of people are left-handed?"),
          [t("0 %: niemand", "0%: nobody"), t("100 %: alle", "100%: everybody")],
          10,
          5,
          t(
            "Etwa jeder Zehnte. Das zeigen Daten von über zwei Millionen Menschen.",
            "About one in ten, according to data from more than two million people.",
          ),
        ),
        percent(
          "s5b",
          t(
            "Wie viel Prozent einer rohen Kartoffel sind einfach nur Wasser?",
            "What percentage of a raw potato is just plain water?",
          ),
          [t("0 %: staubtrocken", "0%: bone dry"), t("100 %: reines Wasser", "100%: pure water")],
          79,
          7,
          t(
            "Fast vier Fünftel. Eine Kartoffel ist also praktisch ein Getränk.",
            "Nearly four fifths. A potato is practically a drink.",
          ),
        ),
        percent(
          "s5c",
          t(
            "Wie viel Prozent deiner Knochen stecken in deinen Händen und Füßen?",
            "What percentage of your bones are in your hands and feet?",
          ),
          [t("0 %: kein einziger", "0%: not a single one"), t("100 %: alle", "100%: all of them")],
          51,
          7,
          t(
            "Mehr als die Hälfte: 106 von 206 Knochen. Und nein, Zähne zählen nicht mit.",
            "More than half: 106 out of 206 bones. And no, teeth don't count.",
          ),
        ),
        percent(
          "s5d",
          t(
            "Riesige Städte, Neonlicht, volle Züge. Aber wie viel Prozent von Japan sind Wald?",
            "Giant cities, neon lights, packed trains. But what percentage of Japan is forest?",
          ),
          [t("0 %: kein Baum", "0%: not a tree"), t("100 %: nur Wald", "100%: all forest")],
          67,
          8,
          t(
            "Zwei Drittel. Viele Berge dort sind einfach zu steil zum Bauen.",
            "Two thirds. Many of the mountains there are simply too steep to build on.",
          ),
        ),
        percent(
          "s5e",
          t(
            "50 Leute in einem Chat: Wie hoch ist die Chance, dass mindestens zwei am selben Tag Geburtstag haben?",
            "50 people in a chat: what's the chance that at least two of them share a birthday?",
          ),
          [t("0 %: unmöglich", "0%: impossible"), t("100 %: garantiert", "100%: guaranteed")],
          97,
          5,
          t(
            "97 Prozent! Schon bei 23 Leuten steht es fifty-fifty.",
            "97 percent! With just 23 people, it's already fifty-fifty.",
          ),
        ),
      ]),
    },
    {
      id: "st6",
      type: "typeit",
      title: t("Länder im Mixer", "Countries in a Blender"),
      timer: 40,
      questions: worth(15, [
        puzzle(
          "s6a",
          t(
            "Klingt nach einer netten alten Dame, ist aber ein Land in Nordafrika. Welches?",
            "Half cow, half crocodile? No, it's a country in North Africa. Which one?",
          ),
          t("OMA KORK", "MOO CROC"),
          t("Marokko", "Morocco"),
          t(
            "Königreich Marokko, Marroko, Marrokko, Maroko, Marocco, Morocco, Marocko, Morokko, Marroco, Marrocko",
            "Kingdom of Morocco, Morroco, Morrocco, Moroco, Marocco, Marokko, Moracco, Marroco, Maroc, Marrocco",
          ),
          t(
            "In Marokko klettern sogar Ziegen auf Bäume, weil ihnen die Früchte so gut schmecken.",
            "In Morocco, even the goats climb trees, because they love the fruit.",
          ),
        ),
        puzzle(
          "s6b",
          t(
            "Davon leben Streamer. Gesucht ist aber ein Urlaubsland an der Adria. Welches?",
            "Elvis has left the building. Now he's on a tiny tropical island. Which country is he in?",
          ),
          t("REAKTION", "MAD ELVIS"),
          t("Kroatien", "Maldives"),
          t(
            "Republik Kroatien, Croatia, Hrvatska, Kroatia, Kroazien, Croatien, Kroatein",
            "The Maldives, Maldive Islands, Maldive, Maledives, Malediven, Maldivas, Maldivies",
          ),
          t(
            "Auch die Krawatte kommt von dort: Sie ist nach kroatischen Reitern benannt.",
            "The whole country is made up of about 1,200 small coral islands.",
          ),
        ),
        puzzle(
          "s6c",
          t(
            "So fängt mancher Stream an. Und welches Land in den Anden steckt darin?",
            "Sounds like Japan, but it's a country further south. Which one?",
          ),
          t("O, BIN LIVE!", "TV ANIME"),
          t("Bolivien", "Vietnam"),
          t(
            "Bolivia, Bolievien, Bollivien, Bolivjen, Boliwien, Bolovien, Bolvien",
            "Veitnam, Vietman, Vietnan, Vetnam, Vitnam, Vietnahm",
          ),
          t(
            "Dort liegt die größte Salzfläche der Welt. Nach dem Regen wird sie zum riesigen Spiegel.",
            "It has the world's largest known cave. It's so big that a jungle grows inside it.",
          ),
        ),
        puzzle(
          "s6d",
          t(
            "Das braucht jeder Kanal. Aber welches riesige Land mit sehr wenigen Menschen steckt darin?",
            "Don't panic, there are no lions here. It's a huge country with very few people. Which one?",
          ),
          t("MEIN LOGO", "OMG A LION"),
          t("Mongolei", "Mongolia"),
          t("Die Mongolei, Mongolia, Mongolai, Mongolien", "Mongolei, Mongollia, Mangolia, Mongalia, Mongola"),
          t(
            "Die Hauptstadt Ulaanbaatar gilt als die kälteste der Welt.",
            "Ulaanbaatar is known as the coldest capital city in the world.",
          ),
        ),
        puzzle(
          "s6e",
          t(
            "Lieber nicht! Von hier flog der erste Mensch ins All, und nein, es ist nicht Russland. Welches Land?",
            "No rocket needed: this African country is really named after shrimp. Which one is it?",
          ),
          t("HACKST NASA?", "MOON RACE"),
          t("Kasachstan", "Cameroon"),
          t(
            "Kazachstan, Kasachstahn, Kasakhstan, Kazakhstan, Kasachtan, Kasastan, Kasachistan, Kazakstan, Kasakstan, Kasaschstan",
            "Cameroun, Camaroon, Cameron, Cameroom, Kamerun, Camerun, Camroon, Cammeroon, Kameroon",
          ),
          t(
            "Juri Gagarin startete 1961 in Baikonur, damals Sowjetunion, heute Kasachstan.",
            "Portuguese sailors found a river full of them and called it Rio dos Camarões, the River of Shrimp.",
          ),
        ),
      ]),
    },
    {
      id: "st7",
      type: "choice",
      title: t("Finale im Weltall", "The Final Frontier"),
      timer: 25,
      questions: worth(20, [
        choice(
          "s7a",
          t(
            "Einer unserer Planeten hätte fast Georgs Stern geheißen. Welcher?",
            "One of our planets was very nearly called George's Star. Which one?",
          ),
          t(["Neptun", "Uranus", "Saturn", "Mars"], ["Neptune", "Uranus", "Saturn", "Mars"]),
          1,
          t(
            "So nannte ihn sein Entdecker, zu Ehren des britischen Königs. Im Ausland kam das nicht gut an.",
            "That's what its discoverer called it, in honour of the British king. It didn't go down well abroad.",
          ),
        ),
        choice(
          "s7b",
          t(
            "Was bei einer Sternschnuppe verglüht, ist meistens etwa so groß wie ein …",
            "What burns up in a shooting star is usually about the size of a …",
          ),
          t(["Haus", "Auto", "Fußball", "Sandkorn"], ["House", "Car", "Basketball", "Grain of sand"]),
          3,
          t(
            "Selten ist es größer als eine Erbse. So hell wird es nur, weil es mit irrem Tempo in unsere Luft rast.",
            "It's rarely bigger than a pea. It only shines so brightly because it hits the air at crazy speed.",
          ),
        ),
        choice(
          "s7c",
          t(
            "Ein Astronaut schmuggelte 1965 etwas in seinem Raumanzug ins All. Was war es?",
            "In 1965, an astronaut smuggled something into space in his spacesuit. What was it?",
          ),
          t(
            ["Teddybär", "Gummiente", "Sandwich", "Kartenspiel"],
            ["Teddy bear", "Rubber duck", "Sandwich", "Deck of cards"],
          ),
          2,
          t(
            "Mit Corned Beef. Es fing an zu krümeln, und im US-Kongress gab es Ärger.",
            "Corned beef, to be precise. It started to crumble, and Congress was not amused.",
          ),
        ),
        choice(
          "s7d",
          t(
            "Auf dem Mars geht die Sonne unter. In welcher Farbe leuchtet der Himmel um sie herum?",
            "The Sun is setting on Mars. What colour is the sky right around it?",
          ),
          t(["Rot", "Blau", "Grün", "Lila"], ["Red", "Blue", "Green", "Purple"]),
          1,
          t(
            "Genau umgekehrt wie bei uns. Der feine Staub hält das blaue Licht nah bei der Sonne.",
            "The exact opposite of Earth. The fine dust in the air keeps the blue light close to the Sun.",
          ),
        ),
        choice(
          "s7e",
          t(
            "Dein Auto fährt mit Tempo 100 senkrecht nach oben. Wie lange brauchst du bis ins All?",
            "You're driving straight up into the sky at 100 km/h (62 mph). How long until you're in space?",
          ),
          t(["1 Stunde", "1 Tag", "1 Woche", "1 Monat"], ["1 hour", "1 day", "1 week", "1 month"]),
          0,
          t(
            "Das All beginnt etwa 100 km über uns. Für viele ist das Meer weiter weg.",
            "Space begins about 100 km (62 miles) above us. For many people, the sea is further away.",
          ),
        ),
      ]),
    },
  ],
});

/** One per language of the interface. */
export const STREAM_QUIZZES = {
  de: build("stream-de", (de) => de),
  en: build("stream-en", (de, en) => en),
};
