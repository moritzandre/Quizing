/* ====================================================================
   DATA MODEL & UTILITIES
   --------------------------------------------------------------------
   Pure logic only — no React imports. Factories, validation /
   normalization (protects against corrupt storage and bad imports),
   quiz/game helpers, geo math, and export logic.
   ==================================================================== */

import { SCHEMA_VERSION } from "./storage.js";

/** Canonical round-type keys. Must stay in sync with TYPES in components/ui.jsx. */
export const ROUND_TYPES = [
  "classic",
  "jeopardy",
  "hints",
  "connect",
  "video",
  "clip",
  "image",
  "morph",
  "fusion",
  "map",
  "choice",
  "truefalse",
  "higherlower",
  "number",
  "whoknows",
  "anythingle",
  "crowdsays",
  "typeit",
  "spectrum",
  "toplist",
];

/** Round types that reuse the phone "choice" machinery (auto-scored fixed options). */
export const BINARY_TYPES = ["choice", "truefalse", "higherlower"];

/** Questions that can have a `note`: something to know about the answer, shown together with it. */
export const NOTED_TYPES = [...BINARY_TYPES, "number", "typeit", "spectrum"];

/**
 * Round types that can defer all reveals to an end-of-round review (pub-quiz
 * style, round `reveal: "end"`). The host-run interactive formats are excluded —
 * jeopardy's tile economy, the whoknows auction and anythingle's iterative
 * deduction only work with immediate resolution.
 */
export const BATCHABLE_TYPES = [
  "classic",
  "hints",
  "connect",
  "video",
  "clip",
  "image",
  "morph",
  "fusion",
  "map",
  "choice",
  "truefalse",
  "higherlower",
  "number",
  "crowdsays",
  "typeit",
  "spectrum",
];

/**
 * Batchable types with a NATIVE phone input (tap/number/text/slider/pin/vote).
 * The rest — the buzz-style types — collect a typed free-text answer during a
 * pub-quiz round, auto-graded against batchAnswerText at review.
 */
export const BATCH_NATIVE_INPUT = [
  "choice",
  "truefalse",
  "higherlower",
  "number",
  "typeit",
  "spectrum",
  "crowdsays",
  "map",
];

/**
 * The canonical text answer a free-text pub-quiz submission is graded against
 * (via matchTyped) for buzz-style types played in a batched round.
 * @param {string} type The round type.
 * @param {object} q The question.
 * @returns {string}
 */
export function batchAnswerText(type, q) {
  if (type === "hints" || type === "connect") return str(q?.answer);
  return str(q?.a);
}

/** Crowd Says scoring modes: reward the plurality, the brave minority, or score nothing. */
export const CROWD_MODES = ["majority", "minority", "poll"];

/**
 * The winning option index(es) of a Crowd Says vote given per-option counts.
 * majority → the most-picked option(s); minority → the least-picked NON-EMPTY
 * option(s); poll → none (unscored). Ties return every tied option. Pure.
 * @param {number[]} counts Votes per option.
 * @param {string} mode One of CROWD_MODES.
 * @returns {number[]} Winning option indices (empty = no winner).
 */
export function crowdWinners(counts, mode) {
  const c = (Array.isArray(counts) ? counts : []).map((n) => num(n, 0));
  const cast = c.filter((n) => n > 0);
  if (mode === "poll" || !cast.length) return [];
  const target = mode === "minority" ? Math.min(...cast) : Math.max(...cast);
  return c.map((n, i) => (n > 0 && n === target ? i : -1)).filter((i) => i >= 0);
}

/**
 * A typed answer without anything a phone's keyboard adds or leaves out: capitals, accents,
 * spaces, hyphens, quotes and apostrophes of any kind (iPhones turn ' into ’), full stops.
 * "ß" is "ss". A comma or point between digits stays, 1.5 isn't 15.
 * @param {string} s
 * @returns {string} Two answers are the same if this is the same.
 */
