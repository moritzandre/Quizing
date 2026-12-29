/* ====================================================================
   WHAT THE VIEWERS SEE UNTIL IT STARTS
   --------------------------------------------------------------------
   Before the first round a card lies over the picture. The host says which
   one, and may let a clock run on it. That matters in the last minutes, so
   it folds out of the bar with the big button. In the game, the show's panel
   does the same.
   ==================================================================== */

import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { FOCUS, Segments } from "../../ui.jsx";

/** For so many minutes each of them can be up. (Ads on Twitch take three at the most.) */
const MINUTES = { soon: [2, 5, 10, 15], break: [1, 3, 5, 10], ads: [1, 2, 3] };

const CHIP =
  "whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-sm font-semibold tabular-nums transition duration-200 ease-spring active:scale-90";
const chip = (on) =>
  `${CHIP} ${FOCUS} ${
    on
      ? "border-amber-500 bg-amber-100 text-amber-950 dark:bg-amber-500/30 dark:text-amber-50"
      : "border-stone-300 bg-white text-stone-700 hover:border-stone-500 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-stone-400"
  }`;

/** @param {{room: object}} props the show's room */
export default function Covers({ room }) {
  const { t } = useI18n();
  const card = room.cover?.card ?? "soon";
  const minutes = MINUTES[card];
  const put = (next, n = null) => room.panel("cover", { card: next, minutes: n });
  // (after a show the viewers are thanked, which comes by itself)
  const cards = [...Object.keys(MINUTES), ...(minutes ? [] : [card])];
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 px-1.5 pt-0.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="text-sm font-medium">{t("show.studio.cover.now")}</span>
        <Segments
          label={t("show.studio.cover.now")}
          options={cards.map((key) => ({ key, label: t(`show.studio.cover.${key}`) }))}
          value={card}
          onChange={(key) => key !== card && put(key)}
          className="[&>button]:px-3 [&>button]:py-1.5"
        />
      </div>
      {minutes && (
        <div role="group" aria-label={t("show.studio.cover.long")} className="flex flex-wrap items-center gap-1.5">
          <span aria-hidden className="mr-1.5 text-sm font-medium">
            {t("show.studio.cover.long")}
          </span>
          <button
            type="button"
            aria-pressed={!room.cover?.until}
            className={chip(!room.cover?.until)}
            onClick={() => put(card)}
          >
            {t("show.studio.cover.open")}
          </button>
          {minutes.map((n) => (
            <button key={n} type="button" className={chip(false)} onClick={() => put(card, n)}>
              {t("show.studio.cover.min", { n })}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
