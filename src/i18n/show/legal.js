/**
 * What can be pressed and answered on the pages "Privacy" and "Imprint". The long texts themselves are in data/legal.
 * Some of these texts contain marks (lib/markup.js).
 */
import { addStrings } from "../strings.js";

export const legal = {
  en: {
    "legal.asOf": "As of {date}",
    "legal.contents": "Questions on this page",
    "legal.here": "On this device right now",

    "legal.forget.hint": "The green light shows what of it is on this device right now.",
    "legal.forget.nothing": "Right now, none of it is on this device.",
    "legal.forget.button": "Delete everything on this device",
    "legal.forget.title": "Delete everything?",
    "legal.forget.lost": "This will be gone from this device:",
    "legal.forget.final": "None of it can be brought back. Other tabs in which this page is open start afresh as well.",
    "legal.forget.database": "What is in the player database stays there.",
    "legal.forget.save.one": "Save my quiz as a file first",
    "legal.forget.save.many": "Save my {n} quizzes as files first",
    "legal.forget.several": "If your browser asks whether it may save several files, allow it.",
    "legal.forget.saved":
      "Have a quick look at your downloads to see that everything is there. “Import” on the home page brings your quizzes back later.",
    "legal.forget.yes": "Delete everything",
    "legal.forget.unsaved": "Delete without saving",
    "legal.forget.done": "Done. This page no longer remembers anything on this device.",
    "legal.forget.again": "Start afresh",

    "legal.lost.quizzes.one": "your own quiz",
    "legal.lost.quizzes.many": "{n} quizzes of your own",
    "legal.lost.more": "{titles} and {n} more",
    "legal.lost.game": "the game in progress",
    "legal.lost.names": "the names you typed in last",
    "legal.lost.evenings.one": "the leaderboard with one game",
    "legal.lost.evenings.many": "the leaderboard with {n} games",
    "legal.lost.show": "the running show with all the viewers' points",
    "legal.lost.studio": "settings and links for shows",
    "legal.lost.studio.then": "OBS and your guests need new links afterwards",
    "legal.lost.guest": "your place in a show, with your name and looks",
    "legal.lost.guest.then": "the host has to let you in again",
    "legal.lost.twitch": "the access to your Twitch account",
    "legal.lost.room": "the open room",
    "legal.lost.room.then": "phones and TV lose their connection",
    "legal.lost.phone": "which player this device is",
    "legal.lost.phone.then": "if a game is running, you have to join again",
    "legal.lost.host": "your sign-in as a host",
    "legal.lost.database": "which player of the database you are",
    "legal.lost.looks": "your settings",
    "legal.lost.looks.then": "language, colours, version, sound",
    "legal.lost.other": "a few other things this page has made a note of",

    "legal.missing.all": "It doesn't say here yet who runs this page",
    "legal.missing.some": "Some details are still missing here",
    "legal.missing.readers": "So this page isn't complete, and it doesn't pretend to be.",
    "legal.missing.owner":
      "**Is it yours?** Then add this on GitHub, in the repository under Settings → Secrets and variables → Actions → Variables:",
    "legal.missing.name": "is your first name and surname, in full",
    "legal.missing.address": "is your postal address with a | between the lines (no PO box)",
    "legal.missing.email": "is your e-mail address",
    "legal.missing.then":
      "Then run the workflow “Deploy to GitHub Pages” once more. On your own computer, all this goes into the file `.env`. If you earn money with the page, section 5 DDG asks for more than that.",
  },
  de: {
    "legal.asOf": "Stand: {date}",
    "legal.contents": "Fragen auf dieser Seite",
    "legal.here": "Gerade auf diesem Gerät",

    "legal.forget.hint": "Das grüne Licht zeigt, was davon gerade auf diesem Gerät liegt.",
    "legal.forget.nothing": "Auf diesem Gerät liegt davon gerade nichts.",
    "legal.forget.button": "Alles auf diesem Gerät löschen",
    "legal.forget.title": "Alles löschen?",
    "legal.forget.lost": "Das ist dann auf diesem Gerät weg:",
    "legal.forget.final":
      "Zurückholen lässt sich davon nichts. Auch andere Tabs, in denen diese Seite offen ist, fangen neu an.",
    "legal.forget.database": "Was in der Spielerdatenbank steht, bleibt dort.",
    "legal.forget.save.one": "Mein Quiz vorher als Datei sichern",
    "legal.forget.save.many": "Meine {n} Quizze vorher als Dateien sichern",
    "legal.forget.several": "Fragt dein Browser, ob er mehrere Dateien speichern darf, erlaub es ihm.",
    "legal.forget.saved":
      "Schau kurz bei deinen Downloads nach, ob alles da ist. Mit „Importieren“ auf der Startseite holst du deine Quizze später zurück.",
    "legal.forget.yes": "Alles löschen",
    "legal.forget.unsaved": "Ohne Sichern löschen",
    "legal.forget.done": "Erledigt. Diese Seite weiß auf diesem Gerät nichts mehr.",
    "legal.forget.again": "Neu anfangen",

    "legal.lost.quizzes.one": "dein eigenes Quiz",
    "legal.lost.quizzes.many": "{n} eigene Quizze",
    "legal.lost.more": "{titles} und {n} weitere",
    "legal.lost.game": "das laufende Spiel",
    "legal.lost.names": "die Namen, die du zuletzt eingetippt hast",
    "legal.lost.evenings.one": "die Bestenliste mit einem Spiel",
    "legal.lost.evenings.many": "die Bestenliste mit {n} Spielen",
    "legal.lost.show": "die laufende Show mit allen Punkten der Zuschauer",
    "legal.lost.studio": "Einstellungen und Links für Shows",
    "legal.lost.studio.then": "OBS und deine Gäste brauchen danach neue Links",
    "legal.lost.guest": "dein Platz in einer Show, mit Name und Figur",
    "legal.lost.guest.then": "Der Host muss dich neu reinlassen",
    "legal.lost.twitch": "der Zugang zu deinem Twitch-Konto",
    "legal.lost.room": "der offene Raum",
    "legal.lost.room.then": "Handys und Fernseher verlieren die Verbindung",
    "legal.lost.phone": "welcher Spieler dieses Gerät ist",
    "legal.lost.phone.then": "Läuft gerade ein Spiel, musst du neu beitreten",
    "legal.lost.host": "deine Anmeldung als Host",
    "legal.lost.database": "welcher Spieler aus der Datenbank du bist",
    "legal.lost.looks": "deine Einstellungen",
    "legal.lost.looks.then": "Sprache, Farben, Version, Ton",
    "legal.lost.other": "ein paar andere Dinge, die sich diese Seite notiert hat",

    "legal.missing.all": "Hier steht noch nicht, wer diese Seite betreibt",
    "legal.missing.some": "Hier fehlen noch Angaben",
    "legal.missing.readers": "Diese Seite ist also nicht vollständig, und sie tut auch nicht so.",
    "legal.missing.owner":
      "**Gehört sie dir?** Dann trag das auf GitHub ein, im Repository unter Settings → Secrets and variables → Actions → Variables:",
    "legal.missing.name": "ist dein Vor- und Nachname, ausgeschrieben",
    "legal.missing.address": "ist deine Postanschrift, mit | zwischen den Zeilen (kein Postfach)",
    "legal.missing.email": "ist deine E-Mail-Adresse",
    "legal.missing.then":
      "Danach lässt du den Workflow „Deploy to GitHub Pages“ noch einmal laufen. Auf deinem eigenen Rechner gehört das alles in die Datei `.env`. Verdienst du mit der Seite Geld, verlangt § 5 DDG mehr als das.",
  },
};
addStrings(legal);