export function foldTyped(s) {
  const folded = normText(s).replace(/ß/g, "ss");
  const bare = folded.replace(/(\d)[.,](?=\d)|[\s\p{Pd}\p{Ps}\p{Pe}\p{Pi}\p{Pf}'"`´.,:;!?¡¿…/]/gu, (_, digit) =>
    digit ? `${digit}.` : "",
  );
  return bare || folded; // (an answer may be nothing but such signs)
}

/** How a player may write an answer: "Bäume" is "Baume" on some keyboards, and "Baeume" on others. */
const spellings = (answer) =>
  [answer, str(answer).normalize("NFC").replace(/[äöü]/gi, "$&e")].map((written) => foldTyped(written));

/**
 * True if a typed Type-It guess matches the answer or any accepted alt spelling,
 * however it is written (see foldTyped). A blank guess never matches. Pure — the
 * single source of truth for grading.
 * @param {string} guess The player's typed answer.
 * @param {string} answer The canonical answer.
 * @param {string[]} [accept] Additional accepted spellings/aliases.
 * @returns {boolean}
 */
export function matchTyped(guess, answer, accept = []) {
  const g = foldTyped(guess);
  if (!g) return false;
  return [answer, ...(Array.isArray(accept) ? accept : [])].some((a) => spellings(a).includes(g));
}

/**
 * How else an entry of a list may be called, for whoever judges what the players say. Only what
 * its name doesn't say anyway: "Mahomes" goes without saying for Patrick Mahomes.
 * @param {{name?: string, aliases?: string[]}} entry
 * @returns {string[]}
 */
export function otherNames(entry) {
  const name = foldTyped(entry?.name);
  return (entry?.aliases || []).filter((other) => foldTyped(other) && !name.includes(foldTyped(other)));
}

/* ---- word puzzles ----
   A question to type an answer to may come as letter tiles (`letters`): the answer in
   another order, or something funny made of the same letters. */

/** The words of a text as what is written on their tiles: letters and digits, all of them big. */
const tileWords = (s) =>
  text(s)
    .normalize("NFC")
    .toUpperCase() // (makes SS of ß)
    .replace(/ẞ/g, "SS")
    .split(/\s+/)
    .map((word) => word.match(/[\p{L}\p{N}]/gu) || [])
    .filter((word) => word.length);

/**
 * A word puzzle as tiles, and how they lie: as they are given, or, once the answer may be seen,
 * so that they spell it. (If they can't, they stay as they are.)
 * @param {string} letters
 * @param {string|null} [answer]
 * @returns {{tiles: string[], words: number[][], solved: boolean}} What is written on every tile, and
 *   the words as numbers of tiles.
 */
export function letterTiles(letters, answer = null) {
  const given = tileWords(letters);
  const tiles = given.flat();
  let n = 0;
  const words = given.map((word) => word.map(() => n++));
  const free = {};
  tiles.forEach((letter, i) => (free[letter] ??= []).push(i));
  const spelled = tileWords(answer).map((word) => word.map((letter) => free[letter]?.shift()));
  const used = spelled.flat();
  const solved = used.length > 0 && used.length === tiles.length && !used.includes(undefined);
  return { tiles, words: solved ? spelled : words, solved };
}

/**
 * What keeps the letters of a puzzle from being its answer: those that are missing, and those
 * that are too many.
 * @param {string} letters
 * @param {string} answer
 * @returns {{missing: string[], extra: string[]}}
 */
export function letterGaps(letters, answer) {
  const extra = tileWords(letters).flat();
  const missing = tileWords(answer)
    .flat()
    .filter((letter) => {
      const at = extra.indexOf(letter);
      if (at >= 0) extra.splice(at, 1);
      return at < 0;
    });
  return { missing, extra };
}

/**
 * The letters of an answer in another order, in words as long as its own.
 * @param {string} answer
 * @param {() => number} [random]
 * @returns {string}
 */
export function shuffleLetters(answer, random = Math.random) {
  const words = tileWords(answer);
  const before = words.flat();
  let letters = before;
  for (let tries = 0; tries < 20 && letters.join("") === before.join(""); tries++) {
    letters = [...before];
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
  }
  let at = 0;
  return words.map((word) => letters.slice(at, (at += word.length)).join("")).join(" ");
}

/** The most letters a puzzle may have: more don't fit on a screen. */
const MOST_LETTERS = 40;

/**
 * Graduated Spectrum score for a 0–100 slider guess vs a hidden target, on a
 * bullseye of half-width `band`: within band → full points, within 2×band → 60%,
 * within 3×band → 30%, else 0. A non-finite guess scores 0. Pure — everyone close
 * enough scores (no single winner), so it plays as a party estimate, not a race.
 * @param {number} guess The player's 0–100 position.
 * @param {number} target The hidden 0–100 target.
 * @param {number} points Full (bullseye) points.
 * @param {number} band Bullseye half-width (1–50).
 * @returns {number} Points earned (0..points).
 */
export function spectrumScore(guess, target, points, band) {
  const g = num(guess, NaN);
  if (!Number.isFinite(g)) return 0;
  const d = Math.abs(g - num(target, 50));
  const b = Math.max(1, num(band, 15));
  const pts = Math.max(0, num(points, 10));
  if (d <= b) return pts;
  if (d <= b * 2) return Math.round(pts * 0.6);
  if (d <= b * 3) return Math.round(pts * 0.3);
  return 0;
}

/* ---- what an answer is worth when everybody answers at once ----
   Being right pays the question's points in full, however long it took: whoever thinks
   longer still scores. Being quick pays something on top, never more than half as much
   again, so one slow evening player is never out of reach. Guesses are paid by place, so
   a round isn't lost by being second. A round can switch both off (`flat`). */

/** Rounds where everybody answers at the same time and a quick right answer earns extra. */
export const SPEED_TYPES = ["choice", "truefalse", "higherlower", "typeit"];

/** Rounds where the closest guesses are paid by place. */
export const PLACE_TYPES = ["number", "map"];

/** What the quickest right answer earns on top, as a share of the question's points. */
export const SPEED_BONUS = 0.5;
const SPEED_GRACE = 2000; // ms: nobody has to race the first two seconds …
const SPEED_WINDOW = 20000; // … and without a timer, the bonus is gone after twenty

/** What the closest, the second and the third closest guess get, as shares of the points. */
const PLACE_SHARES = [1, 0.5, 0.25];

/** True if a quick answer earns extra in this round (never in a pub-quiz round, where nobody races). */
export const speedCounts = (round) => SPEED_TYPES.includes(round?.type) && round.reveal !== "end" && !round.flat;

/**
 * What a right answer is worth `ms` milliseconds after the question appeared: always the full
 * points, plus a bonus that shrinks while the timer runs.
 * @param {number} points The question's points.
 * @param {number} ms How long the answer took.
 * @param {number|null} [timer] The round's timer in seconds.
 */
export function speedPoints(points, ms, timer) {
  const base = Math.max(0, num(points, 10));
  const span = (num(timer, 0) > 0 ? num(timer, 0) * 1000 : SPEED_WINDOW) - SPEED_GRACE;
  const late = Math.max(0, Math.min(1, (num(ms, Infinity) - SPEED_GRACE) / Math.max(1, span)));
  return base + Math.round(base * SPEED_BONUS * (1 - late));
}

/**
 * Points for guesses, by how close they are. The better half scores, three at the most; equally
 * close is the same place and the same points, and the place after a tie stays empty.
 * @param {Array<{id: string, off: number}>} guesses `off` = how far from the truth, in any unit.
 * @param {number} points What the closest guess gets.
 * @param {{players?: number, flat?: boolean}} [opts] How many play along (default: how many guessed);
 *   `flat` = only the closest guess scores.
 * @returns {Record<string, number>} Points by id, without those who get none.
 */
export function placePoints(guesses, points, { players, flat = false } = {}) {
  const best = num(points, 10);
  if (best <= 0) return {};
  const valid = (Array.isArray(guesses) ? guesses : []).filter((g) => Number.isFinite(g?.off));
  const sorted = valid.sort((a, b) => a.off - b.off);
  const paid = flat ? 1 : Math.min(PLACE_SHARES.length, Math.ceil(num(players, sorted.length) / 2));
  const out = {};
  let place = 0;
  sorted.forEach((g, i) => {
    if (i && g.off > sorted[i - 1].off) place = i;
    if (place < paid) out[g.id] = Math.max(1, Math.round(best * PLACE_SHARES[place]));
  });
  return out;
}

/** True if a round has everybody answer at once, on their phones, instead of racing for the buzzer. */
export const answersTogether = (round) =>
  BATCH_NATIVE_INPUT.includes(round?.type) || (round?.reveal === "end" && BATCHABLE_TYPES.includes(round.type));

/** How far an answer is from the truth, in the question's own unit (km on a map); null if there is nothing to compare. */
function missedBy(type, q, said, pin) {
  if (type === "map") {
    const placed = pin && numOrNull(q.lat) != null && numOrNull(q.lng) != null;
    return placed ? haversineKm(pin.lat, pin.lng, q.lat, q.lng) : null;
  }
  const truth = numOrNull(type === "number" ? q.answer : type === "spectrum" ? q.target : null);
  const guess = numOrNull(said);
  // (3.4 and 3.6 are equally far from 3.5, though a computer sees it differently some 16 digits down)
  return truth == null || guess == null ? null : Math.round(Math.abs(guess - truth) * 1e6) / 1e6;
}

/**
 * What everybody's answer to a question is worth: points by player id, without those who get
 * none. In rounds the host scores by hand, that's nobody.
 * @param {object} round
 * @param {object} q One of its questions.
 * @param {{ids: string[], answers?: object, pins?: object, took?: object, shares?: object, crowd?: ?number[]}} given
 *   Who plays along, and by id: what they answered, where they put their pin, how many ms they took. In a show
 *   also `shares`: a chat gets this part of the points (0…1: so many of its voters were right), and `crowd`:
 *   the votes of an audience whose opinion was asked, per option.
 * @returns {Record<string, number>}
 */
export function scoreAnswers(round, q, { ids, answers = {}, pins = {}, took = {}, shares = {}, crowd = null }) {
  if (!q || !answersTogether(round)) return {};
  const { type } = round;
  const worth = num(q.points, 10);
  if (PLACE_TYPES.includes(type)) {
    const guesses = ids.map((id) => ({ id, off: missedBy(type, q, answers[id], pins[id]) }));
    return placePoints(guesses, worth, { players: ids.length, flat: round.flat });
  }
  const quick = speedCounts(round);
  const full = (id) => (quick ? speedPoints(worth, took[id], round.timer) : worth);
  const votes = (q.options || []).map((_, i) => ids.filter((id) => answers[id] === i).length + num(crowd?.[i], 0));
  const favourites = type === "crowdsays" ? crowdWinners(votes, q.mode) : [];
  const typed = type === "typeit" ? q.answer : batchAnswerText(type, q);
  const earned = (id) => {
    const said = answers[id];
    if (type === "crowdsays") return favourites.includes(said) ? worth : 0;
    if (type === "spectrum") return numOrNull(said) == null ? 0 : spectrumScore(said, q.target, worth, q.band);
    if (numOrNull(shares[id]) != null) return Math.round(worth * shares[id]);
    if (BINARY_TYPES.includes(type)) return said === q.correct ? full(id) : 0;
    return matchTyped(said, typed, q.accept) ? full(id) : 0;
  };
  return Object.fromEntries(ids.map((id) => [id, earned(id)]).filter(([, pts]) => pts > 0));
}

/**
 * Who answered what and what it has earned them, the best first: for the host's screen, and for
 * `buildLive`, which passes it on to the TV once the answer is out.
 * @param {object} round
 * @param {object} q One of its questions.
 * @param {{ids: string[], answers?: object, pins?: object, took?: object, awarded?: object}} given As for
 *   scoreAnswers, and the points handed out so far (the host has the last word on those).
 * @returns {Array<{id: string, pts: number, said: string|number, off: number|null, ms: number|null}>}
 */
export function answerRows(round, q, { ids, answers = {}, pins = {}, took = {}, awarded = {} }) {
  if (!q || !answersTogether(round)) return [];
  const quick = speedCounts(round);
  return ids
    .map((id) => ({
      id,
      pts: num(awarded[id], 0),
      said: round.type === "map" ? "" : (answers[id] ?? ""),
      off: missedBy(round.type, q, answers[id], pins[id]),
      ms: quick && answers[id] != null ? numOrNull(took[id]) : null,
    }))
    .filter((r) => r.pts || r.said !== "" || r.off != null)
    .sort((a, b) => b.pts - a.pts || (a.off ?? 0) - (b.off ?? 0) || (a.ms ?? 0) - (b.ms ?? 0));
}

/** Rounds that are run by the host alone: the phones only watch. */
export const HOST_RUN_TYPES = ["whoknows", "anythingle", "toplist"];

/** True if the players race for the buzzer: the first to press answers out loud. */
export const isBuzzRace = (round) => !!round && !answersTogether(round) && !HOST_RUN_TYPES.includes(round.type);

/* ---- shows ----
   In a game for an audience (lib/stream/), the chat of a channel can play along. It is a player like the
   others, and what it says comes under the id of a device that no phone can have. */

/** The device of a host who plays along on their own page. */
export const HOST_DEVICE = "host";
/** The device that a channel's chat is, and the id of its player if it plays for itself. */
export const chatDevice = (login) => `chat:${login}`;
/** A player who is nothing but a chat: nobody sits there who could take a turn. */
export const isChat = (player) => !!player?.chat && player.id === chatDevice(player.chat);
/**
 * Who can be asked in turns, bid at an auction, or be paid when somebody goes bust: the people at the table. A chat only
 * watches these rounds, and a host who runs them sees all the answers.
 */
export const takesTurns = (player) => !isChat(player) && player?.id !== HOST_DEVICE;
/** What a channel is called in its address. */
const LOGIN = /^[a-z0-9_]{1,25}$/;
/** Ids that only the host's page gives away. Whoever goes by one of them in the network is lying. */
export const isReserved = (deviceId) => deviceId === HOST_DEVICE || str(deviceId).startsWith(chatDevice(""));

/**
 * How a show is played (untrusted). null = this is a game in somebody's living room. What was settled when it started
 * goes for all of it (`asStarted` in lib/stream/studio.js). `off` = the chats that sit out until further notice (their
 * logins); `rehearsal` = it is over as soon as the rehearsal is.
 */
const normalizeShow = (raw) =>
  raw && typeof raw === "object" && str(raw.id)
    ? {
        id: raw.id,
        way: ["guests", "host"].includes(raw.way) ? raw.way : "chat",
        hostPlays: !!raw.hostPlays,
        myChat: raw.myChat !== false,
        guestChats: ["team", "off"].includes(raw.guestChats) ? raw.guestChats : "own",
        channel: LOGIN.test(str(raw.channel)) ? raw.channel : "",
        off: strings(raw.off).filter(Boolean).slice(0, 20),
        ...(raw.rehearsal === true ? { rehearsal: true } : {}),
      }
    : null;

/** Seconds as a clock shows them: 65 → "1:05". */
export const fmtClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Seconds per answer in a Who Knows More round without a timer of its own. */
export const WHOKNOWS_SECS = 20;

/** An auction with more answers than this shows them in more columns, and in the end instead of what was named. */
export const LONG_LIST = 14;

/** Rounds whose question is worth less with every step that makes it easier. */
export const LADDER_TYPES = ["hints", "connect", "clip", "morph", "fusion"];
const RULE_KEYS = ["perQuestion", "perAnswer", "speed", "places", "closest", "ladder", "sitOut", "passOn", "batch"];

/**
 * How time and points work in a round, for its intro: keys below "rule." in the string
 * catalogs, some of them with a number.
 * @param {object} round A valid round.
 * @returns {Array<{key: string, n: number}>}
 */
export function roundRules(round) {
  const secs = num(round?.timer, 0);
  const batch = round?.reveal === "end";
  const rules = [];
  if (round?.type === "whoknows") rules.push({ key: "perAnswer", n: secs || WHOKNOWS_SECS });
  else if (secs > 0) rules.push({ key: "perQuestion", n: secs });
  if (speedCounts(round)) rules.push({ key: "speed", n: SPEED_BONUS * 100 });
  if (PLACE_TYPES.includes(round?.type)) rules.push({ key: round.flat ? "closest" : "places", n: 0 });
  const ladder = LADDER_TYPES.includes(round?.type);
  if (batch) rules.push({ key: "batch", n: 0 });
  else if (ladder) rules.push({ key: "ladder", n: 0 });
  // A race for the buzzer: a wrong answer is the chance of the others.
  if (isBuzzRace(round)) rules.push({ key: ladder ? "sitOut" : "passOn", n: 0 });
  return rules;
}

/* ---- Anythingle (Wordle x Guess-Who) — fictional-character trait matrix ----
   A secret fictional character is broken down across a fixed, objective 8-column
   matrix; a guessed character is graded trait-by-trait against the secret. Every
   column except Debut Year is a CLOSED vocabulary (so a curated DB / a host
   manual-add can only ever produce comparable, deterministic values). Franchise
   is a normalized free string (curated canonical names) with "Standalone" the
   catch-all for one-off works. These tokens double as data + display (quiz
   content, not translated — like question text). */
export const ANY_SPECIES = [
  "Human",
  "Humanoid",
  "Animal",
  "Creature/Monster",
  "Robot/AI",
  "Cyborg/Augmented",
  "Alien",
  "Deity/Spirit",
  "Undead",
  "Object/Other",
];
export const ANY_GENDERS = ["Male", "Female", "Non-binary/Fluid", "None/Genderless"];
export const ANY_ALIGNMENTS = ["Hero/Good", "Villain/Evil", "Neutral/Anti-hero"];
export const ANY_POWERS = [
  "None",
  "Super strength",
  "Super speed",
  "Flight",
  "Magic/Sorcery",
  "Elemental",
  "Electric/Lightning",
  "Energy/Beams",
  "Telepathy/Mind",
  "Shapeshifting",
  "Healing/Regeneration",
  "Elasticity/Stretch",
  "Stealth/Invisibility",
  "Weapon mastery",
  "Martial arts",
  "Tech/Gadgets",
  "Immortality",
  "Summoning",
  "Size-change",
  "Peak human/Genius",
];
export const ANY_MEDIA = [
  "Stage/Theatre",
  "Novel/Prose",
  "Comic (Western)",
  "Manga",
  "Anime",
  "Animation/Cartoon",
  "Film/TV (live-action)",
  "Video game",
  "Mythology/Folklore",
  "Web/Other",
];
/** Occupation/role buckets (multi-value, set-overlap → yellow). */
export const ANY_ROLES = [
  "Warrior",
  "Royalty",
  "Leader",
  "Detective",
  "Mage",
  "Outlaw",
  "Scientist",
  "Student",
  "Soldier",
  "Adventurer",
  "Pilot",
  "Artist",
  "Healer",
  "Spy",
  "Monster",
  "Athlete",
  "Worker",
  "Politician",
  "Mystic",
  "Civilian",
];
/** Max abilities / roles per character so the set-overlap "yellow" stays meaningful. */
export const ANY_MAX_POWERS = 3;
export const ANY_MAX_ROLES = 3;
/** Debut-year window (years) that still tints the cell yellow ("right era"). */
export const ANY_CLOSE_BAND = 15;
/** Soft per-round guess cap (display only; the host reveals when ready). */
export const ANY_MAX_GUESSES = 8;
/** Wrong guesses after which the secret's colour-scheme hint (3 swatches) is shown. */
export const ANY_COLORS_AFTER = 5;
/** Wrong guesses after which the secret character's quote is revealed (later, stronger hint). */
export const ANY_QUOTE_AFTER = 10;

/**
 * The fixed 10-column comparison matrix. `type` drives both the editor control
 * and the grading: single = exact, multi = set-overlap (yellow on partial),
 * text = normalized exact (franchise/affiliation/origin — free strings, e.g. a
 * real nationality OR a fictional realm like "Hyrule"), number = higher/lower
 * arrow (debut year).
 */
export const ANYTHINGLE_TRAITS = [
  { key: "species", label: "Species", type: "single", values: ANY_SPECIES },
  { key: "gender", label: "Gender", type: "single", values: ANY_GENDERS },
  { key: "alignment", label: "Alignment", type: "single", values: ANY_ALIGNMENTS },
  { key: "role", label: "Role", type: "multi", values: ANY_ROLES, max: ANY_MAX_ROLES },
  { key: "powers", label: "Powers", type: "multi", values: ANY_POWERS, max: ANY_MAX_POWERS },
  { key: "franchise", label: "Franchise", type: "text" },
  { key: "affiliation", label: "Affiliation", type: "text" },
  { key: "origin", label: "Origin", type: "text" },
  { key: "medium", label: "Origin medium", type: "single", values: ANY_MEDIA },
  { key: "year", label: "Debut year", type: "number", band: ANY_CLOSE_BAND },
];

/** The minigames between the rounds, by edition; the host picks one of its own at random. */
export const RECAP_VARIANTS = {
  classic: ["invaders", "race", "stacker", "whales", "cows"],
  xmas: ["sleigh", "tree", "snowman"],
  farm: ["fishing", "beanstalk", "pigrace", "mine"],
};

const recapVariantOr = (v) => (Object.values(RECAP_VARIANTS).flat().includes(v) ? v : RECAP_VARIANTS.classic[0]);

/**
 * The next recap minigame: random among the edition's own, never the same one
 * twice in a row.
 * @param {string} edition One of EDITIONS (lib/edition.js).
 * @param {string|null} [previous] The skin shown after the last round.
 * @param {() => number} [rnd] Random source (0..1), replaceable in tests.
 */
export function pickRecapVariant(edition, previous = null, rnd = Math.random) {
  const pool = (RECAP_VARIANTS[edition] || RECAP_VARIANTS.classic).filter((v) => v !== previous);
  return pool[Math.floor(rnd() * pool.length)];
}

/** Reveal effects for the morph round. */
export const MORPH_EFFECTS = ["blur", "pixelate", "tiles", "zoom", "slices"];

/** Media kinds a hint-ladder hint can be. Plain text hints stay as strings. */
export const HINT_TYPES = ["text", "image", "audio", "video", "map"];

/**
 * Create an empty hint of the given media type. Text hints are plain strings
 * (back-compatible with the original string-array format); others are objects.
 * @param {string} type One of HINT_TYPES.
 */
export function makeHint(type) {
  switch (type) {
    case "image":
      return { type: "image", url: "" };
    case "audio":
      return { type: "audio", url: "", start: null, end: null };
    case "video":
      return { type: "video", url: "", start: null, end: null };
    case "map":
      return { type: "map", lat: null, lng: null, name: "" };
    default:
      return "";
  }
}

/** Coerce one hint into a valid string (text) or typed media object. */
function normalizeHint(h) {
  if (!h || typeof h !== "object") return text(h);
  const type = HINT_TYPES.includes(h.type) ? h.type : "text";
  if (type === "text") return text(h.text);
  if (type === "map") return { type: "map", ...(spotOf(h) ?? NOWHERE), name: str(h.name) };
  if (type === "image") return { type: "image", url: str(h.url) };
  // audio / video: keep an optional trim window (start/end seconds)
  return { type, url: str(h.url), start: numOrNull(h.start), end: numOrNull(h.end) };
}

/** True if a hint actually carries content (used for the value ladder + display). */
export function hintHasContent(h) {
  if (typeof h === "string") return h.trim() !== "";
  if (!h || typeof h !== "object") return false;
  if (h.type === "map") return h.lat != null && h.lng != null;
  return str(h.url).trim() !== "";
}

/**
 * Coerce an optional media attachment on a jeopardy clue: one typed media hint
 * (image/audio/video/map — text is not a media type here, the `clue` field IS the
 * text) or null. A mid-edit attachment with an empty url is kept (like hints), so
 * a half-edited quiz survives a save/reload; display gates on hintHasContent.
 */
function normalizeClueMedia(m) {
  if (!m || typeof m !== "object" || !HINT_TYPES.includes(m.type) || m.type === "text") return null;
  return normalizeHint(m);
}

/** Generate a short random id. */
export const uid = () => Math.random().toString(36).slice(2, 9);

/** Deep-clone a JSON-serializable value. */
export const deepClone = (x) => JSON.parse(JSON.stringify(x));

/** Coerce to string, with default. */
export const str = (v, d = "") => (typeof v === "string" ? v : d);

/** Text of a quiz. It may come as a number: whoever writes JSON (an AI, above all) leaves a year without quotes. */
const text = (v) => (Number.isFinite(v) ? String(v) : str(v));

/** A list of strings (untrusted): whatever else is in it becomes "". */
export const strings = (raw) => (Array.isArray(raw) ? raw : []).map((v) => str(v));

/** Coerce to finite number, with default. */
export const num = (v, d) => (Number.isFinite(+v) ? +v : d);

/** Coerce to finite number, or null for empty/invalid input. */
export const numOrNull = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(+v) ? null : +v);

const NOWHERE = { lat: null, lng: null };
/**
 * A place on a map (untrusted), or null. Whoever has pushed the map all around the world is a lap ahead. But further than
 * that nobody gets by hand, and a map that is told to go there counts its tiles until the end of time.
 */
export function spotOf(raw) {
  const [lat, lng] = [numOrNull(raw?.lat), numOrNull(raw?.lng)];
  return lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 540 ? { lat, lng } : null;
}

/**
 * Build an embeddable Mapillary street-view URL from whatever the author pastes
 * (a /app share URL with pKey, an /embed URL with image_key, or a raw id). The
 * /embed endpoint is the only Mapillary page that allows iframing.
 * @param {string} street Mapillary URL or image id.
 * @returns {string|null} An https://www.mapillary.com/embed?... URL, or null.
 */
export function mapillaryEmbedUrl(street) {
  const s = str(street).trim();
  if (!s) return null;
  const m = s.match(/(?:^|[?&])(?:image_key|image_id|pKey|id)=([^&\s]+)/i);
  const key = m ? m[1] : /^[\w-]+$/.test(s) ? s : null;
  return key ? `https://www.mapillary.com/embed?image_key=${encodeURIComponent(key)}&style=photo` : null;
}

/**
 * Extract a YouTube video ID from any common URL shape (or a raw ID).
 * @param {string} url YouTube URL or bare 11-character ID.
 * @returns {string|null} The video ID, or null if none found.
 */
export function ytId(url = "") {
  const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/);
  if (m) return m[1];
  const t = String(url).trim();
  return /^[\w-]{11}$/.test(t) ? t : null;
}

/** Video file extensions played via a native <video> element. */
const VIDEO_EXTS = ["mp4", "m4v", "mov", "webm", "ogv"];
/** Audio file extensions played via a native <audio> element. */
const AUDIO_EXTS = ["mp3", "m4a", "aac", "ogg", "oga", "opus", "wav", "flac"];

/**
 * Classify a clip/video URL into a playable media source. Lets a clip play from
 * YouTube, Spotify, or a direct audio/video file — Spotify and direct files
 * dodge YouTube's "embedding disabled" wall (common for music). The source is
 * derived purely from the URL string, so nothing new has to be stored.
 * @param {string} url A URL (or bare YouTube id).
 * @returns {{kind:"youtube",id:string}|{kind:"spotify",id:string,spType:string,uri:string,embedUrl:string}|{kind:"file",url:string,media:"audio"|"video"}|null}
 */
