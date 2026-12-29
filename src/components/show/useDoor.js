/* ====================================================================
   THE ROOM OF A SHOW, on the host's side
   --------------------------------------------------------------------
   It is closed: encrypted, and whoever has one of its links can only knock.
   Who is let in is kept in lib/stream/door.js, the locks are made in
   lib/seal.js. Neither is loaded in a living room. Everything else is as in
   any other room (useRoom.js, which is the only one to use this).
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { memory } from "../../lib/memory.js";
import { isRoomHeld } from "../../lib/roomTab.js";
import { ticking } from "../../lib/ticker.js";

/** The room's keys and who has a place in it: for all tabs of this browser, and its links for the next evening, too. */
const kept = memory("localStorage", "quiznight.show");
/** What lies over the picture: a break goes on when this page is loaded again. */
const keptCover = memory("sessionStorage", "quiznight.cover");
/** Whether this very tab has it open. */
const keptHere = memory("sessionStorage", "quiznight.showHere");
/** This tab had a show's room open when it was loaded again: then it belongs there, whichever page is up. */
export const showWasHere = () => keptHere.read() === true;

const NOBODY = {
  links: null,
  guests: [],
  picture: { there: false, onAir: false, inObs: 0, loud: 0, upright: false, lacks: null, seen: null },
};
/** So long (ms) the last words of a room have to get out. */
const FAREWELL = 1200;
/** So often (ms) we try once more to open one, if the browser couldn't load a part of it. */
const ONCE_MORE = 5000;

/** The guests that are here, listed like the players' phones of a living room. */
const whoIsHere = (guests) =>
  Object.fromEntries(
    guests
      .filter(({ role, standing }) => role === "guest" && standing === "in")
      .map(({ id, name, emoji, color }) => [id, { name, teamId: null, emoji, color, profileId: null }]),
  );

/**
 * @param {object} room what useHostRoom does for us: `begin(name, {lock, sift})` opens a room, `leave()` closes it,
 *   `farewell(words, ms)` as well, but says something on some channels first, `command` hands an action to the game,
 *   `setParticipants` says who is there, `tellShow` and `tellRemotes` add something to the channels `state` and `host`,
 *   `callReferee(createBuzzer, guests)` sees to it that people at home have a fair chance, and `lookAround()` that
 *   something about them is new
 * @returns {{sealed: boolean, show: {state: string, links: ?object}, openShow: Function, closeShow: Function, endShow:
 *   Function, guests: object[], admit: Function, dismiss: Function, refuseAll: Function, renew: Function,
 *   letEverybodyIn: Function, picture: object, cover: ?object, setCover: Function, pushShow: Function, hostShow:
 *   ?object, pushHostShow: Function, panel: Function, onPanel: Function}}
 *   `sealed` = this is the room of a show; `show.state` = "closed", "opening", "open", "elsewhere" (another tab of this
 *   browser has it) or "failed"; `closeShow` = leave it, but everybody keeps their place, `endShow` = nobody does, only
 *   the links stay the same (its promise: everybody has been told); `guests` and `picture` as in `host.show`
 *   (lib/stream/payload.js), but a guest's `ready` is a text: which question they have (`readyFor` in
 *   lib/stream/buzzer.js), and before the game that their buzzer works
 */
