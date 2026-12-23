/* ====================================================================
   BUZZER PANEL (host) — the way into the game for phones: QR and room code
   --------------------------------------------------------------------
   Big enough to be scanned off the wall. Who has joined is listed next to it,
   among the players (SetupView).
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { AlertTriangle, Loader2, Lock, Radio, Smartphone, X } from "lucide-react";
import { cardCls, inputCls, Button, IconButton } from "./ui.jsx";
import { useI18n } from "../i18n/I18nProvider.jsx";

const STATUS_KEY = {
  idle: "buzzer.off",
  connecting: "buzzer.connecting",
  connected: "buzzer.live",
  offline: "buzzer.reconnecting",
  error: "buzzer.error",
};

const isLocalhost = () => {
  if (typeof window === "undefined") return false;
  const h = window.location.hostname.replace(/^\[|\]$/g, ""); // strip IPv6 brackets
  return h === "" || h === "localhost" || h === "0.0.0.0" || h === "::1" || h.startsWith("127.");
};

/**
 * @param {object} props
 * @param {object} props.room The useHostRoom() handle.
 */
export default function BuzzerPanel({ room }) {
  const { t } = useI18n();
  const [qr, setQr] = useState("");
  const [pass, setPass] = useState(""); // optional join passphrase
  const applyLater = useRef(0);
  // It takes effect once the typing pauses: half a passphrase must not turn anybody away.
  const changePass = (value) => {
    setPass(value);
    clearTimeout(applyLater.current);
    applyLater.current = setTimeout(() => room.setRoomPass(value), 700);
  };

  useEffect(() => {
    if (!room.link) return setQr("");
    let alive = true;
    QRCode.toDataURL(room.link, { margin: 1, width: 480 })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(""));
    return () => {
      alive = false;
    };
  }, [room.link]);

  const live = room.status === "connected";
  const joined = Object.keys(room.participants).length;

  return (
    <div className={`${cardCls} qn-arrive p-5 shadow-sm`} style={{ "--i": 1 }}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <Radio size={18} className="text-indigo-600 dark:text-indigo-400" />
          {t("buzzer.title")}
          {room.enabled && (
            <span
              className={`qn-pop inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
                live
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400"
              }`}
            >
              {live ? (
                <span className="size-1.5 rounded-full bg-emerald-500 motion-safe:animate-ping" />
              ) : (
                <Loader2 size={11} className="animate-spin" />
              )}
              {t(STATUS_KEY[room.status] || "buzzer.connecting")}
            </span>
          )}
        </p>
        {room.enabled && (
          <IconButton label={t("buzzer.turnOff")} onClick={room.disable} className="-my-1.5 hover:text-red-600">
            <X size={16} />
          </IconButton>
        )}
      </div>

      {!room.enabled ? (
        <>
          <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">{t("buzzer.about")}</p>
          <Button variant="accent" className="mt-4 w-full" onClick={room.enable}>
            <Smartphone size={18} /> {t("buzzer.enable")}
          </Button>
        </>
      ) : (
        <>
          {isLocalhost() && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {t("buzzer.localhostWarn")}
            </p>
          )}

          <div className="mt-4 text-center">
            <div className="mx-auto flex aspect-square w-full max-w-64 items-center justify-center overflow-hidden rounded-2xl bg-white text-stone-400 shadow-md ring-1 ring-stone-900/10">
              {qr ? (
                <img src={qr} alt="Join QR code" className="qn-pop size-full" />
              ) : (
                <Loader2 size={24} className="animate-spin" />
              )}
            </div>
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">{t("buzzer.scanToJoin")}</p>
            <p className="mt-1.5 font-pixel text-2xl tracking-widest text-stone-800 dark:text-stone-100">{room.code}</p>
            <p
              key={joined}
              className={`mt-3 text-sm ${
                joined
                  ? "qn-pop font-semibold text-emerald-700 dark:text-emerald-300"
                  : "text-stone-500 motion-safe:animate-pulse dark:text-stone-400"
              }`}
            >
              {joined ? t("buzzer.joined", { n: joined }) : t("buzzer.waiting")}
            </p>
          </div>

          {/* optional no-login join gate: players must enter this passphrase to join */}
          <div className="mt-4 border-t border-stone-200 pt-4 dark:border-stone-800">
            <label className="flex items-center gap-2 text-sm font-medium text-stone-500 dark:text-stone-400">
              <Lock size={13} /> {t("buzzer.passLabel")}
            </label>
            <input
              type="text"
              value={pass}
              onChange={(e) => changePass(e.target.value)}
              onBlur={() => room.setRoomPass(pass)}
              placeholder={t("buzzer.passPlaceholder")}
              className={`${inputCls} mt-1.5`}
            />
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">{t("buzzer.passHint")}</p>
          </div>
        </>
      )}
    </div>
  );
}
