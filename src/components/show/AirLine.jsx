/* ====================================================================
   WHAT THE HOST HAS TO KNOW RIGHT NOW
   --------------------------------------------------------------------
   One line above the game, and only when something is out of the ordinary:
   the viewers don't see the quiz, or it stands still. The most pressing
   thing comes first; everything else is in the show's panel.
   ==================================================================== */

import { AppWindow, Coffee, Copy, FlaskConical, WifiOff } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { FOCUS } from "../ui.jsx";

/** The line, and a button in it. */
const LOOK = {
  alarm: { line: "bg-red-600 text-white", button: "bg-red-900 hover:bg-red-950" },
  warning: {
    line: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
    button: "bg-amber-700 hover:bg-amber-800",
  },
  note: { line: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100" },
};

/**
 * @param {object} props
 * @param {object} props.room what useHostRoom returns
 * @param {boolean} props.rehearsal the chats are made up
 * @param {() => void} props.onGoOn takes away what covers the picture
 */
export default function AirLine({ room, rehearsal, onGoOn }) {
  const { t } = useI18n();
  const { cover, picture, status, show } = room;
  const whatIsUp = () => {
    if (show.state === "elsewhere")
      return { look: "alarm", Icon: Copy, text: "elsewhere", act: room.openShow, say: "here" };
    // (not for the moment that connecting takes)
    if (status !== "connected") return { look: "alarm", Icon: WifiOff, text: "cutOff", after: "1.5s" };
    if (cover) return { look: "warning", Icon: Coffee, text: `cover.${cover.card}`, act: onGoOn };
    if (rehearsal) return { look: "note", Icon: FlaskConical, text: "rehearsal" };
    // (one that has been in OBS and isn't any more is missing, even if it is still open in a window somewhere)
    const isMissing = !picture.there || (!!picture.seen && !picture.inObs);
    if (isMissing) return { look: "warning", Icon: AppWindow, text: "noPicture", after: "3s" };
    return null;
  };
  const news = whatIsUp();
  if (!news) return null;
  const { look, Icon, text, act, say = "goOn", after = "0s" } = news;
  return (
    <p
      key={text}
      role="status"
      className={`qn-arrive mx-auto mb-2 flex w-fit max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl px-3 py-1.5 text-center text-sm font-semibold ${LOOK[look].line}`}
      style={{ "--after": after }}
    >
      <span>
        <Icon size={16} className="mr-1.5 inline-block align-[-0.2em]" />
        {t(`show.game.${text}`)}
      </span>
      {act && (
        <button
          onClick={act}
          className={`rounded-lg px-3 py-1 text-white transition active:scale-95 ${LOOK[look].button} ${FOCUS}`}
        >
          {t(`show.game.${say}`)}
        </button>
      )}
    </p>
  );
}
