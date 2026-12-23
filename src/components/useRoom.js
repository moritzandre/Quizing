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
import { connectRoom, roomTopics, newRoomCode } from "../lib/realtime.js";
import {
  uid,
  num,
  str,
  strings,
  normalizePresent,
  normalizeLive,
  normalizeHostAux,
  normalizePhoneScores,
} from "../lib/model.js";
import { createPlayer, isSupabaseConfigured } from "../lib/supabase.js";
import { EDITIONS } from "../lib/edition.js";
import { PLAYER_COLORS, ALL_SPRITES } from "./ui.jsx";

/** Keep only a palette sprite-key/color from an (untrusted) phone join message. */
const safeSprite = (e) => (typeof e === "string" && ALL_SPRITES.includes(e) ? e : null);
const safeColor = (c) => (typeof c === "string" && PLAYER_COLORS.includes(c) ? c : null);
/** The skin the host is wearing, from an (untrusted) state message; null when it says nothing valid. */
const hostEdition = (msg) => (EDITIONS.includes(msg?.edition) ? msg.edition : null);

/** Phone phases that accept a submitted `answer` (used to drop post-reveal/idle taps). */
const ANSWER_PHASES = ["choice", "number", "text", "slider"];

/** An (untrusted) answer from a phone: a number or a short text, else null. */
const safeAnswer = (v) => (Number.isFinite(v) ? v : typeof v === "string" ? v.slice(0, 200) : null);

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

