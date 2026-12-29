/* ====================================================================
   ASK YOUR CHAT
   --------------------------------------------------------------------
   For a minute a whole chat writes what comes to mind ("Name a pizza
   topping"), and what most people have said becomes a board for the
   players to guess: "What did my chat say?"

   What was said and what the host does to it are kept apart. The host's
   edits (merge, rename, leave out) are a list that is played back whenever
   somebody looks. So an answer that comes in late, or one that a moderator
   takes back, still ends up in the right place, and to undo something is
   to leave out the last edit.

   Nothing is ever merged by itself: `suggestions` only says what is
   probably the same. And nobody's name is kept, only the number of their
   account, for as long as the host has the survey in front of them, so
   that nobody counts twice.

   Pure and framework-free. Moments are ms after the question was put.
   ==================================================================== */

import { foldTyped, makeRound } from "../model.js";
import { cleanName, plain } from "./names.js";
import { answerKey, EMOTES, readVote } from "./votes.js";

/** So many different answers count per person. */
const TRIES = 3;
/** So long (s) answers still come in when the clock is at 0: what a chat sees is some seconds old (chatClock.js). */
const LATE = 10;
/** An entry of a board takes so many other spellings (normalizeQuiz). */
const MOST_SPELLINGS = 8;

/* ---- one message ---- */

/** Longer than this is no answer, however many commas it has. */
const TOO_LONG = 200;
/** Several answers at once: "salami, mushrooms / ham". (Not at an "and": macaroni and cheese is one thing.) */
const APART = /[,;|](?!\d)| [/+] /;
const AND = /^\s*(?:und|and|oder|or)\s+/i;
/** Nobody types these for an answer, unless they are up to something: code, somebody's telephone number, a row of stars. */
const NO_ANSWER = /[<>{}[\]\\]|(?:\d\D*){7}|\*{4}/;
/** (with what joins and colours them) */
const EMOJI = /\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200D|\uFE0F|\u20E3/gu;
/** What people hang onto an answer: "salami lol", "ham KEKW", "olives :D". (Twitch's own emotes are gone already.) */
const TINSEL = new RegExp(
  `^(?:${EMOTES.source}|${/[^\p{L}\p{N}]+|[:;=]-?[dpo3]+|<3|l+o+l+|l+u+l+w?|lmf?ao+|rofl|x+d+|(?:ha|he|hi|ah|ja){2,}h?/u.source})$`,
  "iu",
);

function withoutTinsel(said) {
  const words = said.split(/\s+/).filter(Boolean);
  while (words.length && TINSEL.test(words.at(-1))) words.pop();
  while (words.length && TINSEL.test(words[0])) words.shift();
  return words
    .join(" ")
    .replace(/^["„“”»«]+|["“”»«!?.:…~*^]+$/g, "")
    .replace(/^(.+?)(?: \1){2,}$/iu, "$1"); // (PIZZA PIZZA PIZZA)
}

/** (In a quiz a chat votes with single figures. Here one may be all there is to say: how many cats do you have?) */
const readOne = (said) => {
  if (NO_ANSWER.test(said)) return null;
  return /^\d$/.test(said) ? said : readVote({ text: said }, { phase: "text" });
};

/** What somebody means as answers, one after the other. (`cleanName`: no towers of accents, nothing invisible.) */
const answersIn = ({ text, words = text }) =>
  text.normalize("NFKC").length > TOO_LONG // (spelled out, for one sign can become eighteen: see votes.js)
    ? []
    : cleanName(words.replace(EMOJI, " "), TOO_LONG)
        .split(APART)
        .map((part, i) => readOne(withoutTinsel(i ? part.replace(AND, "") : part)))
        .filter(Boolean);

/** Answers with the same key are the same, "KÄÄÄSE" and "käse" as well. */
const keyOf = (said) => answerKey(said).replace(/(\p{L})\1{2,}/gu, "$1");
const UMLAUT = /[äöü]/i;
/** How "Käse" is written without the key for it: "Kaese". */
const spelledOut = (said) => keyOf(said.normalize("NFC").replace(/[äöü]/gi, "$&e"));

