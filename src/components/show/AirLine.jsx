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

const LOOK = {
  alarm: "bg-red-600 text-white",
  warning: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  note: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100",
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
    if (show.state === "elsewhere") return { look: "alarm", Icon: Copy, text: "elsewhere" };
    // (not for the moment that connecting takes)
    if (status !== "connected") return { look: "alarm", Icon: WifiOff, text: "cutOff", after: "1.5s" };
    if (cover) return { look: "warning", Icon: Coffee, text: `cover.${cover.card}`, act: onGoOn };
    if (rehearsal) return { look: "note", Icon: FlaskConical, text: "rehearsal" };
    if (!picture.there) return { look: "warning", Icon: AppWindow, text: "noPicture", after: "3s" };
    return null;
  };
  const news = whatIsUp();
  if (!news) return null;
  const { look, Icon, text, act, after = "0s" } = news;
  return (
    <p
      key={text}
      role="status"
      className={`qn-arrive mx-auto mb-2 flex w-fit max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl px-3 py-1.5 text-center text-sm font-semibold ${LOOK[look]}`}
      style={{ "--after": after }}
    >
      <span>
        <Icon size={16} className="mr-1.5 inline-block align-[-0.2em]" />
        {t(`show.game.${text}`)}
      </span>
      {act && (
        <button
          onClick={act}
          className={`rounded-lg bg-amber-600 px-3 py-1 text-white transition hover:bg-amber-700 active:scale-95 ${FOCUS}`}
        >
          {t("show.game.goOn")}
        </button>
      )}
    </p>
  );
}