/** The last host room code (so a host reload can re-open the SAME room). */
export function loadSavedRoomCode() {
  try {
    const c = localStorage.getItem("quiznight.roomCode");
    return typeof c === "string" && /^[A-Za-z0-9]{3,12}$/.test(c) ? c : null;
  } catch {
    return null;
  }
}
function saveRoomCode(code) {
  try {
    if (code) localStorage.setItem("quiznight.roomCode", code);
    else localStorage.removeItem("quiznight.roomCode");
  } catch {
    /* storage unavailable — reopen just won't be possible */
  }
}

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
    const conn = connRef.current;
    if (!conn) return;
    conn.publish(
      conn.topics.state,
      {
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
      },
      { retain: true },
    );
  }, []);
  const pushStateRef = useRef(pushState);
  pushStateRef.current = pushState;
  // Confirm joins and leaves (pushState does nothing while the room is closed).
  useEffect(() => {
    pushStateRef.current();
  }, [participants]);
  // Mirror the live standings onto phones (so each player sees their own score
  // + rank). Re-asserts the retained state with the latest scores attached.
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
  // Flag the game as over on the retained state so phones can write their own
  // stat row (they have no `game` object). Pass null when leaving the end stage.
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

  /* The buzzer is open again, to all but those in `ids`. */
  const openBuzzer = useCallback((ids = []) => {
    lockedRef.current = null;
    setBuzz(null);
    outRef.current = ids;
    setOut(ids);
  }, []);

  // Stream the clean TV mirror: present = heavy/per-question, live = light/frequent.
  const pushPresent = useCallback((payload) => {
    const conn = connRef.current;
    if (conn) conn.publish(conn.topics.present, payload, { retain: true });
  }, []);
  const pushLive = useCallback((payload) => {
    const conn = connRef.current;
    if (conn) conn.publish(conn.topics.live, payload, { retain: true });
  }, []);
  // Host-only aux (e.g. the Who-Knows-More answer list) — only the host remote
  // subscribes to this topic, never the TV, so present/live stay leak-free.
  const pushHost = useCallback((payload) => {
    const conn = connRef.current;
    if (conn) conn.publish(conn.topics.host, payload, { retain: true });
  }, []);

  const enable = useCallback(
    (reuseCode) => {
      if (connRef.current) return;
      // Reuse a prior code (a host-reload reopen) so connected phones reconnect; else mint one.
      const c = typeof reuseCode === "string" && /^[A-Za-z0-9]{3,12}$/.test(reuseCode) ? reuseCode : newRoomCode();
      saveRoomCode(c);
      setCode(c);
      setEnabled(true);
      setStatus("connecting");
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
      setParticipants({});
      openBuzzer();
      setPins({});
      setAnswers({});
      connRef.current = connectRoom({
        code: c,
        subscribe: [roomTopics(c).up],
        // If the host tab closes ungracefully, the broker clears the retained
        // state so late/returning phones don't see a dead question.
        will: { topic: roomTopics(c).state, payload: "" },
        onStatus: (s) => {
          setStatus(s);
          if (s === "connected") pushStateRef.current(); // (re)assert retained state once connected
        },
        onMessage: (_topic, msg) => {
          if (!msg || !msg.deviceId) return;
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
              setParticipants((p) => {
                if (!(msg.deviceId in p)) return p;
                const n = { ...p };
                delete n[msg.deviceId];
                return n;
              });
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
                name: str(msg.name) || "Player",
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
              setParticipants((p) => {
                const n = { ...p };
                delete n[msg.deviceId];
                return n;
              });
            }, 3000);
          } else if (msg.type === "buzz") {
            // The host is the single arbiter — first message wins, no clock sync.
            if (phase === "buzz" && isCurrent && !lockedRef.current && !outRef.current.includes(msg.deviceId)) {
              lockedRef.current = msg.deviceId;
              const name = participantsRef.current[msg.deviceId]?.name || str(msg.name) || "Player";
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
                name: str(msg.name).trim() || "Player",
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
    },
    [openBuzzer],
  );

  const disable = useCallback(() => {
    const conn = connRef.current;
    if (conn) {
      conn.clearRetained(conn.topics.state);
      conn.clearRetained(conn.topics.present);
      conn.clearRetained(conn.topics.live);
      conn.clearRetained(conn.topics.host);
      conn.close();
    }
    saveRoomCode(null);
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

  // Tear down on unmount — clear retained topics first so they don't strand phones/TVs.
  useEffect(
    () => () => {
      Object.values(leaveTimersRef.current).forEach(clearTimeout);
      const c = connRef.current;
      if (c) {
        c.clearRetained(c.topics.state);
        c.clearRetained(c.topics.present);
        c.clearRetained(c.topics.live);
        c.clearRetained(c.topics.host);
        c.close();
      }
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
    status,
    participants,
    buzz,
    out,
    pins,
    answers,
    commands,
    enable,
    disable,
    arm,
    resetBuzz,
    passBuzz,
    freeBuzz,
    collectPins,
    clearPins,
    collectAnswers,
    lobby,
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
 * TV-side room: read-only mirror of the host for #/present/<code>. Subscribes to
 * the present (heavy) + live (light) topics and the lean state topic — the
 * latter clearing (empty body) signals the host left, so the TV can wait.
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
  const id = useRef(deviceId());

  const validCode = typeof code === "string" && /^[A-Za-z0-9]{3,12}$/.test(code) ? code : null;

  useEffect(() => {
    if (!validCode) {
      setStatus("error");
      return;
    }
    const topics = roomTopics(validCode);
    // The host remote also reads the host-only topic (reveal aids the TV never sees).
    const subscribe = isHost
      ? [topics.present, topics.live, topics.state, topics.host]
      : [topics.present, topics.live, topics.state];
    const conn = connectRoom({
      code: validCode,
      subscribe,
      onStatus: setStatus,
      onMessage: (topic, msg) => {
        if (topic === topics.present) setPresent(msg ? normalizePresent(msg) : null);
        else if (topic === topics.live) setLive(msg ? normalizeLive(msg) : null);
        else if (topic === topics.state) {
          setAlive(!!msg); // empty retained body = host gone
          const by = typeof msg?.lockedBy === "string" ? msg.lockedBy : null;
          const wrong = strings(msg?.out);
          const entities = by || wrong.length ? normalizePhoneScores(msg.scores) : [];
          setLockedBy(by);
          setBuzzer(entities.find((s) => s.deviceIds.includes(by)) || null);
          setOut(entities.filter((s) => s.deviceIds.some((d) => wrong.includes(d))).map((s) => s.id));
          setMisses(num(msg?.misses, 0));
          setEdition((was) => hostEdition(msg) || was);
        } else if (topic === topics.host) setHostAux(msg ? normalizeHostAux(msg) : null);
      },
    });
    connRef.current = conn;
    return () => conn.close();
  }, [validCode, isHost]);

  // Host-remote: send a control command up to the host (ignored by the TV view).
  const sendCtrl = useCallback((action, args) => {
    const conn = connRef.current;
    if (!conn || typeof action !== "string") return;
    const key = action === "volume" ? action : undefined; // a dragged slider: only the last position counts
    conn.publish(conn.topics.up, { type: "ctrl", action, args: args || {}, deviceId: id.current }, { key });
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
  const [created, setCreated] = useState(null); // relayed player-creation result { reqId, id } | null
  const pendingCreateRef = useRef(null); // reqId we're awaiting back from the host
  const joinRef = useRef(null); // our join message while we are in, null before and after
  const connRef = useRef(null);
  const id = useRef(deviceId());

  // A room code is used as an MQTT topic segment — only allow the safe alphabet.
  const validCode = typeof code === "string" && /^[A-Za-z0-9]{3,12}$/.test(code) ? code : null;

  useEffect(() => {
    if (!validCode) {
      setStatus("error");
      return;
    }
    const conn = connectRoom({
      code: validCode,
      subscribe: [roomTopics(validCode).state],
      onStatus: setStatus,
      // null = cleared retained state (host left) → fall back to the lobby screen.
      onMessage: (_topic, msg) => {
        const obj = msg && typeof msg === "object" && !Array.isArray(msg) ? msg : null;
        setEdition((was) => hostEdition(obj) || was);
        setState(
          obj
            ? {
                phase: str(obj.phase) || "idle",
                here: Array.isArray(obj.here) ? strings(obj.here) : null,
                round: Number.isInteger(obj.round) && obj.round >= 0 ? obj.round : 0,
                qKey: obj.qKey ?? null,
                asked: str(obj.asked),
                quick: !!obj.quick,
                lockedBy: obj.lockedBy ?? null,
                out: strings(obj.out),
                misses: num(obj.misses, 0),
                retry: !!obj.retry,
                teams: Array.isArray(obj.teams) ? obj.teams : null,
                options: Array.isArray(obj.options) ? obj.options : null,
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

  const send = useCallback((obj) => {
    const conn = connRef.current;
    if (conn) conn.publish(conn.topics.up, { ...obj, deviceId: id.current });
  }, []);

  // The host lists who it knows. When we have joined but are missing there, our join got
  // lost (the host was not listening yet, or it was reloaded since): say it again.
  useEffect(() => {
    if (!joinRef.current || !state?.here || state.here.includes(id.current)) return;
    if (state.needsPass && !state.admitted.includes(id.current)) return; // the passphrase comes first
    const timer = setTimeout(() => joinRef.current && send(joinRef.current), 1000);
    return () => clearTimeout(timer);
  }, [state, send]);

  const join = useCallback(
    (n, teamId, avatar, profileId = null, pass = null) => {
      const clean = str(n).trim() || "Player";
      setName(clean);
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
  const reply = useCallback((obj) => send({ ...obj, qKey: stateRef.current?.qKey ?? null }), [send]);
  const buzz = useCallback(() => reply({ type: "buzz", name }), [reply, name]);
  const sendPin = useCallback((lat, lng) => reply({ type: "pin", lat, lng }), [reply]);
  const sendAnswer = useCallback((value) => reply({ type: "answer", value }), [reply]);
  // `mayReturn`: the page is only being hidden. If it comes back, it joins again by itself.
  const leave = useCallback(
    ({ mayReturn = false } = {}) => {
      if (!mayReturn) joinRef.current = null;
      send({ type: "leave" });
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
    deviceId: id.current,
    created,
    join,
    buzz,
    sendPin,
    sendAnswer,
    leave,
    requestCreate,
  };
}