/**
 * The filter for rude words was made for names (names.js), where it may be strict. For answers it has breakfast on its
 * list, half a farm and a tool box: what is in your fridge? Eier. The long ones also count inside of other words.
 */
const HARMLESS =
  /\b(?:eier|esel|fehler|felgen|flat|glocke|huhn|hunde|kokos|kuemmel|kummer|lust|lustig|mist|nuesse|pfoten|stiche|ziegen)\b|huendchen|knochen|knospen|knueppel|metzger|phantasievoll|scherben|schrauben|splitter|twinkie|wahnsinn/g;
/** "Sh*t": whoever leaves a letter out knows why. */
const CENSORED = /\p{L}\*+\p{L}/u;
/** What a filter looks at: an answer as it is written, and its letters alone, or "sh it" and "shiiiit" would get past. */
const looksOf = (said) => [said, keyOf(said)];

/* ---- how an answer is written on the board ---- */

/** A chat likes to shout. Capitals only belong to an answer that is short and that others write like that, too: GTA, BBQ. */
const isShouted = ({ said, many }, all) =>
  said === said.toUpperCase() && (said.length > 5 || many < Math.max(all / 4, Math.min(2, all - 1)));

/**
 * The best spelling of an answer: most people don't bother with capitals, so the few who do decide.
 * @param {Map<string, number>} forms how it was written → by how many
 */
function bestOf(forms) {
  const letters = new Map(); // whatever the capitals → { many, forms }
  for (const [said, many] of forms) {
    const small = said.toLowerCase();
    const one = letters.get(small) ?? { small, many: 0, forms: [] };
    one.many += many;
    one.forms.push({ said, many });
    letters.set(small, one);
  }
  const { small, many: all, forms: same } = [...letters.values()].sort((a, b) => b.many - a.many)[0];
  const careful = same.filter((f) => f.said !== small && !isShouted(f, all)).sort((a, b) => b.many - a.many)[0];
  return careful?.said ?? small.charAt(0).toUpperCase() + small.slice(1);
}

/* ---- what is probably the same ---- */

/** What a plural adds: Pilz-e, Uhr-en, Ei-er, Auto-s, tomato-es (and Olive-n). */
const PLURAL = new Set(["e", "en", "er", "s", "es"]);
/** … or puts in the place of something else: cherry, cherries; knife, knives; Pizza, Pizzen; Album, Alben. */
const ENDINGS = [
  ["y", "ies"],
  ["f", "ves"],
  ["fe", "ves"],
  ["a", "en"],
  ["um", "en"],
];
function isPlural(a, b) {
  const [one, many] = a.length < b.length ? [a, b] : [b, a];
  if (!many.startsWith(one))
    return ENDINGS.some(([end, ending]) => one.endsWith(end) && many === one.slice(0, -end.length) + ending);
  const added = many.slice(one.length);
  if (added === "n") return /[elr]$/.test(one); // (Muschel-n, Bauer-n, but Julian isn't many Julias)
  return PLURAL.has(added) && one.length > (added === "s" ? 2 : 1); // (ein Ei ist kein Eis)
}

/**
 * Do so many slips of the finger lead from one to the other? A letter too many, one too few, another one, or two that
 * have changed places. (Only where they differ there is something to try. That keeps it quick, even if a chat floods the
 * survey with a hundred ways to write "Donaudampfschifffahrtsgesellschaft".)
 */
