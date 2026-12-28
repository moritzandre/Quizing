/* ====================================================================
   TEXTS: THE HOST'S TWITCH ACCOUNT
   --------------------------------------------------------------------
   The card in the studio (components/show/TwitchAccount.jsx), what stands
   beside the game (TwitchNow.jsx), what can go wrong with the account, and
   the words that the app posts in the host's chat (`account.text.…`, see
   lib/stream/herald.js for the {words} in them; `….alone` = the chat is the
   only player). A quiz stands in quotation marks: its title may well end
   with a question mark. Loaded together with the components.
   ==================================================================== */

import { addStrings } from "../strings.js";

const en = {
  "account.title": "Twitch account",
  "account.optional": "optional",
  "account.connected": "connected",

  "account.intro": "Everything works without it. With your account, the quiz can do a bit more:",
  "account.canRead": "read the chats the official way, the one Twitch provides for apps",
  "account.canWrite": "post a few messages in your chat: how to play along, who's ahead, who has won",
  "account.canDo": "make a clip, see ads coming, shout out your guests, start a prediction",
  "account.first":
    "At first it only asks to read chats. Everything else stays off until you switch it on, and you see every text before anybody else does.",
  "account.onlyYou": "Only you connect. Your guests and your viewers don't have to do anything.",
  "account.again": "Twitch will ask you about reading chats, and about what you switched on last time: {list}.",
  "account.quoted": "“{what}”",
  "account.connect": "Connect with Twitch",
  "account.how":
    "A small window opens, and you log in at Twitch itself: your password never gets here. The connection ends when you close this tab.",
  "account.asking": "Go on in the small window",
  "account.behind": "Can't see it? It may be behind this one.",
  "account.reopen": "Open it again",

  "account.connectedAs": "You're connected as {name}.",
  "account.disconnect": "Disconnect",
  "account.other": "Another account",
  "account.elsewhere":
    "In the studio, your channel is {channel}. Messages, clips and predictions would end up on {name} instead.",
  "account.left": "Disconnected. Nothing from Twitch is kept here any more.",
  "account.permission": "Twitch remembers your permission until you remove it there:",

  "account.chat": "Messages in your chat",
  "account.chatHow":
    "The quiz posts them by itself, under your name, but not before the show starts. None of them gives an answer away, and there are never more than three a minute. In a Shared Chat they appear in every channel.",
  "account.channel": "On your channel",

  "account.start": "How to play along",
  "account.start.how": "As soon as the show starts.",
  "account.pin": "Pin it for 20 minutes",
  "account.round": "Which round it is",
  "account.round.how": "At the beginning of every round.",
  "account.result": "Who's in the lead",
  "account.result.how": "After every round, once your viewers have seen it in the picture.",
  "account.end": "Who has won",
  "account.end.how": "At the very end.",
  "account.loud": "As announcements",
  "account.loud.how": "With a coloured frame, so that nobody misses them in a fast chat.",
  "account.clip": "Clip of the finale",
  "account.clip.how": "At the end, a button on your page keeps the last 45 seconds.",
  "account.ads": "Ads coming up",
  "account.ads.how": "Your page tells you when the next break is due, so that no question gets lost in it.",
  "account.shout": "Shout-outs for your guests",
  "account.shout.how": "After the show, at the press of a button: one every two minutes.",
  "account.predict": "Prediction: who wins?",
  "account.predict.how":
    "At the start your viewers have two minutes to bet channel points on the players, and at the end the quiz settles it. The players' names are public in it.",

  "account.now": "Your Twitch channel",
  "account.now.rehearsal": "In a rehearsal, nothing happens there.",
  "account.ads.now": "Ads are running. Some of your viewers can't see the quiz at the moment.",
  "account.ads.soon": "Ads in about {time}, for {length}. Better not start anything long now.",
  "account.ads.later": "The next ads come in about {time}.",
  "account.ads.none": "No ads are planned at the moment.",
  "account.clip.make": "Make a clip of the finale",
  "account.clip.busy": "Twitch is making the clip. That can take a minute.",
  "account.clip.done": "The clip of the finale is ready.",
  "account.clip.watch": "Watch it",
  "account.clip.trim": "Trim it",
  "account.shout.go": "Start the shout-outs",
  "account.shout.for": "For {list}",
  "account.shout.nobody": "Shout-outs: no guest with a channel of their own is here today.",
  "account.shout.busy": "Shout-outs still to come: {list}. Twitch allows one every two minutes.",
  "account.shout.done": "All the shout-outs are out.",
  "account.shout.stop": "Stop",

  "account.titled": "Title",
  "account.edit": "Change the text",
  "account.editOf": "Text: {what}",
  "account.insert": "Put in:",
  "account.word.quiz": "name of the quiz",
  "account.word.round": "this round's number",
  "account.word.rounds": "how many rounds",
  "account.word.title": "this round's title",
  "account.word.leader": "who's in the lead",
  "account.word.winner": "who has won",
  "account.word.points": "their points",
  "account.mark": "[Quiz-Bot] always stands in front, so that everybody can see that a program is writing.",
  "account.original": "Back to the original",
  "account.nothing": "Without any words nothing is posted.",
  "account.example": "Friday Quiz",

  "account.ask": "Twitch has to ask you once more for this. The quiz would then also be allowed to:",
  "account.may.user:write:chat": "write in your chat, under your name",
  "account.may.moderator:manage:chat_messages":
    "pin messages in your chat. Twitch only allows that together with deleting them; the quiz never does.",
  "account.may.moderator:manage:announcements": "post announcements in your chat",
  "account.may.clips:edit": "make clips on your channel",
  "account.may.channel:read:ads": "see when ads run on your channel",
  "account.may.moderator:manage:shoutouts": "give shout-outs in your chat",
  "account.may.channel:manage:predictions": "start predictions on your channel, and settle them",
  "account.toTwitch": "Continue to Twitch",
  "account.notNow": "Not now",

  "account.not.start": "The chat of {name} isn't playing this time, so this won't be posted.",
  "account.not.predict":
    "Your channel can't have predictions yet: Twitch only offers them once monetization is set up. Everything else works all the same.",
  "account.not.ads": "Twitch has nothing to say about ads on your channel, so there probably aren't any.",
  "account.not.clip": "Clips are switched off on your channel. You can change that in your settings at Twitch.",

  "account.small":
    "Compatible with Twitch, but neither affiliated with it nor endorsed by it. TWITCH and TWITCHTV are trademarks of Twitch Interactive, Inc. or its affiliates.",
  "account.privacy": "What happens to your data",

  "account.trouble.blocked": "Your browser has blocked the small window. Allow pop-ups for this page, then try again.",
  "account.trouble.closed":
    "The small window seems to be closed. If you can still see it, just go on in there. If not, try again.",
  "account.trouble.denied": "You said no at Twitch. That's fine, everything else works without it.",
  "account.trouble.insecure":
    "Logging in only works if the address of this page begins with https://, or with localhost on this very computer.",
  "account.trouble.failed": "Twitch hasn't accepted that. Try it once more.",
  "account.trouble.offline": "Twitch isn't answering. Check your connection and try again in a moment.",
  "account.trouble.gone": "The connection with your Twitch account has ended. Connect once more, and it goes on.",
  "account.trouble.scope":
    "The quiz isn't allowed to do this yet. Switch it off and on again, and Twitch will ask you.",
  "account.trouble.limit": "That was too much at once for Twitch. Try again in a moment.",
  "account.trouble.unavailable": "Twitch doesn't offer this on your channel. Everything else works all the same.",
  "account.trouble.dropped": "Twitch has held the message back, so nobody has seen it. Other words may help.",
  "account.trouble.notLive": "This only works while you're live.",
  "account.trouble.busy": "There is a prediction on your channel already, and Twitch only allows one at a time.",
  "account.trouble.players": "A prediction needs two to ten players.",

  "account.text.start":
    "We're playing “{quiz}”, and you're all in it: just type your answer here in the chat. The picture always says what to type. You'd rather not be counted? Type !out",
  "account.text.round": "Round {round} of {rounds}: {title}",
  "account.text.result": "In the lead after round {round} of {rounds}: {leader} with {points} points",
  "account.text.result.alone": "After round {round} of {rounds} you have {points} points",
  "account.text.end": "That was “{quiz}”. First place: {winner} with {points} points. Thanks for playing along!",
  "account.text.end.alone": "That was “{quiz}”, and you've scored {points} points. Thanks for playing along!",
  "account.text.clip": "The finale of “{quiz}”",
  "account.text.predict": "Who wins the quiz?",
};

