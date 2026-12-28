/* ====================================================================
   SURVEY CHOICE — a label, and a few numbers to choose from
   ==================================================================== */

import { Segments } from "../ui.jsx";

/**
 * @param {object} props
 * @param {string} props.label
 * @param {number[]} props.numbers
 * @param {(n: number) => string} [props.say] How a number is written.
 * @param {number} props.value
 * @param {(n: number) => void} props.onChange
 */
export default function SurveyChoice({ label, numbers, say = String, value, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span aria-hidden className="text-sm font-medium text-stone-600 dark:text-stone-300">
        {label}
      </span>
      <Segments
        label={label}
        options={numbers.map((n) => ({ key: n, label: say(n) }))}
        value={value}
        onChange={onChange}
        className="shrink-0 tabular-nums [&_button]:px-2.5 [&_button]:py-1.5"
      />
    </div>
  );
}