function isNear(a, b, slips) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  if (x === y) return true;
  if (!slips) return false;
  const after = (m, n) => isNear(x.slice(m), y.slice(n), slips - 1);
  return after(1, 1) || after(1, 0) || after(0, 1) || (x[0] === y[1] && x[1] === y[0] && after(2, 2));
}
const digitsOf = (s) => s.replace(/\D/g, "");
/** One slip, in a long word two. (Whoever gets both the first and the last letter wrong means something else.) */
function isSlip(a, b) {
  const length = Math.min(a.length, b.length);
  const most = length >= 8 ? 2 : length >= 5 ? 1 : 0;
  if (!most || Math.abs(a.length - b.length) > most || (a[0] !== b[0] && a.at(-1) !== b.at(-1))) return false;
  return isNear(a, b, most) && digitsOf(a) === digitsOf(b); // (Halo 2 isn't Halo 3)
}

/** Words in front that change nothing: "extra cheese", "aufs Handy", "and ham". */
const SMALL_WORDS = new Set(
  (
    "a an the my some more extra fresh in on and or also ein eine einen der die das den mein meine meinen etwas viel " +
    "mehr frische frischer auf aufs ans im ins zum zur mit und oder auch noch"
  ).split(" "),
);
/** One word more at the end, or a small one in front: "Mario Kart 8", "Handy checken", "extra Käse". */
function isLonger(a, b) {
  const [few, more] = a.length < b.length ? [a, b] : [b, a];
  if (more.length !== few.length + 1) return false;
  const isFew = (words) => words.every((word, i) => word === few[i]);
  return isFew(more.slice(0, -1)) || (SMALL_WORDS.has(more[0]) && isFew(more.slice(1)));
}

const readForm = (said) => ({ letters: foldTyped(said), words: said.split(/[\s-]+/).map(foldTyped) });
const isAlike = (a, b) =>
  a.letters === b.letters ||
  isPlural(a.letters, b.letters) ||
  isSlip(a.letters, b.letters) ||
  isLonger(a.words, b.words);

/** A slip is something that few make, beside those who write it properly: this many of them, or a single one. */
const FEW = 0.2;
const undoubled = (letters) => letters.replace(/(.)\1+/gu, "$1");
/** The part of a series: "Mario Kart 8", "GTA V". */
const PART = /^(?:\d+|[ivx]+)$/;
/**
 * Of two that are alike: can it be done without looking twice? "Oliven" and "Olive", "Pepperoni" and "Peperoni", "extra
 * Käse" and "Käse" are the same, and so is what only few write or put a little differently. But if half as many say
 * "donkey" as say "monkey", that is no slip, hair ties are no hair, and whoever says "Mario" doesn't have to mean "Mario
 * Kart".
 */
function isSure(from, into, areFew) {
  if (isPlural(from.letters, into.letters) || undoubled(from.letters) === undoubled(into.letters)) return true;
  if (from.words.length <= into.words.length) return areFew && isSlip(from.letters, into.letters);
  const more = from.words.find((word, i) => word !== into.words[i]);
  return areFew || SMALL_WORDS.has(more) || PART.test(more);
}

/** More pairs than these only come from a chat that is up to something. */
const MOST_PAIRS = 20;
/** Only the biggest answers get onto a board, so only what might belong to one of these is worth a look … */
const BIG = 40;
const LOOKED_AT = 400;
/** … and only if it is more than a crumb beside the biggest one: that changes nothing any more. */
const CRUMB = 0.025;

/**
 * One question to a chat, and what becomes of the answers.
 * @param {object} [how]
 * @param {string} [how.question] what was asked: a moderator may type it into the chat, too, and that is no answer
 * @param {number} [how.seconds] how long the clock runs
 * @param {number} [how.late] for so many seconds more, answers are taken
 * @param {number} [how.tries] so many different answers count per person
 * @param {(said: string) => boolean} [how.unwanted] what is left out from the start (`loadNameFilter`)
 * @param {(said: string) => boolean} [how.secret] what isn't even counted, because nobody is to see it anywhere: the
 *   host's real name, for example
 */
