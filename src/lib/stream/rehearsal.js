/* ====================================================================
   A CHAT THAT DOESN'T EXIST
   --------------------------------------------------------------------
   To practise with before the first show: made-up viewers who see
   everything some seconds late, think for a while, and then type the way
   people do. Some are quick, some change their minds, most only watch,
   somebody always writes "lol". One in ten is no help at all: those vote
   for nonsense, and some of them have agreed on which. Every now and then
   the whole chat shouts the same thing. And as in any other chat, most of
   them say hello when they come: whoever hasn't written anything yet can't
   help at the buzzer (viewers.js). It says the same things in the same way
   as `openChat`, so the game can't tell the difference; only here somebody
   has to tell the viewers what is on their screens (`ask`).

   Pure and framework-free.
   ==================================================================== */

import { ticking } from "../ticker.js";
import { chatTruth, rightAnswers } from "./chatRound.js";
import { cellAt } from "./mapGrid.js";

const FIRST =
  "pixel turbo kaffee nacht lama keks super mega flausch retro neon brezel captain lazy tiny disco cosmic salty happy sleepy".split(
    " ",
  );
const LAST =
  "fuchs panda toast ente wolke ritter kiwi otter robo gnom muffin falke potato wizard noodle badger pickle raccoon waffle ghost".split(
    " ",
  );
const HELLO = { de: ["hallo", "hi", "moin", "servus"], en: ["hi", "hello", "hey"] };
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

/** What a whole chat shouts at once, for whatever reason. */
const WAVES = ["KEKW", "LUL", "W", "F", "GG", "o7", "???"];
/** One in ten doesn't want to help, and a third of those have agreed on something. */
const TROLLS = 0.1;
const GANG = 0.33;

/** Something near 0, mostly within -1…1, seldom beyond 2 (a bell curve). */
const bell = (random) => (random() + random() + random() + random() - 2) * 1.7;
const pick = (list, random) => list[Math.floor(random() * list.length)];

/**
 * What a made-up viewer may know or believe about a question. (The answers to the other ones of its round sound right,
 * too.)
 */
export function knowledgeOf(round, q) {
  const all = round.questions ?? round.categories?.flatMap((category) => category.questions) ?? [];
  const others = all.filter((other) => other !== q).map((other) => rightAnswers(round.type, other)[0]);
  return {
    ...chatTruth(round, q),
    correct: q.correct,
    answers: rightAnswers(round.type, q),
    wrong: others.filter(Boolean),
  };
}

/**
 * What one viewer types as an answer.
 * @param {object} asked as for `readVote`
 * @param {object} truth `correct`, `answer`, `answers`, `lat`/`lng`: what is right; `wrong`: other words to say
 * @param {boolean} knows
 * @param {?string} troll what kind of one: "gang" or "loner"; null = none
 */
function answerOf(asked, truth, knows, random, troll) {
  if (troll) return nonsense(asked, truth, random, troll === "gang");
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
      // (whoever has no idea what to type mostly keeps quiet; but where nothing is wrong, everybody has an opinion)
      if (!knows && truth.wrong && random() < 0.6) return null;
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

/** What a troll types: always the same if they have agreed, otherwise whatever comes to mind. */
function nonsense(asked, truth, random, together) {
  const n = asked.options?.length ?? 0;
  switch (asked.phase) {
    case "choice":
      return n ? "ABCDEF"[together ? ((truth.correct ?? 0) + 1) % n : Math.floor(random() * n)] : null;
    case "number":
      return together ? "69" : "9".repeat(3 + Math.floor(random() * 9));
    case "slider":
      return together ? "0" : `${Math.floor(random() * 101)}`;
    case "map":
      return together ? "A1" : cellAt(random() * 150 - 75, random() * 360 - 180);
    default:
      return together ? "Banana" : pick(["your mom", "me", "Bielefeld", "42", "a potato"], random);
  }
}

/**
 * @param {string[]} channels
 * @param {object} on as for `openChat`
 * @param {{viewers?: number, langOf?: () => string, delayOf?: (login: string) => number, every?: typeof ticking,
 *   random?: () => number}} [how] `viewers` = how many write something, per channel; `langOf` = what they speak at the
 *   moment; `delayOf` = how far the stream of a channel is behind, in seconds
 */
export function openRehearsal(
  channels,
  on,
  { viewers = 30, langOf = () => "en", delayOf = () => 6, every = ticking, random = Math.random } = {},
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
      known: who.eager > 0.6,
    });

  function add(login) {
    if (chats.has(login)) return;
    const people = Array.from({ length: viewers }, (_, i) => ({
      id: `${login}-${i}`,
      name: `${pick(FIRST, random)}_${pick(LAST, random)}${random() < 0.6 ? Math.floor(random() * 99) : ""}`,
      // most are as far behind as their channel, some are ahead of the others, and a few far behind (on a TV, say)
      behind: pick([0.5, ...Array(6).fill(1 + bell(random) * 0.12), 1.5 + random()], random),
      clever: random(), // how often they know it
      eager: 0.35 + 0.6 * random(), // how often they write at all
      troll: random() > TROLLS ? null : random() < GANG ? "gang" : "loner",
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
    const greet = (who) => chats.has(login) && say(login, who, pick(HELLO[langOf()] ?? HELLO.en, random));
    for (const who of people) if (random() < 0.7) later(500 + 20_000 * random(), () => greet(who));
  }

  const stop = every(250, (passed) => {
    now += passed;
    const due = queue.filter((e) => e.at <= now).sort((a, b) => a.at - b.at);
    for (const e of due) queue.splice(queue.indexOf(e), 1);
    due.forEach((e) => e.act());
    // somebody always says something
    for (const [login, people] of chats)
      if (random() < (passed / 1000) * 0.15) say(login, pick(people, random), pick(TALK[langOf()] ?? TALK.en, random));
  });

  /** In how many ms somebody has on their screen what is happening now. */
  const seenBy = (login, who) => Math.max(300, who.behind * delayOf(login) * 1000);
  /** Everybody at once. */
  const shout = (login, people) => {
    const word = pick(WAVES, random);
    for (const who of people)
      if (random() < 0.4) later(seenBy(login, who) + 2500 * random(), () => chats.has(login) && say(login, who, word));
  };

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
      if (random() < 1 / 6) for (const [login, people] of chats) shout(login, people);
      if (!asked) return;
      for (const [login, people] of chats)
        for (const who of people) {
          if (random() > who.eager) continue;
          const think = 1500 + 9000 * random() ** 1.6;
          const answer = () => answerOf(asked, truth, random() < 0.25 + 0.6 * who.clever, random, who.troll);
          const send = () => {
            const text = chats.has(login) && question - mine < 2 ? answer() : null;
            if (text != null) say(login, who, text);
          };
          const at = seenBy(login, who) + think;
          later(at, send);
          if (random() < 0.12) later(at + 1500 + 3000 * random(), send); // on second thoughts
        }
    },
  };
}
