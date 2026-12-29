/* ====================================================================
   THE PANEL: the answer
   --------------------------------------------------------------------
   Whoever asks has to know it. Whoever shows this screen to somebody by
   accident must not give it away: so it lies under a shutter, which goes up
   as long as it is held, and until then the answer isn't on the page at
   all. For helpers it is open, because they judge. Once everybody knows it,
   it doesn't have to hide any more.
   ==================================================================== */

import { useState } from "react";
import { CircleCheckBig, Eye, EyeOff } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { knowsAnswer } from "../../../lib/stream/panel.js";
import { FOCUS } from "../../ui.jsx";
import { SMALL } from "./looks.js";
import { Part, Small } from "./pieces.jsx";
import { useCover } from "./useCover.js";

const BOX = "flex w-full items-center rounded-lg px-2.5 py-1.5";
const OPEN = `${BOX} bg-emerald-50 text-[15px] font-bold leading-snug text-emerald-900 wrap-anywhere dark:bg-emerald-500/10 dark:text-emerald-100`;
/**
 * All that stands in the card is as high as this at least, so it stays as it is from question to question. (On the host's
 * page, the names of those who were right first take its place: see First.jsx.)
 */
const roomAt = (where) => (where === "host" ? "min-h-15.5" : "min-h-11");

/** Hold it (with a finger, the mouse, or the space bar), and you see what is behind it. */
function Shutter({ room, children }) {
  const { t } = useI18n();
  const [up, setUp] = useState(false);
  const lift = () => setUp(true);
  const drop = () => setUp(false);
  const isKey = ({ key }) => key === " " || key === "Enter";
  return (
    <button
      type="button"
      onPointerDown={lift}
      onPointerUp={drop}
      onPointerLeave={drop}
      onPointerCancel={drop}
      onKeyDown={(e) => {
        if (!isKey(e)) return;
        e.preventDefault(); // (the page isn't to scroll)
        lift();
      }}
      onKeyUp={drop}
      onBlur={drop}
      onContextMenu={(e) => e.preventDefault()} // (a long press on a phone)
      className={`relative block w-full touch-none select-none rounded-lg text-left ${room} ${FOCUS}`}
    >
      {up && (
        // (a long one lies over what is below: nothing moves for a moment's look)
        <span className={`absolute inset-x-0 top-0 z-10 shadow-lg dark:bg-emerald-950! ${OPEN} ${room}`}>
          {children}
        </span>
      )}
      <span className="absolute inset-0 z-10 overflow-hidden rounded-lg">
        <span
          className={`flex size-full items-center justify-center gap-2 bg-stone-200 bg-[repeating-linear-gradient(135deg,transparent_0_9px,rgb(120_113_108/0.16)_9px_18px)] text-[13px] font-semibold text-stone-700 transition-transform duration-300 ease-glide dark:bg-stone-800 dark:text-stone-200 ${
            up ? "-translate-y-full" : ""
          }`}
        >
          <Eye size={16} /> {t("show.panel.answer.hold")}
        </span>
      </span>
    </button>
  );
}

/**
 * @param {object} props
 * @param {object} props.data `host.show`
 * @param {string} props.where
 * @param {{stage: ?string, out: ?boolean}} props.asked see `askedOf`
 */
export default function Answer({ data, where, asked }) {
  const { t } = useI18n();
  const { covered, wanted, want } = useCover(where, asked);
  const { answer } = data;
  const title = t("show.panel.answer");
  const room = roomAt(where);
  if (!knowsAnswer(data, where) && !asked.out)
    return (
      <Part icon={CircleCheckBig} title={title}>
        <p className={`mt-0.5 ${SMALL}`}>{t("show.panel.answer.plays")}</p>
      </Part>
    );
  const label = t(wanted ? "show.panel.answer.show" : "show.panel.answer.cover");
  return (
    <Part
      icon={CircleCheckBig}
      title={title}
      aside={
        where === "helper" && (
          <Small
            label={label}
            aria-pressed={wanted}
            onClick={() => want(!wanted)}
            className="-my-1 pointer-coarse:-my-2"
          >
            {wanted ? <Eye size={15} /> : <EyeOff size={15} />}
          </Small>
        )
      }
    >
      <div className="mt-1.5">
        {!answer ? (
          <p className={`${BOX} justify-center bg-stone-100 text-center dark:bg-stone-800/60 ${room} ${SMALL}`}>
            {/* (an opinion was asked, or there is a whole list) */}
            {t(asked.stage === "question" ? "show.panel.answer.many" : "show.panel.answer.none")}
          </p>
        ) : covered ? (
          <Shutter room={room}>{answer}</Shutter>
        ) : (
          <p key={answer} className={`qn-pop ${OPEN} ${room}`}>
            {answer}
          </p>
        )}
      </div>
    </Part>
  );
}
