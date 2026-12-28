/* What there is to see, on a sign above it (for viewers): "Standings", "Mara won the round", "Final scores". */

import { Avatar } from "../../ui.jsx";
import Fit from "./Fit.jsx";
import { lineSizes } from "./sizes.js";

/** So much of the stage it takes up, together with the gap below it (pixels on the screen). */
export const SIGN = 88;

/**
 * @param {object} props
 * @param {React.ElementType} props.icon
 * @param {string} props.text
 * @param {{name: string, color?: string, emoji?: string}} [props.who] whom it is about
 * @param {string} [props.mark] a class for the icon: where an effect of the edition comes out of
 */
export default function Sign({ icon: Icon, text, who, mark = "" }) {
  return (
    <div className="qn-pop flex h-18 shrink-0 flex-col self-stretch">
      <Fit sizes={lineSizes(44)} again={text}>
        <p className="mx-auto flex h-full max-w-full items-center gap-4 rounded-full border-[5px] border-white bg-stone-800 px-7 text-white dark:border-stone-900 dark:bg-stone-700">
          <Icon className={`size-10 shrink-0 text-amber-400 ${mark}`} strokeWidth={2.75} />
          {who && (
            <span data-loose className="flex shrink-0">
              <Avatar {...who} size="3rem" />
            </span>
          )}
          <span data-lines="say" className="min-w-0 pt-1 text-(length:--say) leading-none">
            {text}
          </span>
        </p>
      </Fit>
    </div>
  );
}
