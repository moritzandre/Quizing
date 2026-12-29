/* ====================================================================
   A SEAT AT THE TABLE OF A SHOW
   --------------------------------------------------------------------
   Another streamer plays along from home: they need what the TV shows and
   what a phone can do, on one page and over one connection.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import { linkTo } from "../../lib/address.js";
import { atBuzzer } from "../../lib/roomState.js";
import { SCREEN_BEAT } from "../../lib/screens.js";
import { ticking } from "../../lib/ticker.js";
import { useMirror, useReplies } from "../useRoom.js";
import { useKnock } from "./useKnock.js";
import { useWay } from "./useWay.js";

const CHANNELS = ["state", "present", "live"];

/**
 * @param {?string} code the key out of the link
 * @returns what `usePresenterRoom` gives a TV (`present`, `live`, `buzzer`, `opens`, …) and `usePlayerRoom` a phone
 *   (`state`, `sendPin`, `sendAnswer`, `late`), and besides: `me`, `knock`, `leave` (see useKnock.js), `show` and `signs`
 *   (lib/stream/payload.js), `tell({sound, ready, gap})` = how this page is doing (`ready` is a text: any will do before
 *   the game, and then it says which question we have; `gap` = our picture is to leave room for our camera),
 *   `buzz({opened, step, ms})` = we were quick, `hostNow()` = what the host's clock says, `lag` = how long a message there
 *   and back takes (about so many ms; null = nobody knows yet), and `pictureLink()` = the address of a picture for the
 *   guest's own stream. What to say in the game, and when: useOpening.js knows
 */
export function useSeat(code) {
  const way = useWay(code, "seat");
  const lock = way?.lock;
  const { connRef, hostNow, status, said, alive, edition, launching } = useMirror(way, CHANNELS, (state) => {
    // The host doesn't see us (their page was loaded again): then we speak up right away.
    if (state && !state.here?.includes(lock.id) && performance.now() - reported.current > 1000) report.current();
  });
  const { state = null, present = null, live = null, door } = said;
  const { buzzer, out } = atBuzzer(state);
  const { me, knock, leave } = useKnock({ connRef, lock, door });
  const say = useCallback((message, opts) => connRef.current?.say(message, { key: message.type, ...opts }), [connRef]);
  const { buzz: press, sendPin, sendAnswer, late } = useReplies(say, state);
  const buzz = useCallback(({ opened, step, ms } = {}) => press(undefined, { opened, step, ms }), [press]);

  // How we are doing, said after every change and every few seconds. How long a message there and back takes is part of
  // it. (At first we say it a few times in a row: that is how we find out, and what time it is over there.)
  const about = useRef({ sound: false, ready: "" });
  const [lag, setLag] = useState(null);
  const inside = me.standing === "in";
  const reported = useRef(-Infinity); // when we did so last
  const report = useRef(() => {});
  report.current = () => {
    if (!inside) return;
    reported.current = performance.now();
    const trip = connRef.current?.trip() ?? null;
    setLag(trip === null ? null : Math.round(trip / 50) * 50); // (it is never the same twice)
    say({ type: "seat", ...about.current, lag: trip }, { life: SCREEN_BEAT });
  };
  useEffect(() => {
    if (!inside) return;
    report.current();
    const goodbye = () => say({ type: "seat", gone: true }, { life: 0 });
    window.addEventListener("pagehide", goodbye);
    const stop = ticking(SCREEN_BEAT, () => report.current());
    const first = [1, 2, 3, 4].map((s) => setTimeout(() => report.current(), s * 1000));
    return () => {
      window.removeEventListener("pagehide", goodbye);
      stop();
      first.forEach(clearTimeout);
    };
  }, [inside, say]);
  const tell = useCallback((news) => {
    about.current = { ...about.current, ...news };
    report.current();
  }, []);

  // The host's door has to know the key of our picture. It forgets it with us, so we say it whenever we come in: then
  // the picture that is in somebody's OBS already comes back as well.
  useEffect(() => {
    if (inside) say({ type: "stage", key: lock.picture().key }, { life: SCREEN_BEAT });
  }, [inside, lock, say]);
  const pictureLink = useCallback(() => linkTo(`#/live/${lock.picture().argument}`), [lock]);

  return {
    status,
    state,
    present,
    live,
    launching,
    alive,
    edition,
    sealed: true,
    show: state?.show ?? null,
    signs: state?.signs ?? null,
    names: null,
    buzzer,
    out,
    lockedBy: state?.lockedBy ?? null,
    misses: state?.misses ?? 0,
    qKey: state?.qKey ?? null,
    opened: state?.opened ?? "",
    opens: state?.opens ?? null,
    scores: state?.scores ?? [],
    deviceId: me.id,
    hostNow,
    lag,
    late,
    buzz,
    sendPin,
    sendAnswer,
    me,
    knock,
    leave,
    tell,
    pictureLink,
  };
}
