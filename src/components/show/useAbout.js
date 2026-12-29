/* ====================================================================
   WHAT THE HOST'S OWN PANEL KNOWS ABOUT THE GAME
   --------------------------------------------------------------------
   Whoever helps along reads it from the message `live`. The host's page
   doesn't get that message, it is the one who sends it.
   ==================================================================== */

import { useEffect, useState } from "react";
import { onCue } from "../../lib/cues.js";
import { questionKey } from "../../lib/model.js";
import { useStore } from "../useStore.js";

/**
 * @param {object} page
 * @param {object} page.show the conductor of the chats
 * @param {object} page.room what useHostRoom returns
 * @param {object} page.game
 * @param {boolean} [page.takeOff] it starts as soon as this page is open
 * @returns {{stage: string, type: ?string, revealed: boolean, show: ?object, qKey: string, taken: boolean,
 *   review: boolean}} `live` of ShowPanel.jsx
 */
export function useAbout({ show, room, game, takeOff = false }) {
  const { key, live } = useStore(show);
  // (whoever flies isn't at the start any more, though the game is)
  const [flies, setFlies] = useState(takeOff);
  useEffect(() => onCue((kind) => kind === "launch" && setFlies(true)), []);
  const { stage, revealed } = game;
  const isAtStart = stage === "start";
  useEffect(() => {
    if (!isAtStart) setFlies(false);
  }, [isAtStart]);
  const qKey = questionKey(game);
  return {
    stage: isAtStart && flies ? "flight" : stage,
    type: game.quiz.rounds[game.ri]?.type ?? null,
    revealed: !!revealed,
    show: key === `${game.id}/${qKey}` ? live : null, // (otherwise it is about the question before this one)
    qKey,
    taken: !!room.buzz,
    review: !!game.reviewing,
  };
}
