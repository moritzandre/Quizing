/* ====================================================================
   WHAT THE HOST HAS TO KNOW RIGHT NOW
   --------------------------------------------------------------------
   One line above the game, and only when something is out of the ordinary:
   the viewers don't see the quiz, or it stands still. The most pressing
   thing comes first; everything else is in the show's panel.

   With people at home every question starts with one: it is still on its way
   to them, so it mustn't be read out yet. That takes a second at most times.
   When it takes longer, the host hears who it is that everybody waits for.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { AppWindow, Coffee, Copy, Eye, FlaskConical, Hourglass, WifiOff } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { pictureNews } from "../../lib/stream/ready.js";
import { FOCUS } from "../ui.jsx";

/** The line, and a button in it. */
const LOOK = {
  alarm: { line: "bg-red-600 text-white", button: "bg-red-900 hover:bg-red-950" },
  warning: {
    line: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
    button: "bg-amber-700 hover:bg-amber-800",
  },
  note: { line: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100" },
  go: { line: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" },
};
/** A question that is still on its way after so long (ms) is late. */
const LATE = 1000;
/** If more than that don't have it by then, it isn't because of one of them. */
const FEW = 2;

/**
 * @param {object} props
 * @param {object} props.room what useHostRoom returns
 * @param {boolean} props.rehearsal the chats are made up
 * @param {() => void} props.onGoOn takes away what covers the picture
 * @param {?("way"|"seen")} [props.common] The question is on its way to people at home, or all of them have it. (The
 *   line keeps its place as long as the question is on, so that nothing moves when there is nothing left to say. In a low
 *   window, where the question needs that room, it lies above the header instead.)
 * @param {boolean} [props.plays] The host plays along, and gets to see it when everybody does.
 * @param {string[]} [props.missing] The names of those who don't have it yet.
 */
export default function AirLine({ room, rehearsal, onGoOn, common = null, plays = false, missing = [] }) {
  const { t, lang } = useI18n();
  const { cover, picture, status, show } = room;
  // (one that was in OBS tonight and isn't any more is missing, even if it is still open in a window somewhere)
  const isMissing = ["none", "before", "gone"].includes(pictureNews(picture).key);
  // (when there is another line all the time, its place is used)
  const above = rehearsal || isMissing ? "" : "short:absolute short:inset-x-0 short:top-0.5";
  const isOnItsWay = common === "way";
  const [late, setLate] = useState([]); // (they stay the same until it opens, so that nobody has to read it twice)
  const now = useRef(missing);
  now.current = missing;
  useEffect(() => {
    if (!isOnItsWay) return;
    const waited = setTimeout(() => setLate(now.current), LATE);
    return () => {
      clearTimeout(waited);
      setLate([]);
    };
  }, [isOnItsWay]);
  const isFew = late.length > 0 && late.length <= FEW;
  const onItsWay = isFew ? (plays ? "waitsFor" : "stillTo") : plays ? "sameMoment" : "onItsWay";
  const whatIsUp = () => {
    if (show.state === "elsewhere")
      return { look: "alarm", Icon: Copy, text: "elsewhere", act: room.openShow, say: "here" };
    // (not for the moment that connecting takes)
    if (status !== "connected") return { look: "alarm", Icon: WifiOff, text: "cutOff", after: "1.5s" };
    if (cover) return { look: "warning", Icon: Coffee, text: `cover.${cover.card}`, act: onGoOn };
    if (isOnItsWay) return { look: "warning", Icon: Hourglass, id: "way", text: onItsWay, lies: above };
    if (rehearsal) return { look: "note", Icon: FlaskConical, text: "rehearsal" };
    if (isMissing) return { look: "warning", Icon: AppWindow, text: "noPicture", after: "3s" };
    if (common) return { look: "go", Icon: Eye, text: "allSee", until: "2.5s", lies: above };
    return null;
  };
  const news = whatIsUp();
  if (!news) return null;
  const { look, Icon, text, id = text, act, say = "goOn", after = "0s", until, lies = "" } = news;
  // (whoever plays along sees for themselves that it is there now)
  const moves = !until ? "qn-arrive" : plays ? "invisible" : "qn-leave";
  return (
    <p
      key={id}
      role="status"
      className={`${moves} ${lies} mx-auto mb-2 flex w-fit max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl px-3 py-1.5 text-center text-sm font-semibold ${LOOK[look].line}`}
      style={{ "--after": after, animationDelay: until }}
    >
      <span>
        <Icon size={16} className="mr-1.5 inline-block align-[-0.2em]" />
        {t(`show.game.${text}`, { names: new Intl.ListFormat(lang).format(late) })}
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
