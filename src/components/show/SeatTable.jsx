/* ====================================================================
   AT THE TABLE — a guest's page once they have been let in
   --------------------------------------------------------------------
   Three things that never change their places: the stage, their own row and
   the pad. A flight or a break makes them step aside for a while; they are
   still there, so nothing has to start all over again.
   ==================================================================== */

import { useEffect, useMemo, useRef, useState } from "react";
import { beforeStart } from "../../lib/model.js";
import { hushSound, playSound, setLoudness } from "../../lib/sound.js";
import Countdown from "../Countdown.jsx";
import Swap from "../Swap.jsx";
import { POINTS_FLIGHT } from "../ui.jsx";
import CameraLine from "./CameraLine.jsx";
import CameraNote from "./CameraNote.jsx";
import CameraSign from "./CameraSign.jsx";
import SeatCamera from "./SeatCamera.jsx";
import SeatLobby from "./SeatLobby.jsx";
import SeatMenu from "./SeatMenu.jsx";
import SeatPad from "./SeatPad.jsx";
import SeatPause from "./SeatPause.jsx";
import SeatTile from "./SeatTile.jsx";
import StageFrame from "./StageFrame.jsx";
import { chatIn, mineIn, sceneOf } from "./seatSteps.js";
import { useFreeKeys, useMedia } from "./useFront.js";
import { useLong } from "./useLong.js";
import { useAudible, useMute } from "./usePageSound.js";
import { useOpening } from "./useOpening.js";
import { useSeatCamera } from "./useSeatCamera.js";
import { useSeatCheck } from "./useSeatCheck.js";

/** So long (ms) things may go to and fro before the host is told. */
const SETTLED = 400;
/** So long (ms) it takes until everything has made way (seat.css). */
const FADED = 500;
/** What is too long to be seen at once goes on softly (on a phone, the whole page scrolls). At its ends there is room for it. */
const SOFT = "sm:[mask:linear-gradient(transparent,#000_1rem_calc(100%-1rem),transparent)]";
/** How large the stage is drawn: on a phone smaller, or there would be room for two lines … */
const SMALL = 0.62;
/** … and with the whole screen for this page larger, like everything else here (seat.css). */
const LARGE = 1.1875;

/**
 * What this question has brought us so far. (Two messages tell about it, and the score may come first.)
 * @param {?string} qKey
 * @param {?number} score null = we have none
 */
function useEarned(qKey, score) {
  const [from, setFrom] = useState({ qKey, score });
  if (from.qKey !== qKey || (from.score === null && score !== null)) setFrom({ qKey, score });
  return from.qKey === qKey && score !== null && from.score !== null ? score - from.score : 0;
}

/**
 * @param {object} props
 * @param {object} props.room What useSeat returns; we are in.
 * @param {object} props.kept What this browser remembers (`readSeat` in seatSteps.js) …
 * @param {(news: object) => void} props.keep … and how it remembers more.
 * @param {(anew: boolean) => void} props.onLeave See SeatMenu.jsx.
 */