export function openSurvey({
  question = "",
  seconds = 60,
  late = LATE,
  tries = TRIES,
  unwanted = () => false,
  secret = () => false,
} = {}) {
  let ends = (seconds + late) * 1000;
  const asked = /\p{L}\s+\p{L}/u.test(question) && foldTyped(question); // (a single word may be part of an answer)
  const people = new Map(); // user → [{ said, key, at, messages }]
  const edits = []; // what the host has done, one after the other; each is a list of steps
  const rude = new Map(); // said → is it left out from the start?
  let view = null; // how things stand, until something changes

  // (By what most people have written, not by the key: with that, the first one to write "sh it" or "kl ass e" would
  // decide for everybody who writes it properly.)
  const isRude = ({ said }) => {
    const strikes = (look) => unwanted(plain(look).replace(HARMLESS, " "));
    if (!rude.has(said)) rude.set(said, CENSORED.test(said) || looksOf(said).some(strikes));
    return rude.get(said);
  };

  /** Everything that was said, by its key. */
  function count() {
    const found = new Map(); // key → { key, said, forms, at, users }
    for (const [user, answers] of people)
      for (const { said, key, at } of answers) {
        const one = found.get(key) ?? { key, forms: new Map(), at: 0, users: [] };
        one.forms.set(said, (one.forms.get(said) ?? 0) + 1);
        one.at = Math.max(one.at, at);
        one.users.push(user);
        found.set(key, one);
      }
    for (const one of found.values()) one.said = bestOf(one.forms);
    return found;
  }

  /** … and with everything that the host has done to it. */
  function look() {
    if (view) return view;
    const found = count();
    const written = new Map(); // "kaese" → "kase", if somebody has written "Käse"
    for (const { key, forms } of found.values())
      for (const said of forms.keys()) {
        const other = UMLAUT.test(said) && spelledOut(said);
        if (other && other !== key && found.has(other)) written.set(other, key);
      }
    const own = (key) => written.get(key) ?? key;

    const into = new Map(); // key → the one it was merged into
    const names = new Map(); // key → what the host calls it
    const shown = new Map(); // key → whether the host wants it on the board
    const apart = []; // pairs that aren't the same after all
    const home = (key) => {
      let at = own(key);
      while (into.has(at)) at = into.get(at);
      return at;
    };
    const isShown = (key) => shown.get(key) ?? !(found.has(key) && isRude(found.get(key)));
    const DO = {
      merge(a, to) {
        const b = home(to);
        if (a === b) return;
        if (names.has(a) && !names.has(b)) names.set(b, names.get(a));
        shown.set(b, isShown(a) || isShown(b));
        into.set(a, b);
      },
      // (as it came in, before anybody touched it)
      split(a) {
        const parts = [...into.keys()].filter((key) => home(key) === a);
        for (const key of [a, ...parts]) for (const list of [into, names, shown]) list.delete(key);
      },
      rename: (a, text) => names.set(a, text),
      show: (a, yes) => shown.set(a, yes),
      apart: (a, to) => apart.push([a, to]),
    };
    for (const { act, key, to } of edits.flat()) DO[act](home(key), to);

    const groups = new Map();
    for (const one of found.values()) {
      const key = home(one.key);
      const group = groups.get(key) ?? { key, parts: [], users: new Set(), at: 0 };
      group.parts.push(one);
      group.at = Math.max(group.at, one.at);
      for (const user of one.users) group.users.add(user); // whoever has said both counts once
      groups.set(key, group);
    }
    // of two with as many people, the one that had them first
    const sorted = [...groups.values()].sort((a, b) => b.users.size - a.users.size || a.at - b.at);
    view = {
      home,
      isApart: (a, b) => apart.some((pair) => pair.map(home).includes(a) && pair.map(home).includes(b)),
      groups: sorted.map(({ key, parts, users }) => {
        parts.sort((a, b) => b.users.length - a.users.length || a.at - b.at);
        const said = names.get(key) ?? parts[0].said;
        const others = parts.length > 1 || names.has(key) ? parts.filter((p) => !isRude(p)) : [];
        const filtered = !shown.has(key) && parts.every(isRude);
        return {
          key,
          said,
          people: users.size,
          spellings: others.map((p) => p.said).filter((s) => foldTyped(s) !== foldTyped(said)),
          hidden: filtered || shown.get(key) === false,
          filtered,
          merged: parts.some((p) => own(p.key) !== key),
        };
      }),
    };
    return view;
  }

  const edit = (steps) => {
    if (!steps.length) return;
    edits.push(steps);
    view = null;
  };
  const groupOf = (key) => {
    const { home, groups } = look();
    return groups.find((g) => g.key === home(key));
  };
  /** The smaller one goes into the bigger one. */
  const together = (a, b) => {
    const [from, into] = a.people > b.people ? [b, a] : [a, b];
    return { act: "merge", key: from.key, to: into.key };
  };

  return {
    /**
     * Somebody has written something.
     * @param {{user: string, text: string, words?: string, key: string, bot?: boolean}} message see `chatMessage`
     * @param {number} at
     * @returns {"new"|"more"|"same"|null} new = somebody who hadn't answered yet; more = another answer of theirs;
     *   same = nothing is new: they have said that already, or have no tries left; null = that was no answer
     */
    take(message, at) {
      if (at > ends || message.bot || !message.user) return null;
      if (asked && foldTyped(message.text).includes(asked)) return null;
      const answers = answersIn(message).filter((said) => !looksOf(said).some(secret));
      if (!answers.length) return null;
      const mine = people.get(message.user) ?? [];
      const before = mine.length;
      for (const said of answers) {
        const key = keyOf(said);
        const old = mine.find((a) => a.key === key);
        if (old) old.messages.push(message.key);
        else if (mine.length < tries) mine.push({ said, key, at, messages: [message.key] });
      }
      if (mine.length === before) return "same";
      people.set(message.user, mine);
      view = null;
      return before ? "more" : "new";
    },

    /**
     * A moderator has taken something back: a person, one message, or everything in the chat.
     * @param {{user?: string, key?: string, channel?: string}} what as `openChat` tells it
     */
    remove({ user, key, channel }) {
      if (channel) people.clear();
      if (user) people.delete(user);
      if (key)
        for (const [id, answers] of people) {
          for (const answer of answers) answer.messages = answer.messages.filter((m) => m !== key);
          const left = answers.filter((a) => a.messages.length);
          if (left.length) people.set(id, left);
          else people.delete(id);
        }
      view = null;
    },

    /** From now on nothing is taken any more. */
    close() {
      ends = -1;
    },

    /** How many people have answered. */
    get people() {
      return people.size;
    },

    /**
     * What was said, the most frequent first.
     * @returns {Array<{key: string, said: string, people: number, spellings: string[], hidden: boolean,
     *   filtered: boolean, merged: boolean}>} `spellings` = what else belongs to it; `hidden` = it won't be on the board;
     *   `filtered` = only because it looks like a rude word, the host hasn't said anything yet; `merged` = it can be split
     */
    groups: () => look().groups,

    /**
     * What is probably the same: singular and plural, a slip of the finger, one word more. The host is live, so they
     * only hear of what would change the board: two that don't even reach its last place together may stay as they are.
     * @param {number} [places] So many the board may have.
     * @returns {Array<{from: object, into: object, sure: boolean}>} two groups each, of which the smaller one would go
     *   into the bigger one; first those that nobody has to look at twice, and of these the biggest first
     */
    suggestions(places = 8) {
      const { groups, isApart } = look();
      const shown = groups.filter((g) => !g.hidden);
      const last = shown[places - 1]?.people ?? 0;
      const open = shown.filter((g) => g.people > CRUMB * shown[0].people).slice(0, LOOKED_AT);
      const forms = open.map((g) => [g.said, ...g.spellings.slice(0, 4)].map(readForm));
      const pairs = open.flatMap((from, i) => {
        const near = open.slice(0, Math.min(i, BIG)).flatMap((into, j) => {
          if (from.people + into.people < last) return [];
          const areFew = from.people <= Math.max(1, FEW * into.people);
          const alike = forms[i].flatMap((a) => forms[j].filter((b) => isAlike(a, b)).map((b) => isSure(a, b, areFew)));
          return alike.length && !isApart(from.key, into.key) ? { from, into, sure: alike.includes(true) } : [];
        });
        return near.find((pair) => pair.sure) ?? near[0] ?? [];
      });
      return pairs.sort((a, b) => b.sure - a.sure).slice(0, MOST_PAIRS);
    },

    /**
     * What only one person has said, the latest last: fun to read out. "Slami" and "gotta be salami" are nothing new.
     * @param {number} [most]
     * @returns {object[]} some of `groups`
     */
    once(most = 6) {
      const open = look().groups.filter((g) => !g.hidden);
      const known = open
        .slice(0, LOOKED_AT)
        .filter((g) => g.people > 1)
        .map((g) => readForm(g.said));
      const words = new Set(known.map((form) => form.letters));
      const isNew = ({ said }) => {
        const form = readForm(said);
        return !form.words.some((word) => words.has(word)) && !known.some((other) => isAlike(other, form));
      };
      return open
        .filter((g) => g.people === 1)
        .slice(-4 * most)
        .filter(isNew)
        .slice(-most);
    },

    /** Both are the same: the smaller one goes into the bigger one. */
    merge(keyA, keyB) {
      const [a, b] = [groupOf(keyA), groupOf(keyB)];
      if (a && b && a !== b) edit([together(a, b)]);
    },
    /** Several pairs of `suggestions` at once, which are also undone at once. */
    mergeAll: (pairs) => edit(pairs.map(({ from, into }) => ({ act: "merge", key: from.key, to: into.key }))),
    /** They aren't the same, and won't be suggested again. */
    keepApart: (keyA, keyB) => edit([{ act: "apart", key: keyA, to: keyB }]),
    /** Take apart what was merged. */
    split(key) {
      if (groupOf(key)?.merged) edit([{ act: "split", key }]);
    },
    /** Call it something else. What is called like that already is the same from now on: nothing stands on a board twice. */
    rename(key, text) {
      const name = String(text ?? "")
        .replace(/\s+/g, " ")
        .trim();
      const group = groupOf(key);
      if (!name || !group || group.said === name) return;
      const twin = look().groups.find((g) => g !== group && keyOf(g.said) === keyOf(name));
      // (whoever types "ananas" in a hurry means the "Ananas" that is there)
      const to = twin && name === name.toLowerCase() ? twin.said : name;
      edit([...(twin ? [together(group, twin)] : []), { act: "rename", key, to }]);
    },
    /** Leave it out. */
    hide(key) {
      if (groupOf(key)?.hidden === false) edit([{ act: "show", key, to: false }]);
    },
    /** Take it in (again). */
    restore(key) {
      if (groupOf(key)?.hidden) edit([{ act: "show", key, to: true }]);
    },

    /** How many edits there are to undo. */
    get edits() {
      return edits.length;
    },
    /** Take the last one back. */
    undo() {
      if (edits.pop()) view = null;
    },
  };
}

/**
 * The most frequent answers as a round in which they are guessed: a hidden board of the type `toplist`.
 * @param {ReturnType<typeof openSurvey>} survey
 * @param {object} how
 * @param {string} [how.title] of the round
 * @param {string} how.question
 * @param {number} [how.places] on the board, if there are that many answers
 * @param {number} [how.points] for each of them
 * @param {(people: number) => string} [how.value] what stands beside an answer once it is found
 * @returns {object|null} null = less than two answers are nothing to guess
 */
export function toRound(survey, { title = "", question, places = 8, points = 10, value = String }) {
  const board = survey.groups().filter((g) => !g.hidden);
  if (board.length < 2) return null;
  const round = makeRound("toplist");
  const entries = board.slice(0, places).map((g) => ({
    name: g.said,
    aliases: g.spellings.slice(0, MOST_SPELLINGS),
    value: value(g.people),
  }));
  return { ...round, title, questions: [{ ...round.questions[0], q: question, entries, points }] };
}
