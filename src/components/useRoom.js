/* ====================================================================
   ROOM HOOKS (React bindings over lib/realtime)
   --------------------------------------------------------------------
   useHostRoom: the host owns the room, is the single arbiter of who
   buzzed first, and collects phone-placed map pins.
   usePlayerRoom: a phone joins a room, buzzes, and submits a pin.
   Player id === deviceId, so buzz/pin events map straight onto game
   players seeded from the room roster.
   useMirror: the room as everybody but the host sees it. The TV and the
   remote (usePresenterRoom) look at it, and so do the guests of a show
   (show/useSeat.js).

   The room of a show is closed: it is the same room behind a lock, see
   show/useDoor.js (the host's side) and show/useWay.js (everybody else's).
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { enterRoom, newRoomCode, openRoom } from "../lib/realtime.js";
import {
  HOST_DEVICE,
  isReserved,
  uid,
  str,
  normalizePresent,
  normalizeLive,
  normalizeHostAux,
  momentOf,
  spotOf,
} from "../lib/model.js";
import { ANSWER_PHASES, answerTo, atBuzzer, isDevice, normalizeState } from "../lib/roomState.js";
import { holdRoom, isRoomHeld } from "../lib/roomTab.js";
import { canFull, goFull, isFull, onFull } from "../lib/fullscreen.js";
import { SCREEN_BEAT, SCREEN_LIFE, aboutScreens, withScreen } from "../lib/screens.js";
import { ticking } from "../lib/ticker.js";
import { awaitTvWindow, greetHost, helpTvWindow, onHelp } from "../lib/tvWindow.js";
import { createPlayer, isSupabaseConfigured } from "../lib/supabase.js";
import { PLAYER_COLORS, ALL_SPRITES } from "./ui.jsx";
import { useDoor } from "./show/useDoor.js";
import { useKnock } from "./show/useKnock.js";
import { safeCode, useWay } from "./show/useWay.js";

/** Keep only a palette sprite-key/color from an (untrusted) phone join message. */
const safeSprite = (e) => (typeof e === "string" && ALL_SPRITES.includes(e) ? e : null);
const safeColor = (c) => (typeof c === "string" && PLAYER_COLORS.includes(c) ? c : null);

/** How long (ms) a buzz or a command of the remote is worth sending again: later it would only surprise. */
const TAP_LIFE = 4000;
/** An answer or a pin counts for as long as its question is open, and only for that one (the host sees to it). */
const ANSWER_LIFE = 600_000;
/** After this long (ms) without a confirmation, the phone says that it is still on its way. */
const LATE = 2500;
/** More phones than this are no party any more, but somebody who floods the room. */
const MOST_PHONES = 300;

/** What somebody on a phone goes by (untrusted). */
const safeName = (raw) => str(raw).trim().slice(0, 40) || "Player";

const joinLink = (code) => `${window.location.origin}${window.location.pathname}#/join/${code}`;

/** Persisted per-device id so a phone keeps its identity across reloads. */
function deviceId() {
  try {
    let id = localStorage.getItem("quiznight.deviceId");
    if (!id) {
      id = uid();
      localStorage.setItem("quiznight.deviceId", id);
    }
    return id;
  } catch {
    return uid();
  }
}

/* What this browser remembers about the room it has open: in localStorage for all of its tabs, in
   sessionStorage for this very one. (Without storage, a reload closes the room.) */
const ROOM = "quiznight.roomCode";
const PASS = "quiznight.roomPass"; // a room that was closed to strangers stays closed
const keep = (key, value, where = "localStorage") => {
  try {
    if (value) window[where].setItem(key, value);
    else window[where].removeItem(key);
  } catch {}
};
const recall = (key, where = "localStorage") => {
  try {
    return window[where].getItem(key) || null;
  } catch {
    return null;
  }
};
const keepRoom = (code) => ["localStorage", "sessionStorage"].forEach((where) => keep(ROOM, code, where));

/** The room that was open last, if it still is one to come back to: in this browser, or (`here`) in this very tab. */
export const lastRoom = ({ here = false } = {}) => safeCode(recall(ROOM, here ? "sessionStorage" : "localStorage"));

