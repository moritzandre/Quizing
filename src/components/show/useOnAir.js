/* ====================================================================
   A QUESTION IN FRONT OF AN AUDIENCE
   --------------------------------------------------------------------
   What is different for the game's page (PlayView.jsx) when chats play
   along. This tells the conductor (lib/stream/chats.js) which question is
   on, what it is worth and who has the buzzer, hands back what the chats
   have said, and sees to it that no answer comes out before the last viewer
   has had their time.

   And when people play from home, a question opens for everybody at the same
   moment (lib/stream/buzzer.js). This says how long it is still on its way,
   and what has to wait for that.

   In a living room there is no conductor, and none of this happens.
   ==================================================================== */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { NO_SKIP } from "../../lib/launch.js";
import { HOST_DEVICE, HOST_RUN_TYPES, isReserved } from "../../lib/model.js";
import { chatPart, optionSigns } from "../../lib/stream/chatRound.js";
import { momentAfter } from "../../lib/stream/moments.js";
import { showLive } from "../../lib/stream/payload.js";
import { ticking } from "../../lib/ticker.js";
import { useStore } from "../useStore.js";
import { usePress } from "./usePress.js";

const NOTHING = { answers: {}, pins: {}, shares: {}, crowd: null };
/** Whatever is wrong with a chat: so long (ms) after its time is over, the show goes on without it. */
const PATIENCE = 2000;
/** So long (ms) after a question has opened nobody can have read it. */
const JUST_NOW = 400;

/** Has one of the chats pressed this buzzer? */
export const byChat = (buzz) => !!buzz && buzz.deviceId !== HOST_DEVICE && isReserved(buzz.deviceId);

/**
 * @param {object} page
 * @param {?object} page.show the conductor, or null: a game in somebody's living room
 * @param {?object} page.room what useHostRoom returns
 * @param {object} page.game
 * @param {?object} page.round the one that is on, and `q` = the question
 * @param {string} page.qKey
 * @param {?string[]} page.options as they stand on the screen
 * @param {boolean} page.open the question has been put, and its answer isn't out yet
 * @param {boolean} page.reviewing a pub-quiz round goes through its questions once more: all answers are in already
 * @param {number} page.timer the table's, in seconds (0 = none)
 * @param {number} page.value what the question is worth right now
 * @param {number} page.steps how often it has become easier
 * @param {string} page.lang
 * @returns {{on: boolean, part: string, plays: boolean, waits: boolean, ready: ?object, done: boolean, said: object,
 *   voters: number, left: number, closing: boolean, concluding: boolean, stopped: boolean, held: boolean, signs: ?string[],
 *   live: ?object, settings: ?object, rehearsal: boolean, finish: {current: ?() => void}, conclude: () => void,
 *   closeTable: (reveal?: boolean) => void, accept: Function, strike: () => void, again: boolean, unseen: boolean,
 *   atHome: object[], missing: string[], justOpened: () => boolean, dark: boolean, common: ?("way"|"seen"),
 *   buzzer: {dark: boolean, early: boolean, press: () => boolean}}}
 *   `part` = what the chats do in this round (chatRound.js); `plays` = the host answers as well, so nothing on this page
 *   may give anything away; `waits` = the chats answer along with everybody else, and the answer waits for them; `said` =
 *   what they have said, by device, once all of them are `ready`, and `done` = one of them could be heard, too (a chat
 *   that can't be is soon ready as well, with nothing to say); `left` = the seconds until then; `closing` = the table is
 *   done, they aren't, and `concluding` = then the answer is to come by itself; `stopped` = the picture is covered, or we
 *   are cut off from it; `held` = the table's time stands still, for whatever reason; `live` = the show's part of the
 *   message `live`; `conclude` = the table is done: `finish` is called as soon as the chats are, or at once when it is
 *   asked again; `unseen` = people play from home, and not all of them have the question yet: a host who plays along
 *   mustn't see it either, and nothing runs; `atHome` = those people, as long as they are there (`guests` of useDoor.js),
 *   and `missing` = the names of those who don't have it yet; `justOpened` = now everybody has it, but only for an
 *   instant, so it is too early for the answer; `dark` = nobody can answer yet, because it is `unseen` or the buzzer opens
 *   once more in a moment; `again` = it could be seen on this page before, so it isn't covered any more, whatever happens;
 *   `common` = what the line above the game says about it: it is on its way, or everybody has it (null: nobody had to be
 *   waited for); `buzzer` = that of a host who plays along, see usePress.js
 */
