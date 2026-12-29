/* ====================================================================
   THE STUDIO: preparation, lobby and start of a show in one page
   --------------------------------------------------------------------
   The first time it takes two minutes: type the channel, drag the picture
   into OBS, start. From the second show on everything is there already, and
   only the start is left. Whatever is set counts at once and is kept (the
   conductor does that); there is nothing to save.

   Streamers show their screen by accident. So nothing on this page gives
   away a link, a code or an answer, not even in an attribute: a link is
   only in a button that copies it and in what is dragged onto OBS.

   A card for each thing, in show/studio/. All of them get the same object
   (useStudio.js).
   ==================================================================== */

import "../../i18n/show/studio.js";
import "./studio/studio.css";
import { useState } from "react";
import { FlaskConical, Power, RadioTower } from "lucide-react";
import { LanguageToggle, useI18n } from "../../i18n/I18nProvider.jsx";
import { sentenceFor } from "../../lib/stream/ready.js";
import { forReal } from "../../lib/stream/rundown.js";
import { asStarted } from "../../lib/stream/studio.js";
import Glide from "../Glide.jsx";
import { BackButton, Button, PANE, ThemeToggle } from "../ui.jsx";
import { useWindowSize } from "../useWindowSize.js";
import EndShow from "./studio/EndShow.jsx";
import Guests from "./studio/Guests.jsx";
import IntoObs from "./studio/IntoObs.jsx";
import Mods from "./studio/Mods.jsx";
import More from "./studio/More.jsx";
import MyChannel from "./studio/MyChannel.jsx";
import OnTop from "./studio/OnTop.jsx";
import SayThis from "./studio/SayThis.jsx";
import StartBar from "./studio/StartBar.jsx";
import TheQuiz from "./studio/TheQuiz.jsx";
import WhoPlays from "./studio/WhoPlays.jsx";
import { goTo } from "./studio/looks.js";
import { withStandIns } from "./studio/madeUp.js";
import { useStudio } from "./studio/useStudio.js";

/** From this width (px) on there is room for three columns, and most of the studio is in sight at once. */
const WIDE = 1700;
const COLUMN = "flex min-w-0 flex-col gap-5";

/**
 * @param {object} props
 * @param {object[]} props.quizzes to choose from, as the home screen lists them
 * @param {object} props.show the conductor of the chats (lib/stream/chats.js)
 * @param {object} props.room what useHostRoom returns
 * @param {?object} props.game a show that has been started already
 * @param {?object} [props.last] the show's last game if it is over: its result can be copied at the end
 * @param {React.ReactNode} [props.account] a card of its own below the others (the streamer's Twitch account)
 * @param {(text: string) => ?object} props.onImport adds the quiz that is in a text to `quizzes` and returns it, or null
 *   if there is none
 * @param {(show: {quiz: object, players: object[], show: object}) => void} props.onStart `show` = what is settled by that
 *   (`asStarted` in lib/stream/studio.js). With `rehearsal` in it, this game is over as soon as the rehearsal is
 * @param {() => void} props.onResume
 * @param {() => void} props.onBack the studio stays open
 * @param {() => void} props.onEnd nobody is to come any more
 */