const de = {
  "account.title": "Twitch-Konto",
  "account.optional": "freiwillig",
  "account.connected": "verbunden",

  "account.intro": "Alles geht auch ohne. Mit deinem Konto kann das Quiz etwas mehr:",
  "account.canRead": "die Chats auf dem offiziellen Weg lesen, den Twitch für Apps vorsieht",
  "account.canWrite": "ein paar Nachrichten in deinen Chat schreiben: wie man mitspielt, wer führt, wer gewonnen hat",
  "account.canDo":
    "einen Clip machen, Werbung kommen sehen, deinen Gästen einen Shoutout geben, eine Vorhersage starten",
  "account.first":
    "Am Anfang will es nur Chats lesen. Alles andere ist aus, bis du es einschaltest, und jeden Text siehst du, bevor ihn sonst jemand sieht.",
  "account.onlyYou": "Nur du verbindest dich. Deine Gäste und Zuschauer müssen nichts tun.",
  "account.again":
    "Twitch fragt dich nach dem Lesen der Chats und nach dem, was beim letzten Mal eingeschaltet war: {list}.",
  "account.quoted": "„{what}“",
  "account.connect": "Mit Twitch verbinden",
  "account.how":
    "Es öffnet sich ein kleines Fenster, und du meldest dich bei Twitch selbst an: Dein Passwort kommt hier nie an. Die Verbindung endet, wenn du diesen Tab schließt.",
  "account.asking": "Weiter geht's im kleinen Fenster",
  "account.behind": "Du siehst es nicht? Vielleicht liegt es hinter diesem hier.",
  "account.reopen": "Noch mal öffnen",

  "account.connectedAs": "Du bist als {name} verbunden.",
  "account.disconnect": "Trennen",
  "account.other": "Anderes Konto",
  "account.elsewhere":
    "Im Studio ist {channel} dein Kanal. Nachrichten, Clips und Vorhersagen würden aber bei {name} landen.",
  "account.left": "Getrennt. Hier ist nichts von Twitch mehr gespeichert.",
  "account.permission": "Twitch merkt sich deine Erlaubnis, bis du sie dort entfernst:",

  "account.chat": "Nachrichten in deinem Chat",
  "account.chatHow":
    "Das Quiz schreibt sie von selbst, unter deinem Namen, aber erst, wenn die Show läuft. Keine verrät eine Antwort, und es sind nie mehr als drei pro Minute. In einem geteilten Chat erscheinen sie in allen Kanälen.",
  "account.channel": "Auf deinem Kanal",

  "account.start": "Wie man mitspielt",
  "account.start.how": "Sobald die Show losgeht.",
  "account.pin": "20 Minuten lang anpinnen",
  "account.round": "Welche Runde kommt",
  "account.round.how": "Am Anfang jeder Runde.",
  "account.result": "Wer in Führung liegt",
  "account.result.how": "Nach jeder Runde, sobald deine Zuschauer es im Bild gesehen haben.",
  "account.end": "Wer gewonnen hat",
  "account.end.how": "Ganz am Schluss.",
  "account.loud": "Als Ankündigungen",
  "account.loud.how": "Mit farbigem Rahmen, damit sie in einem schnellen Chat niemand übersieht.",
  "account.clip": "Clip vom Finale",
  "account.clip.how": "Am Ende hält ein Knopf auf deiner Seite die letzten 45 Sekunden fest.",
  "account.ads": "Werbung im Blick",
  "account.ads.how": "Deine Seite sagt dir, wann die nächste Pause kommt, damit keine Frage darin untergeht.",
  "account.shout": "Shoutouts für deine Gäste",
  "account.shout.how": "Nach der Show, auf Knopfdruck: alle zwei Minuten einer.",
  "account.predict": "Vorhersage: Wer gewinnt?",
  "account.predict.how":
    "Zu Beginn können deine Zuschauer zwei Minuten lang Kanalpunkte auf die Spieler setzen, und am Ende löst das Quiz auf. Die Namen der Spieler sind darin öffentlich.",

  "account.now": "Dein Twitch-Kanal",
  "account.now.rehearsal": "In der Probe passiert dort nichts.",
  "account.ads.now": "Gerade läuft Werbung. Ein Teil deiner Zuschauer sieht das Quiz im Moment nicht.",
  "account.ads.soon": "Werbung in etwa {time}, {length} lang. Fang jetzt besser nichts Langes mehr an.",
  "account.ads.later": "Die nächste Werbung kommt in etwa {time}.",
  "account.ads.none": "Im Moment ist keine Werbung geplant.",
  "account.clip.make": "Clip vom Finale machen",
  "account.clip.busy": "Twitch macht den Clip. Das kann eine Minute dauern.",
  "account.clip.done": "Der Clip vom Finale ist fertig.",
  "account.clip.watch": "Ansehen",
  "account.clip.trim": "Zuschneiden",
  "account.shout.go": "Shoutouts starten",
  "account.shout.for": "Für {list}",
  "account.shout.nobody": "Shoutouts: Heute ist kein Gast mit eigenem Kanal dabei.",
  "account.shout.busy": "Diese Shoutouts kommen noch: {list}. Twitch erlaubt alle zwei Minuten einen.",
  "account.shout.done": "Alle Shoutouts sind raus.",
  "account.shout.stop": "Aufhören",

  "account.titled": "Titel",
  "account.edit": "Text ändern",
  "account.editOf": "Text: {what}",
  "account.insert": "Einsetzen:",
  "account.word.quiz": "Name des Quiz",
  "account.word.round": "Nummer der Runde",
  "account.word.rounds": "Anzahl der Runden",
  "account.word.title": "Titel der Runde",
  "account.word.leader": "wer führt",
  "account.word.winner": "wer gewonnen hat",
  "account.word.points": "Punkte dazu",
  "account.mark": "[Quiz-Bot] steht immer davor, damit jeder sieht, dass hier ein Programm schreibt.",
  "account.original": "Zurück zum Original",
  "account.nothing": "Ohne Worte wird nichts geschrieben.",
  "account.example": "Freitagsquiz",

  "account.ask": "Dafür muss Twitch dich noch einmal fragen. Das Quiz dürfte dann zusätzlich:",
  "account.may.user:write:chat": "unter deinem Namen in deinen Chat schreiben",
  "account.may.moderator:manage:chat_messages":
    "Nachrichten in deinem Chat anpinnen. Bei Twitch gibt es das nur zusammen mit dem Löschen; das Quiz löscht nie etwas.",
  "account.may.moderator:manage:announcements": "Ankündigungen in deinen Chat schreiben",
  "account.may.clips:edit": "Clips auf deinem Kanal machen",
  "account.may.channel:read:ads": "sehen, wann auf deinem Kanal Werbung läuft",
  "account.may.moderator:manage:shoutouts": "in deinem Chat Shoutouts geben",
  "account.may.channel:manage:predictions": "auf deinem Kanal Vorhersagen starten und auflösen",
  "account.toTwitch": "Weiter zu Twitch",
  "account.notNow": "Jetzt nicht",

  "account.not.start": "Der Chat von {name} spielt diesmal nicht mit, also wird das nicht gepostet.",
  "account.not.predict":
    "Auf deinem Kanal gibt es noch keine Vorhersagen: Twitch bietet sie erst an, wenn die Monetarisierung eingerichtet ist. Alles andere geht trotzdem.",
  "account.not.ads": "Zu Werbung auf deinem Kanal sagt Twitch nichts, wahrscheinlich läuft dort also keine.",
  "account.not.clip":
    "Auf deinem Kanal sind Clips ausgeschaltet. In deinen Einstellungen bei Twitch kannst du das ändern.",

  "account.small":
    "Mit Twitch kompatibel, gehört aber nicht dazu und wird von Twitch nicht empfohlen. TWITCH und TWITCHTV sind Marken von Twitch Interactive, Inc. oder verbundenen Unternehmen.",
  "account.privacy": "Was mit deinen Daten passiert",

  "account.trouble.blocked":
    "Dein Browser hat das kleine Fenster blockiert. Erlaube Pop-ups für diese Seite und versuch es noch mal.",
  "account.trouble.closed":
    "Das kleine Fenster scheint geschlossen zu sein. Wenn du es doch noch siehst, mach dort einfach weiter. Sonst versuch es noch mal.",
  "account.trouble.denied": "Du hast bei Twitch abgelehnt. Kein Problem, alles andere geht auch ohne.",
  "account.trouble.insecure":
    "Die Anmeldung klappt nur, wenn die Adresse dieser Seite mit https:// beginnt, oder auf diesem Rechner mit localhost.",
  "account.trouble.failed": "Twitch hat das nicht angenommen. Versuch es noch einmal.",
  "account.trouble.offline": "Twitch antwortet nicht. Schau nach deiner Verbindung und versuch es gleich noch mal.",
  "account.trouble.gone":
    "Die Verbindung mit deinem Twitch-Konto ist zu Ende. Verbinde dich noch einmal, dann geht es weiter.",
  "account.trouble.scope": "Das darf das Quiz noch nicht. Schalte es aus und wieder ein, dann fragt Twitch dich.",
  "account.trouble.limit": "Das war Twitch zu viel auf einmal. Versuch es gleich noch mal.",
  "account.trouble.unavailable": "Das bietet Twitch auf deinem Kanal nicht an. Alles andere geht trotzdem.",
  "account.trouble.dropped":
    "Twitch hat die Nachricht zurückgehalten, niemand hat sie gesehen. Vielleicht helfen andere Worte.",
  "account.trouble.notLive": "Das geht nur, während du live bist.",
  "account.trouble.busy": "Auf deinem Kanal läuft schon eine Vorhersage, und Twitch erlaubt nur eine auf einmal.",
  "account.trouble.players": "Für eine Vorhersage braucht es zwei bis zehn Spieler.",

  "account.text.start":
    "Wir spielen „{quiz}“, und ihr spielt mit: Schreibt eure Antwort einfach hier in den Chat. Im Bild steht immer, was gefragt ist. Ihr wollt nicht mitgezählt werden? Dann schreibt !raus",
  "account.text.round": "Runde {round} von {rounds}: {title}",
  "account.text.result": "In Führung nach Runde {round} von {rounds}: {leader} mit {points} Punkten",
  "account.text.result.alone": "Nach Runde {round} von {rounds} habt ihr {points} Punkte",
  "account.text.end": "Das war „{quiz}“. Platz 1: {winner} mit {points} Punkten. Danke fürs Mitspielen!",
  "account.text.end.alone": "Das war „{quiz}“, und ihr habt {points} Punkte geholt. Danke fürs Mitspielen!",
  "account.text.clip": "Das Finale von „{quiz}“",
  "account.text.predict": "Wer gewinnt das Quiz?",
};

export const account = { en, de };
addStrings(account);
