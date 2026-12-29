/* ====================================================================
   THE REMOTE — what the host sees on a phone, and can press there
   --------------------------------------------------------------------
   The question as the others see it right now, the buttons that lead on,
   and the scores. It reads the same present/live payloads as the TV and
   sends `ctrl` commands up to the host's page, which applies them to the
   game. How it is connected is not its business: see HostRemoteView.jsx.
   What it is made of is in remote/: whoever helps along with a show has
   the same buttons on a page of another kind.
   ==================================================================== */

import { Gamepad2, Wifi, WifiOff } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider.jsx";
import Countdown from "./Countdown.jsx";
import { useFollowEdition } from "./EditionProvider.jsx";
import Glide from "./Glide.jsx";
import SkipFlight from "./SkipFlight.jsx";
import { Backdrop } from "./kit.jsx";
import Buttons from "./remote/Buttons.jsx";
import Judge from "./remote/Judge.jsx";
import Mirror from "./remote/Mirror.jsx";
import Scores from "./remote/Scores.jsx";
import { useRemote } from "./remote/useRemote.js";
import { BAR, ON_SCENE, Words } from "./ui.jsx";
import { useLiveCues } from "./useLiveCues.js";

/**
 * @param {object} props
 * @param {object} props.room What usePresenterRoom returns.
 * @param {string} props.code Its code.
 */
export default function Remote({ room, code }) {
  const { t } = useI18n();
  const { status, present, live, alive, buzzer, sendCtrl } = room;
  useFollowEdition(room.edition); // the host's screen decides
  useLiveCues(room, { gate: false }); // the scenery travels along
  const remote = useRemote(room);
  const { stage, waiting, revealed, guard } = remote;
  const online = status === "connected";

  const shell = (children) => (
    <div
      onClickCapture={guard}
      className="qn-app-bg flex min-h-[100dvh] flex-col overflow-x-clip px-4 pb-6 pt-9 text-stone-900 antialiased dark:text-stone-100"
    >
      <Backdrop />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <div className={`mb-3 ${BAR}`}>
          <h1 className="flex min-w-0 items-center gap-2 px-1.5 py-1 text-lg font-bold tracking-tight">
            <Gamepad2 size={20} className="shrink-0 text-indigo-600 dark:text-indigo-300" />
            <span className="truncate">{t("host.title")}</span>
          </h1>
          <span
            className={`mr-1 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
              online
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
            }`}
          >
            {online ? <Wifi size={12} /> : <WifiOff size={12} />}
            {code}
          </span>
        </div>
        {children}
      </div>
    </div>
  );

  if (!online || !alive || !present) {
    return shell(
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="qn-float mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-stone-100 dark:bg-stone-800">
          <Gamepad2 size={34} className="text-stone-400" />
        </div>
        <h2 className="qn-headline text-2xl font-bold">
          <Words text={online ? t("host.waiting") : t("present.connecting")} />
        </h2>
        <p className={`mt-2 ${ON_SCENE}`}>{t("present.roomCode", { code })}</p>
      </div>,
    );
  }

  // The countdown and the flight to the first round: this phone flies along.
  if (stage === "start" && live?.launch)
    return shell(
      <>
        <div className="flex h-11 items-start justify-end">
          <SkipFlight onSkip={() => sendCtrl("start")} />
        </div>
        {room.launching && <Countdown />}
      </>,
    );

  return shell(
    <div className="flex flex-1 flex-col">
      <Mirror remote={remote} />
      <Glide className="flex flex-col">
        {buzzer && stage === "question" && !revealed && <Judge key={buzzer.id} remote={remote} />}
        <Buttons key="controls" remote={remote} />
        {!waiting && <Scores key="scores" remote={remote} />}
      </Glide>
    </div>,
  );
}
