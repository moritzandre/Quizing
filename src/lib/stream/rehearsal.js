/* ====================================================================
   A CHAT THAT DOESN'T EXIST
   --------------------------------------------------------------------
   To practise with before the first show: made-up viewers who see
   everything some seconds late, think for a while, and then type the way
   people do. Some are quick, some change their minds, most only watch,
   somebody always writes "lol". It says the same things in the same way as
   `openChat`, so the game can't tell the difference; only here somebody
   has to tell the viewers what is on their screens (`ask`).

   Pure and framework-free.
   ==================================================================== */

import { cellAt } from "./mapGrid.js";
import { ticking } from "../ticker.js";

const FIRST =
  "pixel turbo kaffee nacht lama keks super mega flausch retro neon brezel captain lazy tiny disco cosmic salty happy sleepy".split(
    " ",
  );
const LAST =
  "fuchs panda toast ente wolke ritter kiwi otter robo gnom muffin falke potato wizard noodle badger pickle raccoon waffle ghost".split(
    " ",
  );
const TALK = {
  de: [
    "lol",
    "gg",
    "haha",
    "leicht",
    "keine Ahnung",
    "wer hat sich das ausgedacht",
    "Grüße aus Wien",
    "KEKW",
    "???",
    "let's go",
  ],
  en: ["lol", "gg", "haha", "easy", "no idea", "who came up with this", "hello from Dublin", "KEKW", "???", "let's go"],
};

/** Something near 0, mostly within -1…1, seldom beyond 2 (a bell curve). */
const bell = (random) => (random() + random() + random() + random() - 2) * 1.7;
const pick = (list, random) => list[Math.floor(random() * list.length)];

/**
 * What one viewer types as an answer.
 * @param {object} asked as for `readVote`
 * @param {object} truth `correct`, `answer`, `answers`, `lat`/`lng`: what is right; `wrong`: other words to say
 * @param {boolean} knows
 */
function answerOf(asked, truth, knows, random) {
  const near = knows ? 0.12 : 0.6;
  switch (asked.phase) {
    case "choice": {
      const n = asked.options?.length ?? 0;
      if (!n) return null;
      const right = Number.isInteger(truth.correct) ? truth.correct : 0;
      const at = knows ? right : Math.floor(random() * n);
      const letter = "ABCDEF"[at];
      return pick(
        [letter, letter, letter.toLowerCase(), letter.toLowerCase(), `${at + 1}`, `${letter})`, asked.options[at]],
        random,
      );
    }
    case "number": {
      const value = Number(truth.answer) || 0;
      // years are missed by years, amounts by a share of them
      const year = value > 1000 && value < 2100;
      const guess = value + bell(random) * near * (year ? 60 : Math.abs(value) || 10);
      return `${Number.isInteger(value) ? Math.round(guess) : Math.round(guess * 10) / 10}`;
    }
    case "slider":
      return `${Math.round(Math.min(100, Math.max(0, (Number(truth.answer) || 0) + bell(random) * near * 40)))}`;
    case "map":
      return cellAt((truth.lat ?? 0) + bell(random) * near * 25, (truth.lng ?? 0) + bell(random) * near * 40);
    case "text":
    case "buzz": {
      const word =
        knows || !truth.wrong?.length
          ? pick(truth.answers?.length ? truth.answers : ["?"], random)
          : pick(truth.wrong, random);
      return pick([word, word.toLowerCase(), word.toLowerCase(), `${word}!`], random);
    }
    default:
      return null;
  }
}

/**
 * @param {string[]} channels
 * @param {object} on as for `openChat`
 * @param {{viewers?: number, lang?: string, delay?: number, every?: typeof ticking, random?: () => number}} [how]
 *   `viewers` = how many write something, per channel; `delay` = how far the stream is behind, in seconds
 */
export function openRehearsal(
  channels,
  on,
  { viewers = 30, lang = "en", delay = 6, every = ticking, random = Math.random } = {},
) {
  let now = 0;
  let said = 0;
  const queue = []; // what will happen, and when
  const chats = new Map(); // login → its viewers
  let question = 0;

  const later = (ms, act) => queue.push({ at: now + ms, act });
  const say = (login, who, text) =>
    on.message?.({
      id: `r${++said}`,
      key: `r${said}`,
      user: who.id,
      login: who.name.toLowerCase(),
      name: who.name,
      room: `room-${login}`,
      home: `room-${login}`,
      text,
      words: text,
      bot: false,
      mod: false,
    });

  function add(login) {
    if (chats.has(login)) return;
    const people = Array.from({ length: viewers }, (_, i) => ({
      id: `${login}-${i}`,
      name: `${pick(FIRST, random)}_${pick(LAST, random)}${random() < 0.6 ? Math.floor(random() * 99) : ""}`,
      behind: (delay + (random() < 0.3 ? -delay * 0.6 : bell(random))) * 1000,
      clever: random(), // how often they know it
      eager: 0.35 + 0.6 * random(), // how often they write at all
    }));
    chats.set(login, people);
    later(400, () => {
      on.link?.("on");
      on.channel?.(login, {
        state: "on",
        id: `room-${login}`,
        emotesOnly: false,
        subsOnly: false,
        followers: -1,
        slow: 0,
        unique: false,
      });
    });
  }

  const stop = every(250, (passed) => {
    now += passed;
    const due = queue.filter((e) => e.at <= now).sort((a, b) => a.at - b.at);
    for (const e of due) queue.splice(queue.indexOf(e), 1);
    due.forEach((e) => e.act());
    // somebody always says something
    for (const [login, people] of chats)
      if (random() < (passed / 1000) * 0.15) say(login, pick(people, random), pick(TALK[lang] ?? TALK.en, random));
  });

  on.link?.("connecting");
  channels.forEach(add);
  return {
    add,
    drop: (login) => chats.delete(login),
    close: stop,
    /**
     * This is on the screens now.
     * @param {object|null} asked as for `readVote`; null = nothing is asked any more (the viewers notice it late, too)
     * @param {object} [truth] what is right, so that some of them know it
     */
    ask(asked, truth = {}) {
      const mine = ++question;
      if (!asked) return;
      for (const [login, people] of chats)
        for (const who of people) {
          if (random() > who.eager) continue;
          const think = 1500 + 9000 * random() ** 1.6;
          const answer = () => answerOf(asked, truth, random() < 0.25 + 0.6 * who.clever, random);
          const send = () => {
            const text = chats.has(login) && question - mine < 2 ? answer() : null;
            if (text != null) say(login, who, text);
          };
          const at = Math.max(300, who.behind) + think;
          later(at, send);
          if (random() < 0.12) later(at + 1500 + 3000 * random(), send); // on second thoughts
        }
    },
  };
}
