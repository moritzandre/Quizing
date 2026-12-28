/* What the stage of a show says (components/show/StagePage.jsx): to viewers, who may have come in a moment ago, and to
   guests at their own desks. In a living room, the same places speak of phones (`round.<type>.desc`). */

import { addStrings } from "../strings.js";

export const STAGE = {
  en: {
    // a round, for whoever plays it …
    "show.stage.how.classic": "Whoever knows the answer first takes the points.",
    "show.stage.how.jeopardy": "One tile, one question: the more points, the harder it gets.",
    "show.stage.how.hints": "One hint after the other. The sooner you know it, the more points.",
    "show.stage.how.connect": "What do these things have in common? The fewer clues, the more points.",
    "show.stage.how.video": "Watch closely: there's a question about the clip.",
    "show.stage.how.clip": "First only a tiny snippet, then more and more. Early is worth the most.",
    "show.stage.how.image": "Take a good look. Whoever knows it first takes the points.",
    "show.stage.how.morph": "The picture slowly clears up. The sooner you see what it is, the more points.",
    "show.stage.how.fusion": "Two pictures in one. The sooner you know both, the more points.",
    "show.stage.how.map": "Where in the world is that? The closest ones get the most points.",
    "show.stage.how.choice": "One question, several answers. Which one is right?",
    "show.stage.how.truefalse": "Is that really so? True or false?",
    "show.stage.how.higherlower": "Is the right number higher or lower?",
    "show.stage.how.number": "Hardly anybody knows this exactly. The best guesses get the points.",
    "show.stage.how.whoknows": "Who can name the most? First you bid, then you have to deliver.",
    "show.stage.how.anythingle": "One secret character. Every guess shows how close it was.",
    "show.stage.how.crowdsays": "No right or wrong here. What do the others think?",
    "show.stage.how.typeit": "No options, no help: this time the answer has to be typed.",
    "show.stage.how.spectrum": "Where on the scale is it? The closer you get, the more points.",
    "show.stage.how.toplist": "A hidden ranking. Whoever names one of its entries may go on.",
    // … when the answers only come at the end of it
    "show.stage.how.batch": "Everybody writes down their answers. The solutions come at the end.",
    // … and what a chat does in it
    "show.stage.chat.choice": "The chat types what stands in front of the answer.",
    "show.stage.chat.number": "The chat types its guesses, and the middle one counts.",
    "show.stage.chat.slider": "The chat types numbers from 0 to 100, and the middle one counts.",
    "show.stage.chat.map": "The chat names a field of the map, like K5.",
    "show.stage.chat.text": "The chat just types it as well.",
    "show.stage.chat.buzz": "The chat just types the answer.",
    "show.stage.chat.crowd": "The chat is the crowd.",
    // (a chat gets nothing for being quick: it sees everything a few seconds later)
    "show.stage.quick": "Quick players get up to {n}% extra",

    // the table is done, the chats have some seconds left: what viewers read, and what guests read
    "show.stage.counting": "Votes are in. We're counting",
    "show.stage.chatVotes": "The chat is still voting",
    "show.stage.chatsVote": "The chats are still voting",

    "show.stage.hintOf": "Hint {n} of {total}",
    "show.stage.clueOf": "Clue {n} of {total}",
    "show.stage.worth": "{n} points",
    "show.stage.listen": "Listen closely",
    "show.stage.watch": "Watch closely",
    "show.stage.soundOff": "Your sound is off",
    "show.stage.nobody": "Nobody had it",
    "show.stage.noGuess": "No guess yet",
    "show.stage.km": "{n} km",
  },
  de: {
    "show.stage.how.classic": "Wer die Antwort zuerst weiß, holt die Punkte.",
    "show.stage.how.jeopardy": "Ein Feld, eine Frage: je mehr Punkte, desto schwerer.",
    "show.stage.how.hints": "Ein Hinweis nach dem anderen. Je früher ihr es wisst, desto mehr Punkte.",
    "show.stage.how.connect": "Was haben diese Dinge gemeinsam? Je weniger Hinweise, desto mehr Punkte.",
    "show.stage.how.video": "Schaut genau hin: Zum Clip gibt es eine Frage.",
    "show.stage.how.clip": "Erst nur ein winziger Ausschnitt, dann immer mehr. Früh erkannt zählt am meisten.",
    "show.stage.how.image": "Schaut genau hin. Wer es zuerst weiß, holt die Punkte.",
    "show.stage.how.morph": "Das Bild wird langsam klar. Je früher ihr es erkennt, desto mehr Punkte.",
    "show.stage.how.fusion": "Zwei Bilder in einem. Je früher ihr beide erkennt, desto mehr Punkte.",
    "show.stage.how.map": "Wo auf der Welt ist das? Wer am nächsten dran ist, bekommt am meisten.",
    "show.stage.how.choice": "Eine Frage, mehrere Antworten. Welche stimmt?",
    "show.stage.how.truefalse": "Stimmt das wirklich? Wahr oder falsch?",
    "show.stage.how.higherlower": "Ist die richtige Zahl höher oder niedriger?",
    "show.stage.how.number": "Ganz genau weiß das kaum jemand. Die besten Tipps holen die Punkte.",
    "show.stage.how.whoknows": "Wer kann die meisten nennen? Erst wird geboten, dann geliefert.",
    "show.stage.how.anythingle": "Eine geheime Figur. Jeder Tipp zeigt, wie nah er dran war.",
    "show.stage.how.crowdsays": "Hier gibt es kein Richtig oder Falsch. Was denken die anderen?",
    "show.stage.how.typeit": "Keine Auswahl, keine Hilfe: Diesmal wird die Antwort getippt.",
    "show.stage.how.spectrum": "Wo auf der Skala liegt es? Je näher ihr dran seid, desto mehr Punkte.",
    "show.stage.how.toplist": "Eine verdeckte Rangliste. Wer einen Eintrag nennt, darf weitermachen.",
    "show.stage.how.batch": "Alle schreiben ihre Antworten auf. Aufgelöst wird am Ende.",
    "show.stage.chat.choice": "Der Chat schreibt, was vor der Antwort steht.",
    "show.stage.chat.number": "Der Chat schreibt seine Tipps, und der mittlere zählt.",
    "show.stage.chat.slider": "Der Chat schreibt Zahlen von 0 bis 100, und die mittlere zählt.",
    "show.stage.chat.map": "Der Chat nennt ein Feld der Karte, zum Beispiel K5.",
    "show.stage.chat.text": "Der Chat schreibt sie einfach hin.",
    "show.stage.chat.buzz": "Der Chat schreibt die Antwort einfach hin.",
    "show.stage.chat.crowd": "Der Chat ist die Menge.",
    "show.stage.quick": "Schnelle Spieler bekommen bis zu {n} % extra",

    "show.stage.counting": "Stimmen sind drin. Wir zählen",
    "show.stage.chatVotes": "Der Chat stimmt noch ab",
    "show.stage.chatsVote": "Die Chats stimmen noch ab",

    "show.stage.hintOf": "Hinweis {n} von {total}",
    "show.stage.clueOf": "Teil {n} von {total}",
    "show.stage.worth": "{n} Punkte",
    "show.stage.listen": "Hört genau hin",
    "show.stage.watch": "Schaut genau hin",
    "show.stage.soundOff": "Dein Ton ist aus",
    "show.stage.nobody": "Das wusste niemand",
    "show.stage.noGuess": "Noch kein Tipp",
    "show.stage.km": "{n} km",
  },
};

addStrings(STAGE);
