/* ====================================================================
   SONG COVER — what there is to see while a clip is only to be heard
   --------------------------------------------------------------------
   The edition's song stage (a music box, a golden record) dancing to the
   music, below it how much of the clip has been played, and a word where
   something about it is unusual. Used by every player, and by the screens
   on which the clip doesn't play. It fills its parent.
   ==================================================================== */

import { useCallback, useRef } from "react";
import { Rewind } from "lucide-react";
import { BANDS } from "../lib/spectrum.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { SongStage } from "./kit.jsx";
import SliceBar from "./SliceBar.jsx";
import { useEars } from "./useSong.js";
import { PLATE } from "./ui.jsx";

const SILENCE = { levels: new Float32Array(BANDS), hit: 0 };

/**
 * @param {object} props
 * @param {string|null} [props.url] The file, if it is one: then the stage moves to its real notes.
 * @param {boolean} props.playing
 * @param {() => number} props.clock How many seconds of the clip have been heard, asked every frame.
 * @param {number|null} [props.start] Where the clip begins in the song (seconds) …
 * @param {number|null} [props.end] … and where it ends for now.
 * @param {number|null} [props.length] How long the song is, where the clip has no end of its own.
 * @param {{step: number, values: number[]|null, parts: number, end: number}|null} [props.slices] The clip
 *   ladder: `end` is where its last part ends.
 * @param {boolean} [props.backwards] It is played backwards.
 * @param {boolean} [props.revealed] The answer is out.
 * @param {React.ReactNode} [props.note] Something to say below it.
 * @param {boolean} [props.small] In a card between others: the stage alone will do.
 */
export default function SongCover({
  url = null,
  playing,
  clock,
  start = 0,
  end = null,
  length = null,
  slices = null,
  backwards = false,
  revealed = false,
  note = null,
  small = false,
}) {
  const { t } = useI18n();
  const ears = useEars(url);
  const lo = start || 0;
  const whole = (slices?.end ?? end ?? length ?? 0) - lo; // seconds, all parts together
  const now = useRef(null);
  now.current = { playing, clock, lo, end, backwards, whole, ladder: !!slices };

  // Every part of the ladder is longer than the one before (see clipEnd); the bar shows them equally wide.
  const at = useCallback(() => {
    const { clock: heard, whole: all, ladder } = now.current;
    if (!(all > 0)) return 0;
    const f = Math.max(0, Math.min(1, heard() / all));
    return ladder ? Math.sqrt(f) : f;
  }, []);
  const read = useCallback(() => {
    const { playing: on, clock: heard, lo: from, end: to, backwards: back } = now.current;
    const sound = on ? ears.current(back && to != null ? to - heard() : from + heard()) : SILENCE;
    return { levels: sound.levels, hit: sound.hit, played: at() };
  }, [at, ears]);

  return (
    <div className="flex h-full w-full flex-col items-center">
      <div className="relative min-h-0 w-full flex-1">
        <SongStage read={read} playing={playing} backwards={backwards} revealed={revealed} />
        {backwards && (
          <span
            className={`qn-pop absolute left-1/2 top-0 flex -translate-x-1/2 items-center gap-[0.5em] whitespace-nowrap font-semibold ${PLATE} ${small ? "text-xs" : "qn-read text-sm"}`}
          >
            <Rewind className={`size-[1.1em] ${playing ? "qn-pulse" : ""}`} fill="currentColor" />
            {t("play.audioReversed")}
          </span>
        )}
      </div>
      {!small && whole > 0 && (
        <SliceBar
          parts={slices?.parts ?? 1}
          step={slices?.step ?? 0}
          values={slices?.values}
          at={at}
          playing={playing}
          revealed={revealed}
          className={`mt-1 shrink-0 ${slices ? "max-w-[34em]" : "max-w-[24em]"} qn-read text-sm`}
        />
      )}
      {note && <p className={`mt-1.5 shrink-0 text-[max(0.75rem,1.6vh)] font-medium ${PLATE}`}>{note}</p>}
    </div>
  );
}
