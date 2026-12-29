/* ====================================================================
   PRIVACY, in German (privacy.en.js says the same in English)
   --------------------------------------------------------------------
   Every sentence has to be true for the app as it is. Whoever changes what
   is stored, sent or loaded from elsewhere changes it here as well, in both
   languages. legal.test.js compares them with the code: storage, servers,
   commands and hours.

   A section is {id, title, body}; what a body may consist of is described
   in components/legal/Prose.jsx. The id is part of the address
   (#/privacy/viewers), and streamers have such links in their panels.
   ==================================================================== */

/**
 * @param {object} site
 * @param {{email: string}} site.operator see data/operator.js
 * @param {boolean} site.database Is there a player database?
 * @param {boolean} site.login Can a host connect a Twitch account?
 */
export function privacy({ operator, database, login }) {
  const me = operator.email ? `[${operator.email}](mailto:${operator.email})` : "die Adresse im [Impressum](#/imprint)";
  return [
    {
      id: "short",
      title: "Das Wichtigste in einer Minute",
      body: [
        {
          list: [
            "**Das Quiz läuft in deinem Browser.** Es gibt keine Werbung und keine Besucherstatistik, und zum Mitspielen brauchst du hier kein Konto.",
            `**Was du baust und spielst, liegt auf deinem Gerät.** Ein [Knopf](#/privacy/device) löscht alles davon.${
              database
                ? " Spieler, ihre Ergebnisse und die Quizze angemeldeter Hosts stehen außerdem in einer [Datenbank](#/privacy/database)."
                : ""
            }`,
            "**Spielen Handys oder ein Fernseher mit, gehen Namen und Antworten übers Internet:** zu Hause [unverschlüsselt](#/privacy/home), in Shows vor Publikum [verschlüsselt](#/privacy/shows).",
            "**Karten, Clips und manche Bilder kommen von anderen.** [Diese Firmen](#/privacy/others) erfahren dabei deine IP-Adresse, und YouTube und Spotify setzen Cookies.",
            "**Spielt ein Chat mit, zählt das Spiel die Antworten darin.** Deinen Namen zeigt es normalerweise erst, wenn du dich dafür meldest, und mit `!raus` bist du [ganz draußen](#/privacy/viewers).",
          ],
        },
      ],
    },
    {
      id: "who",
      title: "Wer ist verantwortlich?",
      body: [
        { slot: "operator" },
        "Zwei Dinge liegen bei anderen. Was in einem Chat passiert, der mitspielt, verantwortet der Streamer, [in dessen Kanal du schreibst](#/privacy/viewers), zusammen mit dem Host der Show. Und was Firmen wie Google oder Spotify mit dem machen, was sie [über dich erfahren](#/privacy/others), verantworten sie selbst.",
      ],
    },
    {
      id: "device",
      title: "Was merkt sich mein Gerät?",
      body: [
        "Nur, was das Spiel braucht. Es liegt im Speicher deines Browsers, und eigene Cookies setzt diese Seite nicht.",
        {
          table: {
            head: ["Was", "Wozu", "Wie lange"],
            rows: [
              {
                group: "looks",
                name: "Einstellungen",
                more: `Sprache, hell oder dunkel, Version, Ton, was du im Bedienfeld einer Show zugeklappt hast${database ? ", und ob du ohne Datenbank hostest" : ""}`,
                cells: [
                  "damit alles so ist, wie du es verlassen hast",
                  "bis du sie löschst, das Zugeklappte nur, bis du den Tab schließt",
                ],
              },
              {
                group: "quizzes",
                name: "Deine Quizze",
                more: "alles, was du gebaut oder importiert hast",
                cells: ["damit du sie wiederfindest", "bis du sie löschst"],
              },
              {
                group: "game",
                name: "Das laufende Spiel",
                more: "mit Namen und Punkten, dazu die Namen, die du zuletzt eingetippt hast",
                cells: [
                  "damit ihr nach einem Neuladen weiterspielen könnt",
                  "das Spiel bis zu seinem Ende, die Namen bis zum nächsten",
                ],
              },
              {
                group: "evenings",
                name: "Die Bestenliste",
                more: "Namen und Punkte der letzten 200 Spiele",
                cells: ["damit ihr noch wisst, wer gewonnen hat", "bis du sie leerst"],
              },
              {
                group: "room",
                name: "Als Host: der offene Raum",
                more: "sein Code und sein Passwort",
                cells: ["damit er ein Neuladen übersteht", "bis du ihn schließt oder einen neuen aufmachst"],
              },
              {
                group: "phone",
                name: "Beim Mitspielen: wer du bist",
                more: "eine zufällige Nummer, und auf dem Handy dein letzter Beitritt mit Name, Figur, Farbe, Team, Raum und dessen Passwort",
                cells: [
                  "damit das Spiel dich wiedererkennt, wenn dein Gerät kurz weg war",
                  "die Nummer, bis du sie löschst, der Beitritt, bis du auf die Tür tippst („Verlassen“) oder die Seite nach mehr als einem Tag wieder öffnest",
                ],
              },
              ...(database
                ? [
                    {
                      group: "database",
                      name: "Dein Spieler aus der Datenbank",
                      more: "[wer du dort bist](#/privacy/database) und eine zufällige Sitzungsnummer, als Host deine Anmeldung",
                      cells: ["damit du nicht jedes Mal neu wählen musst", "bis du es löschst oder dich abmeldest"],
                    },
                  ]
                : []),
              {
                group: "studio",
                name: "Als Host einer Show: das Studio",
                more: "Einstellungen, Links, wann dein Bild zuletzt in OBS war, welches Quiz du wann gespielt hast, die [Gäste und Mods](#/privacy/shows), die du reingelassen hast, zufällige Nummern derer, die du rausgeschickt hast, und Runden aus [Antworten deines Chats](#/privacy/viewers)",
                cells: [
                  "damit du OBS nur einmal einrichtest und nach einem Neuladen noch alle drin sind",
                  "bis du es löschst, Gäste, Mods und solche Runden bis zum Ende der Show; beendet sie niemand, verfallen sie nach 12 Stunden",
                ],
              },
              {
                group: "show",
                name: "Als Host einer Show: was gerade läuft",
                more: "wer im Chat mitspielt, mit Punkten und letzten Antworten, wer [nicht mitspielen will](#/privacy/viewers), ob das Bild zugedeckt ist und dass die Show in diesem Tab offen ist",
                cells: [
                  "damit ein Neuladen niemanden seine Punkte kostet",
                  "bis zum Ende der Show; beendet sie niemand, verfällt es nach 12 Stunden",
                ],
              },
              ...(login
                ? [
                    {
                      group: "twitch",
                      name: "Als Host einer Show: dein Twitch-Zugang",
                      more: "nur wenn du [dein Konto verbunden](#/privacy/twitch) hast",
                      cells: ["damit ein Neuladen dich nicht abmeldet", "bis du den Tab schließt"],
                    },
                  ]
                : []),
              {
                group: "guest",
                name: "Als Gast oder Mod einer Show",
                more: "dein Link, eine zufällige Nummer, Name, Kanal, Figur und Einstellungen, wie weit du an der Tür gekommen bist und welche Kamera du eingeschaltet hast",
                cells: [
                  "damit der Host dich nach einem Neuladen wiedererkennt, deine Kamera dann von allein wieder angeht und du beim nächsten Mal nichts neu eintippst",
                  "der Link, die Kamera und der Name eines Mods höchstens, bis du den Tab schließt, alles andere, bis du es löschst",
                ],
              },
            ],
          },
        },
        { slot: "forget" },
        "An das, was YouTube, Spotify und VDO.Ninja in deinem Browser speichern, kommt diese Seite nicht heran. Das löschst du in den Einstellungen deines Browsers. Und was nur bis zum Schließen des Tabs gemerkt wird, bringt dein Browser vielleicht wieder mit, wenn du ihn einen geschlossenen Tab zurückholen lässt.",
      ],
    },
    {
      id: "home",
      title: "Was geht übers Internet, wenn wir zu Hause spielen?",
      body: [
        `Spielt ihr an einem einzigen Bildschirm, bleibt alles in deinem Browser, bis auf [Karten, Clips und Bilder](#/privacy/others)${
          database ? " und die [Sicherung deiner Quizze](#/privacy/database)" : ""
        }.`,
        "Sobald Handys, ein Fernseher oder die Fernbedienung dabei sind, müssen die Geräte miteinander reden. Das tun sie über zwei öffentliche Server, die jeder kostenlos benutzen darf: einen von **HiveMQ** (Deutschland) und einen von **EMQ** (USA, mit einer Mutterfirma in China). Alle Geräte sind mit beiden verbunden, falls einer ausfällt. Dort kommt vorbei, was ihr spielt: Namen, Figuren, Antworten und Punkte, dazu die Fragen und die Bilder, die du selbst in ein Quiz geladen hast.",
        {
          tone: "careful",
          title: "Zu Hause ist das nicht verschlüsselt.",
          box: [
            "Der Weg zu den beiden Servern ist gesichert, auf den Servern selbst liegt aber alles offen. Dort kann jeder mithören, auch ohne die vier Zeichen eures Raums zu kennen. Ein Passwort hält Fremde vom Mitspielen ab, macht den Raum aber nicht unlesbar, und es wird selbst unverschlüsselt mitgeschickt.",
            "Nehmt also Spitznamen, kein Passwort, das ihr auch woanders benutzt, und schreibt nichts, was niemand sonst wissen darf. Die Betreiber der Server raten selbst davon ab, Persönliches darüber zu schicken.",
          ],
        },
        "Die Server reichen jede Nachricht nur weiter, das Spiel bittet sie nie, etwas aufzuheben. Sie erfahren aber die IP-Adresse jedes Geräts. Was sie mitschreiben, steht in ihren eigenen Datenschutzerklärungen: [HiveMQ](https://www.hivemq.com/legal/privacy-policy/), [EMQ](https://www.emqx.com/en/policy/privacy-policy).",
      ],
    },
    {
      id: "viewers",
      title: "Ich schreibe im Chat mit. Was weiß das Spiel über mich?",
      body: [
        "Spielt ein Streamer dieses Quiz mit seinem Chat, liest das Spiel den öffentlichen Chat mit, von der Vorbereitung bis zum Ende der Show. Das passiert im Browser des Hosts, also des Streamers, der die Show macht. Verantwortlich ist der Streamer, in dessen Kanal du schreibst, zusammen mit dem Host. Ich betreibe nur diese Seite und bekomme davon nichts: keine Nachrichten, keine Namen, keine Zahlen.",
        {
          tone: "say",
          title: "Du willst nicht mitspielen? Schreib `!raus` in den Chat.",
          box: [
            "`!out` und `!quizstop` gehen genauso. Deine Punkte sind dann weg, dein Name verschwindet aus dem Bild, und nichts, was du schreibst, wird noch gezählt. Einen Grund brauchst du nicht.",
            "Das gilt bis zum Ende der Show. Mit `!dabei` bist du wieder drin, und dann darf auch dein Name ins Bild. Wen die Mods sperren oder in den Timeout schicken, den vergisst das Spiel ebenfalls.",
          ],
        },
        {
          table: {
            head: ["Was", "Wozu", "Wie lange"],
            rows: [
              {
                name: "Deine Nachrichten",
                cells: [
                  "Das Spiel schaut nach, ob eine Antwort drinsteht, die Zahl aus dem Bild oder ein Befehl wie `!raus`. Der Host sieht die neuesten neben dem Spiel, um darauf einzugehen",
                  "nur, bis neuere sie verdrängen; gespeichert werden sie nicht",
                ],
              },
              {
                name: "Deine Antwort",
                more: "mit deinem Namen und deiner Twitch-Nummer. Wo man Wörter tippt, gilt fast jede kurze Nachricht als eine. Was am häufigsten kommt, können auch der Host und die Mods lesen, ohne Namen",
                cells: [
                  "damit jeder nur einmal zählt, auch wenn der Stream hinterherhinkt",
                  "bis zur Auflösung, und noch eine Frage länger; die letzte eines Quiz bis zum Ende der Show",
                ],
              },
              {
                name: "Deine Punkte",
                more: "mit deinem Namen",
                cells: [
                  "für die Top-Zuschauer",
                  "bis zum Ende der Show; beendet sie niemand, verfallen sie nach 12 Stunden",
                ],
              },
              {
                name: "Wann du geschrieben hast",
                more: "das erste und das letzte Mal, mit deiner Twitch-Nummer, und wie weit der Stream bei dir hinterherhinkt",
                cells: [
                  "damit der Host sieht, wie viele da sind, und der Chat genug Zeit bekommt",
                  "bis zum Ende der Show",
                ],
              },
              {
                name: "Ob du zu den Stammgästen gehörst",
                more: "Abo, VIP, Mod oder schon vor dem Start etwas geschrieben",
                cells: ["damit der Host nur Stammgäste zählen lassen kann", "bis zum Ende der Show"],
              },
              {
                name: "Dass du nicht mitspielen willst",
                more: "nur deine Twitch-Nummer, und ob der Host deinen Namen ausgeblendet hatte",
                cells: ["damit es dabei bleibt", "bis zum Ende der Show"],
              },
              {
                name: "Was du in einer Umfrage antwortest",
                more: "wenn der Host seinen Chat etwas fragt",
                cells: [
                  "Aus den häufigsten Antworten wird eine Quizrunde",
                  "deine Twitch-Nummer, bis der Host die Umfrage schließt; die Antworten bis zum Ende der Show, aber ohne Namen",
                ],
              },
            ],
          },
        },
        { h: "Wann steht mein Name im Bild?" },
        "Normalerweise erst, wenn du dich selbst dafür meldest: Schreib vor dem Start die Zahl aus dem Bild in den Chat, oder irgendwann `!dabei`. Bis dahin zählt deine Antwort mit, aber dein Name bleibt unsichtbar. Der Host kann auch gar keine Namen zeigen oder die von allen, die mitspielen. Was davon gilt, sollte unter dem Stream stehen, sonst frag den Streamer. Neben einer falschen Antwort steht nie ein Name. Kommt ein Raid, kann der Host den Kanal, von dem er kommt, im Bild begrüßen.",
        { h: "Was bleibt danach übrig?" },
        `Im Spiel nichts, was zu dir führt: kein Profil, keine Statistik, keine Rangliste über mehrere Shows oder Kanäle hinweg. Nichts davon kommt in die Bestenliste${
          database ? " oder in die Spielerdatenbank" : ""
        }. Andere Streamer, die mitspielen, sehen aus deinem Chat nur Summen. Was im Stream zu sehen war, bleibt allerdings in Aufzeichnungen und Clips, bis der Streamer sie löscht. Und der Host kann sich die Namen der Besten kopieren, zum Beispiel weil es etwas zu gewinnen gab.`,
        "Für den Chat selbst und dein Twitch-Konto gilt die [Datenschutzerklärung von Twitch](https://legal.twitch.com/en/legal/privacy-notice/).",
      ],
    },
    {
      id: "shows",
      title: "Was gilt für Gäste und Hosts in Shows?",
      body: [
        { h: "Als Gast" },
        `Dein Name, deine Figur, deine Punkte und nach jeder Frage auch deine Antwort stehen im Bild, also im Stream und in seinen Aufzeichnungen, dazu deine Kamera, wenn du sie einschaltest, und dein Chat unter deinem Namen, wenn er mitspielt. Deinen Kanal sehen auch der Host und die Mods.${
          login
            ? " Hat der Host sein Twitch-Konto verbunden, kann das Spiel deinen Namen und deine Punkte auch auf seinem Kanal nennen, zum Beispiel im Chat, oder dort deinen Kanal empfehlen."
            : ""
        } Ein Spitzname reicht. Von den Zuschauern siehst du nur Summen.`,
        "Die Räume von Shows sind verschlüsselt. Die beiden [öffentlichen Server](#/privacy/home) erfahren weiterhin die IP-Adresse deines Geräts, aber nicht, was gespielt wird. Lesen kann das nur, wer einen Link zur Show hat. Gib deinen also nicht weiter und zeig ihn nicht im Stream. Auch der Verlauf deines Browsers merkt ihn sich vielleicht.",
        "Auf dieser Seite geht deine Kamera erst an, wenn du auf den Knopf dafür drückst, und sie sendet nie Ton. Dann ist sie in jedem Stream zu sehen, der das Bild der Show zeigt: beim Host und bei Gästen, die selbst streamen. Das Bild läuft über [VDO.Ninja](#/privacy/others). Hast du sie nicht selbst ausgeschaltet, geht sie von allein wieder an: nach einem Neuladen, wenn der Stecker wieder steckt oder die Verbindung wieder da ist. Aus ist sie, sobald du sie ausschaltest, den Tab schließt oder der Host die Show beendet. Macht der Host nur sein Fenster zu, geht sie nach zwei Minuten aus.",
        "Deine Seite misst mit, wie lange Nachrichten unterwegs sind, damit der Buzzer für alle fair ist, und der Host sieht, ob bei dir alles läuft. Beendet er die Show, vergisst sein Browser dich.",
        { h: "Als Mod" },
        "Deinen Namen sieht nur der Host. Er kommt nie ins Bild, und auch die anderen Mods erfahren ihn nicht. Du siehst die Lösungen vor allen anderen, die Gäste mit ihren Kanälen und was die Chats am häufigsten antworten, aber keine Namen von Zuschauern. Sonst gilt für dich dasselbe wie für Gäste: Der Raum ist verschlüsselt, dein Link ist nur für dich, und beendet der Host die Show, vergisst sein Browser dich.",
        { h: "Als Host" },
        "Für deine Show bist du verantwortlich, auch gegenüber den Leuten im Chat. Du entscheidest, welche Chats mitspielen und ob Namen im Bild stehen. Stell deshalb den Infotext aus dem Studio in ein Panel unter deinem Stream und pinn die Zeile zum Mitspielen an. Dann weiß jeder, was passiert und wie er rauskommt.",
        "Namen von Zuschauern gehen nur in dein eigenes Sendebild, nie an Gäste oder Mods. Jeden davon kannst du jederzeit ausblenden oder vergessen lassen, und wenn du die Show beendest, sind alle gelöscht. Auf deinem Gerät bleiben nur die Einstellungen und die Links des Studios. Für Gäste gibt es nach jeder Show einen neuen Link, wenn du den alten nicht behalten willst. Die anderen gelten auch für spätere Shows: Ist einer in falsche Hände geraten, mach im Studio einen neuen.",
        ...(database
          ? [
              "Die [Spielerdatenbank](#/privacy/database) bleibt in Shows aus: keine Liste von Spielern, keine Ergebnisse.",
            ]
          : []),
      ],
    },
    {
      id: "twitch",
      title: "Muss ich mein Twitch-Konto verbinden?",
      body: [
        `Nein, das muss niemand, auch kein Host. Einen öffentlichen Chat kann das Spiel ohne Anmeldung lesen. Der Browser des Hosts verbindet sich dafür direkt mit Twitch, und Twitch erfährt seine IP-Adresse und welcher Chat gelesen wird.${
          login ? "" : " Auf dieser Seite lässt sich auch gar kein Konto verbinden."
        }`,
        ...(login
          ? [
              "Als Host kannst du dein Konto verbinden, wenn das Spiel dir mehr abnehmen soll, zum Beispiel die Zeile zum Mitspielen in deinen Chat zu schreiben. Welche Rechte es dafür möchte, zeigt dir Twitch, bevor du zustimmst.",
              {
                list: [
                  "Dein Passwort gibst du nur bei Twitch ein. Das Spiel bekommt es nie zu sehen.",
                  "Den Zugang, den es stattdessen bekommt, behält es nur in dem Tab, in dem das Studio offen ist. Er geht an niemanden außer Twitch.",
                  "Es liest damit die Chats, die mitspielen, und tut sonst nur, was du im Studio eingeschaltet hast. Was es in deinem Namen in den Chat schreibt, beginnt immer mit `[Quiz-Bot]`.",
                  "Trennen kannst du die Verbindung jederzeit im Studio. Deine Erlaubnis merkt sich Twitch, bis du sie in den [Einstellungen von Twitch](https://www.twitch.tv/settings/connections) entfernst.",
                ],
              },
            ]
          : []),
      ],
    },
    ...(database
      ? [
          {
            id: "database",
            title: "Was steht in der Spielerdatenbank?",
            body: [
              "Damit du beim nächsten Quiz wiedererkannt wirst und es eine ewige Bestenliste gibt, wählst du beim Beitreten einen Spieler oder legst einen neuen an. Die Daten liegen bei Supabase, einem Anbieter von Datenbanken.",
              {
                table: {
                  head: ["Was", "Wer es sehen kann"],
                  rows: [
                    {
                      name: "Dein Spieler",
                      more: "Name, Figur und Farbe",
                      cells: ["jeder, der eine Beitrittsseite öffnet"],
                    },
                    {
                      name: "Deine Ergebnisse",
                      more: "Quiz, Punkte, Sieg, Team, Raum und Zeitpunkt",
                      cells: ["jeder; daraus entsteht die ewige Bestenliste"],
                    },
                    {
                      name: "Deine PIN",
                      more: "falls du eine setzt",
                      cells: ["niemand; gespeichert ist nur ein Prüfwert, aus dem man sie nicht ablesen kann"],
                    },
                    {
                      name: "Von Hosts, die sich anmelden",
                      more: "die E-Mail-Adresse, ein Prüfwert des Passworts und eine Sicherung jedes Quiz, das sie speichern",
                      cells: ["nur ich"],
                    },
                  ],
                },
              },
              "Nimm also einen Spitznamen. Ein Ablaufdatum gibt es nicht, aber eine Nachricht an mich genügt, und ich lösche deinen Spieler samt Ergebnissen oder, als Host, deine Anmeldung samt Sicherungen.",
              "Auch ohne Spieler ist die Datenbank beteiligt: Diese Seite fragt bei jedem Öffnen nach, ob sie erreichbar ist, und fürs Beitreten und für die Statistik bekommt dein Gerät eine zufällige Sitzungsnummer. Supabase erfährt dabei deine IP-Adresse ([Datenschutzerklärung](https://supabase.com/privacy)).",
            ],
          },
        ]
      : []),
    {
      id: "others",
      title: "Welche anderen Firmen bekommen etwas mit?",
      body: [
        "Manches, was auf dem Bildschirm steht, liegt auf fremden Servern. Wer dort etwas lädt, verrät ihnen immer seine IP-Adresse, seinen Browser, die Uhrzeit und dass die Anfrage von dieser Seite kommt, aber nie den Code eures Raums. Gefragt wirst du vorher nicht, außer bei deiner Kamera. Wer das nicht möchte, spielt Quizze ohne Clips, Karten und verlinkte Bilder.",
        {
          table: {
            head: ["Wer", "Wann", "Gut zu wissen"],
            rows: [
              {
                name: "YouTube",
                more: "Google Ireland Limited, Irland",
                cells: [
                  "Sobald eine Frage mit einem YouTube-Clip aufgeht, noch bevor jemand auf Play drückt. Nur auf dem Bildschirm, der den Ton macht",
                  "Google setzt Cookies, die bis zu sechs Monate bleiben, und fragt auch seine Werbeserver. Diese Seite nutzt die YouTube API Services: Es gelten die [Nutzungsbedingungen von YouTube](https://www.youtube.com/t/terms) und die [Datenschutzerklärung von Google](https://www.google.com/policies/privacy)",
                ],
              },
              {
                name: "Spotify",
                more: "Spotify AB, Schweden",
                cells: [
                  "Genauso, sobald eine Frage mit einem Spotify-Clip aufgeht",
                  "Spotify setzt Cookies, die bis zu einem Jahr bleiben. [Datenschutzerklärung](https://www.spotify.com/de/legal/privacy-policy/)",
                ],
              },
              {
                name: "Esri",
                more: "USA",
                cells: [
                  "Bei Kartenfragen, auf allen Bildschirmen und auch auf den Handys, und im Quiz-Editor",
                  "Esri sieht, welcher Teil der Karte geladen wird. Keine Cookies. [Datenschutzerklärung](https://www.esri.com/en-us/privacy/privacy-statements/privacy-statement)",
                ],
              },
              {
                name: "Mapillary",
                more: "Meta Platforms Ireland Limited, Irland",
                cells: [
                  "Bei Kartenfragen mit Straßenansicht: auf Fernseher und Fernbedienung sofort, beim Host erst, wenn er sie öffnet, und im Quiz-Editor",
                  "Keine Cookies. Meta erlaubt Mapillary erst ab 16 Jahren. [Datenschutzerklärung](https://www.mapillary.com/privacy)",
                ],
              },
              {
                name: "Verlinkte Bilder, Töne und Videos",
                more: "auf welchem Server auch immer sie liegen",
                cells: [
                  "Wenn jemand in einem Quiz etwas von anderswo verlinkt hat: auf allen Bildschirmen und im Quiz-Editor, aber nicht auf den Handys",
                  "Die mitgelieferten Quizze holen Flaggen von flagcdn.com, Bilder zu League of Legends von Riot Games und Porträts von ESPN, der NFL-Assistent im Editor auch welche von der NFL selbst",
                ],
              },
              {
                name: "OpenStreetMap",
                more: "OpenStreetMap Foundation, Großbritannien",
                cells: [
                  "Nur im Quiz-Editor, wenn du einen Ort suchst",
                  "Dorthin gehen deine Suchwörter. [Datenschutzerklärung](https://osmfoundation.org/wiki/Privacy_Policy)",
                ],
              },
              {
                name: "Twitch",
                more: "Twitch Interactive, Inc., USA",
                cells: [
                  login
                    ? "Nur in Shows, im Browser des Hosts: um Chats zu lesen, und für das, was er mit [seinem Konto](#/privacy/twitch) eingeschaltet hat"
                    : "Nur in Shows, im Browser des Hosts, solange das Spiel Chats liest",
                  "Twitch sieht, welche Chats das sind. [Datenschutzerklärung](https://legal.twitch.com/en/legal/privacy-notice/)",
                ],
              },
              {
                name: "VDO.Ninja",
                more: "SKINDEEP.AI Inc., Kanada",
                cells: [
                  "Nur in Shows, für die der Host die Kameras der Gäste darüber holt: im Sendebild, sobald ein Gast drin ist, auf deiner Seite als Gast erst, wenn du deine Kamera einschaltest",
                  "Dein Bild geht verschlüsselt und ohne Ton über einen Server von VDO.Ninja, damit niemand sonst in der Show deine IP-Adresse erfährt. Dein Gerät und die, auf denen das Bild gezeigt wird, verraten einander dabei Browser und System, deins auch Grafikkarte, Prozessor und Akkustand. VDO.Ninja hebt das Bild nicht auf, deine IP-Adresse aber meist 7 bis 30 Tage. In deinem Browser merkt es sich gut ein Jahr lang, welche Kamera du genommen hast, und eine Stunde lang, welche Server es dafür gibt. Erst ab 16 Jahren. [Datenschutzerklärung](https://docs.vdo.ninja/help/privacy-and-security-details/vdo.ninja-privacy-policy)",
                ],
              },
            ],
          },
        },
        "In Shows laden auch das Sendebild und die Seiten der Gäste und Mods, was gerade zu sehen ist. YouTube, Spotify und fremde Ton- und Videodateien bleiben dort aus, bis der Host einen Clip im Studio einschaltet. Auch Bilder von Servern, die das Spiel nicht kennt, erscheinen dort erst, wenn der Host den Server erlaubt.",
        "Einige der hier genannten Firmen sitzen außerhalb der EU, die meisten davon in den USA, und auch die anderen können Daten dorthin weitergeben. Großbritannien und Kanada schützen Daten nach Ansicht der EU gut genug, in den USA gilt das nur für Firmen auf [dieser Liste](https://www.dataprivacyframework.gov/list). Was die übrigen dafür tun, steht in ihren Datenschutzerklärungen.",
        "Schriften, Symbole, Musik und Geräusche bringt die Seite selbst mit. Dafür wird nichts bei Google oder sonst wem geladen.",
      ],
    },
    {
      id: "hosting",
      title: "Wo liegt diese Seite?",
      body: [
        "Bei GitHub Pages, einem Dienst von GitHub (GitHub B.V. in Amsterdam und GitHub, Inc. in San Francisco). Öffnest du die Seite, erfährt GitHub deine IP-Adresse und speichert sie, um den Dienst zu schützen. Ich selbst bekomme davon nichts zu sehen. Für Daten, die dabei in die USA gehen, hat sich GitHub dem EU-US Data Privacy Framework angeschlossen. Mehr dazu in der [Datenschutzerklärung von GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).",
      ],
    },
    {
      id: "rights",
      title: "Welche Rechte habe ich?",
      body: [
        "Das meiste erledigst du selbst, sofort und ohne zu fragen: [alles auf deinem Gerät löschen](#/privacy/device) und im Chat `!raus` schreiben.",
        `Außerdem darfst du jederzeit erfahren, was über dich gespeichert ist, eine Kopie davon bekommen (auf Wunsch als Datei, mit der auch andere Programme etwas anfangen können), es berichtigen, einschränken oder löschen lassen. Schreib dafür an ${me}.`,
        {
          tone: "say",
          title: "Du darfst jederzeit widersprechen.",
          box: [
            `Alles, was hier auf einem berechtigten Interesse beruht, kannst du ablehnen (Art. 21 DSGVO). Im Chat genügt \`!raus\`, für alles andere eine Nachricht an ${me}.`,
          ],
        },
        "Bist du mit etwas nicht einverstanden, kannst du dich auch bei einer [Datenschutzbehörde](https://www.datenschutzkonferenz-online.de/datenschutzaufsichtsbehoerden.html) beschweren, zum Beispiel bei der deines Bundeslands.",
        "Angeben musst du hier nichts, außer irgendeinem Namen, wenn du mitspielen willst. Und kein Computer entscheidet etwas über dich, außer ob deine Antwort stimmt.",
        { h: "Auf welcher Grundlage?" },
        {
          table: {
            head: ["Wofür", "Grundlage"],
            rows: [
              {
                name: "Die Seite selbst",
                more: "sie ausliefern, Räume verbinden, Karten, Bilder und Clips zeigen",
                cells: [
                  "mein berechtigtes Interesse, ein Quiz anzubieten, das man zusammen spielen kann (Art. 6 Abs. 1 Buchst. f DSGVO)",
                ],
              },
              {
                name: "Was sich dein Gerät merkt",
                cells: [
                  "nötig für das, worum du das Spiel bittest, und deshalb ohne Einwilligung erlaubt (§ 25 Abs. 2 Nr. 2 TDDDG)",
                ],
              },
              {
                name: "Eine Show",
                more: "Gäste, Mods, Chats, die mitspielen, und Namen im Bild",
                cells: [
                  "das berechtigte Interesse des Streamers, mit ihnen und seinem Publikum zu spielen (Art. 6 Abs. 1 Buchst. f DSGVO)",
                ],
              },
              {
                name: "Deine Kamera in einer Show",
                cells: [
                  "deine Einwilligung: Du schaltest sie selbst ein, und ausschalten kannst du sie jederzeit (Art. 6 Abs. 1 Buchst. a DSGVO)",
                ],
              },
              ...(login
                ? [
                    {
                      name: "Ein verbundenes Twitch-Konto",
                      cells: ["der Host hat selbst darum gebeten (Art. 6 Abs. 1 Buchst. b DSGVO)"],
                    },
                  ]
                : []),
              ...(database
                ? [
                    {
                      name: "Die Spielerdatenbank",
                      cells: [
                        "mein berechtigtes Interesse daran, dass Spieler wiederkommen können und es eine gemeinsame Bestenliste gibt (Art. 6 Abs. 1 Buchst. f DSGVO)",
                      ],
                    },
                  ]
                : []),
            ],
          },
        },
      ],
    },
    {
      id: "contact",
      title: "Noch Fragen?",
      body: [
        `Schreib an ${me}. Geht es um eine Show, frag den Streamer, in dessen Chat du geschrieben hast, oder den Host: Was das Spiel gerade über dich weiß, steht nur im Browser des Hosts.`,
      ],
    },
  ];
}