export function useOnAir({ show, room, game, round, q, qKey, options, open, reviewing, timer, value, steps, lang }) {
  const snapshot = useStore(show);
  const on = !!show;
  const key = `${game.id}/${qKey}`;
  const part = on && q && game.stage === "question" ? chatPart(round) : "out";
  const chats = on ? game.players.filter(({ chat }) => chat && !game.show.off.includes(chat)) : [];
  const waits = chats.length > 0 && !reviewing && (part === "votes" || part === "crowd");
  const plays = on && game.players.some(({ id }) => id === HOST_DEVICE) && !HOST_RUN_TYPES.includes(round?.type);
  const signs = useMemo(
    () => (on && options ? optionSigns(options, game.qi) : null),
    [on, options?.join("|"), game.qi], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /* ---- with people at home, a question opens for everybody at the same moment ---- */
  // (All of it is known while the page is being drawn. A moment later would be too late: a host who plays along would
  // have seen the question for an instant, and the chats would have been asked.)
  const shown = useRef(open ? qKey : null); // the question that can be seen here
  const again = shown.current === qKey;
  const isPlayer = ({ id }) => game.players.some(({ deviceIds }) => deviceIds?.includes(id));
  const guests = on ? room.guests : [];
  const atHome = guests.filter((one) => one.role === "guest" && one.standing === "in" && isPlayer(one));
  const covered = !!room?.covered;
  const fair = on && room.fair && (covered || atHome.length > 0);
  const isNew = open && !reviewing && !again && !HOST_RUN_TYPES.includes(round?.type);
  const unseen = fair && isNew && room.seen !== qKey;
  const dark = unseen || (open && covered);
  useEffect(() => {
    shown.current = open && !unseen ? qKey : null;
  });
  const openedAt = useRef(-JUST_NOW);
  useLayoutEffect(() => {
    if (unseen) return () => void (openedAt.current = performance.now());
  }, [unseen]);

  const sent = useRef(null); // the question that everybody has got covered at first
  if (unseen) sent.current = qKey;
  else if (game.stage !== "question") sent.current = null;
  const buzzIn = () => room.act({ type: "buzz" });
  const fairly = usePress(dark, buzzIn);

  /* ---- the conductor hears what happens to a question ---- */
  const asks = open && !unseen && !reviewing && part !== "out";
  const begun = useRef(new Set()); // those that have been put, and whose answer isn't out yet
  const over = useRef(new Set()); // … and those where it is
  useEffect(() => {
    if (!on) return;
    // Whatever was left without an answer: it never comes out. (In the first pass of a pub-quiz round it is still to come.)
    const later = round?.reveal === "end" && game.stage === "question" ? `${game.id}/${game.ri}-` : null;
    const isLeft = (other) => other !== key || (!asks && !game.revealed);
    for (const other of begun.current)
      if (isLeft(other) && !(later && other.startsWith(later))) {
        begun.current.delete(other);
        show.drop(other);
      }
    if (!asks) return;
    if (over.current.delete(key)) show.drop(key); // (somebody has gone back to it: it is a new one)
    begun.current.add(key);
    show.ask(key, { round, q, qi: game.qi, options, timer, points: value, lang });
  }, [show, key, asks, game.stage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (asks) show.worth(key, value);
  }, [show, key, asks, value]);
  const buzz = room?.buzz ?? null;
  const { out, misses, racing } = room ?? {};
  // (A chat that wasn't let through tries again when it hears that the buzzer is free. So it is told when that is true.)
  useEffect(() => {
    if (!asks || part !== "buzzer" || covered || racing) return;
    const by = { by: buzz?.deviceId ?? null, said: buzz?.said ?? null };
    show.buzzer(key, { ...by, out: out ?? [], fresh: steps, misses });
  }, [show, key, asks, part, buzz, out, misses, steps, covered, racing]);
  const isOut = on && game.stage === "question" && game.revealed && part !== "out";
  useEffect(() => {
    if (!isOut || over.current.has(key)) return;
    begun.current.delete(key);
    over.current.add(key);
    show.over(key, { counts: true });
  }, [show, key, isOut]);

  /* ---- waiting for the chats ---- */
  const ready = snapshot?.ready[key] ?? null;
  const isHeard = ({ chat }) => snapshot.channels[chat]?.state === "on";
  const done = waits && !!ready && snapshot.link === "on" && chats.some(isHeard);
  const [left, setLeft] = useState(0);
  const counting = asks && waits && !ready;
  useEffect(() => {
    if (!counting) return;
    const look = () => setLeft(Math.ceil(show.left(key) / 1000));
    look();
    const stop = ticking(250, look);
    return () => {
      stop();
      setLeft(0);
    };
  }, [show, key, counting]);

  const finish = useRef(null); // (the page says what is to be done)
  const [closed, setClosed] = useState(null); // {key, reveal, since}: the table is done with this question
  const answering = open && !reviewing;
  const closing = answering && closed?.key === key ? closed : null;
  useEffect(() => {
    if (!answering) setClosed(null); // (it may be put once more: in the review, or when the round starts anew)
  }, [answering]);
  const closeTable = (reveal = false) => {
    const now = performance.now();
    if (!closing) {
      room.halt();
      setClosed({ key, reveal, since: now });
    } else if (reveal && !closing.reveal) setClosed({ key, reveal, since: now });
    else if (reveal && now - closing.since > NO_SKIP) show.close(key); // (whoever asks twice doesn't want to wait)
  };
  const conclude = () => (waits && !ready ? closeTable(true) : finish.current());
  const wanted = !!closing?.reveal;
  useEffect(() => {
    if (!wanted) return;
    if (ready) {
      finish.current();
      return;
    }
    let late = 0;
    return ticking(250, (passed) => {
      late = show.left(key) > 0 ? 0 : late + passed;
      if (late > PATIENCE) finish.current();
    });
  }, [show, key, wanted, ready]);

  /* ---- what the picture makes a moment of ---- */
  const [moment, setMoment] = useState(null);
  const tell = (news) => news && setMoment({ ...news, n: Date.now() }); // (it rises, also after this page was reloaded)
  const before = useRef(null); // the scores as they were while the question was open
  useEffect(() => {
    if (open) before.current = { key, players: game.players };
  });
  useEffect(() => {
    if (!isOut || before.current?.key !== key) return;
    tell(momentAfter({ before: before.current.players, after: game.players, ready: snapshot.ready, revealedKey: key }));
  }, [isOut, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const pressed = byChat(buzz) ? buzz.deviceId : null;
  useEffect(() => {
    if (on && pressed) tell({ kind: "buzzer", chat: pressed });
  }, [on, pressed]);
  const ended = on && game.stage === "end";
  const running = useRef(false);
  useEffect(() => {
    if (ended && running.current)
      tell(momentAfter({ before: game.players, after: game.players, ready: {}, revealedKey: null, ended }));
    running.current = !ended;
  }, [ended]); // eslint-disable-line react-hooks/exhaustive-deps

  // Whatever covers the picture, or cuts us off from it, stops the clocks of the table.
  const stopped = on && (!!room.cover || room.status !== "connected");
  // (what is known of the chats is about the question that was put to them last. That may be another one than this)
  const news = snapshot?.key === key ? snapshot.live : null;
  const live = useMemo(() => (news || moment ? showLive({ ...news, moment }) : null), [news, moment]);

  return {
    on,
    part,
    plays,
    waits,
    ready,
    done,
    said: ready ?? NOTHING,
    voters: news?.voters ?? 0,
    left,
    closing: !!closing,
    concluding: wanted,
    stopped,
    held: stopped || !!closing || dark || !!racing,
    again,
    unseen,
    atHome,
    missing: unseen ? atHome.filter(({ id }) => !(id in room.has)).map(({ name }) => name) : [],
    justOpened: () => performance.now() - openedAt.current < JUST_NOW,
    dark,
    common: unseen ? "way" : sent.current === qKey && !reviewing ? "seen" : null,
    buzzer: fair ? fairly : { dark: false, early: false, press: buzzIn },
    signs,
    live,
    settings: snapshot?.settings ?? null,
    rehearsal: !!snapshot?.rehearsal,
    finish,
    conclude,
    closeTable,
    /** This is right as well: the chats are counted again. */
    accept: (said) => show.accept(key, said),
    /** The question doesn't count, not for the viewers either. */
    strike: () => show.over(key, { counts: false }),
  };
}
