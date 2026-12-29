/* ====================================================================
   "JUST ONE MORE ROUND!", A QUIZ FOR SHOWS (read-only built-in, offered in the studio)
   --------------------------------------------------------------------
   For people who play games and live on the internet: consoles, records,
   memes, films, streams. Facts, never a matter of taste, and nothing that one
   only knows by heart. As long and as hard as the first one (streamQuiz.js),
   round by round, and the finale is about what people have watched live.

   Every answer has been looked up twice (12/2026), and what may change has
   its date in the question.
   ==================================================================== */

import { amount, bothLanguages, choice, percent, puzzle, statement, worth } from "./streamQuestions.js";

export const STREAM_GAMES = bothLanguages((t) => ({
  id: "stream-games",
  title: t("Nur noch eine Runde!", "Just One More Round!"),
  sample: true,
  rounds: [
    {
      id: "sg1",
      type: "choice",
      title: t("Tutorial", "Tutorial"),
      timer: 25,
      questions: worth(10, [
        choice(
          "sg1a",
          t(
            "2019 brach ein Foto den Like-Rekord auf Instagram, ganz ohne Promi. Was war darauf zu sehen?",
            "In 2019, a photo without any celebrity broke Instagram's record for likes. What was in it?",
          ),
          t(["Mops", "Ei", "Döner", "Socke"], ["Pug", "Egg", "Burger", "Sock"]),
          1,
          t(
            "Ein ganz normales Ei schlug Kylie Jenner und lag fast vier Jahre vorn. Dann kam Messi mit dem WM-Pokal.",
            "A plain egg beat Kylie Jenner and stayed on top for almost four years. Then Messi lifted the World Cup.",
          ),
        ),
        choice(
          "sg1b",
          t(
            "Der Creeper in Minecraft war ein Versehen. Was wollte der Entwickler da eigentlich bauen?",
            "The Creeper in Minecraft started out as an accident. What was the developer trying to make?",
          ),
          t(["Schwein", "Baum", "Zombie", "Kaktus"], ["Pig", "Tree", "Zombie", "Cactus"]),
          0,
          t(
            "Höhe und Länge waren vertauscht. Statt den Fehler zu löschen, machte er ein Monster daraus.",
            "He mixed up its height and length. Instead of deleting it, he turned it into a monster.",
          ),
        ),
        choice(
          "sg1c",
          t(
            "YouTube fing als Seite an, auf der man sich per Video vorstellen sollte. Wozu?",
            "YouTube started out as a place to introduce yourself on video. What for?",
          ),
          t(["Jobsuche", "WG-Suche", "Dating", "Casting"], ["Job hunting", "Flat sharing", "Dating", "Casting"]),
          2,
          t(
            "Der Slogan war „Tune In, Hook Up“. Kaum jemand machte mit, also durfte bald alles hochgeladen werden.",
            "The slogan was “Tune In, Hook Up”. Hardly anybody did, so they opened it up to every kind of video.",
          ),
        ),
        choice(
          "sg1d",
          t(
            "2020 zog jemand einen Bollerwagen durch Berlin, und Google Maps meldete Stau. Was lag darin?",
            "In 2020, somebody pulled a cart through Berlin, and Google Maps saw a traffic jam. What was in it?",
          ),
          t(["Magnete", "Handys", "Bananen", "Autoreifen"], ["Magnets", "Phones", "Bananas", "Car tyres"]),
          1,
          t(
            "99 gebrauchte Handys, überall Google Maps an. Für die App sah das aus wie 99 Autos, die kaum vorankommen.",
            "99 second-hand phones, all running Google Maps. To the app, that looked like 99 cars barely moving.",
          ),
        ),
        choice(
          "sg1e",
          t(
            "Der grüne Code in „Matrix“ sieht nach großem Geheimnis aus. Woher stammen die Zeichen?",
            "The green code in The Matrix looks like a big secret. Where do the characters really come from?",
          ),
          t(
            ["Telefonbuch", "Steuererklärung", "Fahrplan", "Kochbuch"],
            ["Phone book", "Tax return", "Timetable", "Cookbook"],
          ),
          3,
          t(
            "Der Designer nahm sie aus japanischen Kochbüchern. Er sagt: Die Matrix besteht aus Sushi-Rezepten.",
            "The designer took them from Japanese cookbooks. The Matrix, he says, is made of sushi recipes.",
          ),
        ),
      ]),
    },
    {
      id: "sg2",
      type: "truefalse",
      title: t("Bug oder Feature?", "Bug or Feature?"),
      timer: 20,
      questions: worth(10, [
        statement(
          "sg2a",
          t(
            "Der grüne Hügel auf dem Hintergrundbild von Windows XP ist ein echtes Foto.",
            "The green hill on the Windows XP desktop is a real photo.",
          ),
          0,
          t(
            "Geknipst 1996 in Kalifornien, auf dem Weg zur Freundin. Kurz danach wuchs dort wieder Wein.",
            "Taken in California in 1996, on the way to see a girlfriend. Soon after, it was a vineyard again.",
          ),
        ),
        statement(
          "sg2b",
          t(
            "Die Combos in „Street Fighter II“ waren gar nicht geplant.",
            "The combos in Street Fighter II were never planned.",
          ),
          0,
          t(
            "Sie waren ein Nebeneffekt. Das Team ließ sie heimlich drin, und heute kommt kaum ein Kampfspiel ohne aus.",
            "They were a side effect. The team quietly left them in, and now hardly any fighting game does without.",
          ),
        ),
        statement(
          "sg2c",
          t(
            "Zwischen den Kontinenten läuft das meiste Internet über Satelliten.",
            "Between continents, most of the internet runs through satellites.",
          ),
          1,
          t(
            "Fast alles läuft durch Kabel am Meeresgrund. In ein paar davon haben sogar schon Haie gebissen.",
            "Almost all of it runs through cables on the sea floor. Sharks have even bitten a few of them.",
          ),
        ),
        statement(
          "sg2d",
          t(
            "Computerfehler heißen „Bugs“, weil 1947 eine Motte in einem Rechner klemmte.",
            "Computer bugs got their name from a moth that was stuck in a machine in 1947.",
          ),
          1,
          t(
            "Die Motte gab es wirklich, sie klebt bis heute im Logbuch. Aber Edison schimpfte schon 1878 über „Bugs“.",
            "The moth was real, and it's still taped into the logbook. But Edison was already moaning about bugs in 1878.",
          ),
        ),
        statement(
          "sg2e",
          t(
            "Wenn sich die Raptoren in „Jurassic Park“ anbellen, hört man Schildkröten bei der Paarung.",
            "When the raptors in Jurassic Park bark at each other, you're hearing tortoises mating.",
          ),
          0,
          t(
            "Der Sounddesigner meint: Wüssten alle, woher die Geräusche kommen, wäre der Film nicht jugendfrei.",
            "The sound designer says that if people knew where the sounds came from, the film would be rated R.",
          ),
        ),
      ]),
    },
    {
      id: "sg3",
      type: "number",
      title: t("Älter als das Internet", "Older Than the Internet"),
      timer: 25,
      questions: worth(10, [
        amount(
          "sg3a",
          t(
            "Nintendo fing nicht mit Videospielen an, sondern mit Spielkarten. In welchem Jahr war das?",
            "Nintendo didn't start out with video games but with playing cards. What year was that?",
          ),
          1889,
          t(
            "Da war das Auto gerade mal drei Jahre alt! Die Karten heißen Hanafuda, und Nintendo verkauft sie bis heute.",
            "The car was only three years old back then! The cards are called hanafuda, and Nintendo still sells them.",
          ),
        ),
        amount(
          "sg3b",
          t(
            "Zwei boxende Katzen, gefilmt in Edisons Studio: Aus welchem Jahr ist dieses Katzenvideo?",
            "Two boxing cats, filmed in Edison's studio: what year is this cat video from?",
          ),
          1894,
          t(
            "Die beiden trugen winzige Handschuhe und kamen aus einem Zirkus, in dem Katzen angeblich auch Rad fuhren.",
            "They wore tiny gloves and came from a circus where cats are said to have ridden bicycles, too.",
          ),
        ),
        amount(
          "sg3c",
          t(
            "Das älteste bekannte „OMG“ steht in einem Brief an Winston Churchill. In welchem Jahr war das?",
            "The oldest known “OMG” is in a letter to Winston Churchill. What year was that?",
          ),
          1917,
          t(
            "Geschrieben hat es ein Admiral von 76 Jahren. Die Erklärung setzte er gleich dahinter: Oh! My God!",
            "It was written by a 76-year-old admiral. He put the explanation right behind it: Oh! My God!",
          ),
        ),
        amount(
          "sg3d",
          t(
            "Der erste bekannte Spam war ein Telegramm von Londoner Zahnärzten. In welchem Jahr kam er an?",
            "The first spam we know of was a telegram from dentists in London. What year did it arrive?",
          ),
          1864,
          t(
            "Ein Empfänger war so genervt, dass er sich mit einem Leserbrief in der „Times“ beschwerte.",
            "One man was so annoyed that he wrote a letter of complaint to The Times.",
          ),
        ),
        amount(
          "sg3e",
          t(
            "Für das älteste bekannte Selfie musste ein Mann minutenlang stillhalten. In welchem Jahr war das?",
            "For the oldest known selfie, a man had to keep still for several minutes. What year was that?",
          ),
          1839,
          t(
            "Robert Cornelius machte es hinter dem Laden seiner Familie in Philadelphia. Einen Filter hatte er nicht.",
            "Robert Cornelius took it behind his family's shop in Philadelphia. No filter, obviously.",
          ),
        ),
      ]),
    },
    {
      id: "sg4",
      type: "higherlower",
      title: t("Level hoch, Level runter", "Level Up, Level Down"),
      timer: 20,
      questions: worth(10, [
        statement(
          "sg4a",
          t(
            "Im Spiel „Desert Bus“ fährst du in Echtzeit nach Las Vegas. Mehr oder weniger als 5 Stunden?",
            "In the game Desert Bus, you drive to Las Vegas in real time. Over or under 5 hours?",
          ),
          0,
          t(
            "Acht Stunden geradeaus, und eine Pause gibt es nicht. Wer ankommt, bekommt genau einen Punkt.",
            "Eight hours, dead straight, with no pause button. If you make it, you get exactly one point.",
          ),
        ),
        statement(
          "sg4b",
          t(
            "34 Jahre lang hat niemand „Tetris“ auf dem NES besiegt. War der Erste über oder unter 18?",
            "For 34 years, nobody beat Tetris on the NES. Was the first to do it over or under 18?",
          ),
          1,
          t(
            "Er war 13. Nach 38 Minuten wusste das Spiel nicht mehr weiter und fror ein.",
            "He was 13. After 38 minutes, the game didn't know what to do any more and froze.",
          ),
        ),
        statement(
          "sg4c",
          t(
            "Im Jahr 2000 bot sich Netflix einer Videothekenkette an. Für über oder unter 100 Millionen Dollar?",
            "In 2000, Netflix offered itself to a chain of video shops. For over or under $100 million?",
          ),
          1,
          t(
            "Für 50 Millionen, aber Blockbuster sagte nein. Von 9.000 Filialen blieb am Ende eine einzige übrig.",
            "For $50 million, but Blockbuster said no. Of its 9,000 shops, just one was left in the end.",
          ),
        ),
        statement(
          "sg4d",
          t(
            "Eine vergessene Rechnung führte in „EVE Online“ zur Schlacht. Schaden: über oder unter 100.000 Dollar?",
            "In EVE Online, a missed payment started a huge battle. Damage: over or under $100,000?",
          ),
          0,
          t(
            "Umgerechnet rund 300.000 echte Dollar! 2014 kämpften über 7.500 Piloten 21 Stunden um ein System.",
            "About $300,000 when you convert it to real money! In 2014, over 7,500 pilots fought for 21 hours.",
          ),
        ),
        statement(
          "sg4e",
          t(
            "Das ganze „Super Mario Bros.“ von 1985: Braucht es mehr oder weniger als ein Megabyte?",
            "All of Super Mario Bros. from 1985: does it take up more or less than one megabyte?",
          ),
          1,
          t(
            "Ganze 40 Kilobyte. Ein einziges Foto auf deinem Handy ist locker dreißigmal so groß.",
            "Just 40 kilobytes. A single photo on your phone is easily 30 times that size.",
          ),
        ),
      ]),
    },
    {
      id: "sg5",
      type: "spectrum",
      title: t("Ladebalken", "Loading Bar"),
      timer: 25,
      questions: worth(10, [
        percent(
          "sg5a",
          t(
            "2012 wertete jemand 3,4 Millionen geleakte vierstellige Codes aus. Wie viel Prozent waren 1234?",
            "In 2012, somebody analysed 3.4 million leaked four-digit codes. What percentage were 1234?",
          ),
          [t("0 %: kein einziger", "0%: not one"), t("100 %: alle", "100%: all of them")],
          11,
          5,
          t(
            "Mehr als jeder zehnte! Auf Platz zwei: 1111. Falls deine PIN gerade dran war: Zeit für eine neue.",
            "More than one in ten! In second place: 1111. If your PIN just came up, it's time for a new one.",
          ),
        ),
        percent(
          "sg5b",
          t(
            "Wie viel Prozent aller Spiele von vor 2010 waren 2023 in den USA nicht mehr im Handel?",
            "What percentage of games from before 2010 were no longer on sale in the US in 2023?",
          ),
          [t("0 %: alle noch da", "0%: all still there"), t("100 %: alle weg", "100%: all gone")],
          87,
          7,
          t(
            "Fast neun von zehn. Da hilft nur noch der Flohmarkt oder die Kiste auf dem Dachboden.",
            "Almost nine in ten. Your best bet is a flea market, or that box in the attic.",
          ),
        ),
        percent(
          "sg5c",
          t(
            "1994 erschien das erste Werbebanner im Internet. Wie viel Prozent der Leute klickten darauf?",
            "The first banner ad on the web appeared in 1994. What percentage of people clicked on it?",
          ),
          [t("0 %: niemand", "0%: nobody"), t("100 %: alle", "100%: everybody")],
          44,
          8,
          t(
            "Fast jeder Zweite! Heute klickt meistens nicht mal einer von hundert.",
            "Almost every other person! Today it's usually fewer than one in a hundred.",
          ),
        ),
        percent(
          "sg5d",
          t(
            "Das Emoji, das vor Lachen weint: Wie viel Prozent aller Emojis in Großbritannien waren das 2015?",
            "The emoji that's crying with laughter: what percentage of all emoji used in the UK was it in 2015?",
          ),
          [t("0 %: keins", "0%: none"), t("100 %: alle", "100%: all of them")],
          20,
          7,
          t(
            "Jedes fünfte! Das Oxford-Wörterbuch machte es zum Wort des Jahres, ganz ohne Buchstaben.",
            "One in five! Oxford Dictionaries made it Word of the Year, without a single letter in it.",
          ),
        ),
        percent(
          "sg5e",
          t(
            "In AGB stand: Wir bekommen dein erstes Kind. Wie viel Prozent der Testpersonen haben das übersehen?",
            "The small print said: we get your first-born child. What percentage of the test users missed that?",
          ),
          [t("0 %: niemand", "0%: nobody"), t("100 %: alle", "100%: everybody")],
          98,
          5,
          t(
            "Die meisten lasen nicht mal eine Minute. Zum Glück gehörten die AGB zu einem erfundenen Netzwerk.",
            "Most of them read for less than a minute. Luckily, the social network didn't really exist.",
          ),
        ),
      ]),
    },
    {
      id: "sg6",
      type: "typeit",
      title: t("Titel mit Glitch", "Glitched Titles"),
      timer: 40,
      questions: worth(15, [
        puzzle(
          "sg6a",
          t(
            "Davon hat Mario genug. Gesucht ist sein blauer Rivale, der lieber Ringe sammelt. Wer ist es?",
            "Mario has plenty of these. You're looking for his blue rival, who prefers rings. Who is it?",
          ),
          t("COINS", "COINS"),
          t("Sonic", "Sonic"),
          t(
            "Sonic the Hedgehog, Sonic Hedgehog, Sonic der Igel, Sonik, Sonnic, Sonick, Sonci, Super Sonic",
            "Sonic the Hedgehog, Sonic Hedgehog, Sonic the Hedgehock, Sonik, Sonnic, Sonick, Sonci, Super Sonic",
          ),
          t(
            "Nach ihm heißt sogar ein Gen: Sonic Hedgehog. Das haben auch wir Menschen.",
            "There's even a gene named after him: Sonic hedgehog. Humans have it, too.",
          ),
        ),
        puzzle(
          "sg6b",
          t(
            "Obst aus Amerika? Nein, ein Spiel, in dem einer an Bord nur so tut, als wäre er nett. Welches?",
            "Filming people asleep? No, it's about a yellow fellow who never stops eating. Which game is it?",
          ),
          t("US-MANGO", "NAP CAM"),
          t("Among Us", "Pac-Man"),
          t(
            "Amoung Us, Amung Us, Amog Us, Amongst Us, Amon Us, Among As, Amang Us, Ammong Us, Amongs Us, Emong Us",
            "Packman, Pacmen, Puckman, Pakman, Pacmann, Packmen, Ms Pac-Man, Pacman game, Pacamn, Pamcan",
          ),
          t(
            "2018 spielten es gerade mal 30 bis 50 Leute gleichzeitig. Weltberühmt wurde es 2020, durch Streams.",
            "In Japan, he was called Puck Man. For America they changed it, because they feared vandals with a pen.",
          ),
        ),
        puzzle(
          "sg6c",
          t(
            "Was du anderen antust, kommt zurück, meistens als blauer Panzer. Welches Spiel ist das?",
            "Dragons, shouting, and an arrow in the knee, all at your own risk. Which game is it?",
          ),
          t("KARMA-TRIO", "MY RISK"),
          t("Mario Kart", "Skyrim"),
          t(
            "Super Mario Kart, Mario Cart, Super Mario Cart, Mario Kard, Mario Card, Mario Karts, Mario Kart 8, Mario Kart World, Mario Kart Wii, Mario Krat, Maro Kart, Marion Kart",
            "The Elder Scrolls Skyrim, Elder Scrolls Skyrim, The Elder Scrolls V Skyrim, Elder Scrolls V Skyrim, Elder Scrolls 5 Skyrim, Elder Scrolls V, Skyrym, Skirim, Skyrimm, Skryim, Skyram, Skyrin",
          ),
          t(
            "Im ersten Entwurf saß ein Unbekannter in Latzhose im Kart. Dann setzte jemand Mario hinein.",
            "They even made a version for smart speakers, without any pictures. It was a joke, and it really worked.",
          ),
        ),
        puzzle(
          "sg6d",
          t(
            "Klingt nach Bullerbü, ist aber bockschwer. Welches Spiel ist gemeint?",
            "No cover will help you: one of these heroes is a gorilla with glasses. Which game is it?",
          ),
          t("E. LINDGREN", "WHAT COVER?"),
          t("Elden Ring", "Overwatch"),
          t(
            "Elden Rings, Eldering, Elder Ring, Eldan Ring, Eldin Ring, Eldem Ring, Elten Ring, Eldon Ring, Elden Rign, Eldenrink, Elten Rink",
            "Overwatch 2, Overwacht, Overwatsch, Overwach, Owerwatch, Overwath, Overwhatch, Overwtach, Overwarch, OW, OW2",
          ),
          t(
            "Die Vorgeschichte stammt von George R. R. Martin, dem Mann, der auch „Game of Thrones“ erfunden hat.",
            "It was built from the leftovers of Titan, a game that was cancelled after seven years of work.",
          ),
        ),
        puzzle(
          "sg6e",
          t(
            "Zum Nachtisch: hundert Leute auf einer Insel, und nur einer bleibt übrig. Welches Spiel ist das?",
            "No opera here: a hundred people land on an island, and only one is left. Which game is it?",
          ),
          t("TORTE, FIN", "FIT TENOR"),
          t("Fortnite", "Fortnite"),
          t(
            "Fortnight, Fortnit, Fortnide, Fornite, Fortnaite, Fortnyte, Fortnait, Fortnie, Fortnitte, Forntite, Vortnite, Fortnite Battle Royale",
            "Fortnight, Fortnit, Fornite, Fortnyte, Fortnie, Fotnite, Fortnitte, Forntite, Fortnigt, Fortnute, Fortnte, Fortnite Battle Royale",
          ),
          t(
            "Eigentlich baute man darin Festungen gegen Zombies. Der Modus, den alle kennen, entstand in zwei Monaten.",
            "At first, you built forts against zombies. The mode everybody knows was made in just two months.",
          ),
        ),
      ]),
    },
    {
      id: "sg7",
      type: "choice",
      title: t("Wer guckt denn so was?", "Who Even Watches This?"),
      timer: 25,
      questions: worth(20, [
        choice(
          "sg7a",
          t(
            "1993 ging eine der ersten Webcams der Welt ins Netz. Was zeigte sie den ganzen Tag?",
            "In 1993, one of the world's first webcams went online. What did it show all day long?",
          ),
          t(["Parkplatz", "Drucker", "Kaffeekanne", "Schildkröte"], ["Car park", "Printer", "Coffee pot", "Tortoise"]),
          2,
          t(
            "So lief in Cambridge niemand umsonst zur leeren Kanne. 2001 wurde sie für über 3.000 Pfund versteigert.",
            "That way, nobody in Cambridge walked to an empty pot for nothing. In 2001, it was sold for over £3,000.",
          ),
        ),
        choice(
          "sg7b",
          t(
            "2007 streamte jemand sein ganzes Leben, per Kamera an der Kappe. Was wurde aus seiner Seite?",
            "In 2007, a man with a camera on his cap streamed his whole life. What did his site turn into?",
          ),
          ["TikTok", "Snapchat", "Zoom", "Twitch"],
          3,
          t(
            "Sie hieß Justin.tv. Die Ecke für Spiele wurde so groß, dass sie 2011 eine eigene Seite bekam.",
            "It was called Justin.tv. The corner for games got so big that it was given its own site in 2011.",
          ),
        ),
        choice(
          "sg7c",
          t(
            "2016 sahen 20.000 Leute live zu, wie Fußgänger in Newcastle nicht weiterkamen. Was war im Weg?",
            "In 2016, 20,000 people watched live as pedestrians in Newcastle got stuck. What was in their way?",
          ),
          t(["Drehtür", "Pfütze", "Gans", "Rasensprenger"], ["Revolving door", "Puddle", "Goose", "Lawn sprinkler"]),
          1,
          t(
            "Bald kamen Leute extra deswegen vorbei, einer mit Luftmatratze, einer mit Surfbrett.",
            "Soon people were turning up just for that, one with an air bed, another with a surfboard.",
          ),
        ),
        choice(
          "sg7d",
          t(
            "2020 bat ein Aquarium in Tokio um Videoanrufe für seine einsamen Tiere. Für welche?",
            "In 2020, an aquarium in Tokyo asked people to video call its lonely animals. Which ones?",
          ),
          t(["Aale", "Pinguine", "Kraken", "Seepferdchen"], ["Eels", "Penguins", "Octopuses", "Seahorses"]),
          0,
          t(
            "Ohne Besucher hatten die Röhrenaale vergessen, dass Menschen harmlos sind, und versteckten sich im Sand.",
            "With no visitors around, the garden eels had forgotten that humans are harmless, and hid in the sand.",
          ),
        ),
        choice(
          "sg7e",
          t(
            "2023 spielten Fische live im Netz „Pokémon“, dann stürzte das Spiel ab. Was machten sie?",
            "In 2023, some fish were playing Pokémon live online when the game crashed. What did they do?",
          ),
          t(
            ["Fotos posten", "Nintendo anrufen", "Einkaufen", "Spiel löschen"],
            ["Post photos", "Call Nintendo", "Go shopping", "Delete the game"],
          ),
          2,
          t(
            "Beim Schwimmen lösten sie Tasten aus und luden 500 Yen auf, mit der Kreditkarte ihres Besitzers.",
            "Swimming around, they pressed buttons and topped up 500 yen with their owner's credit card.",
          ),
        ),
      ]),
    },
  ],
}));