export function mediaSource(url = "") {
  const s = String(url).trim();
  if (!s) return null;
  // Spotify track/episode: open.spotify.com/(intl-xx/)track/ID, or spotify:track:ID
  const sp = s.match(
    /(?:open\.spotify\.com\/(?:intl-[\w-]+\/)?(track|episode)\/|spotify:(track|episode):)([A-Za-z0-9]+)/,
  );
  if (sp) {
    const spType = sp[1] || sp[2];
    const id = sp[3];
    return {
      kind: "spotify",
      id,
      spType,
      uri: `spotify:${spType}:${id}`,
      embedUrl: `https://open.spotify.com/embed/${spType}/${id}`,
    };
  }
  // Direct media file by extension (allowing a trailing ?query/#hash) or data: URL
  const ext = s.match(/\.([a-z0-9]+)(?:[?#]|$)/i);
  const isData = /^data:(audio|video)\//i.test(s);
  if (isData || (ext && [...VIDEO_EXTS, ...AUDIO_EXTS].includes(ext[1].toLowerCase()))) {
    const e = isData ? (/^data:video/i.test(s) ? "mp4" : "mp3") : ext[1].toLowerCase();
    return { kind: "file", url: s, media: VIDEO_EXTS.includes(e) ? "video" : "audio" };
  }
  // Fall back to YouTube (the most permissive matcher) last.
  const yt = ytId(s);
  if (yt) return { kind: "youtube", id: yt };
  return null;
}

/**
 * Move an array element from one index to another (returns a new array).
 * @param {Array} arr Source array (not mutated).
 * @param {number} from Index to take the element from.
 * @param {number} to Index to insert it at.
 */
export function moveItem(arr, from, to) {
  const copy = [...arr];
  const [it] = copy.splice(from, 1);
  copy.splice(to, 0, it);
  return copy;
}

/**
 * Great-circle distance between two coordinates in kilometres.
 * @param {number} lat1 @param {number} lng1 First point.
 * @param {number} lat2 @param {number} lng2 Second point.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/* ---- Anythingle helpers (pure, unit-tested) ---- */

/** Fold a name to a match key: strip diacritics, lowercase, collapse whitespace. */
export const normText = (s) =>
  str(s)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Create an empty Anythingle character entry (one row of the matrix). */
export function makeAnyChar() {
  return {
    id: uid(),
    name: "",
    aliases: [],
    species: "Human",
    gender: "Male",
    alignment: "Hero/Good",
    role: [],
    powers: ["None"],
    franchise: "Standalone",
    affiliation: "",
    origin: "",
    medium: "Film/TV (live-action)",
    year: null,
    // A bilingual in-character quote, revealed as a hint after ANY_QUOTE_AFTER
    // wrong guesses. Not a graded trait.
    quote: { en: "", de: "" },
    // Up to 3 dominant hex colours (from an author-uploaded image), shown as a
    // palette hint after ANY_COLORS_AFTER wrong guesses. Not a graded trait.
    colors: [],
  };
}

/**
 * Coerce untrusted data into a valid Anythingle character, or null if nameless.
 * Every categorical is clamped to its closed vocabulary; powers de-duped, made
 * None-exclusive and capped; year coerced to an integer or null.
 * @param {*} raw
 * @returns {object|null}
 */
export function normalizeAnyChar(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = str(raw.name).trim();
  if (!name) return null;
  const pick = (v, set, d) => (set.includes(v) ? v : d);
  let powers = (Array.isArray(raw.powers) ? raw.powers : []).map((p) => str(p)).filter((p) => ANY_POWERS.includes(p));
  powers = [...new Set(powers)];
  if (!powers.length || powers.includes("None"))
    powers = ["None"]; // None is exclusive
  else powers = powers.slice(0, ANY_MAX_POWERS);
  const role = [
    ...new Set((Array.isArray(raw.role) ? raw.role : []).map((r) => str(r)).filter((r) => ANY_ROLES.includes(r))),
  ].slice(0, ANY_MAX_ROLES);
  return {
    id: str(raw.id) || uid(),
    name,
    aliases: (Array.isArray(raw.aliases) ? raw.aliases : [])
      .map((a) => str(a).trim())
      .filter(Boolean)
      .slice(0, 12),
    species: pick(str(raw.species), ANY_SPECIES, "Object/Other"),
    gender: pick(str(raw.gender), ANY_GENDERS, "None/Genderless"),
    alignment: pick(str(raw.alignment), ANY_ALIGNMENTS, "Neutral/Anti-hero"),
    role,
    powers,
    franchise: str(raw.franchise).trim() || "Standalone",
    // Free strings (real nationality OR fictional realm) — compared as normalized
    // exact match, so a blank never falsely greens.
    affiliation: str(raw.affiliation).trim(),
    origin: str(raw.origin).trim(),
    medium: pick(str(raw.medium), ANY_MEDIA, "Web/Other"),
    year: numOrNull(raw.year),
    quote: {
      en: str(raw.quote?.en).trim().slice(0, 300),
      de: str(raw.quote?.de).trim().slice(0, 300),
    },
    colors: (Array.isArray(raw.colors) ? raw.colors : [])
      .map((c) => str(c).trim().toLowerCase())
      .filter((c) => /^#[0-9a-f]{6}$/.test(c))
      .slice(0, 3),
  };
}

/**
 * Extract up to `n` dominant, reasonably-distinct hex colours from an image
 * (browser only — draws to a small canvas and buckets the pixels). Used by the
 * Builder to derive a character's colour-scheme hint from an uploaded image.
 * Resolves [] on any failure (load error, CORS-tainted canvas).
 * @param {string} src Image URL or data URL.
 * @param {number} [n] How many colours to return (default 3).
 * @param {number} [minDist] Min summed-RGB distance between kept colours (default
 *   80); lower it (e.g. 36) to surface a richer candidate palette for manual picking.
 * @returns {Promise<string[]>} Hex colours like "#rrggbb".
 */
export function extractColors(src, n = 3, minDist = 80) {
  return new Promise((resolve) => {
    if (!src) return resolve([]);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => resolve([]);
    img.onload = () => {
      try {
        const W = 56;
        const H = Math.max(1, Math.round((img.height / Math.max(1, img.width)) * W));
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve([]);
        ctx.drawImage(img, 0, 0, W, H);
        const data = ctx.getImageData(0, 0, W, H).data;
        const buckets = new Map(); // 3-bit-per-channel bucket -> {count, r, g, b}
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 125) continue; // skip transparent
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
          const e = buckets.get(key);
          if (e) {
            e.count++;
            e.r += r;
            e.g += g;
            e.b += b;
          } else buckets.set(key, { count: 1, r, g, b });
        }
        const ranked = [...buckets.values()]
          .map((e) => ({
            count: e.count,
            r: Math.round(e.r / e.count),
            g: Math.round(e.g / e.count),
            b: Math.round(e.b / e.count),
          }))
          .sort((a, b) => b.count - a.count);
        const hex = (c) =>
          "#" + [c.r, c.g, c.b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("");
        const picked = [];
        for (const c of ranked) {
          if (picked.length >= n) break;
          // skip near-duplicates so the palette reads as distinct colours
          if (picked.some((p) => Math.abs(p.r - c.r) + Math.abs(p.g - c.g) + Math.abs(p.b - c.b) < minDist)) continue;
          picked.push(c);
        }
        resolve(picked.map(hex));
      } catch {
        resolve([]); // tainted canvas / decode failure
      }
    };
    img.src = src;
  });
}

/** Find the pool entry whose name/alias matches a typed guess (accent/case-insensitive). */
export function matchAnyEntity(pool, name) {
  const key = normText(name);
  if (!key) return null;
  for (const e of Array.isArray(pool) ? pool : []) {
    if (normText(e?.name) === key) return e;
    if (Array.isArray(e?.aliases) && e.aliases.some((a) => normText(a) === key)) return e;
  }
  return null;
}

/**
 * Grade a guessed character against the secret across ANYTHINGLE_TRAITS.
 * @returns {Array<{key:string, result:"green"|"yellow"|"grey", dir?:"up"|"down", shared?:string[]}>}
 *   green = exact; yellow = partial overlap (multi) or within the close-band (year);
 *   grey = miss. dir on the numeric column: "up" = secret is higher/newer than the guess.
 */
export function gradeAnythingle(target, guess) {
  return ANYTHINGLE_TRAITS.map((t) => {
    const tv = target?.[t.key];
    const gv = guess?.[t.key];
    if (t.type === "multi") {
      const ts = new Set((Array.isArray(tv) ? tv : []).map((x) => str(x)));
      const gs = [...new Set((Array.isArray(gv) ? gv : []).map((x) => str(x)))];
      const shared = gs.filter((x) => ts.has(x));
      // Equal NON-EMPTY sets = green; two empties never green (nothing to match).
      if (ts.size > 0 && ts.size === gs.length && shared.length === ts.size) return { key: t.key, result: "green" };
      if (shared.length > 0) return { key: t.key, result: "yellow", shared };
      return { key: t.key, result: "grey" };
    }
    if (t.type === "number") {
      const a = numOrNull(tv);
      const b = numOrNull(gv);
      if (a == null || b == null) return { key: t.key, result: "grey" };
      if (a === b) return { key: t.key, result: "green" };
      const dir = a > b ? "up" : "down"; // up = secret newer/higher than the guess
      return { key: t.key, result: Math.abs(a - b) <= (t.band || ANY_CLOSE_BAND) ? "yellow" : "grey", dir };
    }
    // single + text (text normalized): exact match on non-empty values only
    const same =
      t.type === "text" ? normText(tv) !== "" && normText(tv) === normText(gv) : str(tv) !== "" && str(tv) === str(gv);
    return { key: t.key, result: same ? "green" : "grey" };
  });
}

/** Display text for one of a character's trait values (arrays joined, numbers stringified). */
export function anyCellValue(char, key) {
  const v = char?.[key];
  if (Array.isArray(v)) return v.join(", ");
  if (v == null) return "";
  return String(v);
}

/** True once a graded row is all-green (every trait matched). */
export const anyAllGreen = (cells) =>
  Array.isArray(cells) && cells.length > 0 && cells.every((c) => c.result === "green");

/** True if a guessed character IS the secret target (by id, name, or alias). */
export function isAnyTarget(target, guess) {
  if (!target || !guess) return false;
  if (target.id && guess.id && target.id === guess.id) return true;
  const k = normText(target.name);
  if (
    k &&
    (normText(guess.name) === k || (Array.isArray(guess.aliases) && guess.aliases.some((a) => normText(a) === k)))
  )
    return true;
  return Array.isArray(target.aliases) && target.aliases.some((a) => normText(a) === normText(guess.name));
}

/**
 * Turn order for an Anythingle round: trailing player (lowest score) first as a
 * comeback mechanic, tie-broken by seed index so host + TV agree without sync.
 * @param {Array<{id:string,score:number}>} players
 * @returns {string[]} ordered player ids
 */
export function anyTurnOrder(players) {
  return (Array.isArray(players) ? players : [])
    .filter(takesTurns)
    .map((p, i) => ({ id: str(p?.id), i, score: num(p?.score, 0) }))
    .filter((p) => p.id)
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .map((p) => p.id);
}

/**
 * Read an image file into a data URL, downscaling large images to keep
 * quiz exports and localStorage small (browser only).
 * @param {File} file Image file from an <input type="file">.
 * @param {object} [opts] maxDim (px), keepBelow (bytes kept untouched), quality (JPEG 0–1).
 * @returns {Promise<string>} data URL.
 */
export function fileToDataUrl(file, { maxDim = 1600, keepBelow = 300 * 1024, quality = 0.86 } = {}) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.onload = () => {
      const raw = String(reader.result);
      if (file.size <= keepBelow) return resolve(raw);
      const img = new Image();
      img.onerror = () => reject(new Error("That file doesn't look like an image."));
      img.onload = () => {
        // This runs after the executor returned, so a throw here would not
        // reach reject() — catch it explicitly so the promise always settles.
        try {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Couldn't process the image.");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch (e) {
          reject(e instanceof Error ? e : new Error("Couldn't process the image."));
        }
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

/* ---- factories ---- */

/**
 * Create an empty question for the given round type.
 * @param {string} type One of ROUND_TYPES (jeopardy uses makeCategory instead).
 */
export function makeQuestion(type) {
  switch (type) {
    case "classic":
      return { id: uid(), q: "", a: "", points: 10 };
    case "hints":
      return { id: uid(), answer: "", hints: ["", "", ""], points: 30, minPoints: 10 };
    case "connect":
      return { id: uid(), answer: "", clues: ["", "", ""], points: 30, minPoints: 10 };
    case "video":
      return {
        id: uid(),
        url: "",
        q: "Name what you see or hear.",
        a: "",
        points: 10,
        audioOnly: false,
        reverse: false,
        start: null,
        end: null,
      };
    case "clip":
      // Clip ladder: a short slice the host extends step by step for fewer
      // points. Defaults to a working 0–30s window so the ladder is live out
      // of the box (the author trims it to the real clip).
      return {
        id: uid(),
        url: "",
        q: "Name what you see or hear.",
        a: "",
        points: 10,
        audioOnly: false,
        reverse: false,
        start: 0,
        end: 30,
        steps: 4,
        minPoints: 1,
      };
    case "image":
      return { id: uid(), url: "", q: "What do you see?", a: "", points: 10 };
    case "morph":
      return { id: uid(), url: "", a: "", points: 30, effect: "blur", steps: 4, minPoints: 1 };
    case "fusion":
      return { id: uid(), urlA: "", urlB: "", a: "", points: 40, steps: 4, minPoints: 1 };
    case "choice":
      return { id: uid(), q: "", options: ["", "", "", ""], correct: 0, points: 10 };
    case "truefalse":
      // correct: 0 = True, 1 = False. note: optional fact shown on reveal.
      return { id: uid(), q: "", correct: 0, points: 10, note: "" };
    case "higherlower":
      // correct: 0 = Higher, 1 = Lower. note: optional fact shown on reveal.
      return { id: uid(), q: "", correct: 0, points: 10, note: "" };
    case "number":
      return { id: uid(), q: "", answer: null, unit: "", points: 10 };
    case "map":
      return {
        id: uid(),
        q: "",
        name: "",
        lat: null,
        lng: null,
        points: 10,
        tileLayer: "map",
        phoneTileLayer: "map",
        street: "",
      };
    case "whoknows":
      // "Who Knows More": a category the host auctions; the winner must name
      // at least as many correct answers as they claimed. `answers` is the full
      // list (for clicking + showcase); `ordered` shows them numbered on reveal.
      return { id: uid(), q: "", answers: ["", "", "", "", ""], ordered: false, points: 1 };
    case "anythingle":
      // Wordle x Guess-Who: a secret fictional character (target) the room
      // narrows down by guessing other characters; `pool` is an optional seed
      // set of likely guesses (with traits) — players may still guess anything.
      return {
        id: uid(),
        q: "Guess the secret character.",
        target: makeAnyChar(),
        pool: [],
        points: 30,
        maxGuesses: ANY_MAX_GUESSES,
      };
    case "crowdsays":
      // Opinion/vote round: no author key — players tap one option and score by
      // matching the crowd (majority), being the brave few (minority), or not at
      // all (poll). Reuses the phone "choice" phase.
      return { id: uid(), q: "", options: ["", "", "", ""], points: 10, mode: "majority" };
    case "typeit":
      // Free-text round: players type an answer on their phones, auto-graded by
      // normText against `answer` + any `accept` alt spellings. Reuses a "text" phase.
      return { id: uid(), q: "", answer: "", accept: [], points: 10 };
    case "spectrum":
      // Estimate-on-a-spectrum: a hidden 0–100 target between two labelled poles;
      // players slide to guess and score by graduated bands (spectrumScore).
      return { id: uid(), q: "", left: "", right: "", target: 50, band: 15, points: 10 };
    case "toplist":
      // Tenable-style hidden top-N board: entries[0] is rank #1. Host-run turns
      // (trailing-first): a correct call flips its slot and keeps the streak, a
      // miss passes the turn; every hit is worth `points`.
      return {
        id: uid(),
        q: "",
        entries: Array.from({ length: 5 }, () => ({ name: "", aliases: [], value: "" })),
        points: 10,
      };
    default:
      return { id: uid() };
  }
}

/** Create an empty jeopardy category with three clues (100/200/300). */
export function makeCategory() {
  return {
    id: uid(),
    name: "",
    questions: [100, 200, 300].map((p) => ({ id: uid(), clue: "", answer: "", points: p })),
  };
}

/**
 * Create an empty round of the given type.
 * @param {string} type One of ROUND_TYPES.
 */
export function makeRound(type) {
  return type === "jeopardy"
    ? { id: uid(), type, title: "", timer: null, categories: [makeCategory()] }
    : { id: uid(), type, title: "", timer: null, reveal: "each", questions: [makeQuestion(type)] };
}

/* ---- normalization ---- */

/**
 * Coerce unknown data into a valid quiz, or return null if hopeless.
 * @param {*} raw Untrusted data (storage, import file).
 * @returns {object|null} A valid quiz object, or null.
 */
export function normalizeQuiz(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.rounds)) return null;
  const rounds = raw.rounds
    .map((r) => {
      if (!r || !ROUND_TYPES.includes(r.type)) return null;
      const base = { id: str(r.id) || uid(), type: r.type, title: text(r.title), timer: numOrNull(r.timer) };
      // Pub-quiz mode: a batchable round may defer all reveals to an end-of-round review.
      if (r.type !== "jeopardy") base.reveal = BATCHABLE_TYPES.includes(r.type) && r.reveal === "end" ? "end" : "each";
      // The same points for everybody who is right, and only the closest guess counts (see speedCounts, placePoints).
      if (r.flat === true && (SPEED_TYPES.includes(r.type) || PLACE_TYPES.includes(r.type))) base.flat = true;
      if (r.type === "jeopardy") {
        base.categories = (Array.isArray(r.categories) ? r.categories : []).map((c) => ({
          id: str(c?.id) || uid(),
          name: text(c?.name),
          questions: (Array.isArray(c?.questions) ? c.questions : []).map((q) => ({
            id: str(q?.id) || uid(),
            clue: text(q?.clue),
            media: normalizeClueMedia(q?.media), // optional image/audio/video/map beside (or instead of) the text clue
            answer: text(q?.answer),
            points: num(q?.points, 100),
          })),
        }));
      } else {
        base.questions = (Array.isArray(r.questions) ? r.questions : []).map((q) => {
          const it = { id: str(q?.id) || uid() };
          if (r.type === "classic") Object.assign(it, { q: text(q?.q), a: text(q?.a), points: num(q?.points, 10) });
          if (r.type === "hints") {
            const hints = (Array.isArray(q?.hints) ? q.hints : [""]).map(normalizeHint);
            const real = Math.max(1, hints.filter(hintHasContent).length);
            Object.assign(it, {
              answer: text(q?.answer),
              hints,
              // base points (first clue) decaying to minPoints (all clues); the
              // default reproduces the old count×10 ladder for existing quizzes.
              points: num(q?.points, real * 10),
              minPoints: Math.max(1, num(q?.minPoints, 10)),
            });
          }
          if (r.type === "connect") {
            const clues = (Array.isArray(q?.clues) ? q.clues : [""]).map(normalizeHint);
            const real = Math.max(1, clues.filter(hintHasContent).length);
            Object.assign(it, {
              answer: text(q?.answer),
              clues,
              points: num(q?.points, real * 10),
              minPoints: Math.max(1, num(q?.minPoints, 10)),
            });
          }
          if (r.type === "video")
            Object.assign(it, {
              url: str(q?.url),
              q: text(q?.q),
              a: text(q?.a),
              points: num(q?.points, 10),
              audioOnly: !!q?.audioOnly,
              reverse: !!q?.reverse,
              start: numOrNull(q?.start),
              end: numOrNull(q?.end),
            });
          if (r.type === "clip")
            Object.assign(it, {
              url: str(q?.url),
              q: text(q?.q),
              a: text(q?.a),
              points: num(q?.points, 10),
              audioOnly: !!q?.audioOnly,
              reverse: !!q?.reverse,
              start: numOrNull(q?.start),
              end: numOrNull(q?.end),
              steps: Math.max(1, Math.min(8, num(q?.steps, 4))),
              minPoints: Math.max(1, num(q?.minPoints, 1)),
            });
          if (r.type === "image")
            Object.assign(it, { url: str(q?.url), q: text(q?.q), a: text(q?.a), points: num(q?.points, 10) });
          if (r.type === "morph")
            Object.assign(it, {
              url: str(q?.url),
              a: text(q?.a),
              points: num(q?.points, 30),
              effect: MORPH_EFFECTS.includes(q?.effect) ? q.effect : "blur",
              steps: Math.max(1, Math.min(8, num(q?.steps, 4))),
              minPoints: Math.max(1, num(q?.minPoints, 1)),
            });
          if (r.type === "fusion")
            Object.assign(it, {
              urlA: str(q?.urlA),
              urlB: str(q?.urlB),
              a: text(q?.a),
              points: num(q?.points, 40),
              steps: Math.max(1, Math.min(8, num(q?.steps, 4))),
              minPoints: Math.max(1, num(q?.minPoints, 1)),
            });
          if (r.type === "choice") {
            // Cap at 6 options — the UI labels them A–F (Builder caps at 6 too).
            const options = (Array.isArray(q?.options) ? q.options.slice(0, 6) : ["", "", "", ""]).map(text);
            Object.assign(it, {
              q: text(q?.q),
              options,
              correct: Math.max(0, Math.min(options.length - 1, num(q?.correct, 0))),
              points: num(q?.points, 10),
            });
          }
          if (r.type === "crowdsays") {
            const options = (Array.isArray(q?.options) ? q.options.slice(0, 6) : ["", "", "", ""]).map(text);
            Object.assign(it, {
              q: text(q?.q),
              options,
              points: num(q?.points, 10),
              mode: CROWD_MODES.includes(q?.mode) ? q.mode : "majority",
            });
          }
          if (r.type === "truefalse" || r.type === "higherlower")
            Object.assign(it, {
              q: text(q?.q),
              correct: num(q?.correct, 0) === 1 ? 1 : 0, // 0 = True/Higher, 1 = False/Lower
              points: num(q?.points, 10),
              note: text(q?.note),
            });
          // additive: elsewhere it is only there if somebody has written one
          else if (NOTED_TYPES.includes(r.type) && text(q?.note).trim()) it.note = text(q.note);
          if (r.type === "number")
            Object.assign(it, {
              q: text(q?.q),
              answer: numOrNull(q?.answer),
              unit: text(q?.unit),
              points: num(q?.points, 10),
            });
          if (r.type === "typeit") {
            Object.assign(it, {
              q: text(q?.q),
              answer: text(q?.answer),
              accept: (Array.isArray(q?.accept) ? q.accept : [])
                .map(text)
                .filter((a) => a.trim() !== "")
                .slice(0, 12),
              points: num(q?.points, 10),
            });
            // additive: only word puzzles have it
            if (text(q?.letters).trim()) it.letters = text(q.letters).slice(0, MOST_LETTERS);
          }
          if (r.type === "spectrum")
            Object.assign(it, {
              q: text(q?.q),
              left: text(q?.left),
              right: text(q?.right),
              target: Math.max(0, Math.min(100, Math.round(num(q?.target, 50)))),
              band: Math.max(1, Math.min(50, Math.round(num(q?.band, 15)))),
              points: num(q?.points, 10),
            });
          if (r.type === "toplist")
            Object.assign(it, {
              q: text(q?.q),
              // entries[0] = rank #1; 2..15 slots, each with alt spellings like typeit's accept.
              entries: (Array.isArray(q?.entries) ? q.entries : []).slice(0, 15).map((e) => ({
                name: text(e?.name),
                aliases: (Array.isArray(e?.aliases) ? e.aliases : [])
                  .map(text)
                  .filter((a) => a.trim() !== "")
                  .slice(0, 8),
                value: text(e?.value),
              })),
              points: num(q?.points, 10),
            });
          if (r.type === "whoknows")
            Object.assign(it, {
              q: text(q?.q),
              answers: (Array.isArray(q?.answers) ? q.answers : []).map(text).filter((a) => a.trim() !== ""),
              ordered: !!q?.ordered,
              points: Math.max(1, num(q?.points, 1)), // points per correct answer
            });
          if (r.type === "map")
            Object.assign(it, {
              q: text(q?.q),
              name: text(q?.name),
              ...(spotOf(q) ?? NOWHERE),
              points: num(q?.points, 10),
              tileLayer: q?.tileLayer === "satellite" ? "satellite" : "map",
              // separate layer for the players' phone pin-placement map
              phoneTileLayer: q?.phoneTileLayer === "satellite" ? "satellite" : "map",
              street: str(q?.street),
            });
          if (r.type === "anythingle")
            Object.assign(it, {
              q: text(q?.q) || "Guess the secret character.",
              target: normalizeAnyChar(q?.target) || makeAnyChar(),
              // pool is a comparison/warm-cache set, NOT a closed guess-list — empty is fine.
              pool: (Array.isArray(q?.pool) ? q.pool : []).map(normalizeAnyChar).filter(Boolean).slice(0, 300),
              points: num(q?.points, 30),
              maxGuesses: Math.max(1, Math.min(20, num(q?.maxGuesses, ANY_MAX_GUESSES))),
            });
          return it;
        });
      }
      return base;
    })
    .filter(Boolean);
  return { id: str(raw.id) || uid(), title: text(raw.title) || "Untitled quiz", sample: !!raw.sample, rounds };
}

/** Where a game can be: about to start, at the introduction of a round, … */
const STAGES = ["start", "intro", "question", "board", "end"];
/** The other screens also know the lobby, where there is no game yet. */
const SHOWN_STAGES = ["lobby", ...STAGES];
const stageOr = (raw, known = STAGES) => (known.includes(raw) ? raw : "intro");
/** The first round is still to come, and no screen may give away what it will be. */
export const beforeStart = (stage) => stage === "lobby" || stage === "start";

/**
 * Coerce unknown data into a valid in-progress game, or null.
 * @param {*} raw Untrusted data (storage).
 * @returns {object|null} A valid game object, or null.
 */
export function normalizeGame(raw) {
  if (!raw || typeof raw !== "object") return null;
  const quiz = normalizeQuiz(raw.quiz);
  if (!quiz || !Array.isArray(raw.players) || raw.players.length === 0) return null;
  const g = {
    id: str(raw.id) || uid(),
    mode: raw.mode === "teams" ? "teams" : "solo",
    quiz,
    players: raw.players.map((p) => {
      const player = { id: str(p?.id) || uid(), name: str(p?.name) || "Player", score: num(p?.score, 0) };
      // deviceIds links a scoring entity (solo player or team) to phone(s) in the room.
      const ids = Array.isArray(p?.deviceIds) ? p.deviceIds.map((d) => str(d)).filter(Boolean) : [];
      if (!ids.length && p?.deviceId) ids.push(str(p.deviceId)); // migrate single-device players
      if (ids.length) player.deviceIds = ids;
      if (Array.isArray(p?.members)) player.members = p.members.map((m) => ({ name: str(m?.name) || "Player" }));
      if (p?.color) player.color = str(p.color);
      if (p?.emoji) player.emoji = str(p.emoji);
      if (p?.profileId) player.profileId = str(p.profileId); // links the entity to a persistent player profile
      if (LOGIN.test(str(p?.chat))) player.chat = p.chat; // the channel whose chat plays for it
      return player;
    }),
    ri: num(raw.ri, 0),
    qi: num(raw.qi, 0),
    stage: stageOr(raw.stage),
    revealed: !!raw.revealed,
    hintsShown: Math.max(1, num(raw.hintsShown, 1)),
    awarded: raw.awarded && typeof raw.awarded === "object" ? raw.awarded : {},
    used: raw.used && typeof raw.used === "object" ? raw.used : {},
    tile:
      raw.tile && Number.isFinite(+raw.tile.ci) && Number.isFinite(+raw.tile.qi)
        ? { ci: +raw.tile.ci, qi: +raw.tile.qi }
        : null,
    guesses:
      raw.guesses && typeof raw.guesses === "object"
        ? Object.fromEntries(
            Object.entries(raw.guesses)
              .map(([pid, g]) => [pid, spotOf(g)])
              .filter(([, spot]) => spot),
          )
        : {},
    // Per-entity totals captured at the start of the current round, so the
    // between-rounds recap can animate from start-of-round to end-of-round.
    roundStartScores: scoreMap(raw.roundStartScores),
  };
  // Anythingle round state (turn order + shared guess board). Additive/optional:
  // null on old saves so they load byte-for-byte.
  g.anythingle = normalizeAnyState(raw.anythingle, g.players);
  // Top-List round state (turn order + which slots are found, by whom). Additive.
  g.toplist = normalizeTopState(raw.toplist, g.players);
  // Who Knows More: how far the auction is. Additive.
  g.whoknows = normalizeAuction(raw.whoknows, g.players);
  // Pub-quiz round state (additive; {} / false on old saves): `batch` holds the
  // locked-in answers of the current batched round, keyed by question index —
  // { qi: { answers: {entityId: value}, pins: {entityId: {lat,lng}} } } — and
  // `reviewing` marks the end-of-round review pass (qi re-iterates the questions).
  const show = normalizeShow(raw.show); // additive, only there in a game for an audience
  if (show) g.show = show;
  g.batch = normalizeBatch(raw.batch);
  g.reviewing = !!raw.reviewing;
  // Coherence guard: reviewing only makes sense on a batched (reveal:"end") round.
  if (g.reviewing && g.quiz.rounds[g.ri]?.reveal !== "end") g.reviewing = false;
  // Coherence guard: a jeopardy question needs an open tile. A corrupted/edited
  // save with stage "question" but no tile would crash the question render, so
  // fall back to the board.
  if (g.quiz.rounds[g.ri]?.type === "jeopardy" && g.stage === "question" && !g.tile) g.stage = "board";
  return g;
}

/**
 * Brings the players of a running game in line with the phones in the room. One that comes late
 * plays along from then on: with the team it picked, as the player who goes by the same name
 * (somebody has another phone now), or else as a new player without points. One that has joined
 * again under another name takes its player along, or leaves the one it shared with another phone.
 * @param {object} game A valid game.
 * @param {Record<string, {name: string, teamId?: ?string, color?: ?string, emoji?: ?string, profileId?: ?string}>} phones
 *   Who is in the room, by device.
 * @param {(i: number) => {color?: string, emoji?: string}} [face] What the i-th player looks like
 *   who hasn't picked anything.
 * @returns {object} The same object if nothing changes.
 */
export function admitPhones(game, phones, face = () => ({})) {
  const teams = game.mode === "teams";
  const players = [...game.players];
  const roundStartScores = { ...game.roundStartScores };
  let changed = false;
  for (const [deviceId, phone] of Object.entries(phones || {})) {
    const { name, color, emoji, profileId } = phone;
    const is = players.findIndex((p) => p.deviceIds?.includes(deviceId));
    // (Two people may go by the same name. Whoever has a player keeps it, and a phone that is new here
    // belongs to the one whose own is gone, if there is any.)
    const fits = (p) => (teams ? p.id === phone.teamId : normText(p.name) === normText(name));
    const lost = (p) => fits(p) && !p.deviceIds?.some((d) => phones[d]);
    const goes = is >= 0 && fits(players[is]) ? is : players.indexOf(players.find(lost) || players.find(fits));
    if (goes < 0 ? teams : goes === is) continue; // no such team, or already where it belongs
    changed = true;
    const who = { name, ...(color && { color }), ...(emoji && { emoji }), ...(profileId && { profileId }) };
    if (is >= 0) {
      const others = players[is].deviceIds.filter((d) => d !== deviceId);
      if (goes < 0 && !others.length) {
        players[is] = { ...players[is], ...who };
        continue;
      }
      players[is] = { ...players[is], deviceIds: others };
      if (teams) players[is].members = players[is].members?.filter((m) => m.name !== name);
    }
    if (goes >= 0) {
      const { deviceIds = [], members = [], ...player } = players[goes];
      players[goes] = {
        ...player,
        ...(!teams && !deviceIds.length && { ...who, name: player.name }),
        deviceIds: [...deviceIds, deviceId],
        ...(teams && { members: [...members, { name }] }),
      };
    } else {
      const id = players.some((p) => p.id === deviceId) ? uid() : deviceId;
      players.push({ id, score: 0, ...face(players.length), ...who, deviceIds: [deviceId] });
      roundStartScores[id] = 0;
    }
  }
  return changed ? { ...game, players, roundStartScores } : game;
}

/**
 * A running game without one of its players (somebody has gone home, or was in it twice). Where they
 * take turns, it stays the turn of whoever is on, or it is the next one's. What they have won at an
 * auction is up for sale again, unless they were done.
 * @param {object} game A valid game.
 * @param {string} id
 * @returns {object}
 */
export function withoutPlayer(game, id) {
  const turns = (state) => {
    if (!state?.order.includes(id)) return state;
    const { order, turn } = state;
    const at = turn % order.length;
    const on = order[at] === id ? order[(at + 1) % order.length] : order[at];
    const left = order.filter((other) => other !== id);
    return { ...state, order: left, turn: Math.max(0, left.indexOf(on)) };
  };
  const auction = game.whoknows;
  const theirs = auction?.winnerId === id;
  return {
    ...game,
    players: game.players.filter((p) => p.id !== id),
    anythingle: turns(game.anythingle),
    toplist: turns(game.toplist),
    whoknows: !theirs ? auction : auction.phase === "done" ? { ...auction, winnerId: null } : null,
  };
}

/** The auction of a Who Knows More question that has just been put. */
const NEW_AUCTION = { phase: "auction", winnerId: null, claimed: 1, picked: [], result: "", showAll: false };

/**
 * How far the auction of the current question is: who has won it with which claim, what they have named
 * (`picked`, by its place on the list; places behind its end are right answers that are missing there),
 * and how it ended.
 * @param {object} game A valid game.
 * @returns {{qKey: string, phase: "auction"|"answering"|"done", winnerId: string|null, claimed: number,
 *   picked: number[], result: ""|"deliver"|"bust", showAll: boolean}}
 */
export function auctionOf(game) {
  const qKey = questionKey(game);
  return game.whoknows?.qKey === qKey ? game.whoknows : { ...NEW_AUCTION, qKey };
}

/** Validate a persisted auction. Null when there is none, or nobody left who could name the answers. */
function normalizeAuction(raw, players) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const phase = ["auction", "answering", "done"].includes(raw.phase) ? raw.phase : "auction";
  const winnerId = players.find((p) => p.id === raw.winnerId)?.id ?? null;
  if (phase === "answering" && !winnerId) return null;
  const picked = (Array.isArray(raw.picked) ? raw.picked : []).filter((i) => Number.isInteger(i) && i >= 0);
  return {
    qKey: str(raw.qKey), // which question it belongs to
    phase,
    winnerId,
    claimed: Math.max(1, Math.round(num(raw.claimed, 1))),
    picked: [...new Set(picked)].slice(0, 200),
    result: ["deliver", "bust"].includes(raw.result) ? raw.result : "",
    showAll: !!raw.showAll,
  };
}

/** Validate the persisted pub-quiz batch (locked answers/pins per question index). */
function normalizeBatch(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!/^\d+$/.test(k) || !v || typeof v !== "object" || Array.isArray(v)) continue;
    const answers = {};
    if (v.answers && typeof v.answers === "object" && !Array.isArray(v.answers))
      for (const [pid, val] of Object.entries(v.answers))
        if (typeof val === "string" || typeof val === "number") answers[str(pid)] = val;
    const pins = {};
    if (v.pins && typeof v.pins === "object" && !Array.isArray(v.pins))
      for (const [pid, p] of Object.entries(v.pins)) if (spotOf(p)) pins[str(pid)] = spotOf(p);
    out[k] = { answers, pins };
    // (in a show, how many of a chat were right, and what the crowd has voted for)
    const shares = Object.entries(scoreMap(v.shares)).filter(([, share]) => share >= 0 && share <= 1);
    if (shares.length) out[k].shares = Object.fromEntries(shares);
    if (Array.isArray(v.crowd)) out[k].crowd = v.crowd.slice(0, 8).map((votes) => Math.max(0, num(votes, 0)));
  }
  return out;
}

