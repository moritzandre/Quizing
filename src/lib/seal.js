/* ====================================================================
   THE LOCKS OF A CLOSED ROOM
   --------------------------------------------------------------------
   The brokers are public: whoever knows the name of a room can listen to
   it and talk in it. That will do among friends. A show has an audience,
   so its room is closed, and all of this has to hold: a stranger
   understands nothing, is believed by nobody and can't keep the host's
   page busy; a guest can't pose as the host or as another guest; whoever
   is thrown out is blind at once; and a recording is worth nothing.

   THE LINKS. The host has a pair of keys, which follows from a seed that
   its browser keeps. The public one is in every link, so everybody knows
   whom to believe. Beside it there is a ticket: one for the pictures in
   OBS, one for guests, one for helpers. It lets a picture in. The others
   can only knock with it.

   WHO IS WHO. Every device has a pair of keys as well, and its id follows
   from them. What it says is closed with a key that only it and the host
   can work out: so the id isn't a claim, but a fact. Whose device it is,
   the host has to ask: for that, there are two words that only stand on
   its page and on theirs.

   WHAT THE HOST SAYS is signed, and closed with a key that only those have
   who may read it: `show` (everybody who is in), `helpers`, or `names`
   (the host's own pictures). They get them at the DOOR, which is a channel
   with a small box for each of them. Letting somebody in = one box more.
   Throwing somebody out = new keys, and none for them. The door and the
   heartbeat open with any link: there is nothing in them to be hidden.

   FORGERIES. Whoever has a link can send envelopes in which only the
   signature is false, and it takes two milliseconds to find that out. So
   there is a STAMP on each envelope for everybody whom the host knows. It
   is looked at in no time, and nobody can make it but the host and they
   themselves. What has ours on it is always checked, and of all the rest a
   few a second. So forgeries can't keep us busy, or hide what is genuine.
   (A picture, or whoever has never knocked, only has the stamp of their
   link. Somebody with the same one can keep them waiting, until the host
   makes a new one.)

   LENGTHS. The brokers show everybody how long an envelope is, and it isn't
   hard to guess what makes it longer: the right answer, for example. So
   what could give one away is filled up with spaces.

   RECORDINGS. Whoever enters asks with a random number, and believes the
   host whose heartbeat repeats it, because that one is there right now.
   After that, nothing counts that is older than what they know. And
   whatever a guest says names the last heartbeat they have heard (they
   have no clock in common): the host takes it for a minute, and only once.

   The envelopes, in bytes:
     down   version 1, id of the key 4, nonce 24, box(how many stamps 1, the
            stamps 4 each, signature 64, visit 8, how many numbers 1, the
            numbers 8 each, text)
     up     version 1, nonce 24, box(0, number 8, text)     = a question
            version 1, nonce 24, box(1, device 32, proof of the ticket 16,
            heartbeat 8, box(text))                         = a message
   Nothing here makes anybody wait, because the conversation that it is for
   doesn't either (roomHost.js, roomGuest.js). Framework-free.
   ==================================================================== */

import { ed25519, x25519 } from "@noble/curves/ed25519.js";
import { allowance } from "./allowance.js";
import { toBytes, toText } from "./bytes.js";
import {
  NONCE,
  box,
  bytesToNumber,
  concatBytes,
  decode,
  derive,
  digest,
  encode,
  equalBytes,
  nameFor,
  numberToBytes,
  proof,
  randomBytes,
  unbox,
} from "./cipher.js";

const VERSION = 1;
/** The two things that somebody can send to the host. */
const QUESTION = 0;
const MESSAGE = 1;

/** What a ticket is for: those that the host gives away, … */
const TICKETS = ["picture", "guest", "helper"];
/** … and the picture on a guest's own stream. Guests make its link themselves. (See `marked` for the order.) */
const KINDS = [...TICKETS, "stage"];
/** Whom a channel is for. (`common` = everybody with a link. Nothing is ever said on one that isn't in this list.) */
const FOR = {
  beat: "common",
  door: "common",
  state: "show",
  present: "show",
  live: "show",
  host: "helpers",
  names: "names",
};