/** Host-side room: roster, first-buzz arbitration, pin collection. */
export function useHostRoom() {
  const [enabled, setEnabled] = useState(false);
  const [code, setCode] = useState(null);
  const [status, setStatus] = useState("idle");
  const [participants, setParticipants] = useState({}); // deviceId -> { name, teamId }
  const [buzz, setBuzz] = useState(null); // { deviceId, name } | null
  const [pins, setPins] = useState({}); // deviceId -> { lat, lng }
  const [answers, setAnswers] = useState({}); // deviceId -> value (choice index / number)
  const [commands, setCommands] = useState([]); // FIFO of { id, action, args } from a host-remote phone

  const connRef = useRef(null);
  const letGoRef = useRef(null); // other tabs may have the room from now on
  const cmdIdRef = useRef(0);
  const leaveTimersRef = useRef({}); // deviceId -> pending-leave timer (grace period vs reload races)
  const phaseRef = useRef({ phase: "idle", qKey: null });
  const lockedRef = useRef(null);
  const outRef = useRef([]); // deviceIds that answered wrong and have to let the others try first
  const missesRef = useRef(0); // wrong answers to this question so far
  const [out, setOut] = useState([]);
  const scoresRef = useRef(null); // latest standings to mirror onto phones
  const endInfoRef = useRef(null); // {gameId, quizTitle, mode} while the game is over, for phone stat-writing
  const editionRef = useRef(null); // the skin this host wears, so phones and TV can match it
  const roundRef = useRef(0); // which round the game is in (0-based, DEPARTURE before it starts): the scenery travels along
  const launchRef = useRef(false); // the countdown to the first round is running, or the flight there
  const [screens, setScreens] = useState({}); // the TVs and remotes that are looking (lib/screens.js), by their ids
  const screensRef = useRef({});
  const heardRef = useRef({}); // when each of them last spoke up
  const [tvWish, setTvWish] = useState(null); // {id, on}: the TV is to fill its screen, or to stop it, and hasn't yet
  const tvWishRef = useRef(null);
  const tvTestRef = useRef(""); // a new one asks the TV to make a sound
  const roomPassRef = useRef(null); // optional join passphrase (host-set, never broadcast)
  const admittedRef = useRef(new Set()); // deviceIds that passed the passphrase
  const rejectedRef = useRef(new Set()); // deviceIds that sent a wrong passphrase
  const createdRef = useRef({}); // deviceId -> { reqId, id } | { reqId, id:null, failed:true } — RESOLVED relayed creates
  const inFlightCreatesRef = useRef({}); // deviceId -> reqId currently mid-create (NOT broadcast, idempotency only)
  const knownDevicesRef = useRef(null); // Set of deviceIds linked to a scoring entity (null = not in a game / no gating)
  const showRef = useRef(null); // what a show adds to `state` (lib/stream/payload.js), null in a living room
  const [told, setTold] = useState(null); // what `state` said last, for a host who plays along like everybody else
  const auxRef = useRef({}); // what is for the host's remotes only: { game, show }
  const liveRef = useRef(null); // what `live` is to say
  const refereeRef = useRef(null); // sees to a fair chance for people at home (lib/stream/buzzer.js); null while there are none
  const [moment, setMoment] = useState(null); // … and how it stands with the question that is on
  const participantsRef = useRef({});
  participantsRef.current = participants;

  const pushState = useCallback(() => {
    const content = {
      ...phaseRef.current,
      here: Object.keys(participantsRef.current), // who we know; a phone missing here joins again
      lockedBy: lockedRef.current,
      ...(outRef.current.length ? { out: outRef.current } : {}),
      ...(missesRef.current ? { misses: missesRef.current } : {}),
      ...(editionRef.current ? { edition: editionRef.current } : {}),
      round: roundRef.current,
      ...refereeRef.current?.told,
      ...(launchRef.current ? { launch: true } : {}),
      ...(Object.keys(screensRef.current).length
        ? { screens: Object.entries(screensRef.current).map(([id, about]) => ({ id, ...about })) }
        : {}),
      ...(tvWishRef.current ? { tvWish: tvWishRef.current } : {}),
      ...(tvTestRef.current ? { tvTest: tvTestRef.current } : {}),
      ...(scoresRef.current ? { scores: scoresRef.current } : {}),
      ...(endInfoRef.current ? { ended: true, ...endInfoRef.current } : {}),
      ...(showRef.current ? { show: showRef.current } : {}),
      // never broadcast the passphrase itself — only that one is required, plus
      // which devices have been admitted/rejected (random deviceIds, not sensitive).
      ...(roomPassRef.current
        ? { needsPass: true, admitted: [...admittedRef.current], rejected: [...rejectedRef.current] }
        : {}),
      // results of relayed player-creation, keyed by the requesting deviceId
      // (just { reqId, id } — no PII; the PIN never travels through the broker).
      ...(Object.keys(createdRef.current).length ? { created: createdRef.current } : {}),
    };
    // (people at home have to hear in time when a question opens)
    connRef.current?.say("state", content, { first: !!refereeRef.current });
    if (showRef.current) setTold({ ...normalizeState(content), signs: content.signs ?? null });
  }, []);
  const pushStateRef = useRef(pushState);
  pushStateRef.current = pushState;
  // Confirm joins and leaves (pushState does nothing while the room is closed).
  useEffect(() => {
    pushStateRef.current();
  }, [participants]);
  // Mirror the live standings onto phones (so each player sees their own score + rank).
  const pushScores = useCallback((standings) => {
    scoresRef.current = Array.isArray(standings) ? standings : null;
    pushStateRef.current();
  }, []);
  // Tell the room which edition to wear.
  const setEdition = useCallback((edition) => {
    if (editionRef.current === edition) return;
    editionRef.current = edition;
    pushStateRef.current();
  }, []);
  // Tell phones which round it is (0-based, or DEPARTURE), so their scenery comes along; and at the
  // start, that the countdown is running (`launch`), so that they count along and fly with us.
  const setRound = useCallback((ri, launch = false) => {
    if (roundRef.current === ri && launchRef.current === launch) return;
    roundRef.current = ri;
    launchRef.current = launch;
    pushStateRef.current();
  }, []);
  /* ---- TVs and remotes ---- */
  /* The TV is to fill its screen (or to stop it). A window of this page can do it with the press that this
     comes from. A TV on another device tries by itself, and asks for a press there if it isn't allowed to. */
  const fullTv = useCallback((on) => {
    helpTvWindow(on);
    if (aboutScreens(Object.values(screensRef.current)).full === on) return; // (as it is already)
    tvWishRef.current = { id: uid(), on };
    setTvWish(tvWishRef.current);
    pushStateRef.current();
  }, []);
  /* Let the TV make a sound, to hear whether it can. */
  const testTv = useCallback(() => {
    tvTestRef.current = uid();
    pushStateRef.current();
  }, []);
  /* A screen says how it is doing (or, with null, goodbye). */
  const hearScreen = useCallback((id, about) => {
    if (about) heardRef.current[id] = performance.now();
    else delete heardRef.current[id];
    const next = withScreen(screensRef.current, id, about);
    if (next === screensRef.current) return;
    screensRef.current = next;
    setScreens(next);
    // The wish has come true (or somebody at the TV has decided otherwise, which counts as well).
    const wish = tvWishRef.current;
    const tv = aboutScreens(Object.values(next));
    if (wish && (tv.full === wish.on || !tv.can)) {
      tvWishRef.current = null;
      setTvWish(null);
    }
    pushStateRef.current();
  }, []);
  useEffect(() => awaitTvWindow(), []);
  // Whoever hasn't spoken up for a while is gone.
  const watched = Object.keys(screens).length > 0;
  useEffect(() => {
    if (!watched) return;
    return ticking(5000, () => {
      for (const [id, at] of Object.entries(heardRef.current))
        if (performance.now() - at > SCREEN_LIFE) hearScreen(id, null);
    });
  }, [watched, hearScreen]);
  // The remote has asked for it, and the TV's window needs a press for it: the next one here will do.
  useEffect(() => {
    if (!tvWish?.on) return;
    const pass = () => helpTvWindow(true);
    const events = ["click", "keydown"];
    for (const kind of events) window.addEventListener(kind, pass, true);
    return () => events.forEach((kind) => window.removeEventListener(kind, pass, true));
  }, [tvWish]);

  // Tell the phones that the game is over, so they can write their own stat row
  // (they have no `game` object). Pass null when leaving the end stage.
  const setEnded = useCallback((meta) => {
    endInfoRef.current =
      meta && meta.gameId
        ? {
            gameId: String(meta.gameId),
            quizTitle: String(meta.quizTitle || ""),
            mode: meta.mode === "teams" ? "teams" : "solo",
          }
        : null;
    pushStateRef.current();
  }, []);
  // Set/clear the optional join passphrase (a no-login gate). Resets who's been
  // admitted/rejected so everyone (re)enters against the new value.
  const setRoomPass = useCallback((pass) => {
    const p = (pass || "").trim();
    // Idempotent: re-applying the SAME passphrase (e.g. the host blurs the field
    // without editing it) must NOT wipe the already-joined roster.
    if (p === (roomPassRef.current || "")) return;
    roomPassRef.current = p || null;
    keep(PASS, p);
    admittedRef.current = new Set();
    rejectedRef.current = new Set();
    // Setting a passphrase mid-lobby: nobody is admitted any more, so clear the
    // roster too. Otherwise already-joined phones would linger as phantom entities
    // (SetupView still seeds them, the host roster still lists them) even though
    // their buzz/pin/answer are now ignored and they must re-enter the passphrase.
    // They re-appear when they re-join with the correct pass. (Clearing the pass
    // leaves the roster intact — already-joined players stay.)
    if (p) setParticipants({});
    pushStateRef.current();
  }, []);

  /* Take phones off the list. One that is still there notices, and joins again by itself. */
  const forget = useCallback((ids) => {
    setParticipants((p) =>
      ids.some((d) => d in p) ? Object.fromEntries(Object.entries(p).filter(([d]) => !ids.includes(d))) : p,
    );
  }, []);

  /* The question is there, or (`again`) still there. With people at home that takes a moment. */
  const open = useCallback((again) => {
    const { phase, qKey } = phaseRef.current;
    refereeRef.current?.open(qKey, { race: phase === "buzz", again });
  }, []);
  /* The buzzer is open again, to all but those in `ids`. */
  const openBuzzer = useCallback(
    (ids = [], again = false) => {
      lockedRef.current = null;
      setBuzz(null);
      outRef.current = ids;
      setOut(ids);
      open(again);
    },
    [open],
  );

  // Stream the clean TV mirror: present = heavy/per-question, live = light/frequent.
  const pushPresent = useCallback((payload) => connRef.current?.say("present", payload), []);
  /* While it is being found out who was first, the clock and the picture stand still on this page, but nobody at home hears
     of that: whoever knows that somebody has pressed would have a moment to press as well. */
  const sayLive = useCallback(() => {
    if (liveRef.current && !refereeRef.current?.racing) connRef.current?.say("live", liveRef.current);
  }, []);
  const pushLive = useCallback(
    (payload) => {
      liveRef.current = payload;
      sayLive();
    },
    [sayLive],
  );
  // Host-only aux (e.g. the Who-Knows-More answer list): only the host remote
  // listens to this channel, never the TV, so present/live stay leak-free.
  const tellRemotes = useCallback((news) => {
    auxRef.current = { ...auxRef.current, ...news };
    const { game, show } = auxRef.current;
    connRef.current?.say("host", show ? { ...game, show } : game);
  }, []);
  const pushHost = useCallback((payload) => tellRemotes({ game: payload }), [tellRemotes]);

  /* ---- what the guests say ---- */
  const giveTo = useCallback((who) => {
    lockedRef.current = who.deviceId;
    setBuzz(who);
    pushStateRef.current();
    return true;
  }, []);
  /* Somebody presses the buzzer. The host is the single arbiter: the first message wins, no clock sync. (With people at
     home it isn't that easy. Then there is a referee, who wants to know what they `saw`.) */
  const press = useCallback(
    (who, saw = null) => {
      const free = phaseRef.current.phase === "buzz" && !lockedRef.current && !showRef.current?.cover;
      if (!free || outRef.current.includes(who.deviceId)) return false;
      return refereeRef.current ? refereeRef.current.press(who, saw) : giveTo(who);
    },
    [giveTo],
  );
  // A host-remote phone is driving the game; APPEND to a FIFO (bumped id so
  // repeated identical actions still re-fire). A queue — not a single slot —
  // so two commands delivered in the same tick (e.g. coalesced WS frames)
  // are both applied in order rather than the first being overwritten/lost.
  const command = useCallback((action, args, seen = "") => {
    cmdIdRef.current += 1;
    const cmd = { id: cmdIdRef.current, action, args: args && typeof args === "object" ? args : {}, seen: str(seen) };
    setCommands((cs) => [...cs, cmd].slice(-50)); // bounded so it can't grow unbounded
  }, []);

  /* A message, and `deviceId` = who has sent it. */
  const hear = useCallback(
    (msg) => {
      const { deviceId } = msg;
      // A TV or a remote. (The id is the one of that very page: a TV in another window of this
      // browser goes by the same deviceId as we do.)
      if (msg.type === "screen") return hearScreen(deviceId, msg.gone ? null : msg);
      if (msg.type === "ctrl" && msg.action === "tvFull") return fullTv(!!msg.args?.on);
      if (msg.type === "ctrl" && msg.action === "tvTest") return testTv();
      if (msg.type === "buzz" || msg.type === "pin" || msg.type === "answer") {
        // Optional passphrase gate: ignore player actions from devices that
        // haven't been admitted (joined with the correct passphrase).
        if (roomPassRef.current && !admittedRef.current.has(deviceId)) return;
        // Once a game is under way, only devices linked to a scoring entity (set at
        // Start, mirrored via setKnownDevices) may buzz/pin/answer. A phone that joins
        // after Start — or a member on a swapped/wiped phone with a fresh deviceId — is
        // not in any team's deviceIds, so ignore its input rather than let it hijack the
        // buzzer or spam answers it can never be scored for. null = lobby, no gating.
        if (knownDevicesRef.current && !knownDevicesRef.current.has(deviceId)) return;
      }
      // What a phone sends is meant for the question it sees: a stale redelivery, or a late tap
      // that lands after the host moved on, must not count for the next one.
      const { phase, qKey } = phaseRef.current;
      const isCurrent = msg.qKey == null || str(msg.qKey) === qKey;
      const isOpen = refereeRef.current?.isOpen() ?? true;
      if (msg.type === "join") {
        // Passphrase check: a wrong passphrase is rejected — drop from admitted
        // AND from the roster, so a device that lost access (e.g. the host
        // changed the passphrase) can't linger and get seeded as an entity.
        if (roomPassRef.current && str(msg.pass) !== roomPassRef.current) {
          admittedRef.current.delete(deviceId);
          if (rejectedRef.current.size < MOST_PHONES) rejectedRef.current.add(deviceId);
          forget([deviceId]);
          pushStateRef.current();
          return;
        }
        const here = participantsRef.current;
        if (!(deviceId in here) && Object.keys(here).length >= MOST_PHONES) return;
        if (roomPassRef.current) {
          admittedRef.current.add(deviceId);
          rejectedRef.current.delete(deviceId);
        }
        // A re-join (e.g. reload) cancels a just-fired `leave` for this device,
        // so a stale pagehide `leave` arriving after the new `join` can't drop us.
        if (leaveTimersRef.current[deviceId]) {
          clearTimeout(leaveTimersRef.current[deviceId]);
          delete leaveTimersRef.current[deviceId];
        }
        setParticipants((p) => ({
          ...p,
          [deviceId]: {
            name: safeName(msg.name),
            teamId: msg.teamId ? str(msg.teamId) : null,
            emoji: safeSprite(msg.emoji),
            color: safeColor(msg.color),
            profileId: typeof msg.profileId === "string" ? msg.profileId : null,
          },
        }));
      } else if (msg.type === "leave") {
        // Defer removal: a reload fires `leave` then immediately re-`join`s, so
        // a short grace period lets the re-join cancel the removal (above).
        if (leaveTimersRef.current[deviceId]) clearTimeout(leaveTimersRef.current[deviceId]);
        leaveTimersRef.current[deviceId] = setTimeout(() => {
          delete leaveTimersRef.current[deviceId];
          forget([deviceId]);
        }, 3000);
      } else if (msg.type === "buzz") {
        if (isCurrent) press({ deviceId, name: participantsRef.current[deviceId]?.name || safeName(msg.name) }, msg);
      } else if (msg.type === "pin" && phase === "map" && isCurrent && isOpen) {
        const place = spotOf(msg);
        if (!place) return;
        // Re-insert at the end so a team's LAST-to-act pin wins (mapByEntity keeps the
        // last-inserted device per entity). A plain overwrite would keep the earlier
        // teammate's slot position, making an older teammate's pin win a revision.
        setPins((p) => {
          const n = { ...p };
          delete n[deviceId];
          n[deviceId] = place;
          return n;
        });
      } else if (msg.type === "answer" && ANSWER_PHASES.includes(phase) && isCurrent && isOpen) {
        const value = answerTo(phaseRef.current, msg.value);
        if (value == null) return;
        // Re-insert at the end so a team's LAST-to-act answer wins (see the pin note).
        setAnswers((a) => {
          const n = { ...a };
          delete n[deviceId];
          n[deviceId] = value;
          return n;
        });
      } else if (msg.type === "ctrl" && typeof msg.action === "string") {
        command(msg.action, msg.args, msg.seen);
      } else if (msg.type === "createPlayer" && isSupabaseConfigured) {
        // Relay player creation through the host. create_player is admin-only
        // server-side, so this only ever succeeds because the host is signed in
        // as an admin — i.e. players can self-create, but only inside a room an
        // admin is hosting. The PIN is intentionally NOT relayed (it would cross
        // the public broker); the phone sets it afterwards directly over TLS.
        const reqId = str(msg.reqId);
        const resolved = createdRef.current[deviceId];
        const inflight = inFlightCreatesRef.current[deviceId];
        if (!resolved && Object.keys(createdRef.current).length >= MOST_PHONES) return;
        // Idempotent: ignore a repeat/redelivered request for a reqId that's
        // already in flight or already resolved (MQTT can redeliver) so one
        // logical create never inserts twice. A new reqId from the same device
        // (a genuine re-create) is still honoured.
        if (reqId && inflight !== reqId && !(resolved && resolved.reqId === reqId)) {
          // Track the in-flight reqId in a NON-broadcast ref. We must NOT put a
          // placeholder { id: null } into the broadcast `createdRef` here: any
          // unrelated state push (another phone joining, a buzz, pushScores…)
          // during the Supabase round-trip would echo that null and make the
          // phone give up to guest mode prematurely. Only a TERMINAL result
          // (real id, or an explicit failure) is ever broadcast.
          inFlightCreatesRef.current = { ...inFlightCreatesRef.current, [deviceId]: reqId };
          const fields = {
            name: safeName(msg.name),
            emoji: safeSprite(msg.emoji),
            color: safeColor(msg.color),
          };
          const settle = (id) => {
            if (inFlightCreatesRef.current[deviceId] === reqId) {
              const n = { ...inFlightCreatesRef.current };
              delete n[deviceId];
              inFlightCreatesRef.current = n;
            }
            createdRef.current = {
              ...createdRef.current,
              [deviceId]: id ? { reqId, id } : { reqId, id: null, failed: true },
            };
            pushStateRef.current();
          };
          createPlayer(fields).then(
            (profile) => settle(profile?.id || null),
            () => settle(null),
          );
        }
      }
    },
    [command, forget, fullTv, hearScreen, press, testTv],
  );

  /* ---- opening and closing it ---- */
  /* `lock` = only whoever has a key hears us, and `sift` says whose messages count, and under which id. (In an open
     room everybody is who they say they are.) */
  const begin = useCallback(
    (c, { pass = null, lock, sift = (msg) => (isDevice(msg.deviceId) ? msg : null) } = {}) => {
      letGoRef.current = holdRoom(c);
      setEnabled(true);
      setStatus("connecting");
      phaseRef.current = { phase: "idle", qKey: null };
      missesRef.current = 0;
      scoresRef.current = null;
      endInfoRef.current = null;
      roomPassRef.current = pass;
      admittedRef.current = new Set();
      rejectedRef.current = new Set();
      createdRef.current = {};
      inFlightCreatesRef.current = {};
      knownDevicesRef.current = null;
      setParticipants({});
      openBuzzer();
      setPins({});
      setAnswers({});
      connRef.current = openRoom({
        code: c,
        lock,
        onStatus: setStatus,
        onMessage: (raw, from) => {
          const msg = sift(raw, from);
          if (msg) hear(msg);
        },
      });
      pushStateRef.current(); // (goes out as soon as the connection is up)
    },
    [openBuzzer, hear],
  );
  const enable = useCallback(
    (reuseCode) => {
      if (connRef.current) return;
      // Reuse a prior code (a host-reload reopen) so connected phones reconnect; else mint one.
      const again = safeCode(reuseCode);
      const c = again || newRoomCode();
      if (!again) keep(PASS, null);
      keepRoom(c);
      setCode(c);
      begin(c, { pass: again ? recall(PASS) : null });
    },
    [begin],
  );
  /* Bring back a room that was open before: whoever was in it finds their way back by themselves. */
  const reopen = useCallback(
    async (lastCode) => {
      if (lastCode && !connRef.current && !(await isRoomHeld(lastCode))) enable(lastCode);
    },
    [enable],
  );

  /* Leave it. (An open one can be brought back.) */
  const leave = useCallback(() => {
    connRef.current?.close();
    letGoRef.current?.();
    connRef.current = null;
    phaseRef.current = { phase: "idle", qKey: null };
    missesRef.current = 0;
    scoresRef.current = null;
    endInfoRef.current = null;
    roomPassRef.current = null;
    admittedRef.current = new Set();
    rejectedRef.current = new Set();
    createdRef.current = {};
    inFlightCreatesRef.current = {};
    knownDevicesRef.current = null;
    showRef.current = null;
    setTold(null);
    liveRef.current = null;
    refereeRef.current?.close();
    refereeRef.current = null;
    setMoment(null);
    auxRef.current = {};
    Object.values(leaveTimersRef.current).forEach(clearTimeout);
    leaveTimersRef.current = {};
    launchRef.current = false;
    screensRef.current = heardRef.current = {};
    setScreens({});
    tvWishRef.current = null;
    setTvWish(null);
    setEnabled(false);
    setCode(null);
    setStatus("idle");
    setParticipants({});
    openBuzzer();
    setPins({});
    setAnswers({});
    setCommands([]);
    cmdIdRef.current = 0;
  }, [openBuzzer]);
  const disable = useCallback(() => {
    leave();
    keepRoom(null);
    keep(PASS, null);
  }, [leave]);

  useEffect(
    () => () => {
      Object.values(leaveTimersRef.current).forEach(clearTimeout);
      connRef.current?.close();
      letGoRef.current?.();
      refereeRef.current?.close();
    },
    [],
  );

  // `retry`: there are hints to come, after which everybody may try again (the phones say so). `again`, here and for
  // the other questions: it was on already before this page was loaded.
  const arm = useCallback(
    (qKey, { retry = false, again = false } = {}) => {
      // Carry the team list forward (like idle) so a phone joining mid-game in a teams
      // game still gets the picker and joined phones keep their team identity/avatar.
      phaseRef.current = { phase: "buzz", qKey, asked: uid(), retry, teams: phaseRef.current.teams || null };
      missesRef.current = 0;
      openBuzzer([], again);
      pushState();
    },
    [pushState, openBuzzer],
  );
  const resetBuzz = useCallback(() => {
    openBuzzer();
    pushState();
  }, [pushState, openBuzzer]);
  // Whoever has the buzzer was wrong. The others may try now, and once nobody is left, everybody.
  // (In a show, the host and the chats are always there.)
  const passBuzz = useCallback(
    (deviceIds) => {
      if (!deviceIds.includes(lockedRef.current)) return; // somebody else has it by now
      const here = participantsRef.current;
      const known = knownDevicesRef.current ?? Object.keys(here);
      const inRoom = [...known].filter((d) => d in here || isReserved(d));
      const wrong = [...new Set([...outRef.current, ...deviceIds])];
      missesRef.current += 1;
      openBuzzer(inRoom.every((d) => wrong.includes(d)) ? [] : wrong);
      pushState();
    },
    [pushState, openBuzzer],
  );
  // There is something new to go by: those who were wrong may try again.
  const freeBuzz = useCallback(() => {
    if (!outRef.current.length) return;
    outRef.current = [];
    setOut([]);
    pushState();
  }, [pushState]);
  const collectPins = useCallback(
    (qKey, opts = {}) => {
      // mapTile = which base layer the players' phone pin map should show. `asked` is new every
      // time a question is put, even the same one again (a host that was reloaded has lost the
      // answers), so that no phone believes its old answer still counts.
      phaseRef.current = {
        phase: "map",
        qKey,
        asked: uid(),
        mapTile: opts.mapTile === "satellite" ? "satellite" : "map",
        teams: phaseRef.current.teams || null,
      };
      setPins({});
      open(opts.again);
      pushState();
    },
    [pushState, open],
  );
  const clearPins = useCallback(() => setPins({}), []);
  // Collect typed phone answers (choice index / number); `opts` may carry the
  // phase ("choice"|"number"), the option labels phones should render, `quick`
  // when a quick answer earns extra, and in a show the `signs` in front of the options.
  const collectAnswers = useCallback(
    (qKey, opts = {}) => {
      phaseRef.current = {
        phase: opts.phase || "choice",
        qKey,
        asked: uid(),
        quick: !!opts.quick,
        options: opts.options || null,
        ...(opts.signs ? { signs: opts.signs } : {}),
        teams: phaseRef.current.teams || null,
      };
      setAnswers({});
      open(opts.again);
      pushState();
    },
    [pushState, open],
  );
  // Publish the lobby (optionally with a team list phones can pick from).
  const lobby = useCallback(
    (teams) => {
      phaseRef.current = { phase: "idle", qKey: null, teams: teams || null };
      pushState();
    },
    [pushState],
  );
  // The teams phones can pick from while a game is running (null = everybody plays alone).
  const setTeams = useCallback(
    (teams) => {
      phaseRef.current = { ...phaseRef.current, teams: teams || null };
      pushState();
    },
    [pushState],
  );
  const idle = useCallback(() => {
    phaseRef.current = { phase: "idle", qKey: null, teams: phaseRef.current.teams || null };
    missesRef.current = 0;
    openBuzzer();
    pushState();
  }, [pushState, openBuzzer]);
  // Nobody can answer any more, but the question stays, and so does what everybody has said: a chat still has
  // some seconds.
  const halt = useCallback(() => {
    phaseRef.current = { ...phaseRef.current, phase: "idle" };
    pushState();
  }, [pushState]);
  // The host plays along: a buzz, a pin or an answer of their own.
  const act = useCallback(
    (message) => hear({ ...message, deviceId: HOST_DEVICE, qKey: phaseRef.current.qKey }),
    [hear],
  );
  // A chat has the answer (false: the buzzer isn't free). Whatever else is known about it stays with the buzz.
  const buzzFor = useCallback(
    ({ id, name, login, ...about }) => press({ deviceId: id, name: name || login, ...about }),
    [press],
  );
  // Register the deviceIds linked to a scoring entity (called by PlayView once a game
  // is running). buzz/pin/answer from any other device are then ignored. Pass null to
  // stop gating (back in the lobby / no game).
  const setKnownDevices = useCallback((ids) => {
    knownDevicesRef.current = Array.isArray(ids) ? new Set(ids.filter(Boolean)) : null;
    if (ids) refereeRef.current?.look();
  }, []);

  /* ---- the closed room of a show ---- */
  const tellShow = useCallback(
    (show) => {
      const goesOn = !!showRef.current?.cover && !show.cover;
      showRef.current = show;
      // (After a break the nearer ones see the question again a bit earlier. So the buzzer opens once more, for all.)
      if (goesOn && phaseRef.current.phase === "buzz" && !lockedRef.current) open();
      pushStateRef.current();
    },
    [open],
  );
  const pushNames = useCallback((names) => connRef.current?.say("names", names), []);
  /* Say some last words, and leave as soon as they are out (`ms`). */
  const farewell = useCallback(
    (words, ms) => {
      const conn = connRef.current;
      const letGo = letGoRef.current;
      connRef.current = letGoRef.current = null;
      for (const [channel, content] of Object.entries(words)) conn?.say(channel, content);
      leave();
      return new Promise((gone) =>
        setTimeout(() => {
          conn?.close();
          letGo?.();
          gone();
        }, ms),
      );
    },
    [leave],
  );
  /* Somebody plays from home: from now on there is a referee. `createBuzzer` makes it (nobody else has to load that),
     `guests` are those of the show, as they are by now. */
  const callReferee = useCallback(
    (createBuzzer, guests) => {
      const isKnown = (id) => knownDevicesRef.current?.has(id) ?? true;
      const those = (standing) =>
        guests().filter((one) => one.role === "guest" && one.standing === standing && !one.left && isKnown(one.id));
      const seats = () => {
        const all = those("in").map(({ id, ready, lag }) => ({ id, ready, trip: lag }));
        if (all.length && isKnown(HOST_DEVICE)) all.push({ id: HOST_DEVICE, ready: true, trip: 0 });
        return all.map((one) => ({ ...one, out: outRef.current.includes(one.id) }));
      };
      const onChange = () => {
        const { covered, racing, seen } = refereeRef.current;
        setMoment({ covered, racing, seen });
        pushStateRef.current();
        sayLive();
      };
      const away = () => those("away");
      refereeRef.current?.close();
      refereeRef.current = createBuzzer({ seats, away, plays: isKnown, onFirst: giveTo, onChange });
      open(true); // (whatever is on has been seen already)
    },
    [giveTo, open, sayLive],
  );
  const lookAround = useCallback(() => refereeRef.current?.look(), []);
  const news = useCallback((...what) => refereeRef.current?.news(...what), []);
  const door = useDoor({
    ...{ begin, leave, farewell, command, setParticipants, tellShow, tellRemotes },
    ...{ callReferee, lookAround },
  });

  return {
    ...door,
    misses: missesRef.current, // (it never changes without `out`)
    // With people at home (`fair`) a question is `covered` until it opens for everybody at the same moment, or its buzzer
    // is, which opens once more; `seen` = the question that everybody has had before their eyes, `racing` = somebody has
    // pressed, and it isn't known yet who was first (then `buzz.more` says how much more it was worth when they pressed);
    // `has` = the guests who have the question, and how many of its hints or clues: { id: number }. `news(now, ms, worth)`
    // says that there is something new to go by, see lib/stream/buzzer.js.
    fair: !!moment,
    covered: !!moment?.covered,
    racing: !!moment?.racing,
    seen: moment?.seen ?? null,
    has: Object.fromEntries(
      door.guests
        .map(({ id, ready }) => [id, ready.split("|")])
        .filter(([, [qKey]]) => qKey === phaseRef.current.qKey)
        .map(([id, [, , open]]) => [id, Number(open) || 0]),
    ),
    news,
    pushNames,
    told,
    act,
    halt,
    buzzFor,
    enabled,
    code,
    link: code ? joinLink(code) : "",
    screens: aboutScreens(Object.values(screens)),
    tvWish,
    fullTv,
    testTv,
    pass: roomPassRef.current || "",
    status,
    participants,
    buzz,
    out,
    pins,
    answers,
    commands,
    enable,
    reopen,
    disable,
    forget,
    arm,
    resetBuzz,
    passBuzz,
    freeBuzz,
    collectPins,
    clearPins,
    collectAnswers,
    lobby,
    setTeams,
    idle,
    pushPresent,
    pushLive,
    pushHost,
    pushScores,
    setEdition,
    setRound,
    setEnded,
    setRoomPass,
    setKnownDevices,
  };
}

