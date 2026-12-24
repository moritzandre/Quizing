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
 * @prop {boolean} [still] Nothing flies when this one goes: what comes next is simply there. (The flight to the
 *   first round ends where that begins.)
 */
export default class Swap extends Component {
  box = createRef();
  content = createRef();
  shown = null; // the id of what is shown,
  arrives = true; // whether it flew in,
  leaves = true; // and whether it will fly out

  getSnapshotBeforeUpdate(before) {
    if (before.id === this.props.id || before.still || prefersReducedMotion()) return null;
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
    const { id, className = "", box = "flex min-h-0 flex-1 flex-col", still = false, children } = this.props;
    if (id !== this.shown) this.arrives = this.leaves;
    this.shown = id;
    this.leaves = !still;
    return (
      <div ref={this.box} className={`relative ${box}`}>
        <div key={id} ref={this.content} className={`${this.arrives ? "qn-swap-in" : ""} ${className}`}>
          {children}
        </div>
      </div>
    );
  }
}
