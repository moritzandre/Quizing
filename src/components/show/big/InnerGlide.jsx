/* ====================================================================
   INNER GLIDE — a Glide in something that slides itself
   --------------------------------------------------------------------
   What leaves a Glide stays behind where it was on the screen. But if the
   box around it is about to slide from its old place to its new one, it takes
   everything in it along, and what is leaving would start with a leap in the
   other direction. Here it stays where it was in its box.
   ==================================================================== */

import Glide from "../../Glide.jsx";

/** Props as in Glide.jsx. Only needed where something can leave. */
export default class InnerGlide extends Glide {
  getSnapshotBeforeUpdate() {
    this.was = this.root.current.getBoundingClientRect();
    return super.getSnapshotBeforeUpdate();
  }

  componentDidUpdate(props, state, before) {
    const is = this.root.current.getBoundingClientRect();
    for (const { box } of before || []) {
      box.x += is.x - this.was.x;
      box.y += is.y - this.was.y;
    }
    super.componentDidUpdate(props, state, before);
  }
}