/** What the host says, checked: the broker is never trusted. */
const READERS = { state: normalizeState, present: normalizePresent, live: normalizeLive, host: normalizeHostAux };
/** … and with what a show adds to it. */
function read(channel, raw, extras) {
  if (!raw || channel === "door") return raw; // (what the door says comes from the lock itself)
  const plain = READERS[channel]?.(raw) ?? null;
  const more = extras?.[channel]?.(raw);
  return more ? { ...plain, ...more } : plain;
}

/**
 * A room as everybody but the host sees it.
 * @param {ReturnType<typeof useWay>} way how to get in; null = we don't know yet
 * @param {string[]} channels what to listen to
 * @param {(state: ?object) => void} [onState] a new `state` has just arrived (null = the host is gone)
 * @returns {{connRef: object, hostNow: () => number, status: string, alive: boolean, edition: ?string, launching: boolean,
 *   said: {state?: object, present?: object, live?: object, host?: object, names?: object, door?: object}}} `said` = what
 *   was said last, by channel. `edition` = the host's skin (kept while the host is briefly gone), `launching` = the flight
 *   to the first round, if we were here at its start. `hostNow` = what the host's clock says now (ms since 1970; ours may
 *   be wrong by minutes). In a show everything stays as it was when the host is cut off, and only `alive` tells: a
 *   picture that thousands of people are watching mustn't go out for that.
 */
