/* ====================================================================
   WHAT HOLDS A SHOW TOGETHER
   --------------------------------------------------------------------
   A show has a room with guests and helpers (useDoor.js), chats
   (lib/stream/chats.js) and, from time to time, a game. They don't know
   each other. This is between them, and draws nothing: it opens the room,
   says how the picture is to look and who is in it, lets latecomers join
   the game, tells the helpers how things stand, and does what is pressed
   in the show's panel.
   ==================================================================== */

import { useEffect, useMemo, useRef, useState } from "react";
import { emitCue } from "../../lib/cues.js";
import { DEPARTURE, crewOf } from "../../lib/launch.js";
import {
  HOST_DEVICE,
  beforeStart,
  buildLive,
  buildPresentQ,
  currentQuestion,
  isChat,
  nextNonEmpty,
  withoutPlayer,
} from "../../lib/model.js";
import { behindOf } from "../../lib/stream/channel.js";
import { today } from "../../lib/stream/days.js";
import { COVERS, showHost, showState, surveyCover } from "../../lib/stream/payload.js";
import { bringsChat } from "../../lib/stream/ready.js";
import { rundownOf } from "../../lib/stream/rundown.js";
import { chatsIn, hostSits, paysByShare, rowsOf, withCast, withRound, withoutRound } from "../../lib/stream/studio.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { useEdition } from "../EditionProvider.jsx";
import { useNight } from "../useNight.js";
import { useStore } from "../useStore.js";
import { useBrought } from "./useBrought.js";
import { useShowQuizzes } from "./quizzes.js";
import { answerLine, hostOf, tableOf } from "./table.js";
import { useTwitchAccount } from "./useTwitchAccount.js";

/** What a helper may do in the panel. Names of viewers, who else helps and what a chat is asked are up to the host. */
const FOR_HELPERS = ["cover", "admit", "refuse", "dismiss", "refuseAll", "chatDelay", "chatOff", "greet"];
/** So many minutes a break lasts at the most, if somebody says how long. */
const LONGEST_BREAK = 180;

