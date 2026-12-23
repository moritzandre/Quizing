/* ====================================================================
   SWAP — the old one leaves while the new one arrives
   --------------------------------------------------------------------
   Whenever `id` changes, the content is mounted afresh and flies in, and a
   picture of what was there before (ghost.js) flies out. How they fly is up
   to the edition (motion.css). The new content takes taps from the start.
   The questions of a game change like this, and so do the pages of the app.

   A class, because only getSnapshotBeforeUpdate gets to see the old content
   when the new one is already decided on but not on the page yet.
   ==================================================================== */

import { Component, createRef } from "react";
import { copyOf, sendOff, whereabouts } from "./ghost.js";
import { prefersReducedMotion } from "./ui.jsx";

/**
 * @prop {string} id What is shown: a new id is a new thing.
 * @prop {string} [className] For the content.
 * @prop {string} [box] For the box around it, which has to be a flex item or have a size.
 * @prop {boolean} [page] It is the whole page, and starts at its top.
 */
export default class Swap extends Component {
  box = createRef();
  content = createRef();

  getSnapshotBeforeUpdate(before) {
    if (before.id === this.props.id || prefersReducedMotion()) return null;
    const el = this.content.current;
    const copy = copyOf(el);
    for (const veil of copy.querySelectorAll(".qn-veil")) veil.remove(); // a dialog goes at once
    return { copy, box: whereabouts(el), scroll: el.scrollTop };
  }

  componentDidUpdate(before, _state, old) {
    if (this.props.page && before.id !== this.props.id) window.scrollTo(0, 0);
    if (!old) return;
    const ghost = sendOff(old.copy, old, "qn-swap-out", this.box.current);
    // past the middle of the screen, however long the page is
    ghost.style.transformOrigin = `50% ${window.innerHeight / 2 - old.box.top}px`;
  }

  render() {
    const { id, className = "", box = "flex min-h-0 flex-1 flex-col", children } = this.props;
    return (
      <div ref={this.box} className={`relative ${box}`}>
        <div key={id} ref={this.content} className={`qn-swap-in ${className}`}>
          {children}
        </div>
      </div>
    );
  }
}