export function useMirror(way, channels, onState) {
  const [status, setStatus] = useState("connecting");
  const [said, setSaid] = useState({});
  const [alive, setAlive] = useState(true);
  const [edition, setEdition] = useState(null);
  const [launching, setLaunching] = useState(false);
  const calm = useRef(false); // we have seen the time before the flight
  const connRef = useRef(null);
  const told = useRef(onState);
  told.current = onState;
  const listen = channels.join();

  useEffect(() => {
    if (!way) return;
    if (!way.code) {
      setStatus("error");
      return;
    }
    const { code, lock, extras } = way;
    const conn = enterRoom({
      code,
      lock,
      listen: listen.split(","),
      onStatus: setStatus,
      onMessage: (channel, raw) => {
        const content = read(channel, raw, extras);
        if (channel === "state") {
          setAlive(!!content);
          if (content?.edition) setEdition(content.edition);
        } else if (channel === "live") {
          if (content && !content.launch) calm.current = true;
          setLaunching(!!content?.launch && calm.current);
        }
        if (content || !lock || channel === "door") setSaid((was) => ({ ...was, [channel]: content }));
        if (channel === "state") told.current?.(content);
      },
    });
    connRef.current = conn;
    return () => conn.close();
  }, [way, listen]);
  const hostNow = useCallback(() => connRef.current?.hostNow() ?? Date.now(), []);

  return { connRef, hostNow, status, said, alive, edition, launching };
}

