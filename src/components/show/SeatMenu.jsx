/* ====================================================================
   A GUEST'S SETTINGS — everything that isn't needed while something is asked
   ==================================================================== */

import { useId, useState } from "react";
import { LogOut, Settings, Volume2 } from "lucide-react";
import { LanguageToggle, useI18n } from "../../i18n/I18nProvider.jsx";
import Modal from "../Modal.jsx";
import { Avatar, Button, ThemeToggle } from "../ui.jsx";
import CopyPicture from "./CopyPicture.jsx";
import Tick from "./Tick.jsx";
import { useDesk } from "./useFront.js";

/**
 * @param {object} props
 * @param {{name: string, color: ?string, emoji: ?string}} props.look How they are seen in this show …
 * @param {string} props.channel … and whose chat they have brought along; "" = none.
 * @param {?"leave"|"change"} [props.asks] They have pressed that already: before they go, they are asked.
 * @param {{volume: number, turnTo: (volume: number) => void}} props.sound See SeatTile.jsx.
 * @param {() => void} props.onTry Play a sound, so that they hear whether they do.
 * @param {boolean} props.hide Nobody is to see what they answer.
 * @param {(yes: boolean) => void} props.onHide
 * @param {import("react").ReactNode} [props.camera] A line about it (CameraLine.jsx).
 * @param {object} props.picture The one for their own stream, see CopyPicture.jsx.
 * @param {(anew: boolean) => void} props.onLeave `anew` = to introduce themselves once more.
 * @param {() => void} props.onClose
 */
export default function SeatMenu({
  look,
  channel,
  asks = null,
  sound,
  onTry,
  hide,
  onHide,
  camera = null,
  picture,
  onLeave,
  onClose,
}) {
  const { t } = useI18n();
  const desk = useDesk();
  const id = useId();
  const [sure, setSure] = useState(asks);
  return (
    <Modal
      title={t("show.seat.menu")}
      icon={Settings}
      onClose={onClose}
      foot={
        sure ? (
          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <p key={sure} className="qn-pop min-w-52 flex-1 text-pretty text-sm font-semibold leading-snug">
              {t(`show.seat.${sure}Sure`)}
            </p>
            <span className="flex gap-2">
              <Button variant="outline" className="px-4 py-2 text-sm" onClick={() => setSure(null)}>
                {t("show.seat.stay")}
              </Button>
              <Button
                variant={sure === "leave" ? "danger" : "accent"}
                className="px-4 py-2 text-sm"
                onClick={() => onLeave(sure === "change")}
              >
                {t(`show.seat.${sure}Yes`)}
              </Button>
            </span>
          </div>
        ) : (
          <>
            <span className="mr-auto flex">
              <LanguageToggle className="text-stone-700! dark:text-stone-100!" />
              <ThemeToggle className="text-stone-700 dark:text-stone-100" />
            </span>
            <Button variant="outline" className="px-4 py-2 text-sm" onClick={() => setSure("leave")}>
              <LogOut size={16} />
              {t("show.seat.leave")}
            </Button>
          </>
        )
      }
    >
      <ul className="divide-y divide-stone-200 dark:divide-stone-700">
        <li className="flex items-center gap-3 pb-3">
          <Avatar {...look} size={44} />
          {/* (all of it, however long: this is where they look for a typo) */}
          <p className="min-w-0 flex-1 leading-snug wrap-anywhere">
            <span className="block font-semibold">{look.name}</span>
            <span className="block text-sm text-stone-600 dark:text-stone-300">
              {channel ? `${t("show.seat.chat")} ${channel}` : t("show.seat.noChat")}
            </span>
          </p>
          <Button variant="outline" className="shrink-0 px-3 py-2 text-sm" onClick={() => setSure("change")}>
            {t("show.seat.notice.change")}
          </Button>
        </li>
        <li className="flex flex-wrap items-center gap-x-3 py-2">
          <label htmlFor={`${id}-volume`} className="w-full font-semibold">
            {t("show.seat.volume")}
          </label>
          <input
            id={`${id}-volume`}
            type="range"
            min="0"
            max="100"
            className="h-8 min-w-0 flex-1 accent-indigo-500"
            value={Math.round(sound.volume * 100)}
            onChange={(e) => sound.turnTo(+e.target.value / 100)}
          />
          <Button variant="outline" className="px-3 py-2 text-sm" onClick={onTry}>
            <Volume2 size={16} />
            {t("show.seat.playSound")}
          </Button>
        </li>
        <li className="py-3">
          <Tick
            on={hide}
            onChange={onHide}
            title={t("show.seat.hide")}
            why={[t("show.seat.hide.why"), desk && t("show.seat.hide.mouse")].filter(Boolean).join(" ")}
          />
        </li>
        {camera}
        <CopyPicture {...picture} />
      </ul>
    </Modal>
  );
}
