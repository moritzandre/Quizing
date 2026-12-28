/* ====================================================================
   WHAT TO ASK A CHAT
   --------------------------------------------------------------------
   Ideas for "Ask your chat": questions that many people answer in the same
   way, with one word. Only then a board comes out of it that players can
   guess. Each language has its own, like the quizzes that are built in.

   With every question comes what a chat says to it, the most frequent
   first. That is for a rehearsal: its made-up viewers (rehearsal.js) only
   type what they are told.
   ==================================================================== */

const IDEAS = {
  en: [
    [
      "Name a pizza topping",
      "Pepperoni, Pineapple, Mushrooms, Cheese, Sausage, Ham, Bacon, Onions, Olives, Peppers, Chicken, Anchovies, Basil, Nutella",
    ],
    [
      "What is always in your fridge?",
      "Milk, Eggs, Butter, Cheese, Ketchup, Beer, Water, Mayo, Yogurt, Leftovers, Mustard, Jam, Light, Soda",
    ],
    [
      "What do you keep losing?",
      "Keys, Phone, Socks, Wallet, Patience, Money, Remote, Glasses, Pens, Headphones, Lighter, Hair, Time, Ranked",
    ],
    [
      "What do you eat at the movies?",
      "Popcorn, Nachos, Chocolate, Candy, M&Ms, Ice cream, Hot dogs, Chips, Pretzels, Gummy bears, Skittles, Pizza, Peanuts, Nothing",
    ],
    [
      "Which superpower would you like?",
      "Flying, Invisibility, Teleportation, Time travel, Mind reading, Super strength, Immortality, Super speed, Telekinesis, Healing, X-ray vision, Shapeshifting, Laser eyes, Money",
    ],
    [
      "What is to blame when you lose?",
      "Lag, Teammates, Controller, Ping, Internet, Cat, Mouse, Keyboard, Bad luck, Cheaters, Server, Sun, Me, Mom",
    ],
  ],
  de: [
    [
      "Nennt einen Pizzabelag",
      "Salami, Ananas, Käse, Schinken, Pilze, Thunfisch, Peperoni, Paprika, Mozzarella, Zwiebeln, Oliven, Mais, Spinat, Nutella",
    ],
    [
      "Was habt ihr immer im Kühlschrank?",
      "Butter, Milch, Käse, Eier, Ketchup, Joghurt, Bier, Senf, Wurst, Marmelade, Cola, Mayo, Licht, Luft",
    ],
    [
      "Was verliert ihr ständig?",
      "Schlüssel, Handy, Socken, Geld, Nerven, Feuerzeug, Kopfhörer, Geduld, Haare, Stifte, Brille, Portemonnaie, Zeit, Ranked",
    ],
    [
      "Was esst ihr im Kino?",
      "Popcorn, Nachos, Gummibärchen, Schokolade, Eis, Chips, M&Ms, Lakritz, Erdnüsse, Hotdog, Brezeln, Weingummi, Stullen, Nichts",
    ],
    [
      "Welche Superkraft hättet ihr gern?",
      "Fliegen, Teleportation, Unsichtbarkeit, Zeitreisen, Gedankenlesen, Superstärke, Unsterblichkeit, Heilung, Telekinese, Supertempo, Röntgenblick, Laseraugen, Gestaltwandeln, Geld",
    ],
    [
      "Was ist schuld, wenn ihr verliert?",
      "Lag, Team, Maus, Internet, Controller, Ping, Katze, Sonne, Tastatur, Server, Pech, Cheater, Müdigkeit, Mama",
    ],
  ],
};
/** Whatever they are asked. */
const ANYTHING = {
  en: "Pizza, Coffee, Cats, Sleep, Bananas, Grandma, Monday, Socks, Unicorns, Noodles, Rain, Cheese",
  de: "Pizza, Kaffee, Katzen, Schlaf, Bananen, Oma, Montag, Socken, Einhörner, Nudeln, Regen, Käse",
};

const inLang = (all, lang) => all[lang] ?? all.en;

/** The questions, in the language of a chat. */
export const surveyIdeas = (lang) => inLang(IDEAS, lang).map(([question]) => question);

/**
 * What made-up viewers say, for `ask` of a rehearsal. They have been told about the ideas; to any other question they say
 * the first thing that comes to mind, like a real chat.
 * @param {string} question
 * @param {string} lang
 * @returns {string[]} what comes to mind first is in it several times
 */
export function madeUpAnswers(question, lang) {
  const answers = inLang(IDEAS, lang).find(([idea]) => idea === question)?.[1] ?? inLang(ANYTHING, lang);
  return answers.split(", ").flatMap((answer, i) => Array(Math.round(16 / (i + 2))).fill(answer));
}