/**
 * TV-side room: read-only mirror of the host for #/present/<code>. Follows the
 * present (heavy) + live (light) channels and the lean state channel: when there
 * is nothing on the latter, the host has left, and the TV can wait.
 *
 * With the key of a show instead of a code, it is the picture in OBS, or (`host`) a helper's remote, who has to be let
 * in first: `me.standing` and `knock`, see show/useKnock.js. `show`, `signs` and `names` are explained in
 * lib/stream/payload.js.
 */
export function usePresenterRoom(code, opts = {}) {
  const isHost = !!opts.host;
  const way = useWay(code, isHost ? "helper" : null);
  const sealed = !!way?.lock;
  const id = useRef(deviceId());
  const screenId = useRef(null);
  screenId.current ??= uid(); // (of this very page: a browser can have several of them open)
  const met = useRef(false); // the host has been there without a break since we introduced ourselves

  // The host remote also reads the host-only channel (reveal aids the TV never sees), and the host's own picture
  // the names of viewers.
  const channels = [
    "present",
    "live",
    "state",
    ...(isHost ? ["host"] : way?.lock?.kind === "picture" ? ["names"] : []),
  ];
  const { connRef, hostNow, status, said, alive, edition, launching } = useMirror(way, channels, (state) => {
    // The host doesn't know us (any more): we introduce ourselves. (The pictures of a show aren't on its list.)
    const known = sealed && !isHost ? met.current : state?.known.includes(way.lock?.id ?? screenId.current);
    met.current = !!state;
    if (state && !known && performance.now() - toldRef.current > 1000) introduce.current();
  });
  const { state = null, present = null, live = null, host: hostAux = null, names = null, door } = said;
  const { buzzer, out } = atBuzzer(state);
  const liveRef = useRef(null);
  liveRef.current = live;

  // Tell the host that we are here, and how we are doing. (Said once more after every change, and every few
  // seconds as a sign of life.)
  const aboutRef = useRef({ role: isHost ? "remote" : "tv" });
  const toldRef = useRef(-Infinity); // when we did so last
  const introduce = useRef(() => {});
  introduce.current = (more) => {
    if (connRef.current) toldRef.current = performance.now(); // (or nobody has heard it)
    if (!isHost) greetHost(); // (it may be the page that has opened this window)
    connRef.current?.say(
      { type: "screen", ...aboutRef.current, ...more, deviceId: screenId.current },
      { key: "screen", life: more ? 0 : TAP_LIFE },
    );
  };
  const tellHost = useCallback((about) => {
    aboutRef.current = { ...aboutRef.current, ...about };
    introduce.current();
  }, []);
  useEffect(() => {
    const goodbye = () => introduce.current({ gone: true });
    window.addEventListener("pagehide", goodbye);
    const stop = ticking(SCREEN_BEAT, () => introduce.current());
    return () => {
      window.removeEventListener("pagehide", goodbye);
      stop();
    };
  }, []);

  // Host-remote: send a control command up to the host (ignored by the TV view), and what was to
  // be seen here when it was tapped.
  const sendCtrl = useCallback(
    (action, args) => {
      if (typeof action !== "string") return;
      const key = action === "volume" ? action : undefined; // a dragged slider: only the last position counts
      const seen = liveRef.current ? momentOf(liveRef.current) : null;
      connRef.current?.say(
        { type: "ctrl", action, args: args || {}, seen, deviceId: id.current },
        { key, life: TAP_LIFE },
      );
    },
    [connRef],
  );
  const { me, knock, leave } = useKnock({ connRef, lock: way?.lock, door });

  return {
    status,
    present,
    live,
    launching,
    alive,
    hostAux,
    edition,
    lockedBy: state?.lockedBy ?? null,
    buzzer,
    out,
    misses: state?.misses ?? 0,
    qKey: state?.qKey ?? null,
    opened: state?.opened ?? "",
    opens: state?.opens ?? null,
    screens: aboutScreens(state?.screens ?? []),
    tvWish: state?.tvWish ?? null,
    tvTest: state?.tvTest ?? "",
    tellHost,
    sendCtrl,
    sealed,
    show: state?.show ?? null,
    signs: state?.signs ?? null,
    names,
    // (whose picture it is: the host's, or that of a guest who streams as well)
    mine: way?.lock?.kind === "picture" ? HOST_DEVICE : (door?.row ?? null),
    hostNow,
    me,
    knock,
    leave,
  };
}