export function useDoor(room) {
  const { begin, leave, farewell, command, setParticipants, tellShow, tellRemotes, callReferee, lookAround } = room;
  const doorRef = useRef(null);
  const wanted = useRef(null); // the attempt to open it that is under way, or has succeeded
  const parting = useRef(null); // a room that is still saying goodbye
  const wasElsewhere = useRef(false); // another tab has had it, and the show has gone on there
  const [state, setState] = useState("closed");
  const [now, setNow] = useState(NOBODY);

  /* ---- what a show adds to what everybody hears ---- */
  const frame = useRef(null);
  const [cover, setCoverNow] = useState(() => keptCover.read());
  const coverRef = useRef(cover);
  // (The cover that the host has put up comes by itself. Only one that is part of the frame lies on top of it.)
  const tellFrame = useCallback(
    () => tellShow({ ...frame.current, cover: frame.current?.cover ?? coverRef.current }),
    [tellShow],
  );
  const pushShow = useCallback(
    (next) => {
      frame.current = next;
      tellFrame();
    },
    [tellFrame],
  );
  const setCover = useCallback(
    (next) => {
      coverRef.current = next;
      keptCover.write(next);
      setCoverNow(next);
      if (doorRef.current) tellFrame();
    },
    [tellFrame],
  );
  const [hostShow, setHostShow] = useState(null);
  const pushHostShow = useCallback(
    (show) => {
      setHostShow(show);
      // (A mod lets guests in, but never another mod. So none of them has to know who the others are.)
      tellRemotes({ show: show && { ...show, guests: show.guests.filter(({ role }) => role === "guest") } });
    },
    [tellRemotes],
  );

  /* ---- what is pressed in its panel, here or by a helper ---- */
  const actions = useRef(null);
  const onPanel = useCallback((handle) => {
    actions.current = handle;
    return () => {
      if (actions.current === handle) actions.current = null;
    };
  }, []);
  // (what `onPanel` doesn't take is for the game)
  const panel = useCallback(
    (action, args = {}) => void (actions.current?.(action, args, { byHost: true }) || command(action, args)),
    [command],
  );

  /* ---- a fair chance for people at home ---- */
  const referee = useRef(null); // it is on its way, or there. (Without anybody at home, nobody loads it.)
  const watch = useCallback(
    (door) => {
      lookAround();
      const isIn = ({ role, standing, left }) => role === "guest" && standing !== "waiting" && !left;
      if (referee.current || !door.get().guests.some(isIn)) return;
      referee.current = import("../../lib/stream/buzzer.js").then(
        ({ createBuzzer }) => doorRef.current === door && callReferee(createBuzzer, () => door.get().guests),
        (problem) => {
          console.error(problem);
          referee.current = null; // (the next news from the door tries it again)
        },
      );
    },
    [callReferee, lookAround],
  );

  /* ---- opening and closing it ---- */
  const openShow = useCallback(async () => {
    if (wanted.current) return;
    const mine = (wanted.current = {}); // (whoever closes it in the meantime takes that away)
    setState((now) => (now === "closed" ? "opening" : now));
    try {
      const [{ createHostLock }, { mayPass }, { createDoor }] = await Promise.all([
        import("../../lib/seal.js"),
        import("../../lib/stream/gate.js"),
        import("../../lib/stream/door.js"),
        parting.current,
      ]);
      if (wanted.current !== mine) return;
      const door = createDoor(
        {
          memory: kept,
          onChange(next) {
            if (doorRef.current !== door) return; // (while a room says goodbye, it is somebody else's turn)
            setNow(next);
            setParticipants(whoIsHere(next.guests));
            watch(door);
          },
        },
        { createHostLock, mayPass },
      );
      const elsewhere = await isRoomHeld(door.lock.room);
      if (wanted.current !== mine) return;
      if (elsewhere) {
        wanted.current = null;
        wasElsewhere.current = true;
        setState("elsewhere");
        return;
      }
      if (wasElsewhere.current) {
        // (What this tab knows of the game is old by now. So it begins anew, with what the other one has saved.)
        keptHere.write(true);
        window.location.reload();
        return;
      }
      leave(); // (a living room that was open can be brought back later)
      doorRef.current = door;
      begin(door.lock.room, {
        lock: door.lock,
        sift(raw, from) {
          if (doorRef.current !== door) return null;
          const msg = door.hear(raw, from);
          return msg?.type === "ctrl" && actions.current?.(msg.action, msg.args ?? {}, { byHost: false }) ? null : msg;
        },
      });
      setNow(door.get());
      setState("open");
      keptHere.write(true);
      watch(door); // (somebody may still have a place from before this page was loaded)
    } catch (problem) {
      console.error(problem);
      if (wanted.current !== mine) return;
      wanted.current = null;
      setState("failed");
    }
  }, [begin, leave, setParticipants, watch]);

  /* The pictures in OBS keep what they show when we are cut off. So the last thing they hear is that there is nothing to
     be shown any more. */
  const closeShow = useCallback(
    (card = null) => {
      wanted.current = null;
      keptHere.write(null);
      setState("closed");
      if (!doorRef.current) return;
      const words = {
        present: { stage: "lobby", quizTitle: frame.current?.title },
        live: { stage: "lobby" },
        names: {},
      };
      tellShow({ ...frame.current, cover: card && { card, until: null } });
      parting.current = farewell(words, FAREWELL);
      doorRef.current = frame.current = referee.current = null;
      setNow(NOBODY);
      setHostShow(null);
    },
    [farewell, tellShow],
  );
  const endShow = useCallback(() => {
    doorRef.current?.forget();
    closeShow("thanks");
    setCover(null);
    return parting.current;
  }, [closeShow, setCover]);

  useEffect(() => {
    if (state === "open") return ticking(5000, () => doorRef.current?.tick());
    // (Not if another tab has it: while that one is only being loaded again, nobody has it for a moment, and the show
    // would go on in a tab that the host has forgotten. So there they say when it is this one's turn.)
    if (state === "failed") return ticking(ONCE_MORE, openShow);
  }, [state, openShow]);

  /* ---- who comes in ---- */
  const admit = useCallback((id, as) => doorRef.current?.admit(id, as), []);
  const dismiss = useCallback((id) => doorRef.current?.dismiss(id), []);
  const refuseAll = useCallback(() => doorRef.current?.refuseAll(), []);
  const renew = useCallback((kind) => doorRef.current?.renew(kind), []);
  // `words` = what the host never wants to read on a screen. Whoever has something like that for a name waits until the
  // host has seen it, like everybody whose name is rude or an address. (Until the filter is there, nobody knows which
  // names are fine: so everybody waits.)
  const opened = useRef(null);
  const letEverybodyIn = useCallback(async (yes, words = "") => {
    const door = doorRef.current;
    const mine = (opened.current = {});
    door?.letEverybodyIn(yes);
    if (!yes) return;
    const { leadsAway, loadNameFilter, ownWords } = await import("../../lib/stream/names.js");
    const isRude = await loadNameFilter();
    const isOwn = ownWords(words);
    if (opened.current !== mine || doorRef.current !== door) return;
    door?.letEverybodyIn(true, (name) => isRude(name) || isOwn(name) || leadsAway(name));
  }, []);

  return {
    sealed: state === "open",
    show: { state, links: now.links },
    openShow,
    closeShow,
    endShow,
    guests: now.guests,
    admit,
    dismiss,
    refuseAll,
    renew,
    letEverybodyIn,
    picture: now.picture,
    cover,
    setCover,
    pushShow,
    hostShow,
    pushHostShow,
    panel,
    onPanel,
  };
}