/** Nobody has more to say to the host than this (bytes). */
const LONGEST = 4096;
/** It is filled up to a multiple of this (bytes), … */
const STEP = 256;
/** … and what the helpers are told to one of this, but it never gets any shorter again. */
const BIG_STEP = 2048;
/** So old (ms) may the heartbeat be that is named in a message. */
const FRESH = 60_000;
/** So long (ms) the heartbeats repeat the number of somebody who has asked, … */
const REPEAT = 10_000;
/** … and at most so many of them, the latest ones. */
const MOST_NUMBERS = 250;
/** So long (ms) somebody waits for the heartbeat that repeats theirs. */
const PATIENCE = 30_000;
/** So long (ms) the host remembers those who aren't in: since they have said something, or were turned away … */
const MEMORY = 60_000;
/** … and at most so many of them, the latest ones. */
const STRANGERS = 200;
/** So many messages it knows again. (No more than that are let in while they are fresh.) */
const MOST_TAKEN = 20_000;
/** A stamp is so long (bytes) that nobody hits on the right one in an evening. */
const STAMP = 4;
/** So many of them fit on an envelope. */
const MOST_STAMPS = 255;
/** So many signatures (a second, and at once) we check if everybody with our link could have made the stamp, … */
const MAYBE = [30, 60];
/** … and if there is none for us. */
const HARDLY = [5, 10];

/** Words for the ear, the same ones in English and in German. */
const WORDS = (
  "KIWI MANGO PAPAYA AVOCADO PIZZA SUSHI CURRY BURGER POPCORN MARZIPAN PANDA KOALA GORILLA TIGER PUMA JAGUAR " +
  "LEOPARD ZEBRA OTTER HAMSTER FLAMINGO GECKO PIRANHA MAMBA PIANO BANJO UKULELE TANGO SAMBA POLKA DISCO JAZZ " +
  "RADIO LASER RADAR MOTOR TURBO TUNNEL HOTEL SAFARI TORNADO SAUNA TAXI SCOOTER NINJA SAMURAI ZOMBIE YETI " +
  "PONCHO KIMONO SOMBRERO PARKA METEOR SATURN JUPITER PLUTO HELIUM NEON BRONZE TITAN KARATE TENNIS BINGO DOMINO"
).split(" ");

/* ---- what both sides work out in the same way ---- */

const byte = (n) => Uint8Array.of(n);
const NEW_LINE = encode("\n");

const roomOf = (host) => `s${nameFor(host, 20)}`;
const idOf = (device) => nameFor(device, 16);
/** What an envelope is about. (So nothing that was said on one channel, or in one room, can be moved to another.) */
const topicOf = (room, channel) => encode(`qn1 ${room}/${channel}`);

/** A key for what the host says. Its id is written on the envelope, so nobody has to try all of theirs. */
const keyOf = (secret) => ({ id: derive(secret, "id", 4), secret });
/** The one for the heartbeat and the door … */
const commonKey = (host) => keyOf(derive(host, "common"));
/** … and the one for everything that is sent to the host, so that strangers don't cost it anything. */
const mouthKey = (host) => derive(host, "up");

/** What is written on the box for those who come with a ticket, what opens it, and what their stamps are made with. */
const tagOf = (ticket) => toText(derive(ticket, "tag", 12));
const boxKeyOf = (ticket) => derive(ticket, "door");
const stampKeyOf = (ticket) => derive(ticket, "stamp");
const proofOf = (ticket, kind, device) => proof(ticket, concatBytes(encode(kind), device));

/**
 * What nobody knows but the host and one device: the keys for what it says and for what it is told at the door, and the
 * one that its stamps are made with.
 */
function bond(secret, host, device) {
  const [talk, door, stamp] = ["up", "door", "stamp"].map((use) => derive(secret, use, 32, concatBytes(host, device)));
  return { talk, door, stamp };
}

