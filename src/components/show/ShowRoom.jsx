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

import { useEffect, useMemo } from "react";
import { emitCue } from "../../lib/cues.js";
import { DEPARTURE, crewOf } from "../../lib/launch.js";
import { HOST_DEVICE, buildLive, buildPresentQ, currentQuestion, isChat } from "../../lib/model.js";
import { COVERS, showHost, showState } from "../../lib/stream/payload.js";
import { chatsIn, hostSits, withCast } from "../../lib/stream/studio.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { useEdition } from "../EditionProvider.jsx";
import { useNight } from "../useNight.js";
import { useStore } from "../useStore.js";
import { useShowQuizzes } from "./quizzes.js";
import { answerLine, hostOf, tableOf } from "./table.js";

/** What a helper may do in the panel. Names of viewers, and who else helps, are the host's own business. */
const FOR_HELPERS = ["cover", "admit", "refuse", "dismiss", "refuseAll", "chatDelay"];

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
 * @param {(update: (game: object) => object) => void} props.setGame
 * @param {object[]} props.quizzes the ones that this browser has
 * @param {string} props.page the one that is open: "studio", "play", or another one
 */
export default function ShowRoom({ show, room, game, setGame, quizzes: given, page }) {
  const { t, lang } = useI18n();
  const quizzes = useShowQuizzes(given);
  const { edition } = useEdition();
  const dark = useNight();
  const { settings, rehearsal, aux, names } = useStore(show);
  const { sealed, guests, picture, cover, setCover, openShow } = room;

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
  // (what kind of show it is can't be changed in the middle of it)
  const { way, hostPlays, off } = game?.show ?? { ...settings, off: [] };
  const rules = { ...settings, way, hostPlays };
  const table = useSame(tableOf(rules, guests, { t, edition }));
  const comers = useSame(table.filter((one) => !(isChat(one) && off.includes(one.chat))));
  const running = !!game && game.stage !== "end";
  useEffect(() => {
    if (running) setGame((now) => (now?.show ? withCast(now, comers) : now));
  }, [running, comers, setGame]);
  const players = useSame(
    (game?.players ?? comers).map(({ id, name, color, emoji, chat }) => ({ id, name, color, emoji, chat })),
  );

  // Whose chats are asked: not of those that sit out.
  const chats = useSame(chatsIn(players).filter(({ login }) => !off.includes(login)));
  useEffect(() => void show.cast(chats), [show, chats]);

  /* ---- the picture ---- */
  const quiz = game?.quiz ?? quizzes.find(({ id }) => id === settings.quizId) ?? null;
  const title = quiz?.title ?? "";
  const guestAt = (row) => guests.find((guest) => guest.row === row);
  const face = ({ id, name, color, emoji, chat }) => {
    const mine = id === HOST_DEVICE || chat === settings.channel;
    const channel = chat || (mine ? settings.channel : guestAt(id)?.channel);
    const cam = settings.cams === "ninja" ? guestAt(id)?.cam : null;
    return { id, name, color, emoji, channel, cam, host: mine, chat: isChat({ id, chat }) };
  };
  const host = hostSits(rules) ? [] : [{ ...face(hostOf(settings, { t, edition })), asks: true }];
  const frame = useSame(
    showState({
      title,
      lang,
      dark,
      rehearsal,
      sound: settings.sound,
      cameras: settings.cameras,
      scenes: settings.scenes.on ? settings.scenes : null,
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

  // Between games: who is there, and where the journey starts.
  const waiting = !game;
  useEffect(() => {
    if (!waiting) return;
    if (page === "studio") emitCue("crew", crewOf(players));
    if (!sealed) return;
    const lobby = {
      quiz: { title, rounds: quiz?.rounds ?? [] },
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
  }, [waiting, page, sealed, players, title, quiz?.rounds?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Whoever leaves the game for another page has a break, and the viewers are told so.
  const away = running && page !== "play";
  const breaks = !!cover?.auto;
  useEffect(() => {
    if (away && !cover) setCover({ card: "break", until: null, auto: true });
    else if (!away && breaks) setCover(null);
  }, [away, breaks, !cover, setCover]); // eslint-disable-line react-hooks/exhaustive-deps
  const card = cover?.card ?? (game ? null : "soon");
  useEffect(() => void show.cover(card), [show, card]);

  /* ---- the helpers, and the host's own panel ---- */
  const question = game?.stage === "question" ? currentQuestion(game) : null;
  const answer = question ? answerLine(game.quiz.rounds[game.ri], question, game.qi, { t, lang }) : "";
  const sitting = chatsIn(table).filter(({ login }) => off.includes(login));
  const news = useSame(
    showHost({
      ...aux,
      chats: [...aux.chats, ...sitting.map((chat) => ({ ...chat, state: "off" }))],
      answer,
      plays: hostSits(rules),
      guests,
      cover,
      picture,
    }),
  );
  useEffect(() => {
    if (sealed) pushHostShow(news);
  }, [sealed, news, pushHostShow]);

  const { letEverybodyIn, onPanel, admit, dismiss, refuseAll } = room;
  useEffect(() => {
    if (sealed) letEverybodyIn(settings.open);
  }, [sealed, settings.open, letEverybodyIn]);

  useEffect(() => {
    const roleOf = (id) => guests.find((guest) => guest.id === id)?.role;
    const act = {
      cover: ({ card, minutes }) =>
        setCover(COVERS.includes(card) ? { card, until: minutes > 0 ? Date.now() + minutes * 60_000 : null } : null),
      admit: ({ id, as }) => admit(id, as),
      refuse: ({ id }) => dismiss(id),
      dismiss: ({ id }) => dismiss(id),
      // (a helper turns away guests, never another helper)
      refuseAll: (_, byHost) =>
        byHost
          ? refuseAll()
          : guests
              .filter(({ role, standing }) => role === "guest" && standing === "waiting")
              .forEach(({ id }) => dismiss(id)),
      chatDelay: ({ login, seconds }) => show.setDelay(login, seconds ?? null),
      hideName: ({ user, yes }) => show.hide(user, yes),
      forgetName: ({ user }) => show.forget(user),
      rehearse: ({ on }) => show.rehearse(!!on),
    };
    return onPanel((action, args, { byHost }) => {
      if (!Object.hasOwn(act, action)) return false; // (it is about the game)
      const allowed = byHost || (FOR_HELPERS.includes(action) && !(args.id && roleOf(args.id) === "helper"));
      if (allowed) act[action](args, byHost);
      return true;
    });
  }, [show, guests, onPanel, setCover, admit, dismiss, refuseAll]);

  return null;
}
