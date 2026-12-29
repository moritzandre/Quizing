/* ====================================================================
   WHAT A STREAMER COPIES
   --------------------------------------------------------------------
   Texts for places this app can't reach: the panel below a stream, the
   line to pin in the chat, what a bot answers to "!quiz", the message to
   the guests, and the house rules for the chat.

   What they say about data is what #/privacy says in more words. A sentence
   that is true with one setting can be wrong with another, so they are made
   for one show, and nobody has to rewrite them by hand. Whoever changes
   what the game does changes them, and data/legal/privacy.*.js.

   In German, a chat is "ihr", and whoever reads alone is "du".
   ==================================================================== */

/**
 * @typedef {object} Show
 * @property {"none"|"asked"|"all"} names Whose names may be on the stream: nobody's, of those who have asked for it, or
 *   of everybody who plays
 * @property {string[]} chats The channels whose chats play
 * @property {boolean} [guestChats] The guests' chats play as well. (Before a show nobody knows yet which ones these are.)
 * @property {boolean} [regulars] Only regulars count, see lib/stream/viewers.js.
 * @property {"en"|"de"} lang
 * @property {string} host What the host is called.
 * @property {string} [invitation] The guests' link, if it is to be in the message to them.
 * @property {string} [privacy] The address of the page "Privacy", without a section, if it isn't the one of this site.
 */

const paragraphs = (...parts) => parts.filter(Boolean).join("\n\n");
const line = (...parts) => parts.filter(Boolean).join(" ");
const list = (title, ...points) => [title, ...points.filter(Boolean).map((point) => `- ${point}`)].join("\n");

const ONLY_REGULARS = {
  de: "Es zählen nur Abos, VIPs, Mods und wer kurz vor dem Start hier schon etwas geschrieben hat.",
  en: "Only subs, VIPs, mods and people who have written something here shortly before the start are counted.",
};