/**
 * Validate the persisted Anythingle round state (turn order + shared guess
 * board). Returns null when absent (old saves). Stores only name + grade + the
 * guessing player's id per guess — never the resolved traits (the board renders
 * from the precomputed cells).
 */
function normalizeAnyState(raw, players) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const ids = new Set((Array.isArray(players) ? players : []).map((p) => p.id));
  return {
    qKey: str(raw.qKey), // which question this board belongs to (so a reload keeps it)
    order: strings(raw.order).filter((id) => ids.has(id)),
    turn: Math.max(0, num(raw.turn, 0)),
    guesses: (Array.isArray(raw.guesses) ? raw.guesses : [])
      .slice(0, 80)
      .map((gss) => ({
        name: str(gss?.name),
        by: ids.has(str(gss?.by)) ? str(gss?.by) : null,
        cells: (Array.isArray(gss?.cells) ? gss.cells : []).slice(0, 12).map((c) => ({
          key: str(c?.key),
          result: ["green", "yellow", "grey"].includes(c?.result) ? c.result : "grey",
          val: str(c?.val).slice(0, 60),
          ...(c?.dir === "up" || c?.dir === "down" ? { dir: c.dir } : {}),
        })),
      }))
      .filter((gss) => gss.name),
    solvedBy: ids.has(str(raw.solvedBy)) ? str(raw.solvedBy) : null,
  };
}

