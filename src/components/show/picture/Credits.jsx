/* ====================================================================
   THE CREDITS
   --------------------------------------------------------------------
   Once everybody has seen the podium, the names roll by, like at the end of
   a film: whose evening this was, who played, and the viewers who were best.
   People take pictures of this.
   ==================================================================== */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { Avatar } from "../../ui.jsx";

/** The podium has the picture to itself for so long (ms) first. */
export const AFTER = 15_000;
/** Pixels per second: two in every frame at 60, four at 30, so nothing gets blurred between them. */
const SPEED = 120;

/**
 * @param {object} props
 * @param {object} props.show `state.show`
 * @param {?object} props.names
 * @param {import("../../../lib/stream/layouts.js").Box} props.box
 * @param {boolean} props.leaving
 * @param {() => void} props.onOver
 */
export default function Credits({ show, names, box, leaving, onOver }) {
  const { t } = useI18n();
  const roll = useRef(null);
  const [long, setLong] = useState(0);
  useLayoutEffect(() => setLong((roll.current.offsetHeight + box.h) / SPEED), [box.h]);
  const over = useRef(onOver);
  over.current = onOver;
  useEffect(() => {
    if (!long) return;
    const id = setTimeout(() => over.current(), long * 1000);
    return () => clearTimeout(id);
  }, [long]);

  const people = show.cast.filter((one) => !one.chat);
  const parts = [
    { id: "host", label: t("show.host"), who: people.filter((one) => one.host) },
    { id: "guests", label: t("show.picture.guestsNames"), who: people.filter((one) => !one.host) },
    { id: "chats", label: t("show.picture.chats"), who: show.cast.filter((one) => one.chat) },
    { id: "viewers", label: t("show.picture.best"), who: names?.top ?? [] },
  ].filter((part) => part.who.length);
  return (
    <div
      className={`absolute overflow-hidden rounded-3xl bg-white/92 text-stone-900 dark:bg-stone-950/90 dark:text-stone-50 ${leaving ? "qn-leave" : "qn-arrive"}`}
      style={{
        left: box.x + (box.w - Math.min(box.w, 1160)) / 2,
        top: box.y,
        width: Math.min(box.w, 1160),
        height: box.h,
      }}
    >
      <div
        ref={roll}
        className={`absolute inset-x-0 top-0 flex flex-col items-center gap-14 px-8 text-center ${long ? "qn-air-credits" : "invisible"}`}
        style={{ "--room": `${box.h}px`, "--long": `${long}s` }}
      >
        <p className="text-balance text-[72px] font-extrabold leading-[1.05]">{show.title}</p>
        {parts.map(({ id, label, who }) => (
          <div key={id}>
            <p className="text-[36px] text-stone-500 dark:text-stone-300">{label}</p>
            {who.map(({ name, color, emoji, points }) => (
              <p key={name} className="mt-3 flex items-center justify-center gap-5 text-[60px]">
                {emoji && <Avatar color={color} emoji={emoji} name={name} size={64} />}
                <span className="max-w-[14em] truncate">{name}</span>
                {points !== undefined && (
                  <span className="text-[44px] tabular-nums text-amber-600 dark:text-amber-300">{points}</span>
                )}
              </p>
            ))}
          </div>
        ))}
        <p className="text-balance text-[60px] font-extrabold leading-[1.05]">{t("show.picture.thanksAll")}</p>
      </div>
    </div>
  );
}
