/* ====================================================================
   NUMBER FIELD — takes a number whichever way somebody writes it
   --------------------------------------------------------------------
   To a plain number field "4.000" is a four. This one understands what is
   meant, and on a phone it says so while the number is being typed. There it
   also has a key for the minus, which the number pad of an iPhone lacks.
   ==================================================================== */

import { useState } from "react";
import { plainNumber, readNumber, writeNumber } from "../lib/guess.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { FOCUS, inputCls } from "./ui.jsx";

/**
 * @param {object} props Whatever else there is goes to the input.
 * @param {number|null} props.value
 * @param {(value: number|null) => void} props.onChange Gets null as long as there is no number in the field.
 * @param {boolean} [props.phone] Large, for a thumb.
 * @param {string} [props.className]
 */
export default function NumberField({ value, onChange, phone = false, className = "", ...rest }) {
  const { t, lang } = useI18n();
  const [typed, setTyped] = useState(null); // what is in the field while somebody types
  const text = typed ?? plainNumber(value, lang);
  const type = (next) => {
    setTyped(next);
    onChange(readNumber(next, lang));
  };
  const field = (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={`${inputCls} ${phone ? "text-center text-2xl font-bold" : className}`}
      value={text}
      onChange={(e) => type(e.target.value)}
      onBlur={() => value != null && setTyped(null)}
      {...rest}
    />
  );
  if (!phone) return field;
  const written = writeNumber(value, lang);
  return (
    <>
      <div className="relative">
        {field}
        <button
          type="button"
          aria-label={t("join.minus")}
          aria-pressed={text.startsWith("-")}
          onMouseDown={(e) => e.preventDefault()} // the keyboard stays open
          onClick={() => type(text.startsWith("-") ? text.slice(1) : `-${text}`)}
          className={`absolute inset-y-0 left-0 w-12 rounded-l-xl text-xl font-bold text-stone-400 transition active:scale-75 dark:text-stone-500 ${FOCUS}`}
        >
          ±
        </button>
      </div>
      <p className="mt-1.5 h-6 text-center font-semibold tabular-nums text-stone-600 dark:text-stone-300">
        {written && written !== text ? `= ${written}` : ""}
      </p>
    </>
  );
}
