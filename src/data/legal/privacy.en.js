/* ====================================================================
   PRIVACY, in English (privacy.de.js says the same in German)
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
  const me = operator.email
    ? `[${operator.email}](mailto:${operator.email})`
    : "the address in the [imprint](#/imprint)";
  return [
    {
      id: "short",
      title: "The essentials in one minute",
      body: [
        {
          list: [
            "**The quiz runs in your browser.** There are no ads and no visitor statistics, and you don't need an account here to play along.",
            `**What you build and play is kept on your own device.** One [button](#/privacy/device) deletes all of it.${
              database
                ? " Players, their results and the quizzes of signed-in hosts are also in a [database](#/privacy/database)."
                : ""
            }`,
            "**When phones or a TV join in, names and answers travel over the internet:** [unencrypted](#/privacy/home) at home, [encrypted](#/privacy/shows) in shows with an audience.",
            "**Maps, clips and some pictures come from others.** [These companies](#/privacy/others) learn your IP address, and YouTube and Spotify set cookies.",
            "**When a chat plays along, the game counts the answers in it.** Normally it only shows your name once you have asked for it, and `!out` takes you [out completely](#/privacy/viewers).",
          ],
        },
      ],
    },
    {
      id: "who",
      title: "Who is responsible?",
      body: [
        { slot: "operator" },
        "Two things are up to others. What happens in a chat that plays along is the responsibility of the streamer [in whose channel you write](#/privacy/viewers), together with the host of the show. And what companies like Google or Spotify do with what they [learn about you](#/privacy/others) is their own responsibility.",
      ],
    },
    {
      id: "device",
      title: "What does my device remember?",
      body: [
        "Only what the game needs. It is kept in your browser's storage, and this page sets no cookies of its own.",
        {
          table: {
            head: ["What", "What for", "How long"],
            rows: [
              {
                group: "looks",
                name: "Settings",
                more: `language, light or dark, version, sound, what you have folded away in the panel of a show${database ? ", and whether you host without the database" : ""}`,
                cells: [
                  "so that everything is the way you left it",
                  "until you delete them; what you have folded away, only until you close the tab",
                ],
              },
              {
                group: "quizzes",
                name: "Your quizzes",
                more: "everything you have built or imported",
                cells: ["so that you find them again", "until you delete them"],
              },
              {
                group: "game",
                name: "The game in progress",
                more: "with names and points, and the names you typed in last",
                cells: [
                  "so that you can go on after a reload",
                  "the game until it is over, the names until the next one",
                ],
              },
              {
                group: "evenings",
                name: "The leaderboard",
                more: "names and points of the last 200 games",
                cells: ["so that you still know who won", "until you clear it"],
              },
              {
                group: "room",
                name: "As a host: the open room",
                more: "its code and its passphrase",
                cells: ["so that it survives a reload", "until you close it or open a new one"],
              },
              {
                group: "phone",
                name: "When you play along: who you are",
                more: "a random number, and on a phone the last game you joined, with name, character, colour, team, room and its passphrase",
                cells: [
                  "so that the game recognises you after your device was gone for a moment",
                  "the number until you delete it, the rest until you tap the door (“Leave”) or open the page again after more than a day",
                ],
              },
              ...(database
                ? [
                    {
                      group: "database",
                      name: "Your player from the database",
                      more: "[who you are there](#/privacy/database) and a random session number; as a host, that you are signed in",
                      cells: ["so that you don't have to choose again every time", "until you delete it or sign out"],
                    },
                  ]
                : []),
              {
                group: "studio",
                name: "As the host of a show: the studio",
                more: "settings, links, when your picture was last in OBS, which quiz you have played when, the [guests and mods](#/privacy/shows) you have let in, random numbers of those you have sent away, and rounds made of [your chat's answers](#/privacy/viewers)",
                cells: [
                  "so that you set up OBS only once, and everybody is still in after a reload",
                  "until you delete it, guests, mods and such rounds until the show is over; if nobody ends it, they expire after 12 hours",
                ],
              },
              {
                group: "show",
                name: "As the host of a show: what is going on",
                more: "who plays along in the chat, with points and latest answers, who [doesn't want to play](#/privacy/viewers), whether the picture is covered, and that the show is open in this tab",
                cells: [
                  "so that a reload costs nobody their points",
                  "until the show is over; if nobody ends it, it expires after 12 hours",
                ],
              },
              ...(login
                ? [
                    {
                      group: "twitch",
                      name: "As the host of a show: the access to your Twitch account",
                      more: "only if you have [connected it](#/privacy/twitch)",
                      cells: ["so that a reload doesn't log you out", "until you close the tab"],
                    },
                  ]
                : []),
              {
                group: "guest",
                name: "As a guest or mod of a show",
                more: "your link, a random number, name, channel, character and settings, how far you have got at the door, and which camera you have switched on",
                cells: [
                  "so that the host recognises you after a reload, your camera then comes back on by itself, and next time you needn't type it all again",
                  "the link, the camera and a mod's name until you close the tab at the latest, everything else until you delete it",
                ],
              },
            ],
          },
        },
        { slot: "forget" },
        "This page can't get at what YouTube, Spotify and VDO.Ninja store in your browser. You delete that in your browser's settings. And what is only kept until you close the tab may come back with it if you let your browser reopen a tab that was closed.",
      ],
    },
    {
      id: "home",
      title: "What goes over the internet when we play at home?",
      body: [
        `If you all play on one single screen, everything stays in your browser, apart from [maps, clips and pictures](#/privacy/others)${
          database ? " and the [backup of your quizzes](#/privacy/database)" : ""
        }.`,
        "As soon as phones, a TV or the remote join in, the devices have to talk to each other. They do that over two public servers that anybody may use for free: one by **HiveMQ** (Germany) and one by **EMQ** (USA, with a parent company in China). Every device is connected to both, in case one of them fails. Whatever you play passes through there: names, characters, answers and points, along with the questions and the pictures you have uploaded into a quiz yourself.",
        {
          tone: "careful",
          title: "At home, this isn't encrypted.",
          box: [
            "The connection to the two servers is secured, but on the servers themselves everything lies open. Anybody can listen in there, even without knowing the four characters of your room. A passphrase keeps strangers from playing along, but it doesn't make the room unreadable, and it is itself sent unencrypted.",
            "So use nicknames, no passphrase that you use anywhere else, and don't write anything that nobody else may know. Even the companies behind these servers advise against sending anything personal over them.",
          ],
        },
        "The servers only pass each message on; the game never asks them to keep anything. But they do learn the IP address of every device. What they write down is in their own privacy policies: [HiveMQ](https://www.hivemq.com/legal/privacy-policy/), [EMQ](https://www.emqx.com/en/policy/privacy-policy).",
      ],
    },
    {
      id: "viewers",
      title: "I write in the chat. What does the game know about me?",
      body: [
        "When a streamer plays this quiz with their chat, the game reads along in the public chat, from the preparations to the end of the show. This happens in the browser of the host, the streamer who runs the show. The streamer in whose channel you write is responsible for it, together with the host. I only run this page and get none of it: no messages, no names, no numbers.",
        {
          tone: "say",
          title: "You don't want to play? Type `!out` in the chat.",
          box: [
            "`!raus` and `!quizstop` do the same. Your points are gone then, your name disappears from the screen, and nothing you write is counted any more. You don't need a reason.",
            "That lasts until the end of the show. `!in` brings you back, and then your name may be on screen as well. Whoever the mods ban or time out is forgotten by the game, too.",
          ],
        },
        {
          table: {
            head: ["What", "What for", "How long"],
            rows: [
              {
                name: "Your messages",
                cells: [
                  "The game checks whether they contain an answer, the number on the screen or a command like `!out`. The host sees the latest ones beside the game, to react to them",
                  "only until newer ones push them out; they are never saved",
                ],
              },
              {
                name: "Your answer",
                more: "with your name and your Twitch id. Where words are typed, almost any short message is taken for one. The host and the mods can read the most frequent ones, without names",
                cells: [
                  "so that everybody counts only once, even if the stream is behind",
                  "until the answer is out, and one question longer; the last one of a quiz until the show is over",
                ],
              },
              {
                name: "Your points",
                more: "with your name",
                cells: ["for the top viewers", "until the show is over; if nobody ends it, they expire after 12 hours"],
              },
              {
                name: "When you wrote something",
                more: "the first and the last time, with your Twitch id, and how far the stream is behind for you",
                cells: [
                  "so that the host sees how many are there, and the chat gets enough time",
                  "until the show is over",
                ],
              },
              {
                name: "Whether you are a regular",
                more: "subscriber, VIP, mod, or wrote something before the start",
                cells: ["so that the host can count regulars only", "until the show is over"],
              },
              {
                name: "That you don't want to play",
                more: "only your Twitch id, and whether the host had hidden your name",
                cells: ["so that it stays that way", "until the show is over"],
              },
              {
                name: "What you answer in a survey",
                more: "when the host asks their chat something",
                cells: [
                  "The most frequent answers become a round of a quiz",
                  "your Twitch id until the host closes the survey; the answers until the show is over, but without names",
                ],
              },
            ],
          },
        },
        { h: "When is my name on screen?" },
        "Normally only once you have asked for it yourself: type the number you see on screen into the chat before the start, or `!in` at any time. Until then your answer counts, but your name stays out of sight. The host can also show no names at all, or those of everybody who plays along. Which of these applies should be written below the stream; if it isn't, ask the streamer. A wrong answer never has a name beside it. If a raid comes in, the host can greet the channel it comes from in the picture.",
        { h: "What is left of it afterwards?" },
        `In the game, nothing that leads to you: no profile, no statistics, no ranking across several shows or channels. None of it gets into the leaderboard${
          database ? " or the player database" : ""
        }. Other streamers who play along only see totals from your chat. What was shown on stream, however, stays in recordings and clips until the streamer deletes them. And the host can copy the names of the best, for example because there was something to win.`,
        "For the chat itself and your Twitch account, [Twitch's privacy notice](https://legal.twitch.com/en/legal/privacy-notice/) applies.",
      ],
    },
    {
      id: "shows",
      title: "What applies to guests and hosts of shows?",
      body: [
        { h: "As a guest" },
        `Your name, your character, your points and, after each question, your answer are on screen, and so in the stream and its recordings, along with your camera if you switch it on, and your chat under your name if it plays. The host and the mods also see your channel.${
          login
            ? " If the host has connected their Twitch account, the game may also mention your name and your points on their channel, for example in the chat, or recommend your channel there."
            : ""
        } A nickname will do. Of the viewers, you only see totals.`,
        "The rooms of shows are encrypted. The two [public servers](#/privacy/home) still learn your device's IP address, but not what is being played. Only people with a link to the show can read that. So don't pass yours on, and don't show it in the stream. Your browser's history may remember it as well.",
        "On this page, your camera only goes on when you press the button for it, and it never sends any sound. Then it can be seen in every stream that shows the show's picture: the host's, and those of guests who stream as well. The picture goes through [VDO.Ninja](#/privacy/others). Unless you have switched it off yourself, it comes back on by itself: after a reload, when it is plugged in again, or when the connection is back. It is off as soon as you switch it off, close the tab, or the host ends the show. If the host only closes their window, it goes off after two minutes.",
        "Your page also measures how long messages take, so that the buzzer is fair for everybody, and the host sees whether everything works for you. When they end the show, their browser forgets you.",
        { h: "As a mod" },
        "Only the host sees your name. It never gets on screen, and the other mods don't learn it either. You see the answers before everybody else does, the guests with their channels, and what the chats answer most, but no names of viewers. Apart from that, the same goes for you as for guests: the room is encrypted, your link is for you alone, and when the host ends the show, their browser forgets you.",
        { h: "As the host" },
        "You are responsible for your show, towards the people in the chat as well. You decide which chats play along and whether names are shown on screen. So put the info text from the studio into a panel below your stream, and pin the line on how to play. Then everybody knows what is going on and how to get out.",
        "Names of viewers only go to your own broadcast picture, never to guests or mods. You can hide any of them or have them forgotten at any time, and all of them are deleted when you end the show. Only the studio's settings and links stay on your device. For guests there is a new link after every show, unless you want to keep the old one. The other links are good for later shows as well: if one has got into the wrong hands, make a new one in the studio.",
        ...(database
          ? ["The [player database](#/privacy/database) is left out of shows: no list of players, no results."]
          : []),
      ],
    },
    {
      id: "twitch",
      title: "Do I have to connect my Twitch account?",
      body: [
        `No, nobody has to, not even the host. The game can read a public chat without anybody signing in. For that, the host's browser connects to Twitch directly, and Twitch learns its IP address and which chat is being read.${
          login ? "" : " On this page there is no way to connect an account anyway."
        }`,
        ...(login
          ? [
              "As a host you can connect your account if you want the game to do more for you, for example write the line on how to play into your chat. Before you agree, Twitch shows you which permissions the game asks for.",
              {
                list: [
                  "You only type your password on Twitch's own page. The game never gets to see it.",
                  "The access it gets instead is kept only in the tab in which the studio is open. It goes to nobody but Twitch.",
                  "It reads the chats that play along with it, and otherwise only does what you have switched on in the studio. Whatever it writes into the chat in your name begins with `[Quiz-Bot]`.",
                  "You can disconnect in the studio at any time. Twitch remembers your permission until you remove it in [Twitch's settings](https://www.twitch.tv/settings/connections).",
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
            title: "What is in the player database?",
            body: [
              "So that you are recognised at the next quiz, and there is an all-time leaderboard, you choose a player when you join, or create a new one. All of it is kept by Supabase, a company that runs databases.",
              {
                table: {
                  head: ["What", "Who can see it"],
                  rows: [
                    {
                      name: "Your player",
                      more: "name, character and colour",
                      cells: ["everybody who opens a join page"],
                    },
                    {
                      name: "Your results",
                      more: "quiz, points, win, team, room and time",
                      cells: ["everybody; the all-time leaderboard is made of them"],
                    },
                    {
                      name: "Your PIN",
                      more: "if you set one",
                      cells: ["nobody; only a check value is stored, which doesn't give it away"],
                    },
                    {
                      name: "About hosts who sign in",
                      more: "their e-mail address, a check value of their password and a backup of every quiz they save",
                      cells: ["only me"],
                    },
                  ],
                },
              },
              "So use a nickname. There is no expiry date, but a message to me is enough, and I delete your player with all results or, as a host, your sign-in with all backups.",
              "The database is involved even without a player: this page asks whether it can be reached every time it is opened, and for joining and for the statistics your device gets a random session number. Supabase learns your IP address in the process ([privacy policy](https://supabase.com/privacy)).",
            ],
          },
        ]
      : []),
    {
      id: "others",
      title: "Which other companies learn something about me?",
      body: [
        "Some of what you see on the screen is kept on other people's servers. Loading something from there always tells them your IP address, your browser, the time and that the request comes from this page, but never the code of your room. You aren't asked beforehand, except about your camera. If you don't want that, play quizzes without clips, maps and linked pictures.",
        {
          table: {
            head: ["Who", "When", "Good to know"],
            rows: [
              {
                name: "YouTube",
                more: "Google Ireland Limited, Ireland",
                cells: [
                  "As soon as a question with a YouTube clip opens, even before anybody presses play. Only on the screen that makes the sound",
                  "Google sets cookies that stay for up to six months, and also contacts its ad servers. This page uses YouTube API Services: the [YouTube Terms of Service](https://www.youtube.com/t/terms) and the [Google Privacy Policy](https://www.google.com/policies/privacy) apply",
                ],
              },
              {
                name: "Spotify",
                more: "Spotify AB, Sweden",
                cells: [
                  "The same, as soon as a question with a Spotify clip opens",
                  "Spotify sets cookies that stay for up to a year. [Privacy policy](https://www.spotify.com/us/legal/privacy-policy/)",
                ],
              },
              {
                name: "Esri",
                more: "USA",
                cells: [
                  "In map questions, on all screens and on the phones too, and in the quiz editor",
                  "Esri sees which part of the map is loaded. No cookies. [Privacy statement](https://www.esri.com/en-us/privacy/privacy-statements/privacy-statement)",
                ],
              },
              {
                name: "Mapillary",
                more: "Meta Platforms Ireland Limited, Ireland",
                cells: [
                  "In map questions with a street view: at once on TV and remote, on the host's screen only when it is opened, and in the quiz editor",
                  "No cookies. Meta allows Mapillary only from the age of 16. [Privacy policy](https://www.mapillary.com/privacy)",
                ],
              },
              {
                name: "Linked pictures, sounds and videos",
                more: "on whichever server they are",
                cells: [
                  "When somebody has linked something from elsewhere in a quiz: on all screens and in the quiz editor, but not on the phones",
                  "The built-in quizzes get flags from flagcdn.com, League of Legends pictures from Riot Games and portraits from ESPN; the editor's NFL assistant also gets some from the NFL itself",
                ],
              },
              {
                name: "OpenStreetMap",
                more: "OpenStreetMap Foundation, United Kingdom",
                cells: [
                  "Only in the quiz editor, when you search for a place",
                  "It gets the words you search for. [Privacy policy](https://osmfoundation.org/wiki/Privacy_Policy)",
                ],
              },
              {
                name: "Twitch",
                more: "Twitch Interactive, Inc., USA",
                cells: [
                  login
                    ? "Only in shows, in the host's browser: to read chats, and for what they have switched on with [their account](#/privacy/twitch)"
                    : "Only in shows, in the host's browser, as long as the game reads chats",
                  "Twitch sees which chats these are. [Privacy notice](https://legal.twitch.com/en/legal/privacy-notice/)",
                ],
              },
              {
                name: "VDO.Ninja",
                more: "SKINDEEP.AI Inc., Canada",
                cells: [
                  "Only in shows for which the host gets the guests' cameras from there: in the broadcast picture as soon as there is a guest, on your own page as a guest only once you switch on your camera",
                  "Your picture goes through a server of VDO.Ninja, encrypted and without sound, so that nobody else in the show learns your IP address. Your device and those that show the picture tell each other their browser and system, yours also its graphics card, processor and battery level. VDO.Ninja doesn't keep the picture, but it does keep your IP address, usually for 7 to 30 days. In your browser it remembers for a good year which camera you have used, and for an hour which servers there are for it. Only from the age of 16. [Privacy policy](https://docs.vdo.ninja/help/privacy-and-security-details/vdo.ninja-privacy-policy)",
                ],
              },
            ],
          },
        },
        "In shows, the broadcast picture and the pages of guests and mods load whatever is on screen, too. YouTube, Spotify and other people's sound and video files stay off there until the host switches a clip on in the studio, and so do pictures from servers the game doesn't know, until the host allows the server.",
        "Some of the companies named here are outside the EU, most of those in the USA, and the others may pass data on there as well. In the EU's view, the United Kingdom and Canada protect data well enough; in the USA, that only goes for companies on [this list](https://www.dataprivacyframework.gov/list). What the rest do about it is in their privacy policies.",
        "Fonts, icons, music and sounds come from this page itself. Nothing is loaded from Google or anybody else for them.",
      ],
    },
    {
      id: "hosting",
      title: "Where is this page hosted?",
      body: [
        "On GitHub Pages, a service of GitHub (GitHub B.V. in Amsterdam and GitHub, Inc. in San Francisco). When you open the page, GitHub learns your IP address and stores it to protect the service. I don't get to see any of that. For data that goes to the USA, GitHub has joined the EU-US Data Privacy Framework. There is more in [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).",
      ],
    },
    {
      id: "rights",
      title: "What rights do I have?",
      body: [
        "Most of it you can do yourself, at once and without asking: [delete everything on your device](#/privacy/device), and type `!out` in the chat.",
        `Besides, you may find out at any time what is stored about you, get a copy of it (if you like, as a file that other programs can read), and have it corrected, restricted or deleted. For that, write to ${me}.`,
        {
          tone: "say",
          title: "You may object at any time.",
          box: [
            `You can refuse anything here that rests on a legitimate interest (Art. 21 GDPR). In the chat, \`!out\` is enough; for everything else, a message to ${me}.`,
          ],
        },
        "If you don't agree with something, you can also complain to a [data protection authority](https://www.datenschutzkonferenz-online.de/datenschutzaufsichtsbehoerden.html), for example the one where you live.",
        "You don't have to give any details here, except some name if you want to play along. And no computer decides anything about you, except whether your answer is right.",
        { h: "On what legal basis?" },
        {
          table: {
            head: ["What for", "Legal basis"],
            rows: [
              {
                name: "The page itself",
                more: "delivering it, connecting rooms, showing maps, pictures and clips",
                cells: ["my legitimate interest in offering a quiz that people can play together (Art. 6(1)(f) GDPR)"],
              },
              {
                name: "What your device remembers",
                cells: [
                  "needed for what you ask the game to do, and therefore allowed without consent (section 25(2) no. 2 TDDDG)",
                ],
              },
              {
                name: "A show",
                more: "guests, mods, chats that play along, and names on screen",
                cells: [
                  "the streamer's legitimate interest in playing with them and their audience (Art. 6(1)(f) GDPR)",
                ],
              },
              {
                name: "Your camera in a show",
                cells: [
                  "your consent: you switch it on yourself, and you can switch it off at any time (Art. 6(1)(a) GDPR)",
                ],
              },
              ...(login
                ? [
                    {
                      name: "A connected Twitch account",
                      cells: ["the host has asked for it themselves (Art. 6(1)(b) GDPR)"],
                    },
                  ]
                : []),
              ...(database
                ? [
                    {
                      name: "The player database",
                      cells: [
                        "my legitimate interest in letting players come back and having a shared leaderboard (Art. 6(1)(f) GDPR)",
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
      title: "Any questions left?",
      body: [
        `Write to ${me}. If it is about a show, ask the streamer in whose chat you have written, or the host: what the game knows about you right now is only in the host's browser.`,
      ],
    },
  ];
}
