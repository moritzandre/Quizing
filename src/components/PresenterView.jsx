/* ====================================================================
   PRESENTER VIEW (TV) — read-only mirror of the host, no HDMI needed
   --------------------------------------------------------------------
   Opened on a TV/second screen at #/present/<code> on the same Wi-Fi. It
   subscribes to the host's present/live MQTT topics and puts the game on
   the scenery: Stage.jsx draws it. What is in here is about the screen
   itself: the way in, its sound, its size.

   It can be opened as soon as there is a room: while the players are still
   being gathered, it shows them the way in. The host sees how it is doing,
   and can make it fill its screen, from the computer or the remote.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { BellRing, Maximize, Minimize, Wifi, WifiOff, Tv, Volume2 } from "lucide-react";
import { usePresenterRoom, useTvFull } from "./useRoom.js";
import { useLiveCues } from "./useLiveCues.js";
import { useFollowEdition } from "./EditionProvider.jsx";
import { ThemeToggle, IconButton, Words, FOCUS, ON_SCENE } from "./ui.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { beforeStart } from "../lib/model.js";
import { ignoreMute, onAudible, playSound } from "../lib/sound.js";
import Countdown from "./Countdown.jsx";
import Departure from "./Departure.jsx";
import Glide from "./Glide.jsx";
import Stage from "./Stage.jsx";
import { Backdrop } from "./kit.jsx";

/**
 * @param {object} props
 * @param {string} props.code Room code from the URL (#/present/<code>).
 */
export default function PresenterView({ code }) {
  const { t } = useI18n();
  const room = usePresenterRoom(code);
  const { status, present, live, alive, tellHost, tvTest } = room;
  useFollowEdition(room.edition); // the host decides what the TV wears
  const online = status === "connected";
  // Browsers block audio autoplay until the page is interacted with (or if it was opened from one that
  // was). When the host routes clip sound to the TV, we show a one-time tap to unlock audio.
  const [soundOn, setSoundOn] = useState(false);
  const loud = !!live?.soundOnTv && soundOn;
  const needsSound = !!live?.soundOnTv && !soundOn;
  useEffect(ignoreMute, []);
  useEffect(() => {
    if (soundOn) return;
    const hear = () => setSoundOn(true);
    const events = ["click", "keydown"];
    const stop = onAudible(hear);
    for (const kind of events) window.addEventListener(kind, hear);
    return () => {
      stop();
      for (const kind of events) window.removeEventListener(kind, hear);
    };
  }, [soundOn]);
  useEffect(() => tellHost({ sound: soundOn }), [soundOn, tellHost]);
  useLiveCues(room, { loud });

  // The host wants to hear whether that works.
  const [ringing, setRinging] = useState(false);
  const tested = useRef(null); // the last test (null: we haven't heard from the host yet)
  useEffect(() => {
    if (!present) return;
    const old = tested.current == null || tested.current === tvTest;
    tested.current = tvTest;
    if (old) return;
    playSound("fanfare");
    setRinging(true);
    const id = setTimeout(() => setRinging(false), 2600);
    return () => clearTimeout(id);
  }, [!present, tvTest]); // eslint-disable-line react-hooks/exhaustive-deps

  // Full screen: the button up here, F, or OK on a television's remote control. (Or from the host's side.)
  const tv = useTvFull(room);
  const { full, set: setFull } = tv;
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === "f") setFull(!full);
      else if (e.key === "Enter" && !full && !e.target.closest?.("button, a")) setFull(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full, setFull]);

  // Counting down, or on the way to the first round. (`live` may be the first to know that we are there.)
  const flying = present?.stage === "start" && (room.launching || (!!live && !beforeStart(live.stage)));

  // What stands in the place of the game while there is none.
  let instead = null;
  if (!online || !alive || !present) {
    // Waiting: not connected yet, host gone (state cleared), or no payload yet.
    instead = {
      id: "waiting",
      content: (
        <div className="text-center">
          <div className="qn-float mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-stone-100 dark:bg-stone-800">
            <Tv size={36} className="text-stone-400" />
          </div>
          <h2 className="qn-headline text-3xl font-bold">
            <Words text={online ? t("present.waiting") : t("present.connecting")} />
          </h2>
          <p className={`mt-2 ${ON_SCENE}`}>{t("present.roomCode", { code })}</p>
        </div>
      ),
    };
  } else if (flying) {
    instead = { id: "launch", content: <Countdown /> };
  } else if (beforeStart(present.stage)) {
    // Before the first round: who is coming along? And then we all take off together.
    instead = {
      id: "departure",
      content: (
        <Departure
          code={code}
          lobby={present.stage === "lobby"}
          title={present.quizTitle}
          rounds={present.total}
          crew={live?.standings || []}
        />
      ),
    };
  }

  return (
    <div className="qn-app-bg qn-present relative flex h-[100dvh] flex-col overflow-hidden px-6 py-5 pt-10 text-stone-900 antialiased dark:text-stone-100">
      <Backdrop />
      <Stage
        room={room}
        loud={loud}
        flying={flying}
        instead={instead}
        corner={
          <>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
                online
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
              }`}
            >
              {online ? <Wifi size={12} /> : <WifiOff size={12} />}
              {code}
            </span>
            <ThemeToggle />
            {tv.can && (
              <IconButton label={t(full ? "present.notFull" : "present.full")} onClick={() => setFull(!full)}>
                {full ? <Minimize size={18} /> : <Maximize size={18} />}
              </IconButton>
            )}
          </>
        }
      />
      {/* what the host wants of this screen */}
      <div className="pointer-events-none absolute inset-x-0 top-[9vh] z-30">
        <Glide className="flex flex-col items-center gap-3">
          {tv.asked && (
            <p
              key="full"
              className="qn-pop flex items-center gap-[0.6em] rounded-full border-4 border-white bg-indigo-600 px-[1em] py-[0.4em] text-[clamp(1.1rem,3.4vh,2.4rem)] font-bold leading-tight text-white shadow-2xl dark:border-stone-900"
            >
              <Maximize size="1.1em" /> {t("present.askFull")}
            </p>
          )}
          {ringing && (
            <p
              key="ring"
              className="qn-pop flex items-center gap-[0.6em] rounded-full border-4 border-white bg-emerald-600 px-[1em] py-[0.4em] text-[clamp(1.1rem,3.4vh,2.4rem)] font-bold leading-tight text-white shadow-2xl dark:border-stone-900"
            >
              <BellRing size="1.1em" className="qn-hop" /> {t("present.soundCheck")}
            </p>
          )}
        </Glide>
      </div>
      {needsSound && (
        <button
          autoFocus
          className={`qn-veil fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-stone-900/95 text-white ${FOCUS}`}
        >
          <div className="qn-pulse flex h-24 w-24 items-center justify-center rounded-full bg-white/10">
            <Volume2 size={48} />
          </div>
          <p className="text-2xl font-bold">{t("play.tapForSound")}</p>
        </button>
      )}
    </div>
  );
}