/** All that is said in an envelope, in short: this is what the host signs. */
const gistOf = (about, said) => digest(concatBytes(about, NEW_LINE, said));
/** (It goes for the signature, too: or else somebody could put a false one under a genuine stamp.) */
const stampOf = (key, signature, gist) => proof(key, concatBytes(signature, gist)).subarray(0, STAMP);
/** Whether one of these stamps is this one. */
function isAmong(stamps, stamp) {
  for (let i = 0; i < stamps.length; i += STAMP) if (equalBytes(stamps.subarray(i, i + STAMP), stamp)) return true;
  return false;
}

/** A text, filled up with spaces to a multiple of `step` (they mean nothing in JSON), and back. */
function filled(text, step, least = 0) {
  const bytes = encode(text);
  const all = new Uint8Array(Math.max(least, Math.ceil(bytes.length / step) * step)).fill(32);
  all.set(bytes);
  return all;
}
const textIn = (bytes) => decode(bytes).trimEnd();

/**
 * A ticket that says what it is for, since there is no room for that beside it. The last letter of a link consists of
 * these six bits. It is always one from A to f: some messengers lose a "-" or a "_" at the end of an address.
 */
function marked(kind, ticket) {
  ticket[15] = (ticket[15] & 0b11011100) | KINDS.indexOf(kind);
  return ticket;
}
const kindOf = (ticket) => KINDS[ticket[15] & 0b11];
const linkOf = (host, ticket) => toText(concatBytes(host, ticket));

/** Whether this looks like the end of one of our links. */
export const sealed = (argument) => typeof argument === "string" && /^[\w-]{63}[A-Za-f]$/.test(argument);

