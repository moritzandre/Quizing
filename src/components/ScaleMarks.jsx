/* ====================================================================
   SCALE MARKS — the players standing on a scale
   --------------------------------------------------------------------
   Everybody on a stem in their own colour, above the scale, so that nobody
   covers it. Who is close together stands one behind the other. They drop
   from above, or walk in from one of its ends.
   ==================================================================== */

import { Avatar } from "./ui.jsx";

/** Finds a level for everybody: two on the same one are at least `gap` apart (0–100). */
function levels(marks, gap) {
  const last = []; // where the last one of each level stands
  return marks
    .map((mark, i) => ({ ...mark, i }))
    .sort((a, b) => a.value - b.value)
    .map((mark) => {
      let level = last.findIndex((at) => mark.value - at >= gap);
      if (level < 0) level = last.length;
      last[level] = mark.value;
      return { ...mark, level };
    });
}

/**
 * @param {object} props
 * @param {Array<{value: number, color?: string, emoji?: string, label: string, from?: number}>} props.marks
 *   In the order in which they come. `value`: where they stand (0–100), `from`: where they walk in.
 * @param {string} [props.after] When the first one comes.
 * @param {boolean} [props.compact] For the small mirror on the host's phone.
 */
export default function ScaleMarks({ marks, after = "0.25s", compact = false }) {
  const size = compact ? 22 : Math.max(32, Math.round(window.innerHeight * 0.05));
  const placed = levels(marks, compact ? 8 : 6);
  const top = Math.max(0, ...placed.map((m) => m.level));
  const step = Math.min(size * 0.6, (size * 2.4) / Math.max(1, top)); // however many there are, it stays low
  return (
    <div className="relative [container-type:inline-size]" style={{ height: size + 12 + top * step, "--after": after }}>
      {placed.map(({ i, value, from, level, color, emoji, label }) => (
        <div
          key={i}
          className="absolute bottom-0 -translate-x-1/2"
          style={{ left: `${value}%`, zIndex: top - level }}
          title={label}
        >
          <div
            className={`flex flex-col items-center ${from == null ? "qn-drop" : "qn-walk"}`}
            style={{ "--i": i, "--way": from == null ? undefined : `${from - value}cqw` }}
          >
            <Avatar color={color || "#6366f1"} emoji={emoji} name={label} size={size} />
            <span className="w-1 rounded-b-full" style={{ height: 8 + level * step, background: color || "#6366f1" }} />
          </div>
        </div>
      ))}
    </div>
  );
}