export default function StudioView(props) {
  const { account = null, onStart, onResume, onBack } = props;
  const { lang, t } = useI18n();
  const wide = useWindowSize().w >= WIDE;
  const studio = useStudio(props);
  const { settings, snapshot, show, guests, game, players, rundown, untouched, elsewhere, end } = studio;
  const { rehearsal } = snapshot;
  const [ending, setEnding] = useState(false);
  const [fresh, setFresh] = useState(false); // everything has just been forgotten

  const how = asStarted(settings);
  const { missing, doubt } = studio.ready;
  const lead = ({ card }) => goTo(card, { shake: true });
  /** Off we go; or to the card where something is missing without which there is no show. */
  const begin = () => {
    if (missing.length) return lead(missing[0]);
    if (rehearsal) show.rehearse(false); // (nobody goes live with made-up viewers)
    onStart({ quiz: forReal(rundown.quiz), players, show: how });
  };
  // As things stand nobody could play along, or see anything? Then the first press shows that, and the second one counts.
  const [told, setTold] = useState(null);
  if (told && told !== doubt?.key) setTold(null);
  const start = ({ detail }) => {
    if (detail > 1) return; // (the other half of a double click: nobody has read anything yet)
    if (!doubt || told || missing.length) return begin();
    setTold(doubt.key);
    lead(doubt);
  };
  /** To rehearse, only a quiz is needed. Whoever isn't there yet is made up, too. */
  const rehearse = () => {
    const needed = missing.find(({ card }) => card === "quiz" || card === "top");
    if (needed) return lead(needed);
    onStart({ quiz: rundown.quiz, players: withStandIns(players, settings, t), show: { ...how, rehearsal: true } });
  };
  const invited = settings.way === "guests" || guests.some(({ role }) => role === "guest");

  const say = sentenceFor(settings) && <SayThis key="say" studio={studio} i={4} />;
  const mods = <Mods key="mods" studio={studio} i={4} />;
  const more = (
    <More
      key="more"
      studio={studio}
      i={5}
      slim={wide}
      onFresh={() => {
        setFresh(true);
        goTo("channel"); // (the keyboard belongs there,
        goTo("top"); // and what has happened is said up here)
      }}
    />
  );

  return (
    <div lang={lang} className={`mx-auto px-5 pb-[max(3rem,16vh)] pt-6 ${wide ? "max-w-[1680px]" : "max-w-6xl"}`}>
      <header className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* (whoever has only had a look leaves nothing open) */}
        <BackButton onClick={untouched && !elsewhere ? end : onBack} />
        <h1 className={`flex items-center gap-2 px-3 py-1 text-xl font-bold leading-7 ${PANE}`}>
          <RadioTower size={18} className="text-indigo-600 dark:text-indigo-400" /> {t("show.studio.title")}
        </h1>
        <Glide className="ml-auto flex flex-wrap items-center gap-2">
          {/* (nobody tries things out in the middle of a show) */}
          {(rehearsal || !game) && !elsewhere && (
            <Button
              key="rehearse"
              type="button"
              variant="outline"
              aria-pressed={rehearsal}
              title={t("show.studio.rehearse.how")}
              className={`px-3.5 py-2 text-sm ${rehearsal ? "border-amber-500! bg-amber-100! text-amber-950!" : ""}`}
              onClick={() => show.rehearse(!rehearsal)}
            >
              <FlaskConical size={16} /> {t("show.studio.rehearse")}
            </Button>
          )}
          {!untouched && !elsewhere && (
            <Button
              key="end"
              type="button"
              variant="outline"
              className="qn-pop px-3.5 py-2 text-sm"
              onClick={() => setEnding(true)}
            >
              <Power size={16} /> {t("show.studio.end")}
            </Button>
          )}
          <div key="looks" className={`flex items-center p-0.5 ${PANE}`}>
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </Glide>
      </header>

      <OnTop studio={studio} fresh={fresh && !settings.channel} onPlay={rehearse} onAnew={begin} onResume={onResume} />
      <div inert={elsewhere} className={`transition-opacity duration-500 ${elsewhere ? "opacity-50" : ""}`}>
        <WhoPlays studio={studio} />
        <div className={`mt-5 grid items-start gap-5 ${wide ? "grid-cols-3" : "md:grid-cols-2"}`}>
          <Glide className={COLUMN}>
            <MyChannel key="channel" studio={studio} i={1} hasAccount={!!account} />
            <TheQuiz key="quiz" studio={studio} i={2} />
            {account && (
              <div
                key="account"
                id="studio-account"
                className="qn-arrive scroll-my-28 empty:hidden"
                style={{ "--i": 3 }}
              >
                {account}
              </div>
            )}
            {!wide && (invited ? say : mods)}
          </Glide>
          <Glide className={COLUMN}>
            <IntoObs key="obs" studio={studio} i={2} />
            {!wide && invited && <Guests key="guests" studio={studio} i={3} />}
            {wide || !invited ? say : mods}
          </Glide>
          {wide && (
            <Glide className={COLUMN}>
              {invited && <Guests key="guests" studio={studio} i={3} />}
              {mods}
              {more}
            </Glide>
          )}
        </div>
        {!wide && <div className="mt-5">{more}</div>}
      </div>
      <StartBar studio={studio} sure={!!told && !missing.length} onStart={start} onResume={onResume} />
      {ending && <EndShow studio={studio} onClose={() => setEnding(false)} onEnd={end} />}
    </div>
  );
}
