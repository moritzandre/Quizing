/* ====================================================================
   ROOM FOR SOMETHING THAT COMES AND GOES
   --------------------------------------------------------------------
   A check mark, a percentage: it pops up in a row of other things, which make
   room for it, and when it leaves they close up again. What it does is in
   picture.css.
   ==================================================================== */

import { useLeaving } from "./useLeaving.js";

/**
 * @param {object} props
 * @param {string} [props.id] another one takes the place of the last one
 * @param {import("react").ReactNode} props.children one thing, or nothing
 */
export default function Room({ id = "it", children }) {
  const shown = useLeaving(children ? [{ key: id, children }] : [], 300);
  return shown.map(({ key, children, leaving }) => (
    <span key={key} data-leaving={leaving} className="qn-air-room">
      <span>{children}</span>
    </span>
  ));
}