/**
 * On the TV's page: full screen, whoever asks for it. Its own button and keys, the host (whose press is
 * passed on to a window that the host's page has opened) and the remote.
 * @param {{tvWish: ?{id: string, on: boolean}, tellHost: Function}} room What usePresenterRoom returns.
 * @returns {{full: boolean, can: boolean, asked: boolean, set: (on: boolean) => void}} `asked` = somebody
 *   elsewhere wants it, but the browser only allows it after a press on this very page.
 */
export function useTvFull({ tvWish, tellHost }) {
  const [full, setFull] = useState(isFull);
  const [asked, setAsked] = useState(false);
  const can = canFull();
  const set = useCallback((on) => void goFull(on), []);
  const wanted = useCallback((on) => {
    goFull(on).then((done) => setAsked(on && !done && canFull()));
  }, []);

  useEffect(
    () =>
      onFull((now) => {
        setFull(now);
        if (now) setAsked(false);
      }),
    [],
  );
  useEffect(() => tellHost({ full, can }), [full, can, tellHost]);
  useEffect(() => onHelp(wanted), [wanted]);
  // (Without a wish there is nothing left to ask for: it has come true, or was taken back.)
  const wish = tvWish?.id;
  useEffect(() => {
    if (tvWish) wanted(tvWish.on);
    else setAsked(false);
  }, [wish, wanted]); // eslint-disable-line react-hooks/exhaustive-deps
  // Any press will do, wherever it lands.
  useEffect(() => {
    if (!asked) return;
    const press = (e) => e.key !== "Escape" && set(true);
    const events = ["click", "keydown"];
    for (const kind of events) window.addEventListener(kind, press, true);
    return () => events.forEach((kind) => window.removeEventListener(kind, press, true));
  }, [asked, set]);

  return { full, can, asked, set };
}

