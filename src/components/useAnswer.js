/* ====================================================================
   WHAT A PLAYER ANSWERS
   --------------------------------------------------------------------
   The part of a pad that has nothing to do with how it looks: what has been
   answered so far, who has the buzzer, and telling the host once more when
   the same question is put again. For the phones (Pad.jsx), and for whoever
   plays along in a show (show/ShowPad.jsx).
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { playSound } from "../lib/sound.js";

/**
 * @param {object} props
 * @param {?object} props.state What the host says to everybody who answers (lib/roomState.js); null = not heard yet.
 * @param {string} props.deviceId
 * @param {{id?: string}} props.me Who answers here; `id` is theirs in `state.scores`.
 * @param {{buzz: Function, sendPin: Function, sendAnswer: Function}} props.on
 * @returns `turn` = who has the buzzer: "free", "mine", "theirs", or "out" if we were wrong and the others may try
 *   first; `faster` = whoever has it, if it isn't us, and `ours` = that is our own team, or our own chat; `edit` =
 *   another answer that hasn't been sent yet, `pick` = one that is sent right away; `begun` = one of the two has
 *   happened at this question
 */
export function useAnswer({ state, deviceId, me, on }) {
  const [myPin, setMyPin] = useState(null);
  const [pinSent, setPinSent] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [answerSent, setAnswerSent] = useState(false);
  const [begun, setBegun] = useState(false);

  const phase = state?.phase || "idle";
  const qKey = state?.qKey;
  const asked = state?.asked; // a new one whenever a question is put, even the same one again
  const lockedBy = state?.lockedBy || null;
  const needsPass = !!state?.needsPass;
  const admitted = (state?.admitted || []).includes(deviceId);

  // A new question: our last pin and answer are history. When it is the same one again, the host's
  // page has been loaded anew and doesn't know them any more, so we tell it once more.
  const askedOf = useRef(null);
  useEffect(() => {
    if (!state || (needsPass && !admitted)) return; // the host is away for a moment, or has to let us in first
    const again = qKey != null && askedOf.current === qKey;
    askedOf.current = qKey;
    if (again) {
      if (pinSent) on.sendPin(myPin.lat, myPin.lng);
      if (answerSent) on.sendAnswer(answer);
      return;
    }
    setMyPin(null);
    setPinSent(false);
    setAnswer(null);
    setAnswerSent(false);
    setBegun(false);
  }, [qKey, asked, needsPass, admitted]); // eslint-disable-line react-hooks/exhaustive-deps

  const mine = !!lockedBy && lockedBy === deviceId;
  // We (or our team) were wrong: the others may try first.
  const out = !lockedBy && !!state?.out.includes(deviceId);
  const misses = state?.misses || 0;
  const hadIt = useRef(false);
  useEffect(() => {
    if (mine) playSound("first");
    else if (hadIt.current && misses) playSound("wrong");
    hadIt.current = mine;
  }, [mine]); // eslint-disable-line react-hooks/exhaustive-deps

  // Who was faster than us. In team mode that can be our own team.
  const faster =
    (lockedBy && !mine && (state?.scores || []).find((e) => (e.deviceIds || []).includes(lockedBy))) || null;

  return {
    phase,
    qKey,
    asked,
    mapTile: state?.mapTile === "satellite" ? "satellite" : "map",
    options: state?.options || [],
    quick: !!state?.quick,
    retry: !!state?.retry,
    turn: mine ? "mine" : lockedBy ? "theirs" : out ? "out" : "free",
    faster,
    ours: !!faster && faster.id === me.id,
    myPin,
    pinSent,
    answer,
    answerSent,
    begun,
    edit(value) {
      setAnswer(value);
      setAnswerSent(false);
      setBegun(true);
    },
    placePin(lat, lng) {
      setMyPin({ lat, lng });
      setPinSent(true);
      setBegun(true);
      on.sendPin(lat, lng);
      playSound("select");
    },
    pick(value) {
      setAnswer(value);
      setAnswerSent(true);
      setBegun(true);
      on.sendAnswer(value);
      playSound("select");
    },
    buzz() {
      if (on.buzz() === false) return false; // (too early: it doesn't count)
      playSound("buzz");
      return true;
    },
  };
}
