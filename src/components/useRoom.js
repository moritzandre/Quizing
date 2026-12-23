/* ====================================================================
   ROOM HOOKS (React bindings over lib/realtime)
   --------------------------------------------------------------------
   useHostRoom: the host owns the room, is the single arbiter of who
   buzzed first, and collects phone-placed map pins.
   usePlayerRoom: a phone joins a room, buzzes, and submits a pin.
   Player id === deviceId, so buzz/pin events map straight onto game
   players seeded from the room roster.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { enterRoom, newRoomCode, openRoom } from "../lib/realtime.js";
import {
  uid,
  num,
  str,
  strings,
  normalizePresent,
  normalizeLive,
  normalizeHostAux,
  normalizePhoneScores,
  momentOf,
} from "../lib/model.js";
import { holdRoom, isRoomHeld } from "../lib/roomTab.js";
import { createPlayer, isSupabaseConfigured } from "../lib/supabase.js";
import { EDITIONS } from "../lib/edition.js";
import { PLAYER_COLORS, ALL_SPRITES } from "./ui.jsx";

/** Keep only a palette sprite-key/color from an (untrusted) phone join message. */
const safeSprite = (e) => (typeof e === "string" && ALL_SPRITES.includes(e) ? e : null);
const safeColor = (c) => (typeof c === "string" && PLAYER_COLORS.includes(c) ? c : null);
/** The skin the host is wearing, from an (untrusted) state message; null when it says nothing valid. */
const hostEdition = (msg) => (EDITIONS.includes(msg?.edition) ? msg.edition : null);

/** How long (ms) a buzz or a command of the remote is worth sending again: later it would only surprise. */
const TAP_LIFE = 4000;
/** An answer or a pin counts for as long as its question is open, and only for that one (the host sees to it). */
const ANSWER_LIFE = 600_000;
/** After this long (ms) without a confirmation, the phone says that it is still on its way. */
const LATE = 2500;

/** Phone phases that accept a submitted `answer` (used to drop post-reveal/idle taps). */
const ANSWER_PHASES = ["choice", "number", "text", "slider"];
/** All the phases in which a phone has something to do. */
const PHASES = ["buzz", "map", ...ANSWER_PHASES];

/** What somebody on a phone goes by (untrusted). */
const safeName = (raw) => str(raw).trim().slice(0, 40) || "Player";

/** An (untrusted) answer from a phone: a number or a short text, else null. */
const safeAnswer = (v) => (Number.isFinite(v) ? v : typeof v === "string" ? v.slice(0, 200) : null);

/** The teams to pick from, from an (untrusted) state message; null = everybody plays alone. */
const safeTeams = (raw) =>
  Array.isArray(raw)
    ? raw
        .filter((tm) => str(tm?.id) && str(tm.name))
        .map(({ id, name, color }) => ({ id, name, color: str(color) || null }))
    : null;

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