/**
 * Validate the persisted Top-List round state: the frozen trailing-first turn
 * order, whose turn it is, and which board slots have been found (entry index +
 * the player who named it; `by` null = surfaced by the host). Null on old saves.
 */
function normalizeTopState(raw, players) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const ids = new Set((Array.isArray(players) ? players : []).map((p) => p.id));
  const seen = new Set();
  return {
    qKey: str(raw.qKey), // which question this board belongs to (so a reload keeps it)
    order: strings(raw.order).filter((id) => ids.has(id)),
    turn: Math.max(0, num(raw.turn, 0)),
    found: (Array.isArray(raw.found) ? raw.found : [])
      .slice(0, 30)
      .map((f) => ({
        i: Math.max(0, Math.min(14, Math.round(num(f?.i, 0)))),
        by: ids.has(str(f?.by)) ? str(f?.by) : null,
      }))
      .filter((f) => (seen.has(f.i) ? false : (seen.add(f.i), true))), // one hit per slot
  };
}

/** Coerce an untrusted {id: score} object to a clean {id: number} map. */
function scoreMap(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw)
      .filter(([, v]) => Number.isFinite(+v))
      .map(([k, v]) => [str(k), +v]),
  );
}

/**
 * Extract normalized rounds from arbitrary imported JSON: an array of rounds, a
 * quiz, a `{quiz}` wrapper, or a single round object. Returns [] if none valid.
 * @param {*} parsed Parsed JSON (untrusted).
 */
export function roundsFromImport(parsed) {
  let rounds = null;
  if (Array.isArray(parsed)) rounds = parsed;
  else if (parsed && typeof parsed === "object") {
    if (Array.isArray(parsed.rounds)) rounds = parsed.rounds;
    else if (parsed.quiz && Array.isArray(parsed.quiz.rounds)) rounds = parsed.quiz.rounds;
    else if (typeof parsed.type === "string") rounds = [parsed];
  }
  if (!rounds) return [];
  const q = normalizeQuiz({ rounds });
  return q ? q.rounds : [];
}

/**
 * Extract question objects from pasted/imported JSON for appending into an
 * EXISTING round of the given `type`. Accepts a single question object, an array
 * of questions, a round ({type, questions}), an array of rounds, or a whole quiz
 * — pulling the questions and coercing them to `type` via normalizeQuiz (so an
 * imported question always gets the right shape/defaults and a fresh id is left
 * to the caller). jeopardy is category-based and has no flat questions → [].
 * @param {*} parsed Parsed JSON.
 * @param {string} type Target round type.
 * @returns {object[]} Normalized questions of `type` (empty on no match).
 */
export function questionsFromImport(parsed, type) {
  if (type === "jeopardy") return [];
  const isRound = (o) => o && typeof o === "object" && typeof o.type === "string" && Array.isArray(o.questions);
  let qs = null;
  if (Array.isArray(parsed)) {
    qs = parsed.some(isRound) ? parsed.filter((r) => r.type === type).flatMap((r) => r.questions || []) : parsed; // a bare array of question objects
  } else if (parsed && typeof parsed === "object") {
    if (Array.isArray(parsed.questions) && !parsed.type)
      qs = parsed.questions; // loose {questions:[...]}
    else if (isRound(parsed)) qs = parsed.type === type ? parsed.questions : [];
    else if (Array.isArray(parsed.rounds) || (parsed.quiz && Array.isArray(parsed.quiz.rounds)))
      qs = roundsFromImport(parsed)
        .filter((r) => r.type === type)
        .flatMap((r) => r.questions || []);
    else qs = [parsed]; // a single question object
  }
  if (!Array.isArray(qs) || !qs.length) return [];
  const norm = normalizeQuiz({ rounds: [{ type, questions: qs }] });
  return norm?.rounds?.[0]?.questions || [];
}

/* ---- quiz/game helpers ---- */

/** True if a round has at least one question (or one jeopardy clue). */
export const roundHasContent = (r) =>
  r.type === "jeopardy"
    ? (r.categories || []).some((c) => (c.questions || []).length > 0)
    : (r.questions || []).length > 0;

/**
 * Index of the next round with content, starting at `from`, or -1.
 * @param {object} quiz A valid quiz.
 * @param {number} from Round index to start scanning at.
 */
export function nextNonEmpty(quiz, from) {
  for (let i = from; i < quiz.rounds.length; i++) if (roundHasContent(quiz.rounds[i])) return i;
  return -1;
}

/**
 * Total number of questions across all rounds of a quiz.
 * @param {object} quiz A valid quiz.
 */
export const countQuestions = (quiz) =>
  quiz.rounds.reduce(
    (n, r) =>
      n +
      (r.type === "jeopardy"
        ? (r.categories || []).reduce((m, c) => m + (c.questions || []).length, 0)
        : (r.questions || []).length),
    0,
  );

/**
 * Points still at stake on a step ladder (fusion defuse, clip extension) at the
 * current reveal step. Full value when fully obscured (step 0), declining toward
 * a floor as the host reveals. `min` is the author-set floor (never less than 1).
 * @param {number} points Full point value.
 * @param {number} steps Number of reveal steps.
 * @param {number} step Current step (0 = fully hidden).
 * @param {number} [min] Minimum award (floor), default 1.
 */
export const morphValue = (points, steps, step, min = 1) =>
  Math.max(Math.max(1, num(min, 1)), Math.round((num(points, 10) * (steps - step + 1)) / (steps + 1)));

/**
 * Points for the continuous morph demorph: full value while fully morphed
 * (progress 0), decaying linearly to the floor `min` as it clears (progress 1).
 * The earlier a player buzzes, the more it's worth.
 * @param {number} points Base points.
 * @param {number} progress 0 (morphed) → 1 (clear).
 * @param {number} [min] Minimum award (floor), default 1.
 */
export const morphValueAt = (points, progress, min = 1) => {
  const floor = Math.max(1, num(min, 1));
  return Math.max(floor, Math.round(num(points, 10) * (1 - Math.max(0, Math.min(1, num(progress, 0))))));
};

/**
 * Ladder value for a hint/connect question: linear from `points` (only the first
 * clue shown) down to `minPoints` (all clues shown). The earlier someone answers,
 * the more it's worth.
 * @param {number} points Value with just the first clue shown.
 * @param {number} minPoints Floor value once everything is revealed.
 * @param {number} shown How many clues are currently shown (1-based).
 * @param {number} total Total number of (real) clues.
 */
export const hintValue = (points, minPoints, shown, total) => {
  const max = num(points, 10);
  const min = Math.max(1, num(minPoints, 1));
  const n = Math.max(1, num(total, 1));
  if (n <= 1) return Math.max(1, Math.round(max));
  const frac = Math.max(0, Math.min(1, (Math.max(1, num(shown, 1)) - 1) / (n - 1)));
  return Math.max(min, Math.round(max - frac * (max - min)));
};

/**
 * Video/audio "clip ladder": the host plays a short slice of the trimmed
 * [start,end] window and extends it step by step (like the hint ladder),
 * awarding fewer points each extension. Active only when `steps` > 0 and the
 * trim window is real (end past start).
 * @param {object} q A video question.
 */
export const clipLadderActive = (q) => num(q?.steps, 0) > 0 && q?.end != null && q.end > num(q?.start, 0);

/**
 * Out-point (in seconds) of the clip for the current ladder step. The reveal is
 * PROGRESSIVE (a power curve): the first slice is tiny (~half a second for a
 * typical clip) and each extension adds more than the last, with the final step
 * playing the whole window. Returns the question's plain `end` when the ladder
 * isn't active.
 * @param {object} q A video question.
 * @param {number} step Current ladder step (0-based).
 */
export const clipEnd = (q, step) => {
  if (!clipLadderActive(q)) return q?.end ?? null;
  const lo = num(q.start, 0);
  const steps = num(q.steps, 0);
  const span = q.end - lo;
  // played fraction = (k / (steps+1))^2 → small first slice, bigger later jumps;
  // k=steps+1 at the final step gives the whole window.
  const k = Math.min(num(step, 0) + 1, steps + 1);
  return lo + span * Math.pow(k / (steps + 1), 2);
};

/** What an answer is worth at each step of the clip ladder, or null where there is none. */
export const clipValues = (q) =>
  clipLadderActive(q)
    ? Array.from({ length: Math.round(num(q.steps, 0)) + 1 }, (_, k) => morphValue(q.points, q.steps, k, q.minPoints))
    : null;

/** True for a clip that has no picture: an audio file, Spotify, or a video of which only the sound is wanted. */
export const onlyHeard = (q) => {
  const src = mediaSource(q?.url);
  return !!q?.audioOnly || src?.kind === "spotify" || src?.media === "audio";
};

/**
 * What lies open on the table: the hints or clues so far, or what comes with a jeopardy clue.
 * @param {string} type Round type.
 * @param {object} q The question, or what the TV knows of it.
 * @param {number} shown How many hints or clues are open.
 */
export function openCards(type, q, shown) {
  if (type === "jeopardy") return hintHasContent(q?.media) ? [q.media] : [];
  const all = type === "hints" ? q?.hints : type === "connect" ? q?.clues : null;
  return (Array.isArray(all) ? all : []).filter(hintHasContent).slice(0, Math.max(1, shown));
}

/** True for a hint, clue or medium that can be played. */
export const isClip = (card) => card?.type === "audio" || card?.type === "video";

/* ---- places ---- */

/**
 * The standings, best first, each with its `place` (0 = first). The same score is the same
 * place: with two at the top there is no second.
 * @param {Array<{score:number}>} entities
 */
export function rankStandings(entities) {
  const sorted = [...(entities || [])].sort((a, b) => b.score - a.score);
  let place = 0;
  return sorted.map((e, i) => {
    if (i && e.score < sorted[i - 1].score) place = i;
    return { ...e, place };
  });
}

/**
 * Who is ahead: everybody with the top score, as long as somebody has less (when playing
 * alone, any points will do). Nobody in a draw.
 * @param {Array<{score:number, place:number}>} ranked What rankStandings returned.
 */
export function leadersOf(ranked) {
  const first = ranked.filter((e) => e.place === 0);
  const decided = ranked.length > 1 ? first.length < ranked.length : ranked[0]?.score > 0;
  return decided ? first : [];
}

/* ---- persistent leaderboard ---- */

/**
 * Summarise a finished game into a leaderboard record (no timestamp — the
 * caller stamps it). A win goes to the top scorer(s) only when the board
 * isn't fully tied.
 * @param {object} game A finished game.
 */
export function summarizeGame(game) {
  const players = game.players.map((p) => ({ name: p.name, score: num(p.score, 0) }));
  const max = players.reduce((m, p) => Math.max(m, p.score), -Infinity);
  const min = players.reduce((m, p) => Math.min(m, p.score), Infinity);
  const decided = players.length > 1 && max > min;
  return {
    quizTitle: str(game.quiz?.title) || "Untitled quiz",
    players: players.map((p) => ({ ...p, won: decided && p.score === max })),
  };
}