/** Everything that the host says begins with its number. Only its last word has none (0). */
const numberIn = (text) => Number(/^\{"_?n":(\d{1,16})/.exec(text)?.[1] ?? 0);

/** An allowance for each kind of ticket: whoever has one can't keep out those who have another. */
const allowances = (perSecond, atOnce) =>
  Object.fromEntries(TICKETS.map((kind) => [kind, allowance(perSecond, atOnce)]));

/** Notes something as the latest entry of a map that only keeps so many. */
function note(map, key, value, most) {
  map.delete(key);
  map.set(key, value);
  if (map.size > most) map.delete(map.keys().next().value);
}

/* ---- the host's side ---- */

/**
 * The host's lock, for `openRoom`. (`seal`, `open`, `will`, `watch` and `tick` are the room's business.)
 * @param {object} kept What the host's browser remembers from one visit to the next.
 * @param {Uint8Array} kept.seed 32 random bytes: the room and all of its links follow from them.
 * @param {{picture: number, guest: number, helper: number}} kept.counts How often each link was replaced by a new one.
 * @param {{key: string, role: "guest"|"helper", name: string, row?: ?string, stage?: ?string}[]} [kept.seats] Who is in.
 *   `key` is what the room has said about them (`from.key`), `stage` that of their own picture, `row` see `admit`.
 */
export function createHostLock({ seed, counts, seats = [] }) {
  const sign = derive(seed, "sign");
  const host = ed25519.getPublicKey(sign);
  const agree = ed25519.utils.toMontgomerySecret(sign);
  const room = roomOf(host);
  const visit = randomBytes(8); // (another one after a reload: everybody has to make sure again that it is us)
  const mouth = mouthKey(host);
  const up = topicOf(room, "up");

  const count = { ...counts };
  const newTicket = (kind) => marked(kind, derive(seed, `${kind} ${count[kind]}`, 16));
  const tickets = Object.fromEntries(TICKETS.map((kind) => [kind, newTicket(kind)]));
  const newLinks = () => Object.fromEntries(TICKETS.map((kind) => [kind, linkOf(host, tickets[kind])]));
  let links = newLinks();

  const newKey = () => keyOf(randomBytes(32));
  let keys = { common: commonKey(host), show: newKey(), helpers: newKey(), names: newKey() };
  let sealedLast = {}; // channel -> { text, bytes }: the same words go over every broker in the same envelope
  let longest = 0; // of all that the helpers were told
  const beats = { first: Infinity, latest: 0 }; // their numbers
  const numbers = new Map(); // what somebody has asked with -> when

  const inside = new Map(); // id -> device: who is in, …
  const outside = new Map(); // … and who isn't, but has said something lately
  const newcomers = allowances(5, 10); // (getting to know a device takes a millisecond)
  const crowd = allowances(20, 40); // what those who aren't in may say, all of them together
  const taken = new Map(); // the nonces of what we have let in: a recording mustn't use up somebody's allowance

  /** A device, and what only it and we know. null = that is no key. */
  const meet = (kind, key, more) => {
    try {
      const device = toBytes(key);
      const ties = bond(x25519.getSharedSecret(agree, device), host, device);
      return { kind, key, id: idOf(device), ...ties, mayTalk: allowance(20, 40), role: null, refusedAt: 0, ...more };
    } catch {
      return null;
    }
  };
  for (const { key, role, name, row, stage } of seats) {
    const device = meet(role, key, { role, name, row, stage });
    if (device) inside.set(device.id, device);
  }
  const find = (id) => inside.get(id) ?? outside.get(id);

  /** Whose name is on it: somebody who is in, or somebody else with a ticket. (Anybody with a link could write it.) */
  const whoIs = (device, claim) => {
    const id = idOf(device);
    if (inside.has(id)) return inside.get(id);
    const kind = TICKETS.find((one) => equalBytes(proofOf(tickets[one], one, device), claim));
    if (!kind) return null;
    // (whoever means it will say it again)
    return outside.get(id) ?? (newcomers[kind]() ? meet(kind, toText(device)) : null);
  };

  /** What stands at the door: who gets which keys. */
  const door = () => {
    const nonce = randomBytes(NONCE); // (one is enough for all of them: each box has another key)
    const boxes = {};
    const put = (tag, key, said) => {
      boxes[tag] = toText(box(key, nonce, topicOf(room, "door"), encode(JSON.stringify(said))));
    };
    const withKeys = (said, ...names) => ({
      ...said,
      keys: Object.fromEntries(names.map((name) => [name, toText(keys[name].secret)])),
    });
    const putFor = (ticket, said) => put(tagOf(ticket), boxKeyOf(ticket), said);

    putFor(tickets.picture, withKeys({ in: true, role: "picture", name: "" }, "show", "names"));
    for (const { id, door: key, role, name, row, word, stage } of inside.values()) {
      const said = { in: true, role, name, row: row ?? id };
      put(id, key, withKeys({ ...said, word }, "show", ...(role === "helper" ? ["helpers"] : [])));
      if (stage) putFor(toBytes(stage), withKeys({ ...said, role: "stage" }, "show"));
    }
    for (const { id, door: key, word, refusedAt } of outside.values())
      if (refusedAt || word) put(id, key, refusedAt ? { in: false } : { word });
    return { nonce: toText(nonce), boxes, tickets: [tagOf(tickets.guest), tagOf(tickets.helper)] };
  };
  let tell = null;
  let telling = false;
  /** Several changes at once are told as one. */
  const changed = () => {
    sealedLast = {}; // (there may be new keys, and there is somebody new to put a stamp on it for)
    if (telling) return;
    telling = true;
    queueMicrotask(() => {
      telling = false;
      tell?.(door());
    });
  };

  /** What the stamps are made with, for everybody whom we know. Those who are in come first. */
  const stampKeys = () => {
    const seats = [...inside.values()];
    const pictures = seats.filter(({ stage }) => stage).map(({ stage }) => toBytes(stage));
    const theirs = [...pictures, ...Object.values(tickets)].map(stampKeyOf);
    return [
      ...seats.map(({ stamp }) => stamp),
      ...theirs,
      ...[...outside.values()].reverse().map(({ stamp }) => stamp),
    ];
  };

  const seal = (channel, text) => {
    const isForHelpers = FOR[channel] === "helpers";
    // (Without a helper, there is nobody who has to know the answers.)
    if (isForHelpers && ![...inside.values()].some(({ role }) => role === "helper")) return null;
    const before = sealedLast[channel];
    if (before?.text === text) return before.bytes;
    const n = channel === "beat" ? numberIn(text) : 0;
    let repeated = [];
    if (n) {
      beats.first = Math.min(beats.first, n);
      beats.latest = Math.max(beats.latest, n);
      for (const [number, at] of numbers) if (Date.now() - at > REPEAT) numbers.delete(number);
      repeated = [...numbers.keys()].map(toBytes);
    }
    const body = isForHelpers ? filled(text, BIG_STEP, longest) : encode(text);
    if (isForHelpers) longest = body.length;
    const about = topicOf(room, channel);
    const said = concatBytes(visit, byte(repeated.length), ...repeated, body);
    const gist = gistOf(about, said);
    const signature = ed25519.sign(gist, sign);
    const stamps = stampKeys()
      .slice(0, MOST_STAMPS)
      .map((one) => stampOf(one, signature, gist));
    const key = keys[FOR[channel]];
    const nonce = randomBytes(NONCE);
    const closed = box(key.secret, nonce, about, concatBytes(byte(stamps.length), ...stamps, signature, said));
    const bytes = concatBytes(byte(VERSION), key.id, nonce, closed);
    sealedLast[channel] = { text, bytes };
    return bytes;
  };

  return {
    room,
    /** The ends of the addresses, by kind of guest. (Another object as soon as one of them is new.) */
    get links() {
      return links;
    },

    /**
     * Let somebody in who has knocked. (Nobody becomes a helper with a guest's link: helpers see the answers.)
     * @param {string} id
     * @param {{role: "guest"|"helper", name: string, row?: string}} as `row` = their place at the table, if it isn't a
     *   new one: they and their picture are told.
     */
    admit(id, { role, name, row }) {
      const device = find(id);
      if (device?.kind !== role) return;
      outside.delete(id);
      inside.set(id, { ...device, role, name, row, refusedAt: 0 });
      changed();
    },
    /**
     * Turn somebody away, or throw them out. Then they are blind from now on, and so is the picture on their stream.
     * @param {string} id
     * @param {{goodbye?: boolean}} [how] `goodbye` = they have left by themselves: nobody has said No to them, and they
     *   may knock again at once.
     */
    dismiss(id, { goodbye = false } = {}) {
      const device = find(id);
      if (!device) return;
      if (inside.delete(id)) keys = { ...keys, show: newKey(), helpers: newKey() };
      const now = Date.now();
      const refusedAt = goodbye ? 0 : now;
      note(outside, id, { ...device, role: null, stage: undefined, heardAt: now, refusedAt }, STRANGERS);
      changed();
    },
    /** A new link of this kind. Whoever is in stays in, but nobody else gets as far as the door with the old one. */
    renew(kind) {
      count[kind] += 1;
      tickets[kind] = newTicket(kind);
      links = newLinks();
      if (kind === "picture") keys = { ...keys, show: newKey(), names: newKey() };
      changed();
    },
    /** A guest shows a picture on their own stream. `key` is the ticket in its link, as their page has told us. */
    stage(id, key) {
      const seat = inside.get(id);
      if (!seat || seat.stage === key) return;
      if (!/^[\w-]{22}$/.test(key) || kindOf(toBytes(key)) !== "stage") return;
      seat.stage = key;
      changed();
    },
    /**
     * Two words that somebody sees on their own page as well, so that both can be sure that they mean the same person.
     * We make them up, and they are told at the door as soon as they stand on our page. (If they followed from
     * something that others know, somebody could look for a key that goes by the same words as Kim's.)
     * @returns {?string} null = we don't know anybody by this id.
     */
    word(id) {
      const device = find(id);
      if (device && !device.word) {
        const [a, b] = derive(seed, "word", 2, toBytes(device.key));
        device.word = `${WORDS[a % WORDS.length]} ${10 + (b % 90)}`;
        changed();
      }
      return device?.word ?? null;
    },

    /** Tells what stands at the door: now, and whenever that has changed. */
    watch(listener) {
      tell = listener;
      tell(door());
    },
    /** Every now and then. */
    tick() {
      const since = Date.now() - MEMORY;
      for (const [id, one] of outside) {
        const isGone = one.heardAt < since && outside.delete(id);
        const isForgiven = one.refusedAt && one.refusedAt < since;
        if (isForgiven) one.refusedAt = 0;
        if (isForgiven || (isGone && one.word)) changed(); // (there is something else at the door for them now)
      }
    },

    seal,
    /** What a broker says for us when we are suddenly gone. (Another one for each call: everybody listens to it once.) */
    will: () => seal("beat", JSON.stringify({ cut: toText(randomBytes(9)) })),

    /**
     * Open what somebody has sent. The more expensive a check is, the later it comes, so nobody can keep us busy.
     * @param {Uint8Array} bytes
     * @returns {?{text: string, from: ?{id: string, kind: string, known: ?string, key: string}}} null = it is no good.
     *   `from` = who it is, for certain: with what kind of link they came, and as what they are in (`known`; null = they
     *   aren't). `key` belongs into `seats`. Without a `from` it is a question, which anybody with a link may ask.
     */
    open(bytes) {
      if (bytes.length > LONGEST || bytes[0] !== VERSION) return null;
      const nonce = bytes.subarray(1, 1 + NONCE);
      const mark = toText(nonce);
      if (taken.has(mark)) return null;
      const letter = unbox(mouth, nonce, up, bytes.subarray(1 + NONCE)); // (strangers get no further than this)
      if (letter?.[0] === QUESTION && letter.length > 9) {
        const number = toText(letter.subarray(1, 9));
        if (numbers.has(number)) return null;
        note(numbers, number, Date.now(), MOST_NUMBERS);
        return { text: decode(letter.subarray(9)), from: null };
      }
      if (letter?.[0] !== MESSAGE || letter.length < 57) return null;
      const beat = bytesToNumber(letter.subarray(49, 57));
      if (!(beat >= beats.first && beat <= beats.latest && beat > beats.latest - FRESH)) return null;
      const who = whoIs(letter.slice(1, 33), letter.subarray(33, 49));
      const text = who && unbox(who.talk, nonce, concatBytes(up, visit, letter.subarray(0, 57)), letter.subarray(57));
      if (!text) return null;
      const { id, kind, role: known, key } = who;
      if (!known) note(outside, id, Object.assign(who, { heardAt: Date.now() }), STRANGERS); // (now it is certain)
      if (!who.mayTalk() || !(known || crowd[kind]())) return null;
      note(taken, mark, true, MOST_TAKEN);
      return { text: textIn(text), from: { id, kind, known, key } };
    },
  };
}

/* ---- everybody else's side ---- */

/**
 * The lock of a guest, a helper or a picture, for `enterRoom`. (What isn't explained is the room's business.)
 * @param {string} argument The end of the address.
 * @param {{secret?: ?Uint8Array}} [kept] 32 random bytes that this browser keeps, so that the host knows it again.
 *   (In another room, or as another kind, it goes by another id.) Without them it is somebody new each time.
 * @returns null = this is none of our links.
 */
export function createGuestLock(argument, { secret = null } = {}) {
  if (!sealed(argument)) return null;
  const link = toBytes(argument);
  const host = link.slice(0, 32);
  const ticket = link.slice(32);
  const kind = kindOf(ticket);
  const room = roomOf(host);
  const mine = derive(secret ?? randomBytes(32), `device ${kind} ${room}`);
  const device = x25519.getPublicKey(mine);
  const id = idOf(device);
  let ties;
  try {
    ties = bond(x25519.getSharedSecret(mine, ed25519.utils.toMontgomery(host)), host, device);
  } catch {
    return null; // (that is nobody's key)
  }
  // Whoever has to knock has a box of their own at the door. Pictures have one for all that come with their link.
  const knocks = kind === "guest" || kind === "helper";
  const ours = knocks ? { tag: id, key: ties.door } : { tag: tagOf(ticket), key: boxKeyOf(ticket) };
  const shared = stampKeyOf(ticket);
  const common = commonKey(host);
  const mouth = mouthKey(host);
  const up = topicOf(room, "up");
  const claim = proofOf(ticket, kind, device);

  let visit = null; // the host's visit that we believe in, because it has answered us, …
  let lastVisit = null; // … and the last one that we did
  let least = {}; // channel -> whatever has a lower number is an old story
  let heard = 0; // the number of the last heartbeat
  let may = knocks ? [] : ["show", "names"]; // whose keys we have (a picture's are at the door for sure)
  let word = null; // what the host sees beside our name
  let isOld = false; // there is a new link instead of ours
  let doubtful = false; // somebody speaks who may be the host, but hasn't answered us yet
  let secrets = new Map(); // id of a key -> key: those that we have got at the door
  const asked = new Map(); // our numbers -> when we have asked with them
  const kept = new Map(); // channel -> the last envelope that we couldn't open yet, or didn't believe
  const cuts = new Set(); // the last words that we have heard
  const [maybe, hardly] = [allowance(...MAYBE), allowance(...HARDLY)]; // how many signatures we still check

  /** What is in an envelope, whoever it may be from. null = we can't open it. */
  const unpack = (channel, bytes) => {
    const name = toText(bytes.subarray(1, 5));
    const key = name === toText(common.id) ? common.secret : secrets.get(name);
    const letter = key && unbox(key, bytes.subarray(5, 5 + NONCE), topicOf(room, channel), bytes.subarray(5 + NONCE));
    const end = letter ? 1 + STAMP * letter[0] : 0; // (of the stamps)
    if (!(letter?.length > end + 73)) return null;
    const [stamps, signature, said] = [
      letter.subarray(1, end),
      letter.subarray(end, end + 64),
      letter.subarray(end + 64),
    ];
    const at = (i) => 9 + 8 * i;
    const repeated = Array.from({ length: said[8] }, (_, i) => toText(said.subarray(at(i), at(i + 1))));
    const body = said.subarray(at(said[8]));
    const n = numberIn(decode(body.subarray(0, 32)));
    return { stamps, signature, said, visit: toText(said.subarray(0, 8)), repeated, n, body };
  };

  /** Whether we check the signature of an envelope, which takes a while. */
  const isWorthIt = ({ stamps, signature }, gist) => {
    const has = (key) => isAmong(stamps, stampOf(key, signature, gist));
    if (knocks && has(ties.stamp)) return true; // (nobody but the host has this key)
    return has(shared) ? maybe() : hardly();
  };

  /** Somebody has said something. → what there is to tell the room. */
  const hear = (channel, bytes) => {
    const letter = unpack(channel, bytes);
    const isBeat = channel === "beat";
    const isAnswer = isBeat && letter?.repeated.some((number) => asked.has(number));
    if (!letter || (letter.visit !== visit && !isAnswer)) {
      if (!isBeat) kept.set(channel, bytes);
      else if (letter) doubtful = true;
      return [];
    }
    const { signature, said, n, body } = letter;
    const text = textIn(body);
    if (n ? letter.visit === visit && n < (least[channel] ?? 0) : cuts.has(text)) return [];
    const gist = gistOf(topicOf(room, channel), said);
    if (!isWorthIt(letter, gist) || !ed25519.verify(signature, gist, host)) return [];
    if (isBeat) return n ? hearBeat(letter, text) : hearLastWord(text);
    least[channel] = n + 1;
    return channel === "door" ? hearDoor(n, text) : [{ channel, text }];
  };
  /** Now that we know more: the same for what we have kept. */
  const hearAgain = () => {
    const before = [...kept];
    kept.clear();
    return before.flatMap(([channel, bytes]) => hear(channel, bytes));
  };

  const hearBeat = (letter, text) => {
    const isBack = letter.visit !== visit;
    const anew = letter.visit !== lastVisit;
    if (isBack) least = {};
    visit = lastVisit = letter.visit;
    doubtful = false;
    heard = letter.n;
    letter.repeated.forEach((number) => asked.delete(number));
    least.beat = heard + 1;
    for (const [channel, n] of Object.entries(JSON.parse(text).has ?? {}))
      least[channel] = Math.max(least[channel] ?? 0, n);
    return [{ channel: "beat", text, anew }, ...(isBack ? hearAgain() : [])];
  };

  const hearLastWord = (text) => {
    cuts.add(text); // (it counts once)
    return [{ channel: "state", text: "" }]; // (like in an open room)
  };

  const hearDoor = (n, text) => {
    const { nonce, boxes, tickets } = JSON.parse(text);
    const closed = boxes[ours.tag];
    const opened = closed && unbox(ours.key, toBytes(nonce), topicOf(room, "door"), toBytes(closed));
    const { keys = {}, ...said } = opened ? JSON.parse(decode(opened)) : {};
    may = Object.keys(keys);
    secrets = new Map(may.map((name) => keyOf(toBytes(keys[name]))).map((key) => [toText(key.id), key.secret]));
    word = said.word ?? null;
    isOld = !said.in && (knocks ? !tickets.includes(tagOf(ticket)) : kind === "picture");
    const about = isOld ? { in: false, old: true } : opened || knocks ? said : { in: false };
    return [{ channel: "door", text: JSON.stringify({ _n: n, ...about }) }, ...hearAgain()];
  };

  /** Something for the host. (A stranger doesn't even see who it is from.) */
  const envelope = (nonce, ...parts) => concatBytes(byte(VERSION), nonce, box(mouth, nonce, up, concatBytes(...parts)));

  return {
    room,
    id,
    kind,
    /** Two words that the host sees beside our name as well. null = it hasn't told us yet. */
    word: () => word,
    /**
     * The picture that a guest can show on their own stream.
     * @returns {{argument: string, key: string}} the end of its address, and what the host's lock has to know (`stage`)
     */
    picture() {
      const itsTicket = marked("stage", derive(mine, "stage", 16));
      return { argument: linkOf(host, itsTicket), key: toText(itsTicket) };
    },

    /**
     * Open what has arrived.
     * @returns {{channel: string, text: string, anew?: boolean}[]} What the host has said (and nobody else). It may be
     *   more than this one: what we couldn't open or believe is told as soon as we can.
     *   A heartbeat is `anew` if the host's page was loaded since the last one. "" = its connection was cut off.
     *   The door only says what concerns us: {in: true, role, name, row, word} (`row` = the place at the table that is
     *   ours, or whose picture we are), {in: false}, {in: false, old: true} if there is a new link instead of ours, and
     *   without any `in` that nobody has decided about us yet.
     */
    open: (channel, bytes) => (bytes[0] === VERSION ? hear(channel, bytes) : []),

    /** A question. The heartbeat that answers it shows that the host is there. */
    ask(text) {
      const now = Date.now();
      for (const [old, at] of asked) if (now - at > PATIENCE) asked.delete(old);
      const number = randomBytes(8);
      asked.set(toText(number), now);
      doubtful = false;
      return envelope(randomBytes(NONCE), byte(QUESTION), number, encode(text));
    },
    /** A message. null = not yet, we don't know whether the host is there. */
    seal(text) {
      if (!visit) return null;
      const nonce = randomBytes(NONCE);
      const about = concatBytes(byte(MESSAGE), device, claim, numberToBytes(heard));
      return envelope(nonce, about, box(ties.talk, nonce, concatBytes(up, toBytes(visit), about), filled(text, STEP)));
    },

    /** Whether we have the key to a channel, or will have it as soon as we have heard the door. */
    reads: (channel) => FOR[channel] === "common" || may.includes(FOR[channel]),
    /** Whether the host would never listen to us. */
    get mute() {
      return kind === "stage" || isOld;
    },
    /** Whether we should ask who it is that is speaking. */
    get doubtful() {
      return doubtful;
    },
    /** We enter a room, or the host seems to be gone: whoever speaks up has to show first that they are the host. */
    lose() {
      visit = null;
      asked.clear();
    },
  };
}