/**
 * What somebody answers. Buzzes, pins and answers are stamped with the question they're for, so the host can drop
 * a stale redelivery or a late tap that lands after the question already moved on.
 * @param {(message: object, opts: object) => void} send
 * @param {?object} state the host's
 * @returns {{buzz: (name?: string, saw?: object) => void, sendPin: Function, sendAnswer: Function, late: boolean}} `saw` =
 *   what somebody at home had to go by, see lib/stream/buzzer.js. An answer or a pin is there in no time. `late` = it
 *   isn't (and the page goes on trying)
 */
export function useReplies(send, state) {
  const qKey = useRef(null);
  qKey.current = state?.qKey ?? null;
  const [late, setLate] = useState(false);
  const lateTimer = useRef(0);
  const reply = useCallback((obj, opts) => send({ ...obj, qKey: qKey.current }, opts), [send]);
  const submit = useCallback(
    (obj) => {
      const onArrived = () => {
        clearTimeout(lateTimer.current);
        setLate(false);
      };
      onArrived(); // (whatever was under way before doesn't matter any more)
      lateTimer.current = setTimeout(() => setLate(true), LATE);
      reply(obj, { life: ANSWER_LIFE, onArrived });
    },
    [reply],
  );
  useEffect(() => () => clearTimeout(lateTimer.current), []);
  const buzz = useCallback((name, saw) => reply({ type: "buzz", name, ...saw }, { life: TAP_LIFE }), [reply]);
  const sendPin = useCallback((lat, lng) => submit({ type: "pin", lat, lng }), [submit]);
  const sendAnswer = useCallback((value) => submit({ type: "answer", value }), [submit]);
  return { buzz, sendPin, sendAnswer, late };
}