/**
 * Aggregate stored game records into per-player standings, sorted by wins
 * then total score. Names are matched case-insensitively.
 * @param {Array} results Stored leaderboard records.
 */
export function aggregateLeaderboard(results) {
  const map = new Map();
  for (const r of Array.isArray(results) ? results : []) {
    for (const p of Array.isArray(r?.players) ? r.players : []) {
      const key = str(p?.name).trim().toLowerCase();
      if (!key) continue;
      const e = map.get(key) || { name: str(p.name).trim(), games: 0, wins: 0, totalScore: 0, bestScore: -Infinity };
      e.games += 1;
      e.wins += p.won ? 1 : 0;
      e.totalScore += num(p.score, 0);
      e.bestScore = Math.max(e.bestScore, num(p.score, 0));
      map.set(key, e);
    }
  }
  return [...map.values()].sort((a, b) => b.wins - a.wins || b.totalScore - a.totalScore || b.bestScore - a.bestScore);
}

/* ---- persistent player profiles (optional Supabase backend) ----
   All untrusted (a row from Supabase, or a cached profile) — coerced here so
   nothing downstream trusts raw data. The backend layer is in lib/supabase.js. */

/**
 * Validate a player profile (from Supabase or local cache). Requires an id.
 * @param {*} raw
 * @returns {{id:string,name:string,emoji:string|null,color:string|null,locked:boolean}|null} (emoji = a pixel-sprite key)
 */
export function normalizeProfile(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const id = str(raw.id);
  if (!id) return null;
  return {
    id,
    name: str(raw.name),
    emoji: typeof raw.emoji === "string" ? raw.emoji : null, // a pixel-sprite key
    color: typeof raw.color === "string" ? raw.color : null,
    locked: !!raw.locked,
  };
}

/** Validate a row from the shared player directory (profiles_public view). */
export function normalizePlayers(rows) {
  return (Array.isArray(rows) ? rows : []).map((r) => normalizeProfile(r)).filter(Boolean);
}

/** Validate the global leaderboard view rows into UI-friendly aggregates. */
export function normalizeLeaderboard(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map((r) => ({
      id: str(r?.id),
      name: str(r?.name) || "Player",
      emoji: typeof r?.emoji === "string" ? r.emoji : null,
      color: typeof r?.color === "string" ? r.color : null,
      games: Math.max(0, num(r?.games, 0)),
      wins: Math.max(0, num(r?.wins, 0)),
      totalScore: num(r?.total_score, 0),
      bestScore: num(r?.best_score, 0),
    }))
    .filter((e) => e.id)
    .sort((a, b) => b.wins - a.wins || b.totalScore - a.totalScore || b.bestScore - a.bestScore);
}

/**
 * Build the result row a phone writes for ITSELF at game end, from the standings
 * it already mirrors (the phone has no `game` object — only `state.scores`). The
 * phone finds its own entity by deviceId. Returns null if it isn't in the game.
 * The caller adds `profile_id` (its own current player — correct in team mode,
 * where the team entity is shared by several phones/players).
 * @param {Array} scores normalizePhoneScores output (each has deviceIds[]).
 * @param {string} deviceId The phone's device id.
 * @param {{gameId?:string,quizTitle?:string,mode?:string,roomCode?:string}} meta
 */
export function buildResultRow(scores, deviceId, meta = {}) {
  const list = Array.isArray(scores) ? scores : [];
  const me = list.find((e) => (e.deviceIds || []).includes(deviceId));
  if (!me || !str(meta.gameId)) return null;
  const max = list.reduce((m, e) => Math.max(m, num(e.score, 0)), -Infinity);
  const min = list.reduce((m, e) => Math.min(m, num(e.score, 0)), Infinity);
  const decided = list.length > 1 && max > min;
  return {
    game_id: str(meta.gameId),
    quiz_title: str(meta.quizTitle) || "Untitled quiz",
    score: num(me.score, 0),
    won: decided && num(me.score, 0) === max,
    team_name: meta.mode === "teams" ? str(me.name) : null,
    room_code: str(meta.roomCode) || null,
  };
}

/**
 * Validate a list of stored result rows (from Supabase) for the stats view.
 * @param {*} rows
 */
export function normalizeResults(rows) {
  return (Array.isArray(rows) ? rows : []).slice(0, 500).map((r) => ({
    game_id: str(r?.game_id),
    quiz_title: str(r?.quiz_title) || "Untitled quiz",
    score: num(r?.score, 0),
    won: !!r?.won,
    team_name: typeof r?.team_name === "string" ? r.team_name : null,
    room_code: typeof r?.room_code === "string" ? r.room_code : null,
    played_at: str(r?.played_at),
  }));
}

/** Aggregate result rows into headline stats (games/wins/best/total). */
export function summarizeResults(rows) {
  const list = normalizeResults(rows);
  return {
    games: list.length,
    wins: list.reduce((n, r) => n + (r.won ? 1 : 0), 0),
    totalScore: list.reduce((n, r) => n + r.score, 0),
    bestScore: list.reduce((m, r) => Math.max(m, r.score), 0),
    recent: list.slice(0, 10),
  };
}

/**
 * Group raw `results` rows into games (for the admin "past games" view). Each
 * game aggregates its player entries; the caller joins profile_id → name via the
 * player directory. Returns games newest-first. Pure.
 * @param {Array<object>} rows raw result rows (profile_id, game_id, quiz_title, score, won, team_name, room_code, played_at)
 */
export function summarizeGamesFromResults(rows) {
  const byGame = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    const gameId = str(r?.game_id);
    if (!gameId) continue;
    const playedAt = str(r?.played_at);
    let g = byGame.get(gameId);
    if (!g) {
      g = { gameId, quizTitle: str(r?.quiz_title), roomCode: str(r?.room_code), playedAt, entries: [] };
      byGame.set(gameId, g);
    }
    g.entries.push({
      profileId: str(r?.profile_id),
      score: num(r?.score, 0),
      won: !!r?.won,
      teamName: r?.team_name ? str(r.team_name) : null,
    });
    if (!g.quizTitle && r?.quiz_title) g.quizTitle = str(r.quiz_title);
    if (playedAt > g.playedAt) g.playedAt = playedAt; // latest write wins as the game's timestamp
  }
  return [...byGame.values()]
    .map((g) => ({ ...g, entries: g.entries.sort((a, b) => b.score - a.score) }))
    .sort((a, b) => (a.playedAt < b.playedAt ? 1 : a.playedAt > b.playedAt ? -1 : 0));
}

/**
 * Build the result row a phone writes for ITSELF at game end. Finds the phone's
 * scoring entity via its deviceId; returns null if it isn't part of the game.
 * The caller adds profile_id + room_code (which the phone knows from its URL).
 * @param {object} game A finished game.
 * @param {string} deviceId The phone's device id.
 * @returns {{game_id:string,quiz_title:string,score:number,won:boolean,team_name:string|null}|null}
 */
export function summarizeForProfile(game, deviceId) {
  const players = Array.isArray(game?.players) ? game.players : [];
  const entity = players.find((p) => (p.deviceIds || []).includes(deviceId));
  if (!entity) return null;
  const max = players.reduce((m, p) => Math.max(m, num(p.score, 0)), -Infinity);
  const min = players.reduce((m, p) => Math.min(m, num(p.score, 0)), Infinity);
  const decided = players.length > 1 && max > min;
  return {
    game_id: str(game.id),
    quiz_title: str(game.quiz?.title) || "Untitled quiz",
    score: num(entity.score, 0),
    won: decided && num(entity.score, 0) === max,
    team_name: game.mode === "teams" ? str(entity.name) : null,
  };
}

/* ---- presenter (TV) payloads ----
   The host streams a clean, read-only mirror of the game to a TV opened at
   #/present/<code> over two channels of the room:
     present  heavy + static-per-question (media, question text, options)
     live     light + frequently-changing (reveal, step, timer, standings)
   Answers and map coordinates live in `live` and are only sent once revealed,
   so the TV can never leak them (and map pins stay hidden until reveal). */

/** What a question is called, in the game and in everything that is said about it (at jeopardy: with the open tile). */
export const questionKey = (game) =>
  [num(game.ri, 0), num(game.qi, 0), game.tile?.ci, game.tile?.qi].filter((n) => n != null).join("-");

/**
 * Which moment of a game a `live` payload shows. The host's remote stamps its taps with it: a
 * second tap on "next", made before the first one got through, would skip a question.
 * @param {{qKey: string, stage: string, revealed: boolean, review?: boolean, showRecap?: boolean, launch?: boolean,
 *   concluding?: boolean}} live `concluding`: from then on "reveal" means that nobody is to wait for the chats any longer
 */
export const momentOf = ({ qKey, stage, revealed, review, showRecap, launch, concluding }) =>
  [qKey, stage, !!revealed, !!review, !!showRecap, !!launch, ...(concluding ? ["concluding"] : [])].join("|");

/** Who is in a team: the names, from its members or from a list of names (untrusted). */
const memberNames = (raw) =>
  (Array.isArray(raw) ? raw : [])
    .map((m) => str(m?.name ?? m).trim())
    .filter(Boolean)
    .slice(0, 20);

/** A list of player ids (untrusted). */
const idList = (raw) => strings(raw).filter(Boolean).slice(0, 50);

/** A hint, clue or medium as it is shown first: which place a map is about is what they have to find out. (And whoever writes
    "…" as a hint means it: something that can't be seen stands behind it, so that nobody takes it for one that is closed.) */
const unnamed = (card) => (card === FACE_DOWN ? `${card}\u200b` : card?.type === "map" ? { ...card, name: "" } : card);

/** The names of the places on the maps among a question's cards, in their order (see openCards). */
const placeNames = (type, q) => {
  const names = openCards(type, q, Infinity).map((card) => (card.type === "map" ? str(card.name) : ""));
  return names.some(Boolean) ? { places: names } : {};
};

/** What a hint or clue is before its turn, for those who mustn't know it yet. */
export const FACE_DOWN = "…";

/** Static, per-question display fields for the TV (never includes the answer). */
function presentQ({ type, reveal }, q) {
  switch (type) {
    case "classic":
      return { q: str(q.q), points: num(q.points, 10) };
    case "jeopardy":
      // media is part of the CLUE (shown pre-reveal by design); the answer stays in revealData.
      return { clue: str(q.clue), points: num(q.points, 100), media: unnamed(normalizeClueMedia(q.media)) };
    case "hints":
      return { hints: (Array.isArray(q.hints) ? q.hints : []).map(normalizeHint).map(unnamed) };
    case "connect":
      return { clues: (Array.isArray(q.clues) ? q.clues : []).map(normalizeHint).map(unnamed) };
    case "video":
      return {
        q: str(q.q),
        url: str(q.url),
        audioOnly: !!q.audioOnly,
        reverse: !!q.reverse,
        start: numOrNull(q.start),
        end: numOrNull(q.end),
      };
    case "clip":
      return {
        q: str(q.q),
        url: str(q.url),
        audioOnly: !!q.audioOnly,
        reverse: !!q.reverse,
        start: numOrNull(q.start),
        end: numOrNull(q.end),
        steps: num(q.steps, 4),
        values: reveal === "end" ? null : clipValues(q), // (in a pub-quiz round nothing gets cheaper)
      };
    case "image":
      return { q: str(q.q), url: str(q.url), points: num(q.points, 10) };
    case "morph":
      return { url: str(q.url), effect: MORPH_EFFECTS.includes(q.effect) ? q.effect : "blur", steps: num(q.steps, 4) };
    case "fusion":
      return { urlA: str(q.urlA), urlB: str(q.urlB), steps: num(q.steps, 4) };
    case "map":
      return {
        q: str(q.q),
        tileLayer: q.tileLayer === "satellite" ? "satellite" : "map",
        street: mapillaryEmbedUrl(q.street) ?? "", // (as it was pasted, it may name the place)
      };
    case "choice":
      return { q: str(q.q), options: strings(q.options), points: num(q.points, 10) };
    case "crowdsays":
      // No secret to hide (there's no author key) — options + mode are safe to send.
      return { q: str(q.q), options: strings(q.options), mode: str(q.mode) || "majority" };
    case "truefalse":
    case "higherlower":
      // Options are fixed UI labels (synthesized per locale); the answer/note stay in revealData.
      return { q: str(q.q), points: num(q.points, 10) };
    case "number":
      return { q: str(q.q), unit: str(q.unit) };
    case "typeit":
      // Only the prompt — the answer/accept spellings stay in revealData (reveal-safety).
      return { q: str(q.q), points: num(q.points, 10), ...(str(q.letters) ? { letters: str(q.letters) } : {}) };
    case "spectrum":
      // Poles are safe to show; the hidden target/band stay in revealData (reveal-safety).
      return { q: str(q.q), left: str(q.left), right: str(q.right) };
    case "toplist":
      // REVEAL-SAFE: only the prompt + slot count + per-hit points. The entries
      // themselves ride live.toplist as they're found, and revealData at the end.
      return { q: str(q.q), count: (Array.isArray(q.entries) ? q.entries : []).length, points: num(q.points, 10) };
    case "whoknows":
      // The answers are NEVER sent here (they would leak); how many there are and those
      // that were named travel in the live payload (whoknows) instead.
      return { q: str(q.q) };
    case "anythingle":
      // REVEAL-SAFE: only the prompt. The secret target + its traits ride the host-only
      // aux topic; the matrix columns are a shared constant (ANYTHINGLE_TRAITS) so they
      // need not be sent. Guesses + grades travel in live.
      return { q: str(q.q) };
    default:
      return {};
  }
}

/**
 * Validate/sanitize the live state of a "Who Knows More" round (host → TV).
 * Used both when the host builds the payload and when the TV parses it. The
 * full answer list is only carried once the host showcases it (showAll).
 */
function normalizeWhoknows(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const w = raw.winner;
  return {
    phase: ["auction", "answering", "done"].includes(raw.phase) ? raw.phase : "auction",
    winnerId: typeof raw.winnerId === "string" ? raw.winnerId : null,
    winner:
      w && typeof w === "object" && !Array.isArray(w)
        ? {
            name: str(w.name),
            color: typeof w.color === "string" ? w.color : null,
            emoji: typeof w.emoji === "string" ? w.emoji : null,
          }
        : null,
    claimed: Math.max(0, num(raw.claimed, 0)),
    picked: (Array.isArray(raw.picked) ? raw.picked : [])
      .slice(0, 100)
      .map((p) => ({ i: num(p?.i, 0), text: str(p?.text) })),
    result: ["deliver", "bust"].includes(raw.result) ? raw.result : "",
    showAll: !!raw.showAll,
    answers:
      raw.showAll && Array.isArray(raw.answers)
        ? raw.answers.map((a) => (typeof a === "number" ? String(a) : str(a))).slice(0, 200)
        : [],
    ordered: !!raw.ordered,
    total: Math.max(0, num(raw.total, 0)),
    per: Math.max(1, num(raw.per, 1)), // points per answer
    secsLeft: Math.max(0, num(raw.secsLeft, 0)),
  };
}

