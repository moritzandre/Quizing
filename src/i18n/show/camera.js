/* What a guest reads about their own camera in the picture (components/show/SeatCamera.jsx and what belongs to it). */

import { addStrings } from "../strings.js";

export const CAMERA = {
  en: {
    // ---- a line in the lobby and in the settings ----
    "show.camera.line": "Show yourself in the show",
    "show.camera.yes":
      "Then all the viewers see you, those of the other streamers as well. Your picture goes through the servers of VDO.Ninja, without sound. Only from the age of 16.",
    "show.camera.more": "More about that",
    "show.camera.switchOn": "Switch on the camera",
    "show.camera.starting": "Your camera is just starting",
    "show.camera.starting.why": "In a moment the viewers can see you.",
    "show.camera.on": "Your camera is on",
    "show.camera.on.why": "The viewers can see you in the show, without sound.",
    "show.camera.stuck": "Your camera doesn't work right now",
    "show.camera.stuck.why": "Until it does, the picture shows your character.",
    "show.camera.see": "Have a look",
    "show.camera.change": "Change",
    "show.camera.off": "Switch off",
    "show.camera.isOff": "Your camera is off",
    "show.camera.onAgain": "Switch on",
    // ---- the dialog ----
    "show.camera.title": "Your camera",
    "show.camera.asking":
      "Your browser is asking whether this page may use your camera. Say yes, and you see yourself here.",
    "show.camera.nobody": "Nobody else sees that yet.",
    "show.camera.onlyYou": "Only you see this",
    "show.camera.everybody": "This is how the viewers see you",
    "show.camera.which": "Which camera?",
    "show.camera.pick": "Pick one",
    "show.camera.nth": "Camera {n}",
    "show.camera.front": "Front camera",
    "show.camera.back": "Back camera",
    "show.camera.show": "Show me in the show",
    "show.camera.never": "Never mind",
    "show.camera.again": "Try again",
    "show.camera.turn": "Hold your phone sideways, then you fill the whole picture.",
    "show.camera.soon": "Just a moment, and you're in the show…",
    "show.camera.twice":
      "Is your browser asking for the camera once more? Say yes again. This time it's for VDO.Ninja.",
    "show.camera.isOn": "You're in the show!",
    "show.camera.blurred": "For the first few seconds, the viewers see you blurred. That goes away by itself.",
    "show.camera.kept": "That camera can't be had right now. The viewers still see you through the old one.",
    "show.camera.trying": "The viewers still see you through the old one. Do you want this one?",
    "show.camera.trying.phone":
      "A phone can only open one camera at a time. So you don't see this one before the viewers do, too.",
    "show.camera.take": "Take this one",
    // ---- it doesn't work ----
    "show.camera.why.refused": "Your browser doesn't let us use the camera",
    "show.camera.help.refused":
      "There is a sign to the left of this page's address. Allow the camera there, then try again.",
    "show.camera.why.system": "Your device doesn't let the browser use the camera",
    "show.camera.help.system":
      "On Windows: Settings, Privacy & security, Camera. On a Mac: System Settings, Privacy & Security, Camera. Allow it for your browser there, then try again.",
    "show.camera.help.system.phone": "Allow it for your browser in the settings of your phone, then try again.",
    "show.camera.why.none": "There is no camera here",
    "show.camera.help.none": "Plug one in, and it goes on by itself.",
    "show.camera.why.busy": "This camera is taken",
    "show.camera.help.busy": "Mostly it's your own OBS that has it. You can still show yourself here:",
    "show.camera.help.busy.phone": "Mostly it's another app that has it. Close that one, then try again.",
    "show.camera.why.insecure": "No camera is possible at this address",
    "show.camera.help.insecure":
      "Browsers only let a page use the camera if its address begins with https. Tell the host that yours doesn't.",
    "show.camera.why.gone": "Your camera is gone",
    "show.camera.help.gone": "Is the plug loose? As soon as it's back, it goes on by itself. Or take another one.",
    "show.camera.why.still": "No picture comes from your camera any more",
    "show.camera.help.still":
      "Maybe it has come loose, or the program that its picture comes from isn't running any more. As soon as there is one again, it goes on by itself.",
    "show.camera.why.silent": "VDO.Ninja doesn't get your camera",
    "show.camera.help.silent":
      "Is your browser asking for the camera once more? Say yes again, this time it's for VDO.Ninja. If it isn't asking: try again.",
    "show.camera.why.blocked": "VDO.Ninja can't be reached from here",
    "show.camera.help.blocked":
      "Often it's an ad blocker. Allow vdo.ninja there, or switch it off for this page. Then try again.",
    "show.camera.why.lost": "VDO.Ninja can't be reached right now",
    "show.camera.help.lost": "We keep trying. You don't have to do anything.",
    "show.camera.why.taken": "Your camera seems to be on somewhere else already",
    "show.camera.help.taken":
      "Is this page still open in another window? Then switch the camera off there, or close that window. If it isn't, tell the host about it.",
    "show.camera.goOn": "The quiz goes on as usual. In the picture, everybody sees your character meanwhile.",
    // ---- two programs, one camera ----
    "show.camera.obs": "Is your OBS using the camera?",
    "show.camera.obs.1":
      "In OBS, click the cog beside “Start Virtual Camera”. Choose “Source” as the output type, and your camera below it.",
    "show.camera.obs.2": "Click “OK”, and then “Start Virtual Camera”.",
    "show.camera.obs.3": "Here, take “OBS Virtual Camera”.",
    "show.camera.obs.windows":
      "On Windows 11 (from version 24H2 on) both can use it: Settings, Bluetooth & devices, Cameras, your camera, Advanced camera options, Edit. Allow multiple apps to use it at the same time there.",
    // ---- meanwhile, in the game ----
    "show.camera.question": "A question is open!",
    "show.camera.toQuestion": "Go to it",
  },
  de: {
    // ---- a line in the lobby and in the settings ----
    "show.camera.line": "Zeig dich in der Show",
    "show.camera.yes":
      "Dann sehen dich alle Zuschauer, auch die der anderen Streamer. Dein Bild läuft über die Server von VDO.Ninja, ohne Ton. Erst ab 16 Jahren.",
    "show.camera.more": "Mehr dazu",
    "show.camera.switchOn": "Kamera einschalten",
    "show.camera.starting": "Deine Kamera geht gerade an",
    "show.camera.starting.why": "Gleich sehen dich die Zuschauer.",
    "show.camera.on": "Deine Kamera ist an",
    "show.camera.on.why": "Die Zuschauer sehen dich in der Show, ohne Ton.",
    "show.camera.stuck": "Deine Kamera geht gerade nicht",
    "show.camera.stuck.why": "Im Bild ist solange deine Figur zu sehen.",
    "show.camera.see": "Nachsehen",
    "show.camera.change": "Ändern",
    "show.camera.off": "Ausschalten",
    "show.camera.isOff": "Deine Kamera ist aus",
    "show.camera.onAgain": "Einschalten",
    // ---- the dialog ----
    "show.camera.title": "Deine Kamera",
    "show.camera.asking":
      "Dein Browser fragt, ob diese Seite deine Kamera benutzen darf. Sag Ja, dann siehst du dich hier.",
    "show.camera.nobody": "Außer dir sieht das noch niemand.",
    "show.camera.onlyYou": "Das siehst nur du",
    "show.camera.everybody": "So sehen dich die Zuschauer",
    "show.camera.which": "Welche Kamera?",
    "show.camera.pick": "Such dir eine aus",
    "show.camera.nth": "Kamera {n}",
    "show.camera.front": "Kamera vorn",
    "show.camera.back": "Kamera hinten",
    "show.camera.show": "In der Show zeigen",
    "show.camera.never": "Doch nicht",
    "show.camera.again": "Noch mal versuchen",
    "show.camera.turn": "Halt dein Handy quer, dann füllst du das ganze Bild aus.",
    "show.camera.soon": "Gleich bist du in der Show zu sehen…",
    "show.camera.twice": "Fragt dein Browser noch mal nach der Kamera? Sag noch mal Ja. Diesmal ist es für VDO.Ninja.",
    "show.camera.isOn": "Du bist in der Show zu sehen!",
    "show.camera.blurred": "In den ersten Sekunden sehen dich die Zuschauer unscharf. Das gibt sich von allein.",
    "show.camera.kept": "Die Kamera ist gerade nicht zu haben. Die Zuschauer sehen dich weiter durch die alte.",
    "show.camera.trying": "Die Zuschauer sehen dich noch durch die alte. Soll es diese sein?",
    "show.camera.trying.phone":
      "Ein Handy kann nur eine Kamera auf einmal öffnen. Deshalb siehst du diese erst, wenn die Zuschauer sie auch sehen.",
    "show.camera.take": "Diese nehmen",
    // ---- it doesn't work ----
    "show.camera.why.refused": "Dein Browser gibt uns die Kamera nicht",
    "show.camera.help.refused":
      "Links neben der Adresse dieser Seite ist ein Zeichen. Erlaub dort die Kamera, dann versuch es noch mal.",
    "show.camera.why.system": "Dein Gerät gibt dem Browser die Kamera nicht",
    "show.camera.help.system":
      "Unter Windows: Einstellungen, Datenschutz und Sicherheit, Kamera. Am Mac: Systemeinstellungen, Datenschutz & Sicherheit, Kamera. Erlaub sie dort deinem Browser, dann versuch es noch mal.",
    "show.camera.help.system.phone":
      "Erlaub sie deinem Browser in den Einstellungen deines Handys, dann versuch es noch mal.",
    "show.camera.why.none": "Hier gibt es keine Kamera",
    "show.camera.help.none": "Steck eine an, dann geht es von allein weiter.",
    "show.camera.why.busy": "Diese Kamera ist schon vergeben",
    "show.camera.help.busy": "Meistens hat dein eigenes OBS sie gerade. So kannst du dich hier trotzdem zeigen:",
    "show.camera.help.busy.phone": "Meistens hat eine andere App sie gerade. Mach die zu, dann versuch es noch mal.",
    "show.camera.why.insecure": "Unter dieser Adresse geht keine Kamera",
    "show.camera.help.insecure":
      "Browser geben die Kamera nur Seiten, deren Adresse mit https beginnt. Sag dem Host, dass deine das nicht tut.",
    "show.camera.why.gone": "Deine Kamera ist weg",
    "show.camera.help.gone":
      "Ist der Stecker locker? Sobald sie wieder da ist, geht es von allein weiter. Oder nimm eine andere.",
    "show.camera.why.still": "Von deiner Kamera kommt kein Bild mehr",
    "show.camera.help.still":
      "Vielleicht hat sie sich gelöst, oder das Programm, aus dem ihr Bild kommt, läuft nicht mehr. Sobald wieder eins kommt, geht es von allein weiter.",
    "show.camera.why.silent": "VDO.Ninja bekommt deine Kamera nicht",
    "show.camera.help.silent":
      "Fragt dein Browser noch mal nach der Kamera? Sag noch mal Ja, diesmal ist es für VDO.Ninja. Fragt er nicht: Versuch es noch mal.",
    "show.camera.why.blocked": "VDO.Ninja ist von hier nicht zu erreichen",
    "show.camera.help.blocked":
      "Oft liegt es an einem Werbeblocker. Erlaub dort vdo.ninja, oder schalte ihn für diese Seite aus. Dann versuch es noch mal.",
    "show.camera.why.lost": "VDO.Ninja ist gerade nicht zu erreichen",
    "show.camera.help.lost": "Wir versuchen es weiter. Du musst nichts tun.",
    "show.camera.why.taken": "Deine Kamera läuft wohl schon woanders",
    "show.camera.help.taken":
      "Ist diese Seite noch in einem anderen Fenster offen? Dann schalte die Kamera dort aus, oder mach das Fenster zu. Wenn nicht, sag dem Host Bescheid.",
    "show.camera.goOn": "Das Quiz geht ganz normal weiter. Im Bild ist solange deine Figur zu sehen.",
    // ---- two programs, one camera ----
    "show.camera.obs": "Benutzt dein OBS die Kamera schon?",
    "show.camera.obs.1":
      "Klick in OBS auf das Zahnrad neben „Virtuelle Kamera starten“. Nimm als Ausgabetyp „Quelle“ und darunter deine Kamera.",
    "show.camera.obs.2": "Klick auf „OK“ und dann auf „Virtuelle Kamera starten“.",
    "show.camera.obs.3": "Nimm hier die „OBS Virtual Camera“.",
    "show.camera.obs.windows":
      "Mit Windows 11 (ab Version 24H2) können sie auch beide benutzen: Einstellungen, Bluetooth und Geräte, Kameras, deine Kamera, Erweiterte Kameraoptionen, Bearbeiten. Erlaub dort mehreren Apps gleichzeitig den Zugriff.",
    // ---- meanwhile, in the game ----
    "show.camera.question": "Eine Frage ist offen!",
    "show.camera.toQuestion": "Zur Frage",
  },
};

addStrings(CAMERA);
