/* ====================================================================
   LETTERS FIELD (builder) — makes a word puzzle of a typed answer
   --------------------------------------------------------------------
   Shuffles the answer, or checks the author's own arrangement ("WOLF
   SNAKE"), and shows the tiles as everybody is going to see them.
   ==================================================================== */

import { Shuffle } from "lucide-react";
import { letterGaps, letterTiles, shuffleLetters } from "../lib/model.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { Button, inputCls } from "./ui.jsx";
import LetterTiles from "./LetterTiles.jsx";

/** What there is to say about the letters, as i18n keys with their values. Nothing while one of the two is empty. */
function remarks(letters, answer) {
  const given = letterTiles(letters).tiles;
  const wanted = letterTiles(answer).tiles;
  if (!given.length || !wanted.length) return [];
  if (given.join("") === wanted.join("")) return [["builder.lettersSame"]];
  const { missing, extra } = letterGaps(letters, answer);
  const gaps = [
    missing.length && ["builder.lettersMissing", { letters: missing.join(" ") }],
    extra.length && ["builder.lettersExtra", { letters: extra.join(" ") }],
  ].filter(Boolean);
  return gaps.length ? gaps : [["builder.lettersFit"]];
}

/**
 * @param {object} props
 * @param {string} [props.letters] The puzzle; empty for an ordinary question.
 * @param {string} props.answer What it has to spell.
 * @param {(letters: string) => void} props.onChange
 */
export default function LettersField({ letters = "", answer, onChange }) {
  const { t } = useI18n();
  const said = remarks(letters, answer);
  const fits = said[0]?.[0] === "builder.lettersFit";
  return (
    <div className="mt-3">
      <label className="block text-xs font-medium text-stone-500 dark:text-stone-400">
        {t("builder.letters")}
        <span className="ml-1 font-normal text-stone-400 dark:text-stone-500">— {t("builder.lettersHint")}</span>
        <span className="mt-1 flex items-center gap-2">
          <input
            className={inputCls}
            placeholder={t("builder.lettersPlaceholder")}
            maxLength={40}
            value={letters}
            onChange={(e) => onChange(e.target.value)}
          />
          <Button
            variant="outline"
            className="shrink-0"
            disabled={letterTiles(answer).tiles.length < 2}
            onClick={() => onChange(shuffleLetters(answer))}
          >
            <Shuffle size={15} /> {t("builder.lettersShuffle")}
          </Button>
        </span>
      </label>
      {letters.trim() && (
        <div className="mt-2 max-w-sm">
          <LetterTiles letters={letters} compact />
          {said.length > 0 && (
            <p
              className={`mt-1.5 text-xs font-medium ${fits ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}
            >
              {said.map(([key, vars]) => t(key, vars)).join(" · ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