/** Validate the live Anythingle sub-payload (host ↔ TV). Carries no trait values. */
function normalizeAnyLive(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const info = (x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? {
          name: str(x.name),
          color: typeof x.color === "string" ? x.color : null,
          emoji: typeof x.emoji === "string" ? x.emoji : null,
        }
      : null;
  return {
    turn: Math.max(0, num(raw.turn, 0)),
    active: info(raw.active),
    guesses: (Array.isArray(raw.guesses) ? raw.guesses : []).slice(0, 60).map((g) => ({
      name: str(g?.name),
      by: info(g?.by),
      cells: (Array.isArray(g?.cells) ? g.cells : []).slice(0, 12).map((c) => ({
        key: str(c?.key),
        result: ["green", "yellow", "grey"].includes(c?.result) ? c.result : "grey",
        val: str(c?.val).slice(0, 60),
        ...(c?.dir === "up" || c?.dir === "down" ? { dir: c.dir } : {}),
      })),
    })),
    solvedBy: info(raw.solvedBy),
    quote:
      raw.quote && typeof raw.quote === "object"
        ? { en: str(raw.quote.en).slice(0, 300), de: str(raw.quote.de).slice(0, 300) }
        : null,
    colors: Array.isArray(raw.colors)
      ? raw.colors
          .map((c) => str(c).toLowerCase())
          .filter((c) => /^#[0-9a-f]{6}$/.test(c))
          .slice(0, 3)
      : null,
    target: raw.target && typeof raw.target === "object" ? { name: str(raw.target.name) } : null,
  };
}

/** Validate the live Top-List sub-payload (found slots only — never the hidden rest). */
function normalizeTopLive(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const info = (x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? {
          name: str(x.name),
          color: typeof x.color === "string" ? x.color : null,
          emoji: typeof x.emoji === "string" ? x.emoji : null,
        }
      : null;
  return {
    turn: Math.max(0, num(raw.turn, 0)),
    active: info(raw.active),
    found: (Array.isArray(raw.found) ? raw.found : []).slice(0, 30).map((f) => ({
      i: Math.max(0, Math.min(14, Math.round(num(f?.i, 0)))),
      name: str(f?.name).slice(0, 80),
      value: str(f?.value).slice(0, 40),
      by: info(f?.by),
    })),
  };
}

/**
 * Validate who said what and what it earned (host → TV, only after the reveal): `said` is an
 * option's index, a number or a text, `off` how far it was from the truth, `ms` how long it took.
 */
const outcomeRows = (raw) =>
  (Array.isArray(raw) ? raw : [])
    .filter((r) => r && typeof r === "object" && str(r.id))
    .slice(0, 50)
    .map((r) => ({
      id: str(r.id),
      pts: Math.round(num(r.pts, 0)),
      said: typeof r.said === "number" ? num(r.said, 0) : str(r.said).slice(0, 60),
      off: numOrNull(r.off),
      ms: numOrNull(r.ms),
    }));

/** The answer/reveal fields for the TV (only emitted once the host reveals). */
function revealData(type, q) {
  const note = NOTED_TYPES.includes(type) && str(q.note) ? { note: str(q.note) } : {};
  switch (type) {
    case "hints":
    case "jeopardy":
    case "connect":
      return { answer: str(q.answer), ...placeNames(type, q) };
    case "classic":
    case "image":
    case "video":
    case "clip":
    case "morph":
    case "fusion":
      return { answer: str(q.a) };
    case "map":
      return { answer: { ...(spotOf(q) ?? NOWHERE), name: str(q.name) } };
    case "choice":
      return { correct: num(q.correct, 0), options: strings(q.options), ...note };
    case "truefalse":
    case "higherlower":
      return { correct: num(q.correct, 0) === 1 ? 1 : 0, note: str(q.note) };
    case "number":
      return { answer: numOrNull(q.answer), unit: str(q.unit), ...note };
    case "typeit":
      return { answer: str(q.answer), ...note };
    case "spectrum":
      return { target: Math.max(0, Math.min(100, num(q.target, 50))), band: Math.max(1, num(q.band, 15)), ...note };
    case "toplist":
      // The full ranked list, exposed only once the host ends the board.
      return {
        entries: (Array.isArray(q.entries) ? q.entries : []).map((e) => ({ name: str(e?.name), value: str(e?.value) })),
      };
    case "anythingle":
      return { answer: str(q.target?.name) };
    default:
      return {};
  }
}

/** Current question for a game (jeopardy via the open tile), or null. */
export function currentQuestion(game) {
  const round = game.quiz?.rounds?.[game.ri];
  if (!round) return null;
  return round.type === "jeopardy"
    ? round.categories?.[game.tile?.ci]?.questions?.[game.tile?.qi] || null
    : round.questions?.[game.qi] || null;
}

/**
 * The current round's jeopardy board as the screens draw it (never clues or
 * answers), or null in any other round. `last` is the tile played most recently.
 * @param {object} game A valid game.
 * @returns {{cats: Array<{name: string, tiles: Array<{points: number, used: boolean}>}>, last: (string|null)}|null}
 */
export function jeopardyBoard(game) {
  const round = game.quiz?.rounds?.[game.ri];
  if (round?.type !== "jeopardy") return null;
  const used = game.used || {};
  const prefix = `${num(game.ri, 0)}-`;
  const played = Object.keys(used).filter((k) => used[k] && k.startsWith(prefix));
  return {
    cats: (Array.isArray(round.categories) ? round.categories : []).map((c, ci) => ({
      name: str(c?.name),
      tiles: (Array.isArray(c?.questions) ? c.questions : []).map((q, qi) => ({
        points: num(q?.points, 0),
        used: !!used[`${prefix}${ci}-${qi}`],
      })),
    })),
    last: played.length ? played[played.length - 1].slice(prefix.length) : null,
  };
}

/** True once every tile of a `jeopardyBoard` has been played. */
export const boardDone = (board) => !!board && board.cats.every((c) => c.tiles.every((tile) => tile.used));

/** Validate an incoming jeopardy board (untrusted). */
function normalizeBoard(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.cats)) return null;
  return {
    cats: raw.cats.slice(0, 12).map((c) => ({
      name: str(c?.name).slice(0, 80),
      tiles: (Array.isArray(c?.tiles) ? c.tiles : [])
        .slice(0, 12)
        .map((x) => ({ points: num(x?.points, 0), used: !!x?.used })),
    })),
    last: typeof raw.last === "string" && /^\d+-\d+$/.test(raw.last) ? raw.last : null,
  };
}

/** A note may be longer than that (in steps of 40 letters), but nobody keeps more room for it. */
const MOST_NOTED = 4;

/**
 * Build the heavy, static-per-question presenter payload (topic: present).
 * @param {object} game A valid game, or in the lobby what is known of it.
 * @param {{careful?: boolean, signs?: ?string[]}} [show] In a show: `careful` = hints and clues that are still
 *   face down stay out of it (then it has to be sent again with every one that is turned over), `signs` = what
 *   stands in front of the options.
 */
export function buildPresentQ(game, { careful = false, signs = null } = {}) {
  const quiz = game.quiz;
  const round = beforeStart(game.stage) ? null : quiz?.rounds?.[game.ri];
  const base = {
    v: 1,
    qKey: questionKey(game),
    stage: stageOr(game.stage, SHOWN_STAGES),
    ri: num(game.ri, 0),
    qi: num(game.qi, 0),
    total: Array.isArray(quiz?.rounds) ? quiz.rounds.length : 0,
    quizTitle: str(quiz?.title),
    roundType: round ? str(round.type) : null,
    roundTitle: round ? str(round.title) : "",
    // Pub-quiz flag so the host remote can label its primary button ("lock" vs "reveal").
    roundReveal: round?.reveal === "end" ? "end" : "each",
  };
  if (game.stage === "intro" && round) base.rules = roundRules(round);
  if (game.stage === "question" && round) {
    const q = currentQuestion(game);
    if (q) base.q = presentQ(round, q);
    if (q && careful && !game.reviewing)
      for (const cards of ["hints", "clues"])
        if (base.q[cards]) {
          // (how many there are may be seen, so the places stay)
          const open = new Set(openCards(round.type, base.q, num(game.hintsShown, 1)));
          base.q[cards] = base.q[cards].filter(hintHasContent).map((card) => (open.has(card) ? card : FACE_DOWN));
        }
    if (q && signs) base.q.signs = strings(signs);
    // (about how much there will be to read behind the answer: a picture for viewers keeps room for it)
    const noted = q && careful && NOTED_TYPES.includes(round.type) ? Math.ceil(str(q.note).trim().length / 40) : 0;
    if (noted) base.q.noted = Math.min(MOST_NOTED, noted);
  }
  if (game.stage === "board") base.board = jeopardyBoard(game);
  return base;
}

/**
 * Derive between-rounds commentary beats from the recap entities (pure; returns
 * i18n keys + vars, translated by the caller). `mid` is the single most
 * interesting mid-recap caption; `winner` is the round leader for the finale.
 * @param {Array<{id:string,name:string,from:number,to:number}>} entities
 * @returns {{mid: ({key:string, vars:object}|null), winner: ({key:string, vars:object}|null)}}
 */
export function recapStory(entities) {
  const list = Array.isArray(entities) ? entities.filter((e) => e && typeof e === "object") : [];
  if (!list.length) return { mid: null, winner: null };
  const nameOf = (e) => str(e?.name) || "Player";
  const byTo = [...list].sort((a, b) => num(b.to, 0) - num(a.to, 0));
  const byFrom = [...list].sort((a, b) => num(b.from, 0) - num(a.from, 0));

  // The ROUND winner is whoever scored the most THIS round (biggest positive
  // delta) — NOT the overall leader. Null if nobody gained points.
  const mover = list.reduce(
    (b, e) => (num(e.to, 0) - num(e.from, 0) > (b ? num(b.to, 0) - num(b.from, 0) : 0) ? e : b),
    null,
  );
  const moverDelta = mover ? num(mover.to, 0) - num(mover.from, 0) : 0;
  const winner =
    mover && moverDelta > 0 ? { key: "recapStory.winner", vars: { name: nameOf(mover), delta: moverDelta } } : null;

  // The mid-recap caption: a lead change, else a photo finish (else none).
  let mid = null;
  if (list.length >= 2 && byTo[0].id !== byFrom[0].id && num(byTo[0].to, 0) > num(byFrom[0].from, 0)) {
    mid = { key: "recapStory.overtake", vars: { name: nameOf(byTo[0]), prev: nameOf(byFrom[0]) } };
  } else if (list.length >= 2) {
    const gap = num(byTo[0].to, 0) - num(byTo[1].to, 0);
    const maxTo = Math.max(1, num(byTo[0].to, 0));
    if (gap <= Math.max(2, Math.round(maxTo * 0.04))) mid = { key: "recapStory.photoFinish", vars: {} };
  }
  return { mid, winner };
}

/**
 * Build the Anythingle live sub-payload for the TV (host → present/live). Carries
 * the active player, the shared graded guess board (names + colour/arrow codes —
 * the public Wordle-tile information), and the solver. The secret target name is
 * included ONLY once the round is revealed. Never carries trait VALUES.
 */
function buildAnyLive(game, anyQuote) {
  const round = game.quiz?.rounds?.[game.ri];
  if (round?.type !== "anythingle") return null;
  // Synthesize a starter board (turn order, no guesses) when the per-round state
  // hasn't seeded yet — the seed runs in a PlayView effect a tick after the question
  // first renders, and without this the TV/host-remote flash no "whose turn" banner.
  const a = game.anythingle || { order: anyTurnOrder(game.players), turn: 0, guesses: [], solvedBy: null };
  const players = Array.isArray(game.players) ? game.players : [];
  const info = (id) => {
    const p = players.find((x) => x.id === id);
    return p
      ? {
          name: str(p.name),
          color: typeof p.color === "string" ? p.color : null,
          emoji: typeof p.emoji === "string" ? p.emoji : null,
        }
      : null;
  };
  const order = Array.isArray(a.order) ? a.order : [];
  const q = currentQuestion(game);
  const guessCount = Array.isArray(a.guesses) ? a.guesses.length : 0;
  // The character's quote is a hint — only sent to the TV once enough wrong
  // guesses have been made (it would leak the answer if sent earlier). Prefer a
  // host-resolved quote (DB fallback for targets saved before quotes existed).
  const own = q?.target?.quote;
  const qt = anyQuote && (str(anyQuote.en) || str(anyQuote.de)) ? anyQuote : own;
  const quote =
    guessCount >= ANY_QUOTE_AFTER && qt && (str(qt.en) || str(qt.de)) ? { en: str(qt.en), de: str(qt.de) } : null;
  // Colour-scheme hint: 3 swatches, shown earlier than the quote (vaguer hint).
  const tc = Array.isArray(q?.target?.colors) ? q.target.colors.filter((c) => /^#[0-9a-f]{6}$/i.test(c)) : [];
  const colors = guessCount >= ANY_COLORS_AFTER && tc.length ? tc.slice(0, 3) : null;
  return {
    turn: num(a.turn, 0),
    active: order.length ? info(order[num(a.turn, 0) % order.length]) : null,
    guesses: (Array.isArray(a.guesses) ? a.guesses : []).slice(-40).map((g) => ({
      name: str(g.name),
      by: info(g.by),
      cells: (Array.isArray(g.cells) ? g.cells : []).map((c) => ({
        key: str(c.key),
        result: ["green", "yellow", "grey"].includes(c.result) ? c.result : "grey",
        val: str(c.val).slice(0, 60),
        ...(c.dir === "up" || c.dir === "down" ? { dir: c.dir } : {}),
      })),
    })),
    solvedBy: info(a.solvedBy),
    quote,
    colors,
    target: game.revealed && q ? { name: str(q.target?.name) } : null,
  };
}

/**
 * Top-List live payload for the TV/host-remote: whose turn it is plus the FOUND
 * slots (rank index + entry name/value + finder) — public once named. Unfound
 * entries never ride this; the full list arrives via revealData at the end.
 */
function buildTopLive(game) {
  const round = game.quiz?.rounds?.[game.ri];
  if (round?.type !== "toplist") return null;
  const tl = game.toplist || { order: anyTurnOrder(game.players), turn: 0, found: [] };
  const players = Array.isArray(game.players) ? game.players : [];
  const info = (id) => {
    const p = players.find((x) => x.id === id);
    return p
      ? {
          name: str(p.name),
          color: typeof p.color === "string" ? p.color : null,
          emoji: typeof p.emoji === "string" ? p.emoji : null,
        }
      : null;
  };
  const order = Array.isArray(tl.order) ? tl.order : [];
  const q = currentQuestion(game);
  const entries = Array.isArray(q?.entries) ? q.entries : [];
  return {
    turn: num(tl.turn, 0),
    active: order.length ? info(order[num(tl.turn, 0) % order.length]) : null,
    found: (Array.isArray(tl.found) ? tl.found : [])
      .filter((f) => entries[f.i])
      .map((f) => ({ i: num(f.i, 0), name: str(entries[f.i]?.name), value: str(entries[f.i]?.value), by: info(f.by) })),
  };
}

/**
 * Validate the countdown for the TV (host <-> TV): `left` of `secs` seconds. It is only sent when
 * something else changes, too: while it runs, the TV counts by itself. Only in a show it says besides when
 * that was (`t`, by the host's clock).
 */
function liveClock(raw) {
  const secs = Math.min(3600, num(raw?.secs, 0));
  if (!(secs > 0)) return null;
  const t = numOrNull(raw.t);
  const left = Math.max(0, Math.min(secs, num(raw.left, secs)));
  return { secs, left, run: !!raw.run, ...(t == null ? {} : { t }) };
}

/**
 * What the host's clip buttons did last (host <-> TV): the `n`th press, and which of the open hints or
 * clues it was for (`at`; null = whatever is playing). Only while somebody plays from home it says besides how
 * much of the clip is over (`pos`, seconds), and when that is (`t`, by the host's clock): see lib/clipTime.js.
 */
const liveTransport = (raw) => {
  const t = numOrNull(raw?.t);
  return {
    n: num(raw?.n, 0),
    action: ["play", "pause", "restart"].includes(raw?.action) ? raw.action : "idle",
    at: numOrNull(raw?.at),
    ...(t == null ? {} : { pos: Math.max(0, num(raw.pos, 0)), t }),
  };
};

/**
 * Build the light, frequently-changing presenter payload (topic: live).
 * @param {object} game A valid game.
 * @param {{step?:number, showStandings?:boolean, value?:number, allowNegative?:boolean, recap?:boolean, recapFrom?:object, recapVariant?:string, recapRound?:number, recapTotal?:number, transport?:object, soundOnTv?:boolean, results?:Array<object>, answered?:string[], clock?:{secs:number, left:number, run:boolean}}} [opts]
 *   `results` = the question's `answerRows`; they only travel once the answer is out. `answered` = the ids of
 *   those who have answered already (not what). `launch` = the countdown to the first round is running, or the
 *   flight there. In a show, `closing` = the table is done and the chats still have some seconds, `concluding` = after
 *   that the answer comes, because somebody has asked for it already, and `show` = what there is to say about them
 *   (lib/stream/payload.js has made it).
 */
export function buildLive(game, opts = {}) {
  const round = game.quiz?.rounds?.[game.ri];
  const early = beforeStart(game.stage); // (then nobody is to know what kind of round comes first)
  const standings = (Array.isArray(game.players) ? game.players : []).map((p) => ({
    id: str(p.id) || str(p.name) || "p",
    name: str(p.name) || "Player",
    score: num(p.score, 0),
    color: typeof p.color === "string" ? p.color : null,
    emoji: typeof p.emoji === "string" ? p.emoji : null,
    ...(early ? { members: memberNames(p.members) } : {}), // (who is in which team)
    ...(isChat(p) ? { chat: true } : {}),
  }));
  const live = {
    v: 1,
    // The TV ignores a stale `reveal` once this no longer matches the `present` question
    // (the two channels arrive in any order), so e.g. a map never re-frames the previous answer.
    qKey: questionKey(game),
    stage: stageOr(game.stage, SHOWN_STAGES),
    launch: !!opts.launch,
    revealed: !!game.revealed,
    hintsShown: Math.max(1, num(game.hintsShown, 1)),
    step: Math.max(0, num(opts.step, 0)),
    morphProgress: Math.max(0, Math.min(1, num(opts.morphProgress, 0))),
    morphRunning: !!opts.morphRunning, // mirror the auto-demorph clock so the host remote can label/toggle it
    showStandings: !!opts.showStandings,
    value: num(opts.value, 0),
    allowNegative: !!opts.allowNegative,
    showRecap: !!opts.recap,
    recapFrom: opts.recap ? scoreMap(opts.recapFrom) : null,
    recapVariant: recapVariantOr(opts.recapVariant),
    recapRound: opts.recap ? Math.max(0, Math.round(num(opts.recapRound, 0))) : 0,
    recapTotal: opts.recap ? Math.max(0, Math.round(num(opts.recapTotal, 0))) : 0,
    // Remote media transport (the TV/host followers play/pause/restart from this).
    transport: liveTransport(opts.transport),
    soundOnTv: !!opts.soundOnTv,
    volume: Math.max(0, Math.min(100, num(opts.volume, 100))),
    whoknows: opts.whoknows ? normalizeWhoknows(opts.whoknows) : null,
    anythingle: early ? null : buildAnyLive(game, opts.anyQuote),
    toplist: early ? null : buildTopLive(game),
    // Crowd Says live vote counts per option (safe — there's no secret key). The
    // TV shows the bars and, on reveal, computes the winner via crowdWinners.
    tally: Array.isArray(opts.tally) ? opts.tally.map((n) => Math.max(0, Math.round(num(n, 0)))) : null,
    // Pub-quiz end-of-round review pass (so the TV/host remote can badge it).
    review: !!opts.review,
    answered: idList(opts.answered),
    clock: liveClock(opts.clock),
    standings,
    ...(opts.closing ? { closing: true } : {}),
    ...(opts.concluding ? { concluding: true } : {}),
    ...(opts.show ? { show: opts.show } : {}),
  };
  if (game.revealed && game.stage === "question" && round) {
    const q = currentQuestion(game);
    if (q) live.reveal = { ...revealData(round.type, q), results: outcomeRows(opts.results) };
    // On a revealed map round, also send everyone's pins (coords are safe now)
    // so the TV can show where each player guessed + draw the lines.
    if (round.type === "map" && live.reveal) {
      const guesses = game.guesses && typeof game.guesses === "object" ? game.guesses : {};
      live.reveal.guesses = (Array.isArray(game.players) ? game.players : [])
        .map((p) => {
          const g = guesses[p?.id];
          return g && typeof g.lat === "number" && typeof g.lng === "number"
            ? { lat: g.lat, lng: g.lng, color: typeof p.color === "string" ? p.color : null, label: str(p.name) }
            : null;
        })
        .filter(Boolean);
    }
    // Revealed spectrum: send each entity's 0–100 slider mark (safe now) so the TV
    // can scatter the guesses along the bar next to the target. Supplied by opts.
    if (round.type === "spectrum" && live.reveal && Array.isArray(opts.spectrumGuesses)) {
      live.reveal.marks = opts.spectrumGuesses
        .filter((m) => m && typeof m === "object" && Number.isFinite(+m.value))
        .map((m) => ({
          value: Math.max(0, Math.min(100, num(m.value, 50))),
          color: typeof m.color === "string" ? m.color : null,
          ...(typeof m.emoji === "string" ? { emoji: m.emoji } : {}),
          label: str(m.label),
        }))
        .slice(0, 64);
    }
  }
  return live;
}

/** Validate an incoming present payload from the broker (untrusted). */
export function normalizePresent(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {
    qKey: str(raw.qKey) || `${num(raw.ri, 0)}-${num(raw.qi, 0)}`,
    stage: stageOr(raw.stage, SHOWN_STAGES),
    ri: num(raw.ri, 0),
    qi: num(raw.qi, 0),
    total: num(raw.total, 0),
    quizTitle: str(raw.quizTitle),
    roundType: ROUND_TYPES.includes(raw.roundType) ? raw.roundType : null,
    roundTitle: str(raw.roundTitle),
    roundReveal: raw.roundReveal === "end" ? "end" : "each",
    rules: (Array.isArray(raw.rules) ? raw.rules : [])
      .filter((r) => RULE_KEYS.includes(r?.key))
      .slice(0, RULE_KEYS.length)
      .map((r) => ({ key: r.key, n: num(r.n, 0) })),
    board: normalizeBoard(raw.board),
  };
  if (raw.q && typeof raw.q === "object" && !Array.isArray(raw.q)) {
    const q = raw.q;
    const o = { audioOnly: !!q.audioOnly, reverse: !!q.reverse };
    for (const k of ["q", "clue", "url", "urlA", "urlB", "unit", "street", "left", "right"])
      if (typeof q[k] === "string") o[k] = q[k];
    if (typeof q.letters === "string") o.letters = q.letters.slice(0, MOST_LETTERS);
    if (q.noted > 0) o.noted = Math.min(MOST_NOTED, Math.ceil(num(q.noted, 0)));
    if (CROWD_MODES.includes(q.mode)) o.mode = q.mode;
    if (typeof q.effect === "string") o.effect = MORPH_EFFECTS.includes(q.effect) ? q.effect : "blur";
    if (typeof q.tileLayer === "string") o.tileLayer = q.tileLayer === "satellite" ? "satellite" : "map";
    if (q.steps != null) o.steps = num(q.steps, 4);
    if (q.points != null) o.points = num(q.points, 10);
    if (q.count != null) o.count = Math.max(0, Math.min(15, Math.round(num(q.count, 0)))); // top-list slot count
    if (q.start != null) o.start = numOrNull(q.start);
    if (q.end != null) o.end = numOrNull(q.end);
    if (Array.isArray(q.options)) o.options = strings(q.options).slice(0, 8);
    if (Array.isArray(q.signs)) o.signs = strings(q.signs).slice(0, 8);
    if (Array.isArray(q.values)) o.values = q.values.slice(0, 9).map((v) => num(v, 0)); // per step of a clip ladder
    if (Array.isArray(q.hints)) o.hints = q.hints.map(normalizeHint);
    if (Array.isArray(q.clues)) o.clues = q.clues.map(normalizeHint);
    if (q.media != null) o.media = normalizeClueMedia(q.media); // jeopardy clue-media attachment
    out.q = o;
  }
  return out;
}

/** Validate an incoming live payload from the broker (untrusted). */
export function normalizeLive(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  let reveal = null;
  if (raw.reveal && typeof raw.reveal === "object" && !Array.isArray(raw.reveal)) {
    const r = raw.reveal;
    reveal = { results: outcomeRows(r.results) };
    if (typeof r.answer === "string" || typeof r.answer === "number") reveal.answer = r.answer;
    else if (r.answer && typeof r.answer === "object" && !Array.isArray(r.answer))
      reveal.answer = { ...(spotOf(r.answer) ?? NOWHERE), name: str(r.answer.name) };
    if (r.correct != null) reveal.correct = num(r.correct, 0);
    if (Array.isArray(r.options)) reveal.options = strings(r.options).slice(0, 8);
    if (typeof r.unit === "string") reveal.unit = r.unit;
    if (typeof r.note === "string") reveal.note = r.note; // something to know about the answer
    if (Array.isArray(r.places)) reveal.places = strings(r.places).slice(0, 50); // what the maps have shown
    if (r.target != null) reveal.target = Math.max(0, Math.min(100, num(r.target, 50))); // spectrum hidden position
    if (r.band != null) reveal.band = Math.max(1, num(r.band, 15)); // spectrum bullseye half-width
    if (Array.isArray(r.guesses))
      reveal.guesses = r.guesses
        .filter(spotOf)
        .map((g) => ({ ...spotOf(g), color: typeof g.color === "string" ? g.color : null, label: str(g.label) }))
        .slice(0, 64); // the map round's revealed guess pins
    if (Array.isArray(r.marks))
      reveal.marks = r.marks
        .filter((m) => m && typeof m === "object" && m.value != null)
        .map((m) => ({
          value: Math.max(0, Math.min(100, num(m.value, 50))),
          color: typeof m.color === "string" ? m.color : null,
          ...(typeof m.emoji === "string" ? { emoji: m.emoji } : {}),
          label: str(m.label),
        }))
        .slice(0, 64); // the spectrum round's revealed guess marks
    if (Array.isArray(r.entries))
      reveal.entries = r.entries
        .filter((e) => e && typeof e === "object")
        .map((e) => ({ name: str(e.name).slice(0, 80), value: str(e.value).slice(0, 40) }))
        .slice(0, 15); // the top-list round's full ranked list
  }
  return {
    qKey: str(raw.qKey),
    stage: stageOr(raw.stage, SHOWN_STAGES),
    launch: !!raw.launch,
    revealed: !!raw.revealed,
    hintsShown: Math.max(1, num(raw.hintsShown, 1)),
    step: Math.max(0, num(raw.step, 0)),
    morphProgress: Math.max(0, Math.min(1, num(raw.morphProgress, 0))),
    morphRunning: !!raw.morphRunning,
    showStandings: !!raw.showStandings,
    value: num(raw.value, 0),
    allowNegative: !!raw.allowNegative,
    showRecap: !!raw.showRecap,
    recapFrom: raw.showRecap ? scoreMap(raw.recapFrom) : null,
    recapVariant: recapVariantOr(raw.recapVariant),
    recapRound: raw.showRecap ? Math.max(0, Math.round(num(raw.recapRound, 0))) : 0,
    recapTotal: raw.showRecap ? Math.max(0, Math.round(num(raw.recapTotal, 0))) : 0,
    transport: liveTransport(raw.transport),
    soundOnTv: !!raw.soundOnTv,
    volume: Math.max(0, Math.min(100, num(raw.volume, 100))),
    whoknows: raw.whoknows ? normalizeWhoknows(raw.whoknows) : null,
    anythingle: normalizeAnyLive(raw.anythingle),
    toplist: normalizeTopLive(raw.toplist),
    tally: Array.isArray(raw.tally) ? raw.tally.slice(0, 8).map((n) => Math.max(0, Math.round(num(n, 0)))) : null,
    review: !!raw.review,
    answered: idList(raw.answered),
    clock: liveClock(raw.clock),
    closing: !!raw.closing,
    concluding: !!raw.concluding,
    standings: (Array.isArray(raw.standings) ? raw.standings : []).slice(0, 50).map((p) => ({
      id: str(p?.id) || str(p?.name) || "p",
      name: str(p?.name) || "Player",
      score: num(p?.score, 0),
      color: typeof p?.color === "string" ? p.color : null,
      emoji: typeof p?.emoji === "string" ? p.emoji : null,
      ...(Array.isArray(p?.members) ? { members: memberNames(p.members) } : {}),
      ...(p?.chat === true ? { chat: true } : {}),
    })),
    reveal,
  };
}

/**
 * Build the HOST-ONLY aux payload (topic: host). Carries reveal aids the host
 * remote needs but the TV must never see — currently the full Who-Knows-More
 * answer list, so the host can tap each correct answer from their phone. The TV
 * presenter never subscribes to this topic, so present/live stay leak-free.
 * @param {object} game A valid game.
 * @returns {{v:number, whoknows:({answers:string[], ordered:boolean}|null)}}
 */
export function buildHostAux(game) {
  const round = game.quiz?.rounds?.[game.ri];
  const out = { v: 1, whoknows: null, anythingle: null, toplist: null };
  if (game.stage === "question" && round?.type === "whoknows") {
    const q = currentQuestion(game);
    if (q)
      out.whoknows = {
        answers: strings(q.answers).slice(0, 200),
        ordered: !!q.ordered,
      };
  }
  // Anythingle: the secret target + the traited pool ride the host-only topic so
  // the host remote can resolve/grade guesses; the TV never subscribes to it.
  if (game.stage === "question" && round?.type === "anythingle") {
    const q = currentQuestion(game);
    if (q)
      out.anythingle = {
        target: normalizeAnyChar(q.target),
        pool: (Array.isArray(q.pool) ? q.pool : []).map(normalizeAnyChar).filter(Boolean),
      };
  }
  // Top-List: the FULL hidden board rides the host-only topic so the host remote
  // can tap the entry a player just named; the TV never subscribes to it.
  if (game.stage === "question" && round?.type === "toplist") {
    const q = currentQuestion(game);
    if (q)
      out.toplist = {
        entries: (Array.isArray(q.entries) ? q.entries : [])
          .slice(0, 15)
          .map((e) => ({ name: str(e?.name), value: str(e?.value) })),
      };
  }
  return out;
}

/**
 * Validate the live standings pushed to PHONES on the state topic (untrusted).
 * Each entry carries its entity's deviceIds so a phone can find itself in the
 * list and show its own score + rank.
 * @param {*} raw
 * @returns {Array<{id:string,name:string,score:number,color:string|null,emoji:string|null,deviceIds:string[]}>}
 */
export function normalizePhoneScores(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 50).map((p) => ({
    id: str(p?.id) || str(p?.name) || "p",
    name: str(p?.name) || "Player",
    score: num(p?.score, 0),
    color: typeof p?.color === "string" ? p.color : null,
    emoji: typeof p?.emoji === "string" ? p.emoji : null,
    deviceIds: Array.isArray(p?.deviceIds)
      ? p.deviceIds
          .map((d) => str(d))
          .filter(Boolean)
          .slice(0, 20)
      : [],
  }));
}

/** Validate an incoming host-aux payload from the broker (untrusted). */
export function normalizeHostAux(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const wk = raw.whoknows;
  const an = raw.anythingle;
  return {
    whoknows:
      wk && typeof wk === "object" && !Array.isArray(wk)
        ? {
            answers: (Array.isArray(wk.answers) ? wk.answers : [])
              .map((a) => (typeof a === "number" ? String(a) : str(a)))
              .slice(0, 200),
            ordered: !!wk.ordered,
          }
        : null,
    anythingle:
      an && typeof an === "object" && !Array.isArray(an)
        ? {
            target: normalizeAnyChar(an.target),
            pool: (Array.isArray(an.pool) ? an.pool : []).map(normalizeAnyChar).filter(Boolean),
          }
        : null,
    toplist:
      raw.toplist && typeof raw.toplist === "object" && !Array.isArray(raw.toplist)
        ? {
            entries: (Array.isArray(raw.toplist.entries) ? raw.toplist.entries : [])
              .filter((e) => e && typeof e === "object")
              .map((e) => ({ name: str(e.name).slice(0, 80), value: str(e.value).slice(0, 40) }))
              .slice(0, 15),
          }
        : null,
  };
}

/* ---- export / import (.quiz.json) ---- */

/**
 * Download a quiz as a .quiz.json file (browser only).
 * @param {object} quiz A valid quiz.
 */
export function exportQuiz(quiz) {
  const payload = JSON.stringify({ app: "quiz-night", v: SCHEMA_VERSION, quiz }, null, 2);
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${
    (quiz.title || "quiz")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "quiz"
  }.quiz.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
