/* ====================================================================
   A GUEST'S PAGE — another streamer plays along from their own desk
   --------------------------------------------------------------------
   From "who are you?" to "thanks for playing". It takes the room as
   useSeat gives it and never asks how that is connected. In here is the
   way in and out; what there is once somebody is in: SeatTable.jsx.
   ==================================================================== */

import { useCallback, useEffect, useRef, useState } from "react";
import "../../i18n/show/seat.js";
import { LanguageToggle } from "../../i18n/I18nProvider.jsx";
import { emitCue } from "../../lib/cues.js";
import { DEPARTURE, crewOf } from "../../lib/launch.js";
import { useFollowEdition } from "../EditionProvider.jsx";
import Swap from "../Swap.jsx";
import Wordmark from "../Wordmark.jsx";
import { Backdrop } from "../kit.jsx";
import { PANE, ThemeToggle } from "../ui.jsx";
import { useAwake } from "../useAwake.js";
import SeatForm from "./SeatForm.jsx";
import SeatNotice from "./SeatNotice.jsx";
import SeatTable from "./SeatTable.jsx";
import "./seat.css";
import { pageOf, placeAfter, placeOf, sceneOf } from "./seatSteps.js";
import { useLong } from "./useLong.js";
import { forgetCamera } from "./useSeatCamera.js";
import { useSeatMemory } from "./useSeatMemory.js";

/** So long (ms) the host may take to say something before we explain why nothing happens. */
const LONG = 4000;
/** Whoever was turned away isn't heard for so long (ms), see lib/stream/door.js. */
const PATIENCE = 60_000;
/** On these pages they can say anew who they are. */
const OUTSIDE = ["waiting", "refused", "out", "left"];

function Pages({ room, onHere, kept, keep, foot }) {
  const id = room?.me.id ?? null;
  const standing = room?.me.standing ?? null;
  const place = placeOf(kept, id);
  const was = place?.was ?? null;
  const at = onHere ? "taken" : pageOf(room, was);
  // (until the host has spoken, we may still be in, and have only been loaded again)
  const outside = !!id && !["in", "connecting", "back", "offline"].includes(at);
  useEffect(() => {
    if (outside) forgetCamera();
  }, [outside]);

  /* ---- how far we have got, for when this page is loaded again ---- */
  const goTo = useCallback((next, more) => keep({ ...more, place: { id, was: next, at: Date.now() } }), [id, keep]);
  const now = placeAfter(standing, was);
  useEffect(() => {
    if (now !== was) goTo(now);
  }, [now, was, goTo]);

  const [changing, setChanging] = useState(false); // (they want to introduce themselves anew)
  const asked = useRef(false); // since this page was loaded
  const knock = (card) => {
    const { name, channel, color, emoji } = card;
    asked.current = true;
    setChanging(false);
    goTo("asked", { name, channel: channel ?? "", color, emoji });
    room.knock(card);
  };
  const again = () => {
    const { name, channel, color, emoji } = kept;
    knock({ name, channel: channel || null, color, emoji });
  };
  const leave = (anew = false) => {
    setChanging(anew);
    goTo("left");
  };
  useEffect(() => {
    if (at === "connecting" && !asked.current) again();
    if (at === "left" && standing === "in") room.leave(); // (the host hasn't heard of it)
  }, [at, standing]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- what there is to see ---- */
  const long = useLong(at, LONG);
  // Mostly the host's page answers at once. Until it does, everything stays as it is, and the button says so. (Whoever
  // comes back in the middle of a game would read that it is about to start.)
  const unheard = at === "in" ? sceneOf(room) === "hello" : at === "waiting" && !room.me.word;
  const busy = unheard && !long;
  const inside = at === "in" && !busy;
  useAwake(inside);
  const before = useRef("connecting");
  const shown = busy ? before.current : changing && OUTSIDE.includes(at) ? "form" : at;
  useEffect(() => {
    before.current = shown;
  }, [shown]);
  // (until then, the host doesn't hear us)
  const deaf = at === "refused" || at === "out" ? (place?.at ?? Date.now()) + PATIENCE : null;

  /* ---- the scenery: we stand where the journey begins already ---- */
  const [look, setLook] = useState(null); // while it is being picked
  const { color, emoji } = look ?? kept;
  useEffect(() => {
    if (!inside) emitCue("here", { n: DEPARTURE }); // (from then on, the stage says where we are)
  }, [inside]);
  useEffect(() => {
    if (!inside) emitCue("crew", id && color && emoji ? crewOf([{ id, color, emoji }]) : []);
  }, [inside, id, color, emoji]);
  useEffect(() => () => emitCue("here", { n: 0, home: true }), []);

  const pages = () =>
    shown === "form" ? (
      <SeatForm kept={kept} busy={busy} deaf={deaf} onLook={setLook} onAsk={knock} />
    ) : (
      <SeatNotice
        kind={shown}
        long={long}
        busy={busy}
        deaf={deaf}
        me={kept}
        word={room?.me.word}
        onBack={onHere ?? again}
        onChange={OUTSIDE.includes(shown) ? () => setChanging(true) : null}
      />
    );
  return (
    <Swap id={inside ? "in" : "door"} box="h-full" className="qn-scroll h-full overflow-y-auto overflow-x-hidden">
      {inside ? (
        <SeatTable room={room} kept={kept} keep={keep} onLeave={leave} />
      ) : (
        <div className="flex min-h-full flex-col px-4 pb-4 pt-9 sm:px-6">
          <header className="flex items-start justify-between gap-3">
            <div>
              <Wordmark className="text-3xl sm:text-4xl" />
            </div>
            <span className={`flex items-center p-1 ${PANE}`}>
              <LanguageToggle className="text-stone-700! dark:text-stone-100!" />
              <ThemeToggle />
            </span>
          </header>
          {/* (below stand those who travel along, and in space there is a rocket on the right) */}
          <main className="flex flex-1 flex-col justify-center py-4 sm:pb-[13vh] space:landscape:pr-[30vw]">
            <Swap
              id={shown}
              box="mx-auto w-full max-w-3xl"
              className={shown === "form" ? "" : "flex flex-col items-center"}
            >
              {pages()}
            </Swap>
          </main>
          {foot}
        </div>
      )}
    </Swap>
  );
}

/**
 * @param {object} props
 * @param {?object} props.room What useSeat returns; null = the link has lost its last part.
 * @param {?() => void} [props.onHere] Another tab has our seat (`room` is how things stood then): brings it back here.
 * @param {import("react").ReactNode} [props.foot] What stands below the pages in front of the door.
 */
export default function Seat({ room, onHere = null, foot = null }) {
  const [kept, keep] = useSeatMemory();
  useFollowEdition(room?.edition ?? null);
  // (As long as we don't know who we are here, nobody can say whether we have been in: then the form would flash up.)
  const ready = kept && (!room || room.me.id || room.status === "error");
  return (
    <div className="qn-app-bg qn-desk relative h-[100dvh] overflow-hidden font-sans text-stone-900 antialiased dark:text-stone-100">
      <Backdrop />
      {ready && <Pages room={room} onHere={onHere} kept={kept} keep={keep} foot={foot} />}
    </div>
  );
}
