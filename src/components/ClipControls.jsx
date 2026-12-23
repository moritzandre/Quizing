/* ====================================================================
   CLIP CONTROLS — play, pause, start again, seek and mute
   --------------------------------------------------------------------
   The bar below a clip that is operated right where it is (the clips among
   the hints, the clues and the jeopardy tiles). It looks at the clip's
   clock by itself, so the player doesn't have to render all the time.
   ==================================================================== */

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider.jsx";

const time = (s) => {
  if (!Number.isFinite(s)) return "0:00";
  const whole = Math.max(0, Math.round(s));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};
const KEY =
  "rounded-full p-1.5 transition duration-200 ease-spring hover:scale-110 hover:bg-stone-900/10 active:scale-90 disabled:opacity-40 dark:hover:bg-white/15";

/**
 * @param {object} props
 * @param {boolean} props.playing
 * @param {boolean} [props.ready] Can be operated already.
 * @param {() => number} props.clock How many seconds of the clip have been played.
 * @param {number} props.length Its length in seconds (0 = unknown).
 * @param {() => void} props.onToggle
 * @param {() => void} props.onRestart
 * @param {(seconds: number) => void} [props.onSeek] Without it there is only a progress bar.
 * @param {boolean} [props.muted]
 * @param {() => void} [props.onMute]
 */
export default function ClipControls({
  playing,
  ready = true,
  clock,
  length,
  onToggle,
  onRestart,
  onSeek,
  muted = false,
  onMute,
}) {
  const { t } = useI18n();
  const [now, setNow] = useState(0);
  useEffect(() => {
    const look = () => setNow(clock());
    look();
    if (!playing) return;
    const id = setInterval(look, 200);
    return () => clearInterval(id);
  }, [clock, playing, length]);

  return (
    <div className="flex items-center gap-2 bg-stone-100 px-3 py-1.5 text-stone-700 dark:bg-stone-800 dark:text-stone-100">
      <button onClick={onToggle} disabled={!ready} aria-label={t(playing ? "play.pause" : "play.play")} className={KEY}>
        {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </button>
      <button onClick={onRestart} disabled={!ready} aria-label={t("play.restart")} className={KEY}>
        <RotateCcw size={16} />
      </button>
      <span className="text-xs tabular-nums opacity-75">{time(now)}</span>
      {onSeek ? (
        <input
          type="range"
          aria-label={t("play.seek")}
          min="0"
          max={length || 1}
          step="any"
          value={Math.min(now, length || 1)}
          onChange={(e) => {
            setNow(+e.target.value);
            onSeek(+e.target.value);
          }}
          disabled={!ready || !length}
          className="h-1 min-w-0 flex-1 cursor-pointer accent-indigo-500"
        />
      ) : (
        <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-stone-900/15 dark:bg-white/20">
          <span
            className="block h-full rounded-full bg-indigo-500"
            style={{ width: `${length ? Math.min(100, (now / length) * 100) : 0}%` }}
          />
        </span>
      )}
      {length > 0 && <span className="text-xs tabular-nums opacity-75">{time(length)}</span>}
      {onMute && (
        <button onClick={onMute} disabled={!ready} aria-label={t(muted ? "play.unmute" : "play.mute")} className={KEY}>
          {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </button>
      )}
    </div>
  );
}