const DE = {
  // (Twitch doesn't say how long a panel may be. So: no more than there has to be, and what to type comes first.)
  panel: ({ host, names, regulars, privacy }) =>
    paragraphs(
      line(
        "Chat-Quiz: Schreib deine Antwort einfach in den Chat, die Frage steht im Bild.",
        regulars && ONLY_REGULARS.de,
        "Du willst nicht mitspielen? Schreib !raus.",
      ),
      line(
        `Das Spiel liest dafür den Chat mit, im Browser ${host ? `von ${host}` : "des Hosts"}, und vergisst nach der Show alles.`,
        "Nur was im Bild war, bleibt in Aufzeichnungen.",
        {
          none: "Dein Name kommt nicht ins Bild.",
          asked: "Dein Name kommt erst ins Bild, wenn du !dabei schreibst oder vor dem Start die Zahl aus dem Bild.",
          all: "Dein Name kann dabei im Bild stehen.",
        }[names],
      ),
      `Fragen? Frag mich, ich bin dafür verantwortlich. Mehr: ${privacy}/viewers`,
    ),

  pin: ({ names, several, regulars, privacy }) =>
    line(
      several ? "Quiz, Chat gegen Chat!" : "Quiz!",
      regulars ? "Stammgäste, schreibt eure Antwort in den Chat." : "Schreibt eure Antwort einfach in den Chat.",
      {
        none: "Namen kommen nicht ins Bild. !raus = ohne mich.",
        asked: "!dabei = mein Name darf ins Bild, !raus = ohne mich.",
        all: "Eure Namen können im Bild stehen. !raus = ohne mich.",
      }[names],
      `Mehr: ${privacy}/viewers`,
    ),

  bot: ({ host, names, several, regulars, privacy }) =>
    line(
      "Schreib deine Antwort einfach in den Chat, die Frage steht im Bild.",
      several && "Du zählst in dem Chat, in dem du zuerst antwortest.",
      regulars && ONLY_REGULARS.de,
      {
        none: "Dein Name kommt nicht ins Bild.",
        asked: "Mit !dabei darf dein Name ins Bild.",
        all: "Dein Name kann im Bild stehen.",
      }[names],
      "Mit !raus bist du draußen.",
      `Das Spiel liest den Chat mit und vergisst dich nach der Show, verantwortlich ist ${host || "der Streamer"}.`,
      `Mehr: ${privacy}/viewers`,
    ),

  guests: ({ guestChats, invitation, privacy, panel }) =>
    paragraphs(
      "Schön, dass du bei meinem Quiz dabei bist!",
      `${list(
        "Das brauchst du:",
        "einen Computer mit Browser (zur Not geht auch ein Handy)",
        "Kopfhörer, damit der Ton des Spiels nicht in dein Mikro läuft",
        "unseren Call, denn das Spiel selbst überträgt keine Stimmen",
      )}\nEin Konto brauchst du nicht.`,
      `Vor der Show: Öffne ungefähr 15 Minuten vorher ${
        invitation ? `diesen Link: ${invitation}\n` : "den Link, den ich dir noch schicke. "
      }Nimm einen Namen, der im Stream stehen darf. Sobald du drin bist, testen wir Ton und Buzzer. Gib den Link bitte nicht weiter und zeig ihn nicht im Stream.`,
      list(
        "Während der Show:",
        "Schlag nichts nach und lass dir nichts vorsagen.",
        "Schau nicht nebenbei meinen Stream. Er hinkt hinterher und lenkt nur ab.",
        "Blende bitte deinen Chat aus, solange eine Frage offen ist. Dort steht oft schon die Antwort.",
        "Du kannst jederzeit aufhören, auch mitten im Spiel.",
      ),
      `Im Stream und in seinen Aufzeichnungen sind dein Name, deine Figur, deine Punkte und nach jeder Frage deine Antwort zu sehen. Was das Spiel sonst noch weiß: ${privacy}/shows`,
      guestChats &&
        "Spielt dein Chat mit, steht auch dein Kanal im Bild, und du bist für deinen Chat verantwortlich. Stell dann bitte diesen Text in ein Panel unter deinem Stream und beantworte Fragen dazu:",
      guestChats && panel,
    ),

  rules: ({ names, several, regulars }) =>
    list(
      "Hausregeln für unser Chat-Quiz:",
      "Schreibt eure Antwort einfach in den Chat, die Frage steht im Bild.",
      "Umentschieden? Eure letzte Antwort gilt. Nur wo ihr Wörter tippt, habt ihr drei Versuche.",
      several && "Ihr zählt nur in einem Chat, und zwar in dem, in dem ihr zuerst antwortet.",
      regulars && ONLY_REGULARS.de,
      {
        none: "Eure Namen kommen nicht ins Bild.",
        asked: "Wer mit Namen ins Bild will, schreibt !dabei.",
        all: "Eure Namen können im Bild stehen.",
      }[names],
      "Wer im Bild mitspielt, soll selbst draufkommen: keine Tipps per Flüstern, Discord oder Spende.",
      "Seid nett zueinander. Wer gesperrt wird, verliert auch seine Punkte.",
      "Keine Lust mitzuspielen? Schreibt !raus.",
    ),
};

