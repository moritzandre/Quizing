/* A name, or one sentence, as large as its place allows (for viewers): in one line, or if it is too long for that in two. */

import Fit from "./Fit.jsx";
import { lineSizes } from "./sizes.js";

/**
 * Fills its place, which has to be a flex container with a size of its own.
 * @param {object} props
 * @param {string} props.text
 * @param {number} props.most the largest type it may have (pixels on the screen)
 * @param {string} [props.className]
 * @param {import("react").ReactNode} [props.before] in the same line, …
 * @param {import("react").ReactNode} [props.after] … as high as a letter
 */
export default function Name({ text, most, className = "", before, after }) {
  return (
    <Fit sizes={lineSizes(most)} again={`${text} ${!!before} ${!!after}`} className="min-w-0">
      <p
        data-lines="say"
        className={`text-balance pt-[0.1em] text-(length:--say) leading-[1.05] [overflow-wrap:anywhere] ${className}`}
      >
        {before}
        {text}
        {after}
      </p>
    </Fit>
  );
}
