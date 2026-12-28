/* ====================================================================
   A GUEST'S SETTINGS — everything that isn't needed while something is asked
   ==================================================================== */

import { useId, useState } from "react";
import { LogOut, Settings, Volume2 } from "lucide-react";
import { LanguageToggle, useI18n } from "../../i18n/I18nProvider.jsx";
import Modal from "../Modal.jsx";
import { Button, FOCUS, ThemeToggle } from "../ui.jsx";
import CopyPicture from "./CopyPicture.jsx";
import { useDesk } from "./useFront.js";

/**
 * @param {object} props
 * @param {{volume: number, turnTo: (volume: number) => void}} props.sound See SeatTile.jsx.
 * @param {() => void} props.onTry Play a sound, so that they hear whether they do.
 * @param {boolean} props.hide Nobody is to see what they answer.
 * @param {(yes: boolean) => void} props.onHide
 * @param {() => string} props.link See CopyPicture.jsx.
 * @param {() => void} props.onLeave
 * @param {() => void} props.onClose
 */
export default function SeatMenu({ sound, onTry, hide, onHide, link, onLeave, onClose }) {
  const { t } = useI18n();
  const desk = useDesk();
  const id = useId();
  const [sure, setSure] = useState(false);
  return (
    <Modal
      title={t("show.seat.menu")}
      icon={Settings}
      onClose={onClose}
      foot={
        sure ? (
          <>
            <p className="qn-pop mr-auto text-pretty text-sm font-semibold">{t("show.seat.leaveSure")}</p>
            <Button variant="outline" className="px-4 py-2 text-sm" onClick={() => setSure(false)}>
              {t("show.seat.stay")}
            </Button>
            <Button variant="danger" className="px-4 py-2 text-sm" onClick={onLeave}>
              {t("show.seat.leaveYes")}
            </Button>
          </>
        ) : (
          <>
            <span className="mr-auto flex">
              <LanguageToggle className="text-stone-700! dark:text-stone-100!" />
              <ThemeToggle className="text-stone-700 dark:text-stone-100" />
            </span>
            <Button variant="outline" className="px-4 py-2 text-sm" onClick={() => setSure(true)}>
              <LogOut size={16} />
              {t("show.seat.leave")}
            </Button>
          </>
        )
      }
    >
      <ul className="divide-y divide-stone-200 dark:divide-stone-700">
        <li className="flex flex-wrap items-center gap-x-3 py-2">
          <label htmlFor={`${id}-volume`} className="w-full font-semibold">
            {t("show.seat.volume")}
          </label>
          <input
            id={`${id}-volume`}
            type="range"
            min="0"
            max="100"
            className="h-8 min-w-0 flex-1 accent-violet-500"
            value={Math.round(sound.volume * 100)}
            onChange={(e) => sound.turnTo(+e.target.value / 100)}
          />
          <Button variant="outline" className="px-3 py-2 text-sm" onClick={onTry}>
            <Volume2 size={16} />
            {t("show.seat.playSound")}
          </Button>
        </li>
        <li className="py-3">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={hide}
              onChange={(e) => onHide(e.target.checked)}
              className={`mt-0.5 size-5 shrink-0 cursor-pointer rounded accent-violet-600 ${FOCUS}`}
            />
            <span>
              <span className="block font-semibold leading-snug">{t("show.seat.hide")}</span>
              <span className="block text-pretty text-sm leading-snug text-stone-600 dark:text-stone-300">
                {t("show.seat.hide.why")}
                {desk && ` ${t("show.seat.hide.mouse")}`}
              </span>
            </span>
          </label>
        </li>
        <CopyPicture link={link} />
      </ul>
    </Modal>
  );
}