/** A room code is part of an MQTT topic, so only a safe alphabet will do. */
const safeCode = (c) => (typeof c === "string" && /^[A-Za-z0-9]{3,12}$/.test(c) ? c : null);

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
  const roundRef = useRef(0); // which round the game is in (0-based): the scenery travels along
  const roomPassRef = useRef(null); // optional join passphrase (host-set, never broadcast)
  const admittedRef = useRef(new Set()); // deviceIds that passed the passphrase
  const rejectedRef = useRef(new Set()); // deviceIds that sent a wrong passphrase
  const createdRef = useRef({}); // deviceId -> { reqId, id } | { reqId, id:null, failed:true } — RESOLVED relayed creates
  const inFlightCreatesRef = useRef({}); // deviceId -> reqId currently mid-create (NOT broadcast, idempotency only)
  const knownDevicesRef = useRef(null); // Set of deviceIds linked to a scoring entity (null = not in a game / no gating)
  const participantsRef = useRef({});
  participantsRef.current = participants;

  const pushState = useCallback(() => {
    connRef.current?.say("state", {
      ...phaseRef.current,
      here: Object.keys(participantsRef.current), // who we know; a phone missing here joins again
      lockedBy: lockedRef.current,
      ...(outRef.current.length ? { out: outRef.current } : {}),
      ...(missesRef.current ? { misses: missesRef.current } : {}),
      ...(editionRef.current ? { edition: editionRef.current } : {}),
      round: roundRef.current,
      ...(scoresRef.current ? { scores: scoresRef.current } : {}),
      ...(endInfoRef.current ? { ended: true, ...endInfoRef.current } : {}),
      // never broadcast the passphrase itself — only that one is required, plus
      // which devices have been admitted/rejected (random deviceIds, not sensitive).
      ...(roomPassRef.current
        ? { needsPass: true, admitted: [...admittedRef.current], rejected: [...rejectedRef.current] }
        : {}),
      // results of relayed player-creation, keyed by the requesting deviceId
      // (just { reqId, id } — no PII; the PIN never travels through the broker).
      ...(Object.keys(createdRef.current).length ? { created: createdRef.current } : {}),
    });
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
  // Tell the room which edition (classic / xmas) to wear.
  const setEdition = useCallback((edition) => {
    if (editionRef.current === edition) return;
    editionRef.current = edition;
    pushStateRef.current();
  }, []);
  // Tell phones which round it is (0-based), so their scenery comes along.
  const setRound = useCallback((ri) => {
    if (roundRef.current === ri) return;
    roundRef.current = ri;
    pushStateRef.current();
  }, []);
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

  /* The buzzer is open again, to all but those in `ids`. */
  const openBuzzer = useCallback((ids = []) => {
    lockedRef.current = null;
    setBuzz(null);
    outRef.current = ids;
    setOut(ids);
  }, []);

  // Stream the clean TV mirror: present = heavy/per-question, live = light/frequent.
  const pushPresent = useCallback((payload) => connRef.current?.say("present", payload), []);
  const pushLive = useCallback((payload) => connRef.current?.say("live", payload), []);
  // Host-only aux (e.g. the Who-Knows-More answer list): only the host remote
  // listens to this channel, never the TV, so present/live stay leak-free.
  const pushHost = useCallback((payload) => connRef.current?.say("host", payload), []);

  const enable = useCallback(
    (reuseCode) => {
      if (connRef.current) return;
      // Reuse a prior code (a host-reload reopen) so connected phones reconnect; else mint one.
      const again = safeCode(reuseCode);
      const c = again || newRoomCode();
      if (!again) keep(PASS, null);
      keepRoom(c);
      letGoRef.current = holdRoom(c);
      setCode(c);
      setEnabled(true);
      setStatus("connecting");
      phaseRef.current = { phase: "idle", qKey: null };
      missesRef.current = 0;
      scoresRef.current = null;
      endInfoRef.current = null;
      roomPassRef.current = again ? recall(PASS) : null;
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
        onStatus: setStatus,
        onMessage: (msg) => {
          if (!msg.deviceId) return;
          // Optional passphrase gate: ignore player actions from devices that
          // haven't been admitted (joined with the correct passphrase).
          if (
            roomPassRef.current &&
            !admittedRef.current.has(msg.deviceId) &&
            (msg.type === "buzz" || msg.type === "pin" || msg.type === "answer")
          )
            return;
          // Once a game is under way, only devices linked to a scoring entity (set at
          // Start, mirrored via setKnownDevices) may buzz/pin/answer. A phone that joins
          // after Start — or a member on a swapped/wiped phone with a fresh deviceId — is
          // not in any team's deviceIds, so ignore its input rather than let it hijack the
          // buzzer or spam answers it can never be scored for. null = lobby, no gating.
          if (
            knownDevicesRef.current &&
            !knownDevicesRef.current.has(msg.deviceId) &&
            (msg.type === "buzz" || msg.type === "pin" || msg.type === "answer")
          )
            return;
          // What a phone sends is meant for the question it sees: a stale redelivery, or a late tap
          // that lands after the host moved on, must not count for the next one.
          const { phase, qKey } = phaseRef.current;
          const isCurrent = msg.qKey == null || str(msg.qKey) === qKey;
          if (msg.type === "join") {
            // Passphrase check: a wrong passphrase is rejected — drop from admitted
            // AND from the roster, so a device that lost access (e.g. the host
            // changed the passphrase) can't linger and get seeded as an entity.
            if (roomPassRef.current && str(msg.pass) !== roomPassRef.current) {
              admittedRef.current.delete(msg.deviceId);
              rejectedRef.current.add(msg.deviceId);
              forget([msg.deviceId]);
              pushStateRef.current();
              return;
            }
            if (roomPassRef.current) {
              admittedRef.current.add(msg.deviceId);
              rejectedRef.current.delete(msg.deviceId);
            }
            // A re-join (e.g. reload) cancels a just-fired `leave` for this device,
            // so a stale pagehide `leave` arriving after the new `join` can't drop us.
            if (leaveTimersRef.current[msg.deviceId]) {
              clearTimeout(leaveTimersRef.current[msg.deviceId]);
              delete leaveTimersRef.current[msg.deviceId];
            }
            setParticipants((p) => ({
              ...p,
              [msg.deviceId]: {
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
            if (leaveTimersRef.current[msg.deviceId]) clearTimeout(leaveTimersRef.current[msg.deviceId]);
            leaveTimersRef.current[msg.deviceId] = setTimeout(() => {
              delete leaveTimersRef.current[msg.deviceId];
              forget([msg.deviceId]);
            }, 3000);
          } else if (msg.type === "buzz") {
            // The host is the single arbiter — first message wins, no clock sync.
            if (phase === "buzz" && isCurrent && !lockedRef.current && !outRef.current.includes(msg.deviceId)) {
              lockedRef.current = msg.deviceId;
              const name = participantsRef.current[msg.deviceId]?.name || safeName(msg.name);
              setBuzz({ deviceId: msg.deviceId, name });
              pushStateRef.current();
            }
          } else if (
            msg.type === "pin" &&
            phase === "map" &&
            isCurrent &&
            Number.isFinite(msg.lat) &&
            Number.isFinite(msg.lng)
          ) {
            // Re-insert at the end so a team's LAST-to-act pin wins (mapByEntity keeps the
            // last-inserted device per entity). A plain overwrite would keep the earlier
            // teammate's slot position, making an older teammate's pin win a revision.
            setPins((p) => {
              const n = { ...p };
              delete n[msg.deviceId];
              n[msg.deviceId] = { lat: msg.lat, lng: msg.lng };
              return n;
            });
          } else if (msg.type === "answer" && ANSWER_PHASES.includes(phase) && isCurrent) {
            const value = safeAnswer(msg.value);
            if (value == null) return;
            // Re-insert at the end so a team's LAST-to-act answer wins (see the pin note).
            setAnswers((a) => {
              const n = { ...a };
              delete n[msg.deviceId];
              n[msg.deviceId] = value;
              return n;
            });
          } else if (msg.type === "ctrl" && typeof msg.action === "string") {
            // A host-remote phone is driving the game; APPEND to a FIFO (bumped id so
            // repeated identical actions still re-fire). A queue — not a single slot —
            // so two commands delivered in the same tick (e.g. coalesced WS frames)
            // are both applied in order rather than the first being overwritten/lost.
            cmdIdRef.current += 1;
            const cmd = {
              id: cmdIdRef.current,
              action: msg.action,
              args: msg.args && typeof msg.args === "object" ? msg.args : {},
              seen: str(msg.seen),
            };
            setCommands((cs) => [...cs, cmd].slice(-50)); // bounded so it can't grow unbounded
          } else if (msg.type === "createPlayer" && isSupabaseConfigured) {
            // Relay player creation through the host. create_player is admin-only
            // server-side, so this only ever succeeds because the host is signed in
            // as an admin — i.e. players can self-create, but only inside a room an
            // admin is hosting. The PIN is intentionally NOT relayed (it would cross
            // the public broker); the phone sets it afterwards directly over TLS.
            const reqId = str(msg.reqId);
            const dev = msg.deviceId;
            const resolved = createdRef.current[dev];
            const inflight = inFlightCreatesRef.current[dev];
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
              inFlightCreatesRef.current = { ...inFlightCreatesRef.current, [dev]: reqId };
              const fields = {
                name: safeName(msg.name),
                emoji: safeSprite(msg.emoji),
                color: safeColor(msg.color),
              };
              const settle = (id) => {
                if (inFlightCreatesRef.current[dev] === reqId) {
                  const n = { ...inFlightCreatesRef.current };
                  delete n[dev];
                  inFlightCreatesRef.current = n;
                }
                createdRef.current = {
                  ...createdRef.current,
                  [dev]: id ? { reqId, id } : { reqId, id: null, failed: true },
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
      });
      pushStateRef.current(); // (goes out as soon as the connection is up)
    },
    [openBuzzer, forget],
  );
  /* Bring back a room that was open before: whoever was in it finds their way back by themselves. */
  const reopen = useCallback(
    async (lastCode) => {
      if (lastCode && !connRef.current && !(await isRoomHeld(lastCode))) enable(lastCode);
    },
    [enable],
  );

  const disable = useCallback(() => {
    connRef.current?.close();
    letGoRef.current?.();
    keepRoom(null);
    keep(PASS, null);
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
    Object.values(leaveTimersRef.current).forEach(clearTimeout);
    leaveTimersRef.current = {};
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

  useEffect(
    () => () => {
      Object.values(leaveTimersRef.current).forEach(clearTimeout);
      connRef.current?.close();
      letGoRef.current?.();
    },
    [],
  );

  // `retry`: there are hints to come, after which everybody may try again (the phones say so).
  const arm = useCallback(
    (qKey, { retry = false } = {}) => {
      // Carry the team list forward (like idle) so a phone joining mid-game in a teams
      // game still gets the picker and joined phones keep their team identity/avatar.
      phaseRef.current = { phase: "buzz", qKey, asked: uid(), retry, teams: phaseRef.current.teams || null };
      missesRef.current = 0;
      openBuzzer();
      pushState();
    },
    [pushState, openBuzzer],
  );
  const resetBuzz = useCallback(() => {
    openBuzzer();
    pushState();
  }, [pushState, openBuzzer]);
  // Whoever has the buzzer was wrong. The others may try now, and once nobody is left, everybody.
  const passBuzz = useCallback(
    (deviceIds) => {
      if (!deviceIds.includes(lockedRef.current)) return; // somebody else has it by now
      const known = knownDevicesRef.current;
      const inRoom = Object.keys(participantsRef.current).filter((d) => !known || known.has(d));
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
      pushState();
    },
    [pushState],
  );
  const clearPins = useCallback(() => setPins({}), []);
  // Collect typed phone answers (choice index / number); `opts` may carry the
  // phase ("choice"|"number"), the option labels phones should render, and `quick`
  // when a quick answer earns extra.
  const collectAnswers = useCallback(
    (qKey, opts = {}) => {
      phaseRef.current = {
        phase: opts.phase || "choice",
        qKey,
        asked: uid(),
        quick: !!opts.quick,
        options: opts.options || null,
        teams: phaseRef.current.teams || null,
      };
      setAnswers({});
      pushState();
    },
    [pushState],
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
  // Register the deviceIds linked to a scoring entity (called by PlayView once a game
  // is running). buzz/pin/answer from any other device are then ignored. Pass null to
  // stop gating (back in the lobby / no game).
  const setKnownDevices = useCallback((ids) => {
    knownDevicesRef.current = Array.isArray(ids) ? new Set(ids.filter(Boolean)) : null;
  }, []);

  return {
    enabled,
    code,
    link: code ? joinLink(code) : "",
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

/**
 * TV-side room: read-only mirror of the host for #/present/<code>. Follows the
 * present (heavy) + live (light) channels and the lean state channel: when there
 * is nothing on the latter, the host has left, and the TV can wait.
 * All payloads are validated; the broker is never trusted.
 */
export function usePresenterRoom(code, opts = {}) {
  const isHost = !!opts.host;
  const [status, setStatus] = useState("connecting");
  const [present, setPresent] = useState(null);
  const [live, setLive] = useState(null);
  const [alive, setAlive] = useState(true);
  const [hostAux, setHostAux] = useState(null); // host-remote only (whoknows answer list, …)
  const [edition, setEdition] = useState(null); // the host's skin (kept while the host is briefly gone)
  const [lockedBy, setLockedBy] = useState(null); // who holds the buzzer (a deviceId) …
  const [buzzer, setBuzzer] = useState(null); // … and the player or team it scores for, from the standings
  const [out, setOut] = useState([]); // the players or teams that were wrong and have to wait (ids) …
  const [misses, setMisses] = useState(0); // … and how many wrong answers there were to this question
  const connRef = useRef(null);
  const liveRef = useRef(null);
  liveRef.current = live;
  const id = useRef(deviceId());

  const validCode = safeCode(code);

  useEffect(() => {
    if (!validCode) {
      setStatus("error");
      return;
    }
    const conn = enterRoom({
      code: validCode,
      // The host remote also reads the host-only channel (reveal aids the TV never sees).
      listen: ["present", "live", "state", ...(isHost ? ["host"] : [])],
      onStatus: setStatus,
      onMessage: (channel, msg) => {
        if (channel === "present") setPresent(msg ? normalizePresent(msg) : null);
        else if (channel === "live") setLive(msg ? normalizeLive(msg) : null);
        else if (channel === "state") {
          setAlive(!!msg); // nothing = the host is gone
          const by = typeof msg?.lockedBy === "string" ? msg.lockedBy : null;
          const wrong = strings(msg?.out);
          const entities = by || wrong.length ? normalizePhoneScores(msg.scores) : [];
          setLockedBy(by);
          setBuzzer(entities.find((s) => s.deviceIds.includes(by)) || null);
          setOut(entities.filter((s) => s.deviceIds.some((d) => wrong.includes(d))).map((s) => s.id));
          setMisses(num(msg?.misses, 0));
          setEdition((was) => hostEdition(msg) || was);
        } else if (channel === "host") setHostAux(msg ? normalizeHostAux(msg) : null);
      },
    });
    connRef.current = conn;
    return () => conn.close();
  }, [validCode, isHost]);

  // Host-remote: send a control command up to the host (ignored by the TV view), and what was to
  // be seen here when it was tapped.
  const sendCtrl = useCallback((action, args) => {
    if (typeof action !== "string") return;
    const key = action === "volume" ? action : undefined; // a dragged slider: only the last position counts
    const seen = liveRef.current ? momentOf(liveRef.current) : null;
    connRef.current?.say(
      { type: "ctrl", action, args: args || {}, seen, deviceId: id.current },
      { key, life: TAP_LIFE },
    );
  }, []);

  return { status, present, live, alive, hostAux, edition, lockedBy, buzzer, out, misses, sendCtrl };
}

/** Phone-side room: join, buzz, submit a pin; mirrors the host's state. */
export function usePlayerRoom(code) {
  const [status, setStatus] = useState("connecting");
  const [state, setState] = useState(null); // { phase, qKey, lockedBy }
  const stateRef = useRef(null);
  stateRef.current = state;
  const [edition, setEdition] = useState(null); // the host's skin (kept while the host is briefly gone)
  const [name, setName] = useState("");
  const [team, setTeam] = useState(null); // the id of the one we have joined
  const [created, setCreated] = useState(null); // relayed player-creation result { reqId, id } | null
  const pendingCreateRef = useRef(null); // reqId we're awaiting back from the host
  const joinRef = useRef(null); // our join message while we are in, null before and after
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
        setEdition((was) => hostEdition(obj) || was);
        setState(
          obj
            ? {
                phase: PHASES.includes(obj.phase) ? obj.phase : "idle",
                here: Array.isArray(obj.here) ? strings(obj.here) : null,
                round: Number.isInteger(obj.round) && obj.round >= 0 ? obj.round : 0,
                qKey: str(obj.qKey) || null,
                asked: str(obj.asked),
                quick: !!obj.quick,
                lockedBy: str(obj.lockedBy) || null,
                out: strings(obj.out),
                misses: num(obj.misses, 0),
                retry: !!obj.retry,
                teams: safeTeams(obj.teams),
                options: strings(obj.options),
                mapTile: obj.mapTile === "satellite" ? "satellite" : "map",
                scores: normalizePhoneScores(obj.scores),
                ended: !!obj.ended,
                gameId: str(obj.gameId),
                quizTitle: str(obj.quizTitle),
                mode: obj.mode === "teams" ? "teams" : "solo",
                needsPass: !!obj.needsPass,
                admitted: strings(obj.admitted),
                rejected: strings(obj.rejected),
              }
            : null,
        );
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
  // Buzzes, pins and answers are stamped with the question they're for, so the host can drop
  // a stale redelivery or a late tap that lands after the question already moved on.
  const reply = useCallback((obj, opts) => send({ ...obj, qKey: stateRef.current?.qKey ?? null }, opts), [send]);
  const buzz = useCallback(() => reply({ type: "buzz", name }, { life: TAP_LIFE }), [reply, name]);
  // An answer or a pin is there in no time. If it isn't, the phone says so (and goes on trying).
  const [late, setLate] = useState(false);
  const lateTimer = useRef(0);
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
  const sendPin = useCallback((lat, lng) => submit({ type: "pin", lat, lng }), [submit]);
  const sendAnswer = useCallback((value) => submit({ type: "answer", value }), [submit]);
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
