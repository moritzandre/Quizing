/* ====================================================================
   START VIEW (host) — everybody here, everything connected? Then off we go
   --------------------------------------------------------------------
   Between the lobby and the first round: the phones, the TV, the remote
   and this computer, each with a lamp that says how it is doing. The
   sleigh, the rocket or the hay wagon with everybody in it stands below, in the scenery
   (the lower quarter of the page stays free for it). The big button starts
   the countdown on every screen at once; while it takes off, there is
   nothing in front of it but the numbers.
   ==================================================================== */

import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition } from "./EditionProvider.jsx";
import Countdown from "./Countdown.jsx";
import { NoRoom, PcCard, PhonesCard, RemoteCard, TvCard } from "./Devices.jsx";
import SkipFlight from "./SkipFlight.jsx";
import { counted } from "./show/counted.js";
import { Button, ON_SCENE, SetOffIcon, Words, cardCls } from "./ui.jsx";

/** The countdown and the flight, on the host's page. */
export const Launching = ({ onSkip }) => (
  <>
    <Countdown />
    <SkipFlight className="absolute right-4 top-4" onSkip={onSkip} />
  </>
);

/**
 * @param {object} props
 * @param {object} props.quiz
 * @param {Array<object>} props.players Those who are in the game so far.
 * @param {object} props.room The useHostRoom() handle.
 * @param {boolean} props.soundOnTv
 * @param {(on: boolean) => void} props.setSoundOnTv
 * @param {boolean} props.pres This page is in presentation mode.
 * @param {() => void} props.togglePres
 * @param {() => void} props.onStart
 */
export default function StartView({ quiz, players, room, soundOnTv, setSoundOnTv, pres, togglePres, onStart }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  return (
    <div className="my-auto flex flex-col items-center pb-[25vh] pt-3 text-center">
      <p className={`text-sm font-medium uppercase tracking-widest ${ON_SCENE}`}>{t(`start.headline.${edition}`)}</p>
      <h2 className="qn-headline mt-2 text-4xl font-bold tracking-tight md:text-5xl short:md:text-4xl">
        <Words text={quiz.title} />
      </h2>
      <p className={`mt-2 text-sm ${ON_SCENE}`}>
        {counted(t, "start.facts", quiz.rounds.length, { rounds: quiz.rounds.length, n: players.length })}
      </p>
      {room.enabled ? (
        <div className="mt-5 grid w-full items-start gap-3 sm:grid-cols-2 xl:grid-cols-4 short:mt-3">
          <PhonesCard i={1} room={room} players={players} />
          <TvCard i={2} room={room} soundOnTv={soundOnTv} setSoundOnTv={setSoundOnTv} />
          <RemoteCard i={3} room={room} />
          <PcCard i={4} full={pres} onFull={togglePres} />
        </div>
      ) : (
        <div className="mt-5 grid w-full max-w-2xl items-start gap-3 sm:grid-cols-2">
          <div className={`${cardCls} qn-arrive px-4 shadow-sm`} style={{ "--i": 1 }}>
            <NoRoom room={room} />
          </div>
          <PcCard i={2} full={pres} onFull={togglePres} />
        </div>
      )}
      <div className="qn-arrive sticky bottom-3 z-10 mt-6 short:mt-4" style={{ "--i": 6 }}>
        <Button className="px-9 py-4 text-xl short:py-3.5" onClick={onStart}>
          <SetOffIcon /> {t("start.button")}
        </Button>
      </div>
    </div>
  );
}
