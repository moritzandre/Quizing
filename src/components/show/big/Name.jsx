/* A name, or one sentence, as large as its place allows (for viewers): in one line, or if it is too long for that in two. */

import { MessagesSquare } from "lucide-react";
import Fit from "./Fit.jsx";
import { lineSizes } from "./sizes.js";

/**
 * Fills its place, which has to be a flex container with a size of its own.
 * @param {object} props
 * @param {string} props.text
 * @param {number} props.most the largest type it may have (pixels on the screen)
 * @param {string} [props.className]
 * @param {boolean|"above"} [props.chat] it is the chat of whoever is called that: there is a sign in front of it, or
 *   "above" it as soon as they don't fit into one line
 * @param {import("react").ReactNode} [props.after] as high as a letter
 */
export default function Name({ text, most, className = "", chat = false, after }) {
  const above = chat === "above";
  return (
    <Fit sizes={lineSizes(most)} again={`${text} ${chat} ${!!after}`} className="min-w-0">
      <p data-lines="say" className={`text-balance pt-[0.1em] text-(length:--say) leading-[1.05] ${className}`}>
        {/* (as a part of the line, the sign would have one to itself as soon as a name is long) */}
        <span data-loose className={chat && !above ? "relative pl-[1.2em]" : ""}>
          {chat && (
            <MessagesSquare
              className={`size-[0.95em] ${above ? "mb-[0.1em] inline" : "absolute left-0 top-[0.3em]"}`}
              strokeWidth={2.75}
            />
          )}
          {above && " "}
          {text}
        </span>
        {after}
      </p>
    </Fit>
  );
}
