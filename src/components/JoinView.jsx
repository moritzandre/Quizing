/* ====================================================================
   JOIN VIEW (phone) — pick/create a player, buzz, pin, answer, guess
   --------------------------------------------------------------------
   When the optional Supabase playerbase is configured, the pre-join step
   is a SHARED player picker (choose an existing player — entering a PIN if
   it's locked — or create one). Unconfigured, it's the classic type-a-name
   form. The in-game views (HUD/buzz/map/choice/number/leaderboard) are the
   same either way. Reconnects on reload; writes a stat row at game end.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import {
  Radio,
  Wifi,
  WifiOff,
  Check,
  MapPin,
  ListChecks,
  Hash,
  Keyboard,
  SlidersHorizontal,
  Loader2,
  Trophy,
  LogOut,
  Lock,
  Plus,
  BarChart3,
  ChevronLeft,
  Zap,
  X,
} from "lucide-react";
import { usePlayerRoom } from "./useRoom.js";
import { usePlayerbase } from "./usePlayerbase.js";
import {
  FOCUS,
  BAR,
  ON_SCENE,
  PLATE,
  SCENE_PLATE,
  POINTS_FLIGHT,
  inputCls,
  cardCls,
  Button,
  Avatar,
  AnimatedNumber,
  Rank,
  ScoreGain,
  Words,
  PLAYER_COLORS,
  spritesFor,
} from "./ui.jsx";
import { buildResultRow, leadersOf, normText, rankStandings } from "../lib/model.js";
import { loadJSON, saveJSON, removeKey } from "../lib/storage.js";
import { playSound } from "../lib/sound.js";
import { emitCue } from "../lib/cues.js";
import { DEPARTURE, crewOf } from "../lib/launch.js";
import Countdown from "./Countdown.jsx";
import Glide from "./Glide.jsx";
import Swap from "./Swap.jsx";
import LeafletMap from "./LeafletMap.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition, useFollowEdition } from "./EditionProvider.jsx";
import { useAwake } from "./useAwake.js";
import { AvatarGlobe, Backdrop, BigBuzzer, Confetti, FirstBadge } from "./kit.jsx";
import NumberField from "./NumberField.jsx";

/** Stable small hash → spread default avatars so unconfigured phones still differ. */
const hashIdx = (s, n) => {
  let h = 0;
  for (let i = 0; i < (s || "").length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % n;
};

/**
 * Standalone phone page reached via #/join/<code> (the host's QR).
 * @param {object} props
 * @param {string} props.code Room code from the URL.
 */
export default function JoinView({ code }) {
  const { t } = useI18n();
  const room = usePlayerRoom(code);
  useFollowEdition(room.edition); // the phone wears what the host's screen wears
  const { edition } = useEdition();
  const pb = usePlayerbase(); // optional shared playerbase (Supabase, gated)
  const [draftName, setDraftName] = useState("");
  const [teamId, setTeamId] = useState(null);
  const sprites = spritesFor(edition);
  const [pickedEmoji, setPickedEmoji] = useState(() => sprites[hashIdx(room.deviceId, sprites.length)]);
  const [pickedColor, setPickedColor] = useState(() => PLAYER_COLORS[hashIdx(room.deviceId, PLAYER_COLORS.length)]);
  const [joined, setJoined] = useState(false);
  const [lastJoin, setLastJoin] = useState(null); // cached join for reconnect-on-reload
  const [myPin, setMyPin] = useState(null);
  const [pinSent, setPinSent] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [answerSent, setAnswerSent] = useState(false);
  const [passInput, setPassInput] = useState(""); // room join passphrase the player types
  // playerbase pre-join flow
  const [reselect, setReselect] = useState(false); // show the picker even if a player is chosen
  const [creating, setCreating] = useState(false); // in the "new player" sub-form
  const [newPin, setNewPin] = useState(""); // optional PIN when creating
  const [createBusy, setCreateBusy] = useState(false); // awaiting the host's relayed creation
  const [guestNote, setGuestNote] = useState(false); // creation couldn't be saved → playing as guest
  const createTimerRef = useRef(null); // relay timeout (host offline / not admin)
  const pendingReqRef = useRef(null); // the reqId of the create we're awaiting
  const resolvedReqRef = useRef(null); // the reqId we've already finished (created or guest)
  const [pinFor, setPinFor] = useState(null); // a locked player awaiting its PIN
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);
  const [savedStats, setSavedStats] = useState(false);

  const phase = room.state?.phase || "idle";
  const qKey = room.state?.qKey;
  const asked = room.state?.asked; // a new one whenever a question is put, even the same one again
  const mapTile = room.state?.mapTile === "satellite" ? "satellite" : "map";
  const lockedBy = room.state?.lockedBy || null;
  const teams = room.state?.teams || null; // (a list of them = this is a team game)
  const team = teams?.find((tm) => tm.id === teamId)?.id || null; // the one we have picked, if it still is there
  const options = room.state?.options || [];
  // Optional no-login join gate: the host set a passphrase; we must enter it.
  const needsPass = !!room.state?.needsPass;
  const admitted = (room.state?.admitted || []).includes(room.deviceId);
  const rejected = (room.state?.rejected || []).includes(room.deviceId);

  // Live standings mirrored from the host: find our own entity (by deviceId) to
  // show score + rank, and the sorted list for the between-questions leaderboard.
  const ranked = rankStandings(room.state?.scores);
  const leaders = leadersOf(ranked);
  const myEntity = ranked.find((e) => (e.deviceIds || []).includes(room.deviceId)) || null;
  const myScore = myEntity ? myEntity.score : null;
  const myRank = myEntity ? myEntity.place + 1 : null;

  // A new question: our last pin and answer are history. When it is the same one again, the host's
  // page has been loaded anew and doesn't know them any more, so we tell it once more.
  const askedOf = useRef(null);
  useEffect(() => {
    if (!room.state || (needsPass && !admitted)) return; // the host is away for a moment, or has to let us in first
    const again = qKey != null && askedOf.current === qKey;
    askedOf.current = qKey;
    if (again) {
      if (pinSent) room.sendPin(myPin.lat, myPin.lng);
      if (answerSent) room.sendAnswer(answer);
      return;
    }
    setMyPin(null);
    setPinSent(false);
    setAnswer(null);
    setAnswerSent(false);
  }, [qKey, asked, needsPass, admitted]); // eslint-disable-line react-hooks/exhaustive-deps

  // Celebrate a points gain: stars fly up to our score, and when they land it counts up
  // to a coin's sound (or a climb, if our rank improved). Tracks the previous score/rank
  // across renders.
  const prevRef = useRef({ score: null, rank: null });
  const myId = myEntity?.id;
  useEffect(() => {
    if (myScore == null) return;
    const prev = prevRef.current;
    const climbed = prev.rank != null && myRank != null && myRank < prev.rank;
    prevRef.current = { score: myScore, rank: myRank };
    const delta = myScore - (prev.score ?? myScore);
    if (!delta) return;
    emitCue(delta > 0 ? "points" : "lost", { id: myId, delta });
    if (delta > 0) setTimeout(() => playSound(climbed ? "levelup" : "coin"), POINTS_FLIGHT);
  }, [myScore, myRank, myId]);

  // The scenery travels along with the host's: there at once when we tune in, then with a
  // flight from round to round. To the first one, everybody flies together (`launching`).
  const world = room.state?.round;
  const waiting = world === DEPARTURE; // the first round is still to come
  const launching = waiting && room.state.launch;
  const ended = !!room.state?.ended;
  const worldRef = useRef(null);
  useEffect(() => {
    if (world == null) return;
    const was = worldRef.current;
    const flies = was != null && was !== DEPARTURE && was !== world && !waiting && !ended;
    emitCue(flies ? "warp" : "here", { n: world, over: ended });
    worldRef.current = world;
  }, [world, waiting, ended]);
  const flew = useRef(false);
  useEffect(() => {
    if (launching) emitCue("launch");
    else if (flew.current && waiting) emitCue("here", { n: DEPARTURE }); // the host has broken it off
    flew.current = launching;
  }, [launching]); // eslint-disable-line react-hooks/exhaustive-deps

  // The winner's phone celebrates with them.
  const won = ended && ranked.length > 1 && leaders.includes(myEntity);
  useEffect(() => {
    if (won) playSound("win");
  }, [won]);

  // Nobody wants to unlock their phone first when it's about being the fastest.
  useAwake(joined && !ended);

  // Tell the host we're gone when the tab/app closes, so the roster shrinks.
  const leaveRef = useRef(room.leave);
  leaveRef.current = room.leave;
  useEffect(() => {
    if (!joined) return;
    const onHide = () => leaveRef.current?.({ mayReturn: true });
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [joined]);

  // Remember the last successful join, so a reload can reconnect us silently.
  useEffect(() => {
    loadJSON("lastJoin", null).then((v) => v && setLastJoin(v));
  }, []);

  // Reconnect on reload: if we previously joined THIS room and it's still live,
  // rejoin silently with the saved identity (skip the picker). The persisted
  // deviceId re-links us to our existing scoring entity on the host side.
  const autoRef = useRef(false);
  useEffect(() => {
    if (autoRef.current || joined || !lastJoin || lastJoin.code !== code) return;
    if (!room.state) return; // wait until the host is heard (= room alive)
    if (pb.configured && (!pb.ready || !pb.current)) return; // configured: need our chosen player loaded
    const teamsList = room.state.teams;
    if (teamsList && !(lastJoin.teamId && teamsList.some((tm) => tm.id === lastJoin.teamId))) return;
    autoRef.current = true;
    const cur = pb.configured ? pb.current : null;
    const name = (cur ? cur.name : lastJoin.name) || lastJoin.name || "";
    const av = cur ? { emoji: cur.emoji, color: cur.color } : { emoji: lastJoin.emoji, color: lastJoin.color };
    setDraftName(name);
    if (av.emoji) setPickedEmoji(av.emoji);
    if (av.color) setPickedColor(av.color);
    setTeamId(lastJoin.teamId || null);
    if (lastJoin.pass) setPassInput(lastJoin.pass); // so a re-prompt is prefilled if the pass changed
    room.join(name, lastJoin.teamId || null, teamsList ? null : av, cur ? cur.id : null, lastJoin.pass || null);
    setJoined(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.state, joined, lastJoin, pb.ready, pb.configured, pb.current, code]);

  // At game end, write this device's own stat row for its current player (once
  // per game). The phone has no `game` object — it builds the row from the
  // standings it mirrors + the host's end signal on the state topic.
  const recordedRef = useRef(null);
  useEffect(() => {
    if (!joined || !pb.configured) return;
    const st = room.state;
    if (!st?.ended || !st.gameId || recordedRef.current === st.gameId) return;
    const row = buildResultRow(st.scores || [], room.deviceId, {
      gameId: st.gameId,
      quizTitle: st.quizTitle,
      mode: st.mode,
      roomCode: code,
    });
    if (!row || !pb.currentId) return; // attribute to THIS phone's player (correct for teams too)
    recordedRef.current = st.gameId;
    pb.recordResult({ ...row, profile_id: pb.currentId }).then((ok) => ok && setSavedStats(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined, pb.configured, pb.currentId, room.state, room.deviceId, code]);

  const iLocked = lockedBy && lockedBy === room.deviceId;
  // We (or our team) were wrong: the others may try first.
  const sitOut = !lockedBy && !!room.state?.out.includes(room.deviceId);
  const misses = room.state?.misses || 0;
  const hadIt = useRef(false);
  useEffect(() => {
    if (iLocked) playSound("first");
    else if (hadIt.current && misses) playSound("wrong");
    hadIt.current = !!iLocked;
  }, [iLocked]); // eslint-disable-line react-hooks/exhaustive-deps
  const online = room.status === "connected";
  const needsTeam = !!teams;
  // In a team game without one of its teams: we were here before it became one, or ours is gone.
  const stray = joined && needsTeam && !teams.some((tm) => tm.id === room.team || tm.id === myId);
  // Our avatar: the team's in team mode, else the one we picked.
  const look = { color: myEntity?.color || pickedColor, emoji: needsTeam ? myEntity?.emoji : pickedEmoji };
  // Who travels along: everybody, once the host has gathered them; until then only we, if we are in.
  const everybody = room.state?.scores || []; // (not `ranked`: they keep their seats when somebody overtakes them)
  const onlyMe = joined ? [{ id: room.deviceId, ...look }] : [];
  const crew = world == null ? null : crewOf(everybody.length ? everybody : onlyMe);
  const crewSig = JSON.stringify(crew);
  useEffect(() => {
    if (crew) emitCue("crew", crew);
  }, [crewSig]); // eslint-disable-line react-hooks/exhaustive-deps
  const pass = passInput.trim() || null;
  const ready = (!needsTeam || !!team) && (!needsPass || !!pass); // we have what it takes to get in
  const canJoin = !!draftName.trim() && ready;

  /** Another answer, which hasn't been sent yet. */
  const edit = (value) => {
    setAnswer(value);
    setAnswerSent(false);
  };
  const placePin = (lat, lng) => {
    setMyPin({ lat, lng });
    setPinSent(true);
    room.sendPin(lat, lng);
    playSound("select");
  };
  const pick = (value) => {
    setAnswer(value);
    setAnswerSent(true);
    room.sendAnswer(value);
    playSound("select");
  };
  const buzz = () => {
    room.buzz();
    playSound("buzz");
  };
  // Leave the room + forget the cached join. Configured ⇒ back to the picker.
  const switchPlayer = () => {
    removeKey("lastJoin");
    autoRef.current = false;
    recordedRef.current = null;
    setLastJoin(null);
    setSavedStats(false);
    room.leave();
    setJoined(false);
    if (pb.configured) setReselect(true);
  };

  // ---- playerbase pre-join handlers (configured only) ----
  const selectExisting = (player) => {
    if (player.locked && !pb.isUnlocked(player.id)) {
      setPinFor(player);
      setPinInput("");
      setPinError(false);
      return;
    }
    pb.select(player);
    setReselect(false);
  };
  const confirmPin = async () => {
    const ok = await pb.select(pinFor, pinInput);
    if (ok) {
      setPinFor(null);
      setReselect(false);
    } else setPinError(true);
  };
  // Become a freshly-created player (relayed through the host). Optionally lock
  // it with a PIN afterwards — that call goes straight to Supabase over TLS, so
  // the PIN never crosses the public broker.
  const finishCreated = async (id) => {
    pb.adopt(
      { id, name: draftName.trim(), emoji: pickedEmoji, color: pickedColor, locked: !!newPin },
      { unlock: true },
    );
    if (newPin && /^[0-9]{6,8}$/.test(newPin)) await pb.lockWithPin(id, newPin);
    setCreating(false);
    setReselect(false);
    setNewPin("");
    setCreateBusy(false);
  };
  // Creation couldn't be saved (host offline / not an admin / backend down) — never
  // block the join: play as a local guest (stats just won't be recorded).
  const finishGuest = () => {
    pb.adopt(
      {
        id: "guest-" + room.deviceId,
        name: draftName.trim() || "Player",
        emoji: pickedEmoji,
        color: pickedColor,
        locked: false,
      },
      { unlock: true },
    );
    setGuestNote(true);
    setCreating(false);
    setReselect(false);
    setCreateBusy(false);
  };
  // Players self-create exactly as before, but the actual DB write is RELAYED
  // through the admin-authed host (create_player is admin-only). The host replies
  // with the new id on the room state; a timeout falls back to a guest.
  const createNew = () => {
    if (!draftName.trim() || createBusy) return;
    setGuestNote(false);
    setCreateBusy(true);
    pendingReqRef.current = room.requestCreate({ name: draftName.trim(), emoji: pickedEmoji, color: pickedColor });
    resolvedReqRef.current = null;
    if (createTimerRef.current) clearTimeout(createTimerRef.current);
    // Backstop only: if no terminal reply arrives, play as a guest. Crucially we
    // do NOT mark the reqId resolved here, so a slow-but-successful relay that
    // lands AFTER the timeout can still upgrade the guest to the real profile
    // (as long as we haven't joined the game yet).
    createTimerRef.current = setTimeout(() => {
      createTimerRef.current = null;
      finishGuest();
    }, 8000);
  };

  // Resolve a relayed creation. The host only echoes a TERMINAL result back on
  // the state — a real { reqId, id } (success) or { reqId, failed:true }. A
  // transient null never arrives, so the only guest trigger is the timeout above
  // or an explicit failure; an unrelated state push can't bust us to guest.
  useEffect(() => {
    const c = room.created;
    if (!c || !c.reqId || c.reqId !== pendingReqRef.current) return;
    if (resolvedReqRef.current === c.reqId) return; // already handled this result
    if (c.id) {
      // Success. Adopt the real profile — even if the 8s timeout already dropped
      // us to a guest, upgrade as long as we haven't joined the game yet (so a
      // slow relay never strands an orphan DB row + a guest-only stat session).
      if (joined) return;
      resolvedReqRef.current = c.reqId;
      if (createTimerRef.current) {
        clearTimeout(createTimerRef.current);
        createTimerRef.current = null;
      }
      finishCreated(c.id);
    } else if (c.failed && createBusy) {
      // The host reported the create failed → guest now (don't wait out the timeout).
      resolvedReqRef.current = c.reqId;
      if (createTimerRef.current) {
        clearTimeout(createTimerRef.current);
        createTimerRef.current = null;
      }
      finishGuest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.created, createBusy, joined]);

  // Clear a pending relay timeout if the page unmounts mid-create (e.g. tapping
  // the #/me link) so finishGuest never fires on an unmounted component.
  useEffect(() => () => clearTimeout(createTimerRef.current), []);
  // Leave the "new player" sub-form, cancelling any in-flight relayed create.
  const cancelCreate = () => {
    clearTimeout(createTimerRef.current);
    createTimerRef.current = null;
    pendingReqRef.current = null; // a late relayed result for this create is now ignored
    setCreateBusy(false);
    setGuestNote(false);
    setCreating(false);
  };
  /** Join as somebody, and remember it for the next time. */
  const enter = ({ name, emoji, color, id = null }) => {
    saveJSON("lastJoin", { code, name, teamId: team, emoji, color, playerId: id || undefined, pass });
    room.join(name, team, needsTeam ? null : { emoji, color }, id, pass);
    setJoined(true);
  };
  // Join as the chosen playerbase player.
  const joinAsCurrent = () => {
    const c = pb.current;
    if (!c || !ready) return;
    setDraftName(c.name);
    setPickedEmoji(c.emoji);
    setPickedColor(c.color);
    enter(c);
  };
  // Classic (unconfigured) join.
  const joinClassic = () => canJoin && enter({ name: draftName.trim(), emoji: pickedEmoji, color: pickedColor });
  // Something was missing: the right passphrase, or a team.
  const joinAgain = () =>
    enter({
      name: room.name || draftName.trim(),
      emoji: pickedEmoji,
      color: pickedColor,
      id: pb.configured ? pb.currentId : null,
    });

  const letters = ["A", "B", "C", "D", "E", "F"];
  /** A form that does this when it is sent, be it with the button or the keyboard. */
  const submit = (fn) => (e) => {
    e.preventDefault();
    fn();
  };

  // Who was faster than us. In team mode that can be our own team.
  const faster = (lockedBy && !iLocked && ranked.find((e) => (e.deviceIds || []).includes(lockedBy))) || null;
  const ours = !!faster && faster.id === myId;

  // ---- shared fragments ----
  const field = "mb-1 text-sm font-medium text-stone-600 dark:text-stone-300";
  /** What to do here, on a plate over the scenery, and whether it pays to be quick. */
  const task = (Icon, text) => (
    <div className="mb-3 flex shrink-0 flex-wrap items-center gap-1.5">
      <p className={`flex items-center gap-2 text-sm font-medium ${PLATE}`}>
        <Icon size={16} className="shrink-0" /> {text}
      </p>
      {room.state?.quick && !answerSent && (
        <p className={`qn-pop flex items-center gap-1 text-sm font-semibold ${PLATE}`}>
          <Zap size={15} className="shrink-0 fill-amber-400 text-amber-500" /> {t("join.quick")}
        </p>
      )}
    </div>
  );
  /** Our answer hasn't got through to the host yet. */
  const underWay = (
    <>
      <Loader2 size={15} className="mr-1.5 inline animate-spin" />
      {t("join.underWay")}
    </>
  );
  /** Whether our answer has been sent. */
  const sentNote = (sent, yes, no) => (
    <p
      key={`${sent}-${room.late}`}
      className={`mt-3 shrink-0 text-center text-sm ${
        !sent
          ? "text-stone-600 dark:text-stone-200"
          : `qn-pop font-semibold ${room.late ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}`
      } ${SCENE_PLATE}`}
    >
      {!sent ? no : room.late ? underWay : yes}
    </p>
  );
  const roomLine = (
    <div className="mb-1 flex shrink-0 items-center gap-2 text-stone-500 dark:text-stone-400">
      <Radio size={18} />
      <span className="text-sm font-medium uppercase tracking-wide">{t("join.joinRoom", { code })}</span>
    </div>
  );
  /** One step of joining: a card in the middle of the screen. */
  const card = (children, cls = "") => <div className={`${cardCls} my-auto p-5 ${cls}`}>{children}</div>;
  const backLink = (onClick) => (
    <button
      onClick={onClick}
      className={`-ml-2 mb-3 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-stone-500 dark:text-stone-300 ${FOCUS}`}
    >
      <ChevronLeft size={16} /> {t("playerbase.back")}
    </button>
  );

  const avatarPicker = (
    <div className="mt-5">
      <div className="mb-3 flex items-center gap-3">
        {/* it hops whenever it gets a new look */}
        <Avatar
          key={pickedEmoji + pickedColor}
          color={pickedColor}
          emoji={pickedEmoji}
          name={draftName}
          size={52}
          className="qn-hop shadow-sm"
        />
        <p className="text-sm font-medium text-stone-600 dark:text-stone-300">{t("join.pickAvatar")}</p>
      </div>
      {/* pixel-character grid — each tile previews the sprite in the chosen colour */}
      <div className="flex flex-wrap gap-1.5 xmas:gap-y-2.5 farm:gap-y-2.5">
        {sprites.map((key) => (
          <button
            type="button"
            key={key}
            onClick={() => setPickedEmoji(key)}
            aria-label={key}
            aria-pressed={pickedEmoji === key}
            className={`rounded-xl p-0.5 transition duration-300 ease-spring active:scale-75 ${FOCUS} ${
              pickedEmoji === key
                ? "scale-110 bg-stone-900 ring-2 ring-stone-900 dark:bg-stone-100 dark:ring-stone-100"
                : "bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700"
            }`}
          >
            <Avatar color={pickedColor} emoji={key} name="" size={34} />
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {PLAYER_COLORS.map((c, i) => (
          <button
            type="button"
            key={c}
            onClick={() => setPickedColor(c)}
            aria-label={t("join.colorN", { n: i + 1 })}
            aria-pressed={pickedColor === c}
            style={{ backgroundColor: c }}
            className={`h-9 w-9 rounded-full transition duration-300 ease-spring active:scale-75 ${FOCUS} ${
              pickedColor === c
                ? "scale-105 ring-2 ring-stone-900 ring-offset-2 ring-offset-white dark:ring-stone-100 dark:ring-offset-stone-900"
                : ""
            }`}
          />
        ))}
      </div>
    </div>
  );

  /** In a running game, a name that is in it already is the same player (somebody has another phone now). */
  const nameNote = (name) => {
    const taken = !needsTeam && ranked.find((e) => e !== myEntity && normText(e.name) === normText(name));
    return (
      taken && (
        <p className="qn-pop mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          {t("join.nameTaken", { name: taken.name })}
        </p>
      )
    );
  };

  const teamPicker = (
    <div className="mt-4">
      <p className={field}>{t(teams?.length ? "join.pickTeam" : "join.teamsSoon")}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {(teams || []).map((tm) => (
          <button
            type="button"
            key={tm.id}
            onClick={() => setTeamId(tm.id)}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition duration-300 ease-spring active:scale-95 ${FOCUS} ${
              team === tm.id
                ? "scale-[1.03] border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/10 dark:text-indigo-300"
                : "border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            }`}
          >
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: tm.color || "#6366f1" }} />
            <span className="min-w-0 truncate">{tm.name}</span>
            {team === tm.id && <Check size={15} className="ml-auto shrink-0" />}
          </button>
        ))}
      </div>
    </div>
  );

  // optional room passphrase field (shown only when the host set one)
  const passField = needsPass && (
    <div className="mt-4">
      <label className={`flex items-center gap-1.5 ${field}`}>
        <Lock size={14} /> {t("join.passLabel")}
      </label>
      <input
        type="text"
        value={passInput}
        onChange={(e) => setPassInput(e.target.value)}
        placeholder={t("join.passPlaceholder")}
        className={`${inputCls} text-lg`}
      />
    </div>
  );

  // ---- joining ----
  // Which step we are at. With a playerbase: enter a PIN, join as who we are, create
  // somebody new, or say who we are (which starts with places for those who are still
  // being loaded); without one, just type a name.
  const step = !pb.configured
    ? "name"
    : pinFor
      ? "pin"
      : pb.current && !reselect
        ? "me"
        : creating || (pb.ready && !pb.players.length)
          ? "new"
          : "who";
  const joinSteps = {
    name: () =>
      card(
        <>
          {roomLine}
          <h2 className="mb-3 text-3xl font-bold tracking-tight">{t("join.whatsYourName")}</h2>
          <form onSubmit={submit(joinClassic)}>
            <input
              className={`${inputCls} text-lg`}
              placeholder={t("join.namePlaceholder")}
              value={draftName}
              autoFocus
              maxLength={24}
              onChange={(e) => setDraftName(e.target.value)}
            />
            {nameNote(draftName)}
            {!needsTeam && avatarPicker}
            {needsTeam && teamPicker}
            {passField}
            <Button type="submit" variant="accent" className="mt-5 w-full px-6 py-3.5 text-base" disabled={!canJoin}>
              {t("join.joinGame")}
            </Button>
          </form>
        </>,
      ),
    pin: () =>
      card(
        <>
          {backLink(() => setPinFor(null))}
          <div className="mb-4 flex items-center gap-3">
            <Avatar color={pinFor.color} emoji={pinFor.emoji} name={pinFor.name} size={44} />
            <h2 className="text-xl font-bold tracking-tight">{t("playerbase.enterPin", { name: pinFor.name })}</h2>
          </div>
          <form onSubmit={submit(confirmPin)}>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, ""));
                setPinError(false);
              }}
              className={`${inputCls} text-center font-pixel text-2xl tracking-[0.4em] ${pinError ? "qn-shake" : ""}`}
              placeholder="••••••"
            />
            {pinError && (
              <p className="qn-pop mt-2 text-sm font-medium text-red-600 dark:text-red-400">
                {t("playerbase.wrongPin")}
              </p>
            )}
            <Button type="submit" variant="accent" className="mt-4 w-full px-6 py-3.5 text-base" disabled={!pinInput}>
              <Lock size={16} /> {t("playerbase.unlock")}
            </Button>
          </form>
        </>,
      ),
    me: () =>
      card(
        <>
          {roomLine}
          <div className="mb-4 mt-3 flex items-center gap-3 xmas:mt-6 farm:mt-5">
            <Avatar color={pb.current.color} emoji={pb.current.emoji} name={pb.current.name} size={56} />
            <div className="min-w-0 flex-1">
              <p className="font-pixel text-[8px] uppercase tracking-widest text-stone-500 dark:text-stone-400">
                {t("playerbase.playingAs")}
              </p>
              <p className="truncate text-xl font-bold">{pb.current.name}</p>
            </div>
            <button
              onClick={() => setReselect(true)}
              className={`shrink-0 rounded-lg px-2 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10 ${FOCUS}`}
            >
              {t("playerbase.change")}
            </button>
          </div>
          {guestNote && (
            <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              {t("playerbase.guestFallback")}
            </p>
          )}
          {nameNote(pb.current.name)}
          {needsTeam && teamPicker}
          {passField}
          <Button
            variant="accent"
            className="mt-4 w-full px-6 py-3.5 text-base"
            disabled={!ready}
            onClick={joinAsCurrent}
          >
            {t("join.joinGame")}
          </Button>
        </>,
      ),
    new: () =>
      card(
        <>
          {pb.players.length > 0 && backLink(cancelCreate)}
          <h2 className="mb-2 text-2xl font-bold tracking-tight">{t("playerbase.createTitle")}</h2>
          <input
            className={`${inputCls} text-lg`}
            placeholder={t("join.namePlaceholder")}
            value={draftName}
            autoFocus
            maxLength={24}
            onChange={(e) => setDraftName(e.target.value)}
          />
          {nameNote(draftName)}
          {avatarPicker}
          <div className="mt-4">
            <p className={field}>{t("playerbase.pinOptional")}</p>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
              className={`${inputCls} font-pixel tracking-[0.3em]`}
              placeholder={t("playerbase.pinPlaceholder")}
            />
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t("playerbase.pinHint")}</p>
          </div>
          <Button
            variant="accent"
            className="mt-4 w-full px-6 py-3.5 text-base"
            disabled={!draftName.trim() || (!!newPin && !/^[0-9]{6,8}$/.test(newPin)) || !pb.ready || createBusy}
            onClick={createNew}
          >
            {createBusy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} {t("playerbase.create")}
          </Button>
        </>,
      ),
    // the directory of players: the list scrolls, the button stays
    who: () =>
      card(
        <>
          {roomLine}
          <h2 className="mb-3 shrink-0 text-2xl font-bold tracking-tight">{t("playerbase.whoPlaying")}</h2>
          <div
            aria-busy={!pb.ready}
            className="qn-stagger grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto"
          >
            {!pb.ready &&
              Array.from({ length: 6 }, (_, i) => (
                <div key={i}>
                  <div className="h-14 animate-pulse rounded-xl bg-stone-100 motion-reduce:animate-none dark:bg-stone-800" />
                </div>
              ))}
            {pb.players.map((p) => (
              <button
                key={p.id}
                onClick={() => selectExisting(p)}
                className={`flex items-center gap-2 rounded-xl border-2 border-stone-200 bg-white px-3 py-2.5 text-left transition duration-300 ease-spring active:scale-95 dark:border-stone-700 dark:bg-stone-800 ${FOCUS}`}
              >
                <Avatar color={p.color} emoji={p.emoji} name={p.name} size={32} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.name}</span>
                {p.locked && <Lock size={13} className="shrink-0 text-stone-400" />}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            className="mt-3 w-full shrink-0 px-6 py-3 text-base"
            onClick={() => {
              setDraftName("");
              setNewPin("");
              setCreating(true);
            }}
          >
            <Plus size={16} /> {t("playerbase.newPlayer")}
          </Button>
        </>,
        "flex max-h-full min-h-0 flex-col",
      ),
  };

  // Passphrase gate: we sent a join but the host hasn't admitted us yet (wrong
  // passphrase, or still checking). Let the player re-enter.
  const passGate = () =>
    card(
      <>
        <div
          key={rejected}
          className={`mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-stone-100 dark:bg-stone-800 ${rejected ? "qn-shake" : "qn-float"}`}
        >
          <Lock size={34} className={rejected ? "text-red-500" : "text-stone-400"} />
        </div>
        <p className="text-lg font-semibold">{rejected ? t("join.passWrong") : t("join.passChecking")}</p>
        <form onSubmit={submit(() => pass && joinAgain())}>
          <input
            type="text"
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            placeholder={t("join.passPlaceholder")}
            className={`${inputCls} mt-4 text-center text-lg`}
          />
          <Button type="submit" variant="accent" className="mt-3 w-full px-6 py-3.5 text-base" disabled={!pass}>
            {t("playerbase.unlock")}
          </Button>
        </form>
      </>,
      "text-center",
    );
  // We are in already, but don't play for anybody (see `stray`).
  const teamGate = () =>
    card(
      <>
        <h2 className="text-2xl font-bold tracking-tight">{t("join.nowTeams")}</h2>
        <form onSubmit={submit(() => team && joinAgain())}>
          {teamPicker}
          <Button type="submit" variant="accent" className="mt-5 w-full px-6 py-3.5 text-base" disabled={!team}>
            {t("join.joinGame")}
          </Button>
        </form>
      </>,
    );

  // ---- playing: what the host's question asks of us ----
  const submitButton = (disabled, onClick) =>
    answerSent ? (
      <p
        key={room.late}
        className={`qn-pop mt-4 rounded-lg px-4 py-3.5 text-center text-base font-semibold ${
          room.late
            ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
        }`}
      >
        {room.late ? underWay : t("join.submitted")}
      </p>
    ) : (
      <Button
        type={onClick ? "button" : "submit"}
        variant="accent"
        className="mt-4 w-full px-6 py-3.5 text-base"
        disabled={disabled}
        onClick={onClick}
      >
        {t("join.submit")}
      </Button>
    );
  /** Something to type; `value` is what would be sent (null = nothing to send yet). */
  const typed = (Icon, text, value, input) => (
    <div className="my-auto py-2">
      {task(Icon, text)}
      <form className={`${cardCls} p-4`} onSubmit={submit(() => value != null && pick(value))}>
        {input}
        {submitButton(value == null)}
      </form>
    </div>
  );
  const asks = {
    buzz: () =>
      iLocked ? (
        <div className="m-auto py-2 text-center">
          <FirstBadge />
          <h2 className="qn-headline text-3xl font-bold">
            <Words text={t("join.youreInFirst")} />
          </h2>
          <p className={`mt-2 ${ON_SCENE}`}>{t("join.answerOutLoud")}</p>
        </div>
      ) : lockedBy ? (
        <div className="m-auto py-2 text-center">
          {faster && (
            <div className="qn-float mb-4">
              <Avatar color={faster.color} emoji={faster.emoji} name={faster.name} size={104} className="qn-hop" />
            </div>
          )}
          <h2 className="qn-headline text-2xl font-bold">
            <Words
              text={
                ours
                  ? t("join.teamFirst")
                  : faster
                    ? t("join.fasterName", { name: faster.name })
                    : t("join.someoneBuzzed")
              }
            />
          </h2>
          <p className={`mt-2 text-sm ${ON_SCENE}`}>{t(ours ? "join.answerOutLoud" : "join.waitNext")}</p>
        </div>
      ) : sitOut ? (
        <div className="m-auto py-2 text-center">
          <div className="qn-shake relative mx-auto mb-4 w-fit">
            <Avatar {...look} name={room.name} size={104} className="opacity-60 grayscale" />
            <span className="absolute -bottom-2 -right-3 rounded-full border-4 border-white bg-red-600 p-1.5 text-white dark:border-stone-900">
              <X size={26} strokeWidth={4} />
            </span>
          </div>
          <h2 className="qn-headline text-2xl font-bold">
            <Words text={t("join.wasWrong")} />
          </h2>
          <p className={`mt-2 text-sm ${ON_SCENE}`}>
            {t("join.othersTry")}
            {room.state.retry && ` ${t("join.backSoon")}`}
          </p>
        </div>
      ) : (
        <div className="m-auto py-2">
          <BigBuzzer color={look.color} label={t("join.buzz")} onClick={buzz} />
        </div>
      ),
    map: () => (
      <>
        {task(MapPin, t("join.tapMap"))}
        <div className="min-h-0 flex-1">
          <LeafletMap
            key={`${qKey}-${asked}`}
            answer={myPin ? { lat: myPin.lat, lng: myPin.lng, label: room.name } : undefined}
            onPick={placePin}
            tileLayer={mapTile}
            className="h-full w-full"
          />
        </div>
        {sentNote(pinSent, t("join.pinSent"), t("join.noPin"))}
      </>
    ),
    choice: () => (
      <div className="my-auto py-2">
        {task(ListChecks, t("join.tapAnswer"))}
        <div className="qn-stagger grid gap-2.5" style={{ "--after": "0.15s" }}>
          {options.map((opt, oi) => {
            const selected = answer === oi;
            return (
              <button
                key={oi}
                onClick={() => pick(oi)}
                className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-4 text-left text-lg font-medium transition duration-300 ease-spring active:scale-95 ${FOCUS} ${
                  selected
                    ? "scale-[1.03] border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/10 dark:text-indigo-100"
                    : "border-stone-200 bg-white text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-pixel text-xs transition-colors ${
                    selected
                      ? "bg-indigo-600 text-white"
                      : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-200"
                  }`}
                >
                  {letters[oi]}
                </span>
                <span className="min-w-0 flex-1">{opt}</span>
                {selected && <Check size={20} className="qn-pop shrink-0" />}
              </button>
            );
          })}
        </div>
        {sentNote(answerSent, t("join.submitted"), t("join.tapAnswer"))}
      </div>
    ),
    number: () =>
      typed(
        Hash,
        t("join.enterNumber"),
        answer,
        <NumberField phone value={answer} onChange={edit} placeholder="0" aria-label={t("join.enterNumber")} />,
      ),
    text: () =>
      typed(
        Keyboard,
        t("join.typeAnswer"),
        String(answer ?? "").trim() || null,
        <input
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          placeholder="…"
          aria-label={t("join.typeAnswer")}
          className={`${inputCls} text-center text-2xl font-bold`}
          value={answer ?? ""}
          onChange={(e) => edit(e.target.value)}
        />,
      ),
    slider: () => (
      <div className="my-auto py-2">
        {task(SlidersHorizontal, t("join.slideGuess"))}
        <div className={`${cardCls} p-4`}>
          <div className="mb-2 flex items-center justify-between gap-3 text-sm font-semibold text-stone-600 dark:text-stone-300">
            <span className="min-w-0 flex-1 truncate text-left">◂ {options[0] || ""}</span>
            <span className="min-w-0 flex-1 truncate text-right">{options[1] || ""} ▸</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            className="w-full accent-violet-500"
            value={answer ?? 50}
            onChange={(e) => edit(+e.target.value)}
          />
          <p className="mt-2 text-center text-3xl font-bold tabular-nums text-violet-600 dark:text-violet-400">
            {answer ?? 50}
          </p>
          {submitButton(false, () => pick(answer ?? 50))}
        </div>
      </div>
    ),
  };

  // ---- between the questions: the standings, or a toy until the quiz starts ----
  const leaderboard = () => (
    <>
      {ended && leaders.length > 0 && leaders.length < 4 && (
        <div className="mb-3 flex shrink-0 justify-center">
          {leaders.map((e) => (
            <AvatarGlobe
              key={e.id}
              color={e.color}
              emoji={e.emoji}
              name={e.name}
              zoom={leaders.length < 3 ? 2 : 4 / 3}
            />
          ))}
        </div>
      )}
      <p
        className={`mb-3 flex shrink-0 items-center justify-center gap-2 font-pixel text-xs uppercase tracking-widest ${ON_SCENE}`}
      >
        <Trophy size={14} className="text-amber-500" /> {t(ended ? "play.finalScores" : "join.leaderboard")}
      </p>
      <Glide className="qn-stagger flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
        {ranked.map((e) => {
          const mine = e.id === myId;
          return (
            <div
              key={e.id}
              className={`flex shrink-0 items-center gap-2.5 rounded-xl border-2 px-3 py-2 transition-colors duration-500 ${
                mine
                  ? "border-indigo-400 bg-indigo-50 dark:border-indigo-400/70 dark:bg-indigo-500/10"
                  : "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900"
              }`}
            >
              <Rank i={e.place} plain={!leaders.length} />
              <Avatar color={e.color} emoji={e.emoji} name={e.name} size={26} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-800 dark:text-stone-100">
                {e.name}
                {mine && <span className="ml-1 text-indigo-600 dark:text-indigo-300">{t("join.youTag")}</span>}
              </span>
              <AnimatedNumber
                value={e.score}
                pop
                delay={POINTS_FLIGHT}
                className="shrink-0 font-pixel text-sm text-stone-700 dark:text-stone-200"
              />
            </div>
          );
        })}
      </Glide>
      {!ended && <p className={`mt-3 shrink-0 text-center text-xs ${ON_SCENE}`}>{t("join.watchScreen")}</p>}
      {savedStats && (
        <a
          href="#/me"
          className={`mt-3 inline-flex shrink-0 items-center justify-center gap-1 text-center text-xs font-medium text-indigo-700 dark:text-indigo-300 ${SCENE_PLATE}`}
        >
          <Check size={12} /> {t("stats.savedToStats")} · {t("stats.viewMine")}
        </a>
      )}
    </>
  );
  // (once the host's start screen is up, the scores are there, all of them 0)
  const soon = waiting && ranked.length > 0;
  const lobby = () => (
    <div className={`my-auto py-2 text-center ${waiting ? "pb-[22vh]" : ""}`}>
      <h2 className="qn-headline text-3xl font-bold">
        <Words text={t(soon ? "start.soon" : "join.youreIn")} />
      </h2>
      <p className={`mt-1 text-sm ${ON_SCENE}`}>{t(soon ? `start.phone.${edition}` : "join.watchScreen")}</p>
      <div className="mt-5">
        <AvatarGlobe {...look} name={room.name} />
        <p className={`mt-2 text-sm font-medium ${ON_SCENE}`}>{t(`toy.${edition}`)}</p>
      </div>
    </div>
  );

  // What is on the screen, and its name for Swap: a new name flies in.
  const locked = needsPass && !admitted;
  const playing = joined && !locked && !stray;
  const [id, content] = !joined
    ? [step, joinSteps[step]]
    : !playing
      ? locked
        ? ["pass", passGate]
        : ["team", teamGate]
      : asks[phase]
        ? [`${phase}-${qKey}-${asked}-${iLocked ? "first" : lockedBy ? "late" : sitOut ? "out" : ""}`, asks[phase]]
        : launching
          ? ["launch", () => <Countdown />]
          : ranked.length && !waiting
            ? [ended ? "end" : "board", leaderboard]
            : [soon ? "soon" : "lobby", lobby];

  const headIcon = `rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-700 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100 ${FOCUS}`;
  return (
    <div className="qn-app-bg flex h-[100dvh] flex-col overflow-hidden pt-9 font-sans text-stone-900 antialiased dark:text-stone-100">
      <Backdrop />
      {won && <Confetti />}
      <div className="mx-auto mb-3 w-full max-w-md shrink-0 px-4">
        <div className={BAR}>
          <h1 className="px-1.5 py-1.5 font-pixel text-xs leading-tight text-stone-900 dark:text-stone-50">
            QUIZ
            <span className="text-indigo-600 dark:text-indigo-300 farm:text-indigo-700 farm:dark:text-indigo-300">
              {" "}
              NIGHT
            </span>
          </h1>
          <div className="flex items-center gap-1">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
                online
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
              }`}
            >
              {online ? <Wifi size={12} /> : <WifiOff size={12} />}
              {online ? t("join.connected") : t("join.connecting")}
            </span>
            {pb.configured && (
              <a href="#/me" aria-label={t("stats.title")} title={t("stats.title")} className={headIcon}>
                <BarChart3 size={16} />
              </a>
            )}
            {joined && (
              <button
                onClick={switchPlayer}
                aria-label={t("profile.switch")}
                title={t("profile.switch")}
                className={headIcon}
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        </div>

        {/* persistent arcade HUD: avatar + name, plus live score + rank once the host has
            started scoring; the points fly to the avatar */}
        {playing && (
          <div className={`qn-arrive mt-3 flex items-center gap-3 px-3.5 py-2.5 ${cardCls}`}>
            <span data-entity={myId} className="inline-flex shrink-0 rounded-full">
              <Avatar key={myScore} {...look} name={room.name} size={44} className={myScore ? "qn-hop" : ""} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-stone-800 dark:text-stone-100">{room.name}</p>
              <p className="font-pixel text-[8px] uppercase tracking-widest text-stone-500 dark:text-stone-400">
                {t("join.score")}
              </p>
              <AnimatedNumber
                value={myScore ?? 0}
                pop
                delay={POINTS_FLIGHT}
                className={`font-pixel text-xl leading-tight ${myScore == null ? "text-stone-300 dark:text-stone-600" : "text-stone-900 dark:text-stone-50"}`}
              />
            </div>
            <ScoreGain value={myScore ?? 0} delay={POINTS_FLIGHT} className="left-[45%] top-5 text-2xl" />
            {myRank != null && !waiting && (
              <div className="shrink-0 text-right">
                <p className="font-pixel text-[8px] uppercase tracking-widest text-stone-500 dark:text-stone-400">
                  {t("join.rank")}
                </p>
                <p className="font-pixel text-xl leading-tight text-indigo-600 dark:text-indigo-300">
                  <span key={myRank} className="qn-pop inline-block">
                    {myRank}
                  </span>
                  <span className="text-[10px] text-stone-500 dark:text-stone-400">/{ranked.length}</span>
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <Swap
        id={id}
        className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col overflow-y-auto overflow-x-hidden px-4 pb-5 pt-1"
      >
        {content()}
      </Swap>
    </div>
  );
}
