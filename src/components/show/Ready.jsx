/* ====================================================================
   BEFORE THE FIRST ROUND OF A SHOW, on the host's page
   --------------------------------------------------------------------
   A show takes off when START is pressed in the studio, so this is only
   there when the page was loaded again before it had begun, or the flight
   was broken off: who is on board, and the button once more.
   ==================================================================== */

import { useI18n } from "../../i18n/I18nProvider.jsx";
import { Avatar, Button, ON_SCENE, SetOffIcon, Words } from "../ui.jsx";

/**
 * @param {object} props
 * @param {object} props.quiz
 * @param {Array<{id: string, name: string, color?: string, emoji?: string}>} props.players
 * @param {() => void} props.onStart
 */
export default function Ready({ quiz, players, onStart }) {
  const { t } = useI18n();
  return (
    <div className="my-auto flex flex-col items-center pb-[25vh] pt-3 text-center">
      <p className={`text-sm font-medium uppercase tracking-widest ${ON_SCENE}`}>{t("show.game.ready")}</p>
      <h2 className="qn-headline mt-2 text-4xl font-bold tracking-tight md:text-5xl short:md:text-4xl">
        <Words text={quiz.title} />
      </h2>
      <div className="qn-stagger mt-5 flex max-w-3xl flex-wrap justify-center gap-2" style={{ "--after": "0.2s" }}>
        {players.map(({ id, name, color, emoji }) => (
          <span
            key={id}
            className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white py-1.5 pl-2 pr-4 text-sm font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
          >
            <Avatar color={color} emoji={emoji} name={name} size={24} /> {name}
          </span>
        ))}
      </div>
      <Button className="qn-arrive mt-7 px-9 py-4 text-xl short:py-3.5" style={{ "--i": 6 }} onClick={onStart}>
        <SetOffIcon /> {t("start.button")}
      </Button>
      <p className={`mt-4 max-w-md text-balance text-sm ${ON_SCENE}`}>{t("show.game.readyHint")}</p>
    </div>
  );
}