/** Phone-side room: join, buzz, submit a pin; mirrors the host's state. */
export function usePlayerRoom(code) {
  const [status, setStatus] = useState("connecting");
  const [state, setState] = useState(null); // { phase, qKey, lockedBy }
  const [edition, setEdition] = useState(null); // the host's skin (kept while the host is briefly gone)
  const [name, setName] = useState("");
  const [team, setTeam] = useState(null); // the id of the one we have joined
  const [created, setCreated] = useState(null); // relayed player-creation result { reqId, id } | null
  const pendingCreateRef = useRef(null); // reqId we're awaiting back from the host
  const joinRef = useRef(null); // our join message while we are in, null before and after
  const calm = useRef(false); // we have seen a time without a flight to the first round
  const connRef = useRef(null);
  const id = useRef(deviceId());

  const validCode = safeCode(code);

  useEffect(() => {
    if (!validCode) {
      setStatus("error");
      return;
    }
    const conn = enterRoom({
      code: validCode,
      listen: ["state"],
      onStatus: setStatus,
      // null = the host has left → fall back to the lobby screen.
      onMessage: (_channel, obj) => {
        const now = normalizeState(obj);
        if (now?.edition) setEdition(now.edition);
        if (now && !now.launch) calm.current = true;
        // (whoever comes in the middle of the flight waits until it is over)
        setState(now && { ...now, launch: now.launch && calm.current });
        // relayed player-creation result addressed to THIS device (matched by reqId).
        // The host only ever broadcasts a TERMINAL result — a real id, or an
        // explicit { failed:true } — so this never fires mid-flight.
        const mine = obj && obj.created ? obj.created[id.current] : null;
        if (
          mine &&
          typeof mine === "object" &&
          pendingCreateRef.current &&
          str(mine.reqId) === pendingCreateRef.current
        )
          setCreated({
            reqId: pendingCreateRef.current,
            id: typeof mine.id === "string" ? mine.id : null,
            failed: !!mine.failed,
          });
      },
    });
    connRef.current = conn;
    return () => conn.close();
  }, [validCode]);

  // Every kind of message has its own key: a newer one replaces one that is still under way.
  const send = useCallback((obj, opts) => {
    connRef.current?.say({ ...obj, deviceId: id.current }, { key: obj.type, ...opts });
  }, []);

  // The host lists who it knows. When we have joined but are missing there, our join got
  // lost (the host was not listening yet, or it was reloaded since): say it again.
  useEffect(() => {
    if (!joinRef.current || !state?.here || state.here.includes(id.current)) return;
    // (Without the passphrase there is no way in. A host that was loaded anew has to check ours once more.)
    if (state.needsPass && (!joinRef.current.pass || state.rejected.includes(id.current))) return;
    const timer = setTimeout(() => joinRef.current && send(joinRef.current), 1000);
    return () => clearTimeout(timer);
  }, [state, send]);

  const join = useCallback(
    (n, teamId, avatar, profileId = null, pass = null) => {
      const clean = str(n).trim() || "Player";
      setName(clean);
      setTeam(teamId || null);
      joinRef.current = {
        type: "join",
        name: clean,
        teamId: teamId || null,
        emoji: avatar?.emoji || null,
        color: avatar?.color || null,
        profileId: profileId || null, // links this phone to a persistent player profile (optional)
        pass: pass || null, // optional room passphrase (no-login join gate)
      };
      send(joinRef.current);
    },
    [send],
  );
  const { buzz: press, sendPin, sendAnswer, late } = useReplies(send, state);
  const buzz = useCallback(() => press(name), [press, name]);
  // `mayReturn`: the page is only being hidden. If it comes back, it joins again by itself.
  const leave = useCallback(
    ({ mayReturn = false } = {}) => {
      if (!mayReturn) joinRef.current = null;
      send({ type: "leave" }, { life: 0 }); // (only once: it must not arrive after we have come back)
    },
    [send],
  );

  // Ask the (admin-authed) host to create a player on our behalf — the only path
  // that can create a profile when the admin gate is on. The PIN is set later,
  // directly over TLS, never here (the broker is public). Returns the reqId.
  const requestCreate = useCallback(
    (fields) => {
      const reqId = uid();
      pendingCreateRef.current = reqId;
      setCreated(null);
      send({
        type: "createPlayer",
        reqId,
        name: fields?.name || "",
        emoji: fields?.emoji || null,
        color: fields?.color || null,
      });
      return reqId;
    },
    [send],
  );

  return {
    status,
    state,
    edition,
    name,
    team,
    deviceId: id.current,
    created,
    late,
    join,
    buzz,
    sendPin,
    sendAnswer,
    leave,
    requestCreate,
  };
}
