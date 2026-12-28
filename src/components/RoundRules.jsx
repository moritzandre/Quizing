/* ====================================================================
   ROUND RULES — time and points at a glance, under a round's title (host + TV)
   ==================================================================== */

import { Hourglass, ListChecks, Medal, Repeat2, Target, TimerReset, TrendingDown, Zap } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider.jsx";

const ICONS = {
  perQuestion: TimerReset,
  perAnswer: TimerReset,
  speed: Zap,
  places: Medal,
  closest: Target,
  ladder: TrendingDown,
  sitOut: Hourglass,
  passOn: Repeat2,
  batch: ListChecks,
};

/**
 * @param {object} props
 * @param {Array<{key: string, n: number}>} props.rules See `roundRules` (lib/model).
 * @param {Record<string, ?string>} [props.words] Where one of them is said in other words: the key of the text. null = it
 *   isn't said at all.
 */
export default function RoundRules({ rules, words = {} }) {
  const { t } = useI18n();
  return (
    <div className="qn-read mt-4 flex flex-wrap justify-center gap-2 text-sm">
      {rules.map(({ key, n }) => {
        const Icon = ICONS[key];
        const text = words[key] === undefined ? `rule.${key}` : words[key];
        return text === null ? null : (
          <span
            key={key}
            className="inline-flex items-center gap-[0.5em] rounded-full bg-stone-100 px-[1em] py-[0.35em] text-[0.86em] font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-200"
          >
            <Icon className="size-[1.15em] shrink-0" /> {t(text, { n })}
          </span>
        );
      })}
    </div>
  );
}