export default function SeatTable({ room, kept, keep, onLeave }) {
  const { state, present, live, show, me, deviceId, status, tell } = room;
  const scene = sceneOf(room);
  const early = scene === "hello" || scene === "lobby";
  const mine = mineIn(room);
  const row = mine?.id ?? me.row ?? deviceId;
  const offline = status !== "connected";
  const scored = !!present && !beforeStart(present.stage);
  const earned = useEarned(present?.qKey ?? null, mine?.score ?? null);
  const face = mine ?? show?.cast.find(({ id }) => id === row) ?? kept;
  const look = { name: face.name || me.name, color: face.color, emoji: face.emoji };

  /* ---- what there is to hear ---- */
  const audible = useAudible();
  const [off, turnOff] = useMute();
  const { volume, hide, gap, veil } = kept;
  const asked = present?.qKey;
  const [mute, setMute] = useState(null); // the question whose clip stays silent here until somebody clicks
  const isMute = mute !== null && mute === asked;
  const sound = {
    ...{ off, asleep: !audible || isMute, volume },
    turnOff: (yes) => (setMute(null), turnOff(yes)),
    turnTo: (to) => keep({ volume: to }),
  };
  useEffect(() => setLoudness(volume), [volume]);
  const heard = useMemo(
    () => (live && volume < 1 ? { ...room, live: { ...live, volume: live.volume * volume } } : room),
    [room, live, volume],
  );
  // The stage notices what happens in the game, and it is heard here; but not a second time what our own pad has
  // played already: our press of the buzzer, and that we were wrong.
  const holder = useRef({}); // whoever has had the buzzer last
  if (state?.lockedBy) holder.current = { id: state.lockedBy, asked };
  const announce = (kind, detail) => {
    const last = holder.current;
    const ours = last.id === deviceId && last.asked === asked && (kind === "buzz" || kind === "wrong");
    if (!ours) playSound(kind, detail);
    else if (kind === "wrong") holder.current = {}; // (whatever goes wrong from now on isn't about us)
  };
  const flying = scene === "flight";
  useEffect(() => (flying ? hushSound : undefined), [flying]); // (its sound is the only one that would go on)

  // Our own points: the stars are on their way, and when they land there is something to hear.
  const place = mine?.place ?? null;
  const score = scored ? (mine?.score ?? null) : null;
  const before = useRef({ score: null, place: null });
  useEffect(() => {
    const was = before.current;
    before.current = { score, place };
    if (was.score === null || score === null || score <= was.score) return;
    const climbs = place < was.place;
    const landed = setTimeout(() => playSound(climbs ? "levelup" : "coin"), POINTS_FLIGHT);
    return () => clearTimeout(landed);
  }, [score, place]);

  /* ---- how we are doing, for the host ---- */
  const check = useSeatCheck(kept, keep, deviceId);
  const [torn, setTorn] = useState(null); // the question whose clip can't be played here
  const isTorn = torn !== null && torn === asked;
  const hears = audible && !isMute && !off && volume > 0 && !isTorn && (check.heard ?? !early);
  useEffect(() => {
    const id = setTimeout(() => tell({ sound: hears }), SETTLED);
    return () => clearTimeout(id);
  }, [hears, tell]);
  useEffect(() => {
    if (check.tried) tell({ ready: "tried" });
  }, [check.tried, tell]);
  useEffect(() => tell({ gap }), [gap, tell]);
  const picture = { link: room.pictureLink, gap, onGap: (yes) => keep({ gap: yes }) };
  // (in the game, this one says which question we have)
  const opening = useOpening(room);
  const failed = (what) => ({ clip: setTorn, click: setMute })[what]?.(asked ?? null);
  const sounds = () => (setMute(null), opening.heard());

  /* ---- how it ended ---- */
  const [result, setResult] = useState(null);
  const done = scored && mine ? `${mine.place} ${mine.of} ${mine.score} ${+mine.leads}` : null;
  useEffect(() => {
    if (done) setResult(Object.fromEntries(done.split(" ").map((n, i) => [["place", "of", "score", "leads"][i], +n])));
    else if (flying) setResult(null); // (another game)
  }, [done, flying]);

  const camera = useSeatCamera(room, row, scene);
  const onAir = camera.at === "on";
  useEffect(() => {
    tell({ camOn: onAir }); // (the picture only shows a camera of which we say so)
  }, [onAir, tell]);
  const answered = !!mine && live?.qKey === state?.qKey && !!live?.answered.includes(mine.id);
  const cover = show?.cover ?? null;
  const away = !early && scene !== "table";
  // Whoever is looking at their settings when a question opens needs the pad now. (Or when a break is over that came in
  // the middle of one.)
  const [menu, setMenu] = useState(null); // {asks}: see SeatMenu.jsx
  const open = !away && opening.open && state?.phase !== "idle" ? state?.asked : null;
  useEffect(() => {
    if (open) setMenu(null);
  }, [open]);
  const freeKeys = useFreeKeys();
  const secret = { hideMine: hide, veiled: veil, onVeil: (yes) => keep({ veil: yes }) };
  const small = useMedia("(width < 640px), (height < 480px)");
  const large = useMedia("(width >= 1600px) and (height >= 850px)");
  // The pad fades away as it was, and then there is nothing on it any more: so whatever comes afterwards flies in.
  const seen = useRef(null);
  if (!away || !seen.current) seen.current = { room, scene, mine, earned, offline, opening };
  const blank = useLong(away, FADED) && away;

  const layers = {
    flight: () => <Countdown />,
    pause: () => (
      <SeatPause card={cover.card} until={cover.until} hostNow={room.hostNow} look={look} onMenu={() => setMenu({})} />
    ),
    thanks: () => <SeatPause card="thanks" look={look} result={result} />,
  };
  return (
    <>
      <main className="qn-table relative" data-at={early ? "lobby" : scene} {...freeKeys}>
        {/* (first of all: the stars look for the first thing on the page that belongs to us) */}
        <SeatTile
          look={look}
          mine={mine}
          row={row}
          scored={scored}
          chat={scene === "table" ? chatIn(room, row) : null}
          sound={sound}
          sign={<CameraSign camera={camera} />}
          onMenu={() => setMenu({})}
          away={away}
        />
        <section data-part="stage" className="relative min-h-0 min-w-0">
          <StageFrame
            room={heard}
            view="seat"
            className={`absolute inset-0 ${early || flying ? "opacity-0" : ""}`} // (the round begins where the flight ends)
            scale={small ? SMALL : large ? LARGE : 1}
            loud={!off && !away}
            cues={announce}
            covered={opening.covered}
            on={{ ...opening, heard: sounds, failed }}
          />
          <Swap
            id={early ? "lobby" : "stage"}
            box="relative h-full"
            className={early ? `qn-scroll h-full overflow-y-auto overflow-x-hidden ${SOFT}` : "hidden"}
          >
            {early && (
              <SeatLobby
                room={room}
                row={row}
                check={check}
                camera={<CameraLine camera={camera} />}
                picture={picture}
                onChange={() => setMenu({ asks: "change" })}
              />
            )}
          </Swap>
        </section>
        <section data-part="pad" inert={away} className="flex min-h-0 min-w-0 flex-col">
          <SeatPad {...seen.current} still={away} blank={blank} look={look} check={check} secret={secret} />
        </section>
        <CameraNote camera={camera} scene={scene} />
      </main>
      <div className={`absolute inset-0 z-20 ${away ? "" : "pointer-events-none"}`}>
        <Swap id={away ? scene : "none"} box="h-full" className="h-full">
          {layers[scene]?.()}
        </Swap>
      </div>
      <SeatCamera camera={camera} asks={(opening.covered || opening.open) && !answered} />
      {menu && (
        <SeatMenu
          {...menu}
          look={look}
          channel={kept.channel}
          sound={sound}
          onTry={() => playSound("first")}
          hide={hide}
          onHide={(yes) => keep({ hide: yes })}
          camera={
            <CameraLine
              camera={camera}
              look={() => {
                setMenu(null);
                camera.look();
              }}
            />
          }
          picture={picture}
          onLeave={(anew) => camera.leave(() => onLeave(anew))}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  );
}
