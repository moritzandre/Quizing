/* ====================================================================
   THE STUDIO, in one object
   --------------------------------------------------------------------
   What all its cards go by: how the show is set up, who is there, what is
   going to be played, and what is still missing. Every card gets all of it
   and picks what it needs.
   ==================================================================== */

import { useCallback, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { linkTo } from "../../../lib/address.js";
import { HOST_DEVICE, isChat } from "../../../lib/model.js";
import { SCREEN_BEAT } from "../../../lib/screens.js";
import { isMuted, setMuted } from "../../../lib/sound.js";
import { partiesOf } from "../../../lib/stream/layouts.js";
import { beforeShow, chatsToPlay, isUntouched } from "../../../lib/stream/ready.js";
import { rundownOf } from "../../../lib/stream/rundown.js";
import { hostSits } from "../../../lib/stream/studio.js";
import { storage } from "../../../lib/storage.js";
import { useEdition } from "../../EditionProvider.jsx";
import { useStore } from "../../useStore.js";
import { useShowQuizzes } from "../quizzes.js";
import { hostOf, tableOf } from "../table.js";

const PAGES = { picture: "live", guest: "join", helper: "host" };

/** Has somebody taken one of the links along? (The studio may be left and come back to in between.) */
let handedOut = false;

/** A picture that is still in OBS says so by itself. It may take so long (ms) after this page has been loaded. */
const PATIENCE = SCREEN_BEAT + 2000;
let openedAt = null;
/** Since when this page has the show's room open (ms). */
const openFor = () => Date.now() - (openedAt ??= Date.now());

/**
 * @param {object} props of StudioView
 * @returns {object} `settings` and `set(patch)`; `snapshot` (chats.js); `door` = the state of the show's room;
 *   `elsewhere` = another tab has it: the show goes on over there, and nothing that is done here would count;
 *   `forgetful` = this browser keeps nothing, so with the next reload everything is as on the first day; `room`;
 *   `quizzes` = all there are, `quiz` = the one that is chosen, `take(text)` = a new one out of a file or an AI's answer,
 *   which is then the chosen one, and null if there is none in it; `rundown` (rundown.js); `game` = the one that is
 *   running, and `last` = the one that was over last (a rehearsal's
 *   ends with it); `me` = the host as everybody sees them; `guests` of the room, who also know whether they are
 *   `seated`; `players` = who would score; `parties` = who shares a tile of the picture; `chats` = whose chats are to
 *   play; `partOf(login)` = what a chat has to do with the show (see `chatNews`); `unseated` = whose chats don't fit on
 *   the board; `races` = there is a round where chats are at the buzzer; `muted` = this page makes no sound, and
 *   `unmute()`; `ready` = what is missing (ready.js); `about` = the show as data/showTexts.js wants to know it;
 *   `untouched` = somebody only has a look; `address(kind)` = one of the show's links, whole: to be called when somebody
 *   takes it along, never to be shown; `end()` = the end of the show
 */
export function useStudio({ quizzes: all, show, room, game: given, last, onImport, onEnd }) {
  const { t, lang } = useI18n();
  const { edition } = useEdition();
  const snapshot = useStore(show);
  const { settings } = snapshot;
  // (made-up viewers have no points in a real show)
  const real = (game) => (game?.show?.rehearsal && !snapshot.rehearsal ? null : game);
  const game = real(given);
  const [muted, setMutedNow] = useState(isMuted);
  const { links, state: door } = room.show;
  const set = useCallback((patch) => show.set(patch), [show]);

  const early = door === "open" ? openFor() < PATIENCE && !!room.picture.seen : ["closed", "opening"].includes(door);
  const picture = { ...room.picture, early };
  const [, lookAgain] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => lookAgain(true), PATIENCE);
    return () => clearTimeout(id);
  }, [door]);

  const quizzes = useShowQuizzes(all);
  const quiz = quizzes.find(({ id }) => id === settings.quizId) ?? quizzes[0];
  useEffect(() => {
    if (quiz.id !== settings.quizId) set({ quizId: quiz.id }); // (it has been deleted, or there never was one)
  }, [quiz.id, settings.quizId, set]);
  const take = (text) => {
    let added = null;
    flushSync(() => (added = onImport(text))); // (what isn't in the list yet can't be chosen)
    if (added) set({ quizId: added.id });
    return added;
  };
  const { way } = settings;
  const rundown = useMemo(() => rundownOf(quiz, settings), [quiz, settings]);
  const races = rundown.rounds.some(({ gone, part }) => !gone && part === "buzzer");

  const me = hostOf(settings, { t, edition });
  const table = tableOf(settings, room.guests, { t, edition });
  const guests = room.guests.map((one) => ({
    ...one,
    seated: way !== "guests" || one.role !== "guest" || table.some(({ id }) => id === one.row),
  }));
  const chats = chatsToPlay(settings, guests);
  // (whoever was told to sit out in the last game does so in the next one, too)
  const resting = (room.hostShow?.chats ?? []).filter(({ state }) => state === "off").map(({ login }) => login);
  const has = (players, login) => players.some(({ chat }) => chat === login);
  // (who plays was settled when the game started: what is set here is for the next one)
  const partOf = (login) => ({
    plays: has(table, login),
    rests: resting.includes(login),
    later: !!game && !has(game.players, login),
  });
  const players = table.filter((one) => !(isChat(one) && resting.includes(one.chat)));

  // Everybody in the picture, the way ShowRoom tells it.
  const face = (one) => {
    const mine = one.id === HOST_DEVICE || one.chat === settings.channel;
    const guest = guests.find(({ row }) => row === one.id);
    const theirs = guest?.channel === settings.channel ? null : guest?.channel;
    return {
      ...one,
      channel: one.chat || (mine ? settings.channel : theirs),
      cam: settings.cameras === "all" && settings.cams === "ninja" ? (guest?.cam ?? null) : null,
      host: mine,
      asks: false,
      chat: isChat(one),
    };
  };
  const cast = [...(hostSits(settings) ? [] : [{ ...face(me), asks: true }]), ...players.map(face)];

  const about = {
    lang,
    names: settings.names,
    regulars: settings.regulars,
    host: settings.name || settings.channel,
    chats: chats.map(({ login }) => login),
    guestChats: way === "guests" && settings.guestChats !== "off",
  };

  const [, setOut] = useState(handedOut);
  const address = (kind) => {
    handedOut = true;
    setTimeout(() => setOut(true)); // (a page that changes while something is picked up ends the drag in Chrome)
    return linkTo(`#/${PAGES[kind]}/${links?.[kind]}`);
  };
  const end = () => {
    handedOut = false;
    onEnd();
  };

  const offline = room.sealed && room.status === "error";
  return {
    settings,
    set,
    show,
    snapshot,
    room,
    door,
    elsewhere: door === "elsewhere",
    offline,
    forgetful: storage.name === "memory",
    quizzes,
    quiz,
    take,
    rundown,
    races,
    game,
    last: real(last),
    me,
    guests,
    picture,
    players,
    parties: partiesOf(cast),
    chats,
    partOf,
    unseated: chats.filter(({ login }) => !partOf(login).plays).map(({ name }) => name),
    muted,
    unmute() {
      setMuted(false);
      setMutedNow(false);
    },
    ready: beforeShow({
      settings,
      snapshot,
      door: room.show,
      offline,
      muted,
      picture,
      guests,
      players,
      partOf,
      rounds: rundown.many,
      races,
    }),
    about,
    untouched: isUntouched({ settings, guests, picture, handedOut, game }),
    linked: !!links,
    address,
    end,
  };
}