/** The same thing until something in it changes, although it is made anew every time. */
function useSame(thing) {
  const key = JSON.stringify(thing);
  return useMemo(() => thing, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * @param {object} props
 * @param {object} props.show the conductor of the chats
 * @param {object} props.room what useHostRoom returns
 * @param {?object} props.game the show's; null = everybody is still getting ready, or it is over
 * @param {?object} [props.last] the one that was over last
 * @param {(update: (game: object) => object) => void} props.setGame
 * @param {() => void} props.onRehearsed a rehearsal is over: whatever was played in it goes as well
 * @param {object[]} props.quizzes the ones that this browser has
 * @param {string} props.page the one that is open: "studio", "play", or another one
 */
export default function ShowRoom({ show, room, game, last = null, setGame, onRehearsed, quizzes: given, page }) {
  const { t, lang } = useI18n();
  const quizzes = useShowQuizzes(given);
  const { edition } = useEdition();
  const dark = useNight();
  const { settings, rehearsal, aux, names, channels, greets } = useStore(show);
  const { sealed, guests, picture, cover, setCover, openShow } = room;
  // (what was settled when a game started goes for all of it, whatever is changed in the studio meanwhile)
  const rules = { ...settings, ...game?.show };

  // What was played in a rehearsal is over with it: whoever has won there hasn't won.
  const wasTried = [game, last].some((one) => one?.show?.rehearsal);
  useEffect(() => {
    if (wasTried && !rehearsal) onRehearsed();
  }, [wasTried, rehearsal, onRehearsed]);

  // What the app posts in the host's chat, and the bets there, go by what happens in the game. (Only if the host has
  // logged in, and switched it on; and nothing of a rehearsal, not even in the moment when it ends.)
  const { watch } = useTwitchAccount({ extras: settings.twitch });
  const { seconds: behind } = behindOf(rules.channel, { settings, channels });
  const isTrial = rehearsal || !!game?.show?.rehearsal;
  useEffect(() => watch(game, { behind, rehearsal: isTrial }), [watch, game, behind, isTrial]);

  const here = page === "studio" || page === "play";
  useEffect(() => {
    if (here) openShow();
  }, [here, openShow]);

  // Whoever picks a window in OBS should see which one is not for the viewers.
  useEffect(() => {
    if (!here) return;
    const before = document.title;
    document.title = t("show.window");
    return () => {
      document.title = before;
    };
  }, [here, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- who is at the table ---- */
  // Which chats sit out: until further notice, so also in the next game. (That one has to be told first, and nobody may
  // get a chair in the meantime.)
  const [benched, setBenched] = useState([]);
  const written = game?.show?.off;
  const off = [...new Set([...(written ?? []), ...benched])];
  useEffect(() => {
    if (game?.stage === "start" && off.length > written.length)
      setGame((now) => ({ ...now, show: { ...now.show, off: [...new Set([...now.show.off, ...off])] } }));
  }, [game?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (written) setBenched(written);
  }, [written]);
  const table = useSame(tableOf(rules, guests, { t, edition }));
  const comers = useSame(table.filter((one) => !(isChat(one) && off.includes(one.chat))));
  const running = !!game && game.stage !== "end";
  useEffect(() => {
    if (running) setGame((now) => (now?.show ? withCast(now, comers) : now));
  }, [running, comers, game?.players.length, setGame]); // (when somebody has gone, there may be room for another one)
  const players = useSame(
    (game?.players ?? comers).map(({ id, name, color, emoji, chat }) => ({ id, name, color, emoji, chat })),
  );
  /** Rows of the running game go, with their points: all that somebody has, or only the chat that isn't theirs. */
  const clear = (rows) => {
    if (running && rows.length) setGame((now) => rows.reduce(withoutPlayer, now));
  };
  const chatOf = useBrought(guests, (row, channel) => clear(rowsOf(table, { row, channel }, rules.channel).slice(1)));

  // Whose chats are asked: not of those that sit out.
  const chats = useSame(chatsIn(players).filter(({ login }) => !off.includes(login)));
  useEffect(() => void show.cast(chats), [show, chats]);

  /* ---- the picture ---- */
  const quiz = game?.quiz ?? quizzes.find(({ id }) => id === settings.quizId) ?? null;
  const title = quiz?.title ?? "";
  const guestAt = (row) => guests.find((guest) => guest.row === row);
  const face = ({ id, name, color, emoji, chat }) => {
    const mine = id === HOST_DEVICE || chat === rules.channel;
    const guest = guestAt(id);
    const theirs = guest?.channel;
    const channel = chat || (mine ? rules.channel : theirs === rules.channel ? null : theirs);
    const cam = settings.cameras === "all" && settings.cams === "ninja" ? guest?.cam : null;
    const own = isChat({ id, chat });
    return {
      ...{ id, name, color, emoji, channel, cam, camOn: !!cam && guest.camOn, gap: guest?.gap },
      ...{ missing: channels[channel]?.state === "missing", off: off.includes(chat) },
      ...{ host: mine, chat: own, together: !!chat && !own },
    };
  };
  const host = hostSits(rules) ? [] : [{ ...face(hostOf(rules, { t, edition })), asks: true }];
  // While the host asks the chat something, for a round that is still to be made (SurveyDialog.jsx), that lies on top of
  // everything else. Only a card that somebody puts up meanwhile lies on top of that: it is what they press when
  // something goes wrong. (The question goes on below.)
  const [survey, setSurvey] = useState(null);
  const [below, setBelow] = useState(null); // the card that lay there before
  const theirs = !!cover && !cover.auto; // the host's own word
  const asks = survey && !(theirs && cover !== below) ? survey : null;
  const frame = useSame(
    showState({
      title,
      lang,
      dark,
      rehearsal,
      cover: asks,
      sound: settings.sound,
      upright: picture.upright,
      cameras: settings.cameras,
      names: settings.names,
      regulars: settings.regulars,
      share: paysByShare(settings, chats.length),
      scenes: settings.scenes.on ? settings.scenes : null,
      greets,
      cast: [...host, ...players.map(face)],
    }),
  );
  const { pushShow, pushNames, pushHostShow } = room;
  useEffect(() => {
    if (sealed) pushShow(frame);
  }, [sealed, frame, pushShow]);
  useEffect(() => {
    if (sealed) pushNames(names.picture);
  }, [sealed, names.picture, pushNames]);

  // A game that was left in the middle of a question, for another one: the viewers aren't asked any more.
  const gameId = game?.id ?? null;
  const lastGame = useRef(gameId);
  useEffect(() => {
    const { key } = show.get();
    if (lastGame.current !== gameId && key?.startsWith(`${lastGame.current}/`)) show.drop(key);
    lastGame.current = gameId;
  }, [show, gameId]);

  // What the chat was asked is good for one game: once it is played, everybody knows the answers. (A rehearsal uses
  // nothing up, but what its made-up viewers have said isn't for a real game.)
  const { extra } = settings;
  const onNow = game?.stage === "question" ? game.quiz.rounds[game.ri]?.id : null;
  useEffect(() => {
    const left = extra.filter(({ id, madeUp }) => rehearsal || (!madeUp && id !== onNow));
    if (left.length < extra.length) show.set({ extra: left });
  }, [show, extra, onNow, rehearsal]);

  // From its second round on the chat knows a quiz: from then on the studio says when it was played. (Not again only
  // because this page has been loaded again. It may be after midnight by now.)
  const isPlayed = !!game && !isTrial && (game.stage === "end" || game.ri > nextNonEmpty(game.quiz, 0));
  const knewIt = useRef(isPlayed);
  useEffect(() => {
    if (isPlayed && !knewIt.current) {
      const { [game.quiz.id]: _, ...others } = show.get().settings.played;
      show.set({ played: { ...others, [game.quiz.id]: today() } });
    }
    knewIt.current = isPlayed;
  }, [show, isPlayed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Once it is over, the rounds that were left out this time are back in. That happens once for every game, however often
  // somebody comes back to its podium: they may have prepared the next one meanwhile.
  const done = isPlayed && game.stage === "end" ? game.id : null;
  useEffect(() => {
    const { ended, skip } = show.get().settings;
    if (!done || done === ended) return;
    const { [game.quiz.id]: _, ...others } = skip;
    show.set({ ended: done, skip: others });
  }, [show, done]); // eslint-disable-line react-hooks/exhaustive-deps

  // Between games: who is there, and where the journey starts.
  const waiting = !game;
  const rounds = useMemo(
    () => (waiting && quiz ? rundownOf(quiz, settings).quiz.rounds : []), // (not all of a quiz can be played on a stream)
    [waiting, quiz, settings],
  );
  useEffect(() => {
    if (!waiting) return;
    if (page === "studio") emitCue("crew", crewOf(players));
    if (!sealed) return;
    const lobby = {
      quiz: { title, rounds },
      players: players.map((one) => ({ ...one, score: 0 })),
      stage: "lobby",
      ri: 0,
      qi: 0,
    };
    room.lobby(null);
    room.pushScores(null);
    room.setKnownDevices(null);
    room.setRound(DEPARTURE);
    room.pushPresent(buildPresentQ(lobby));
    room.pushLive(buildLive(lobby));
  }, [waiting, page, sealed, players, title, rounds.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // What the viewers see if the host says nothing: whoever leaves the game for another page has a break, and when it is
  // over they are thanked, until another quiz is chosen. (Nobody is told that this very one is about to start.)
  const isOver = !game && !!quiz && last?.quiz.id === quiz.id;
  const away = running && page !== "play";
  const byItself = away ? "break" : isOver ? "thanks" : null;
  const lies = cover?.card ?? null;
  useEffect(() => {
    if (!theirs && lies !== byItself) setCover(byItself && { card: byItself, until: null, auto: true });
  }, [theirs, lies, byItself, setCover]);
  const card = asks?.card ?? cover?.card ?? (game && !beforeStart(game.stage) ? null : "soon");
  useEffect(() => void show.cover(card), [show, card]);

  /* ---- the helpers, and the host's own panel ---- */
  const question = game?.stage === "question" ? currentQuestion(game) : null;
  const answer = question ? answerLine(game.quiz.rounds[game.ri], question, game.qi, { t, lang }) : "";
  const sitting = chatsIn(table).filter(({ login }) => off.includes(login));
  const seated = (guest) => players.some(({ id }) => id === guest.row);
  /**
   * What there is to say about a raid. Those who have come can only be greeted where they look: in the host's picture, or
   * on the stream of a guest in the guest's own. And only while the game is on it, for that is where the line is.
   */
  const raidOf = ({ login, raid }) => {
    const guest = login !== rules.channel && guests.find((one) => one.invited && one.channel === login);
    return raid && { ...raid, greeting: card || guest === undefined ? null : raid.greeting, whose: guest?.name };
  };
  const news = useSame(
    showHost({
      ...aux,
      // (the conductor hears a moment later that a chat sits out, and nobody may be in the list twice)
      chats: [
        ...aux.chats.filter(({ login }) => !off.includes(login)).map((chat) => ({ ...chat, raid: raidOf(chat) })),
        ...sitting.map((chat) => ({ ...chat, state: "off" })),
      ],
      answer,
      plays: hostSits(rules),
      away,
      guests: guests.map((one) => ({
        ...one,
        ready: !!one.ready, // (their buzzer works. Which question they have is for the host's page only)
        seated: seated(one),
        brings: bringsChat({ ...one, seated: seated(one) }, rules),
      })),
      cover: asks ?? cover,
      picture,
    }),
  );
  useEffect(() => {
    if (sealed) pushHostShow(news);
  }, [sealed, news, pushHostShow]);

  const { letEverybodyIn, onPanel, admit, dismiss, refuseAll } = room;
  useEffect(() => {
    if (sealed) letEverybodyIn(settings.open, settings.words);
  }, [sealed, settings.open, settings.words, letEverybodyIn]);

  useEffect(() => {
    const roleOf = (id) => guests.find((guest) => guest.id === id)?.role;
    const loginOf = (id) => String(id).replace(/^chat:/, "");
    const until = (minutes) => (minutes > 0 ? Date.now() + Math.min(minutes, LONGEST_BREAK) * 60_000 : null);
    /** Whoever is sent away takes their row with them, and that of their chat. (Not of the one they have only named.) */
    const clearPlace = (guest) => {
      const others = guests.filter((one) => one !== guest);
      clear(rowsOf(tableOf(rules, others, { t, edition }), { ...guest, channel: chatOf(guest.row) }, rules.channel));
    };
    const sendAway = (id) => {
      const guest = guests.find((one) => one.id === id);
      if (!guest) return;
      if (room.buzz?.deviceId === id) room.resetBuzz();
      dismiss(id);
      if (guest.role === "guest") clearPlace(guest);
    };
    const act = {
      cover: ({ card, minutes }) => setCover(COVERS.includes(card) ? { card, until: until(minutes) } : null),
      admit({ id, as }) {
        const guest = guests.find((one) => one.id === id);
        const same = guests.find((one) => one.id === as);
        if (guest && same && same !== guest && same.role === guest.role && same.standing !== "waiting") {
          // (they are somebody who sits there already: the row that they got as a new player goes)
          if (guest.standing !== "waiting" && guest.row !== same.row) clearPlace(guest);
        }
        admit(id, as);
      },
      refuse: ({ id }) => sendAway(id),
      dismiss: ({ id }) => sendAway(id),
      chatOff({ id, off: yes }) {
        const login = loginOf(id);
        // (one that sits out has no row in this game, but a place at the table)
        if (![...players, ...table].some(({ chat }) => chat === login)) return;
        const change = (list) => [...list.filter((other) => other !== login), ...(yes ? [login] : [])];
        if (game) setGame((now) => ({ ...now, show: { ...now.show, off: change(now.show.off) } }));
        else setBenched(change);
      },
      // (a helper turns away guests, never another helper)
      refuseAll: (_, byHost) =>
        byHost
          ? refuseAll()
          : guests
              .filter(({ role, standing }) => role === "guest" && standing === "waiting")
              .forEach(({ id }) => sendAway(id)),
      chatDelay: ({ login, seconds }) => show.setDelay(login, seconds ?? null),
      greet: ({ id }) => !card && show.greet(loginOf(id)),
      hideName: ({ user, yes }) => show.hide(user, yes),
      forgetName: ({ user }) => show.forget(user),
      rehearse({ on }) {
        show.rehearse(!!on);
        // (a game that hasn't begun yet can become one of the rehearsal's; none ever becomes a real one again)
        if (on && game) setGame((now) => now && { ...now, show: { ...now.show, rehearsal: true } });
      },
      ask(now) {
        const at = Date.now();
        if (!survey) setBelow(cover);
        setSurvey((was) => surveyCover(was, now, at));
      },
      // … and what has become of the answers: a round after the next quiz, and after the one that is running
      addRound({ round }) {
        show.set({ extra: [...extra, { ...round, madeUp: rehearsal }] });
        const added = show.get().settings.extra.find(({ id }) => id === round.id); // (not if there is nothing to guess)
        if (running) setGame((now) => withRound(now, added));
      },
      dropRound({ id }) {
        show.set({ extra: extra.filter((round) => round.id !== id) });
        if (running) setGame((now) => withoutRound(now, id));
      },
    };
    return onPanel((action, args, { byHost }) => {
      if (!Object.hasOwn(act, action)) return false; // (it is about the game)
      const allowed = byHost || (FOR_HELPERS.includes(action) && !(args.id && roleOf(args.id) === "helper"));
      if (allowed) act[action](args, byHost);
      return true;
    });
  }); // (it looks at everything, so it is always the latest)

  return null;
}