const EN = {
  panel: ({ host, names, regulars, privacy }) =>
    paragraphs(
      line(
        "Chat quiz: just type your answer in the chat, the question is on screen.",
        regulars && ONLY_REGULARS.en,
        "Don't want to play? Type !out.",
      ),
      line(
        `The game reads the chat for this, in ${host ? `${host}'s` : "the host's"} browser, and forgets everything after the show.`,
        "Only what was on screen stays in recordings.",
        {
          none: "Your name isn't shown.",
          asked: "Your name only shows up on screen once you type !in, or the number you see there before the start.",
          all: "Your name may show up on screen.",
        }[names],
      ),
      `Questions? Ask me, I'm responsible for this. More: ${privacy}/viewers`,
    ),

  pin: ({ names, several, regulars, privacy }) =>
    line(
      several ? "Quiz, chat against chat!" : "Quiz!",
      regulars ? "Regulars, just type your answer in the chat." : "Just type your answer in the chat.",
      {
        none: "Names aren't shown. !out = leave me out.",
        asked: "!in = my name may be on screen, !out = leave me out.",
        all: "Your names may show up on screen. !out = leave me out.",
      }[names],
      `More: ${privacy}/viewers`,
    ),

  bot: ({ host, names, several, regulars, privacy }) =>
    line(
      "Just type your answer in the chat, the question is on screen.",
      several && "You count in the chat you answer in first.",
      regulars && ONLY_REGULARS.en,
      {
        none: "Your name isn't shown.",
        asked: "With !in, your name may be on screen.",
        all: "Your name may show up on screen.",
      }[names],
      "!out takes you out of it.",
      `The game reads the chat and forgets you after the show; ${host || "the streamer"} is responsible for that.`,
      `More: ${privacy}/viewers`,
    ),

  guests: ({ guestChats, invitation, privacy, panel }) =>
    paragraphs(
      "Great that you're joining my quiz!",
      `${list(
        "What you need:",
        "a computer with a browser (a phone will do if there is no other way)",
        "headphones, so that the game's sound doesn't get into your mic",
        "our call, because the game itself doesn't carry any voices",
      )}\nYou don't need an account.`,
      `Before the show: about 15 minutes early, open ${
        invitation ? `this link: ${invitation}\n` : "the link I'm going to send you. "
      }Pick a name that may be on stream. Once you're in, we'll test sound and buzzer. Please don't pass the link on, and don't show it on stream.`,
      list(
        "During the show:",
        "Don't look anything up, and don't let anybody tell you the answers.",
        "Don't watch my stream on the side. It lags behind and only distracts you.",
        "Please hide your chat while a question is open. The answer is often in there already.",
        "You can stop at any time, even in the middle of the game.",
      ),
      `Your name, your character, your points and, after each question, your answer can be seen on stream and in its recordings. What else the game knows: ${privacy}/shows`,
      guestChats &&
        "If your chat plays along, your channel is on screen as well, and you are responsible for your chat. Then please put this text into a panel below your stream, and answer questions about it:",
      guestChats && panel,
    ),

  rules: ({ names, several, regulars }) =>
    list(
      "House rules for our chat quiz:",
      "Just type your answer in the chat, the question is on screen.",
      "Changed your mind? Your last answer counts. Only where you type words, you have three tries.",
      several && "You count in one chat only, the one you answer in first.",
      regulars && ONLY_REGULARS.en,
      {
        none: "Your names aren't shown.",
        asked: "Want your name on screen? Type !in.",
        all: "Your names may show up on screen.",
      }[names],
      "Whoever plays on screen should get there by themselves: no hints by whisper, Discord or donation.",
      "Be nice to each other. If you get banned, your points are gone as well.",
      "Don't feel like playing? Type !out.",
    ),
};

const ownPrivacy = () => `${window.location.origin}${window.location.pathname}#/privacy`;

/** @type {(name: string) => (show: Show) => string} */
const text = (name) => (show) => {
  const texts = show.lang === "de" ? DE : EN;
  const about = {
    ...show,
    several: show.guestChats || show.chats.length > 1,
    privacy: show.privacy ?? ownPrivacy(),
  };
  return texts[name]({ ...about, panel: texts.panel(about) });
};

/** For a panel below the stream of everybody whose chat plays: what the game does with the chat. */
export const panelText = text("panel");
/** One line to pin in the chat (less than 200 characters): how to play along. */
export const pinText = text("pin");
/** What the streamer's own bot answers to "!quiz": one line, too. */
export const botText = text("bot");
/** To the guests, before the show. If their chats play, their panel's text is in it as well. */
export const guestText = text("guests");
/** House rules for the chat. */
export const rulesText = text("rules");
