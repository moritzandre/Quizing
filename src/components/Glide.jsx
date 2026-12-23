/* ====================================================================
   GLIDE — nothing jumps, nothing just vanishes
   --------------------------------------------------------------------
   A box whose children slide when they end up somewhere else (scores get
   sorted anew, an answer needs room), and fade when they are taken away.
   The layout is free to jump: whatever moved is moved back to where it was
   and let go. The slides add up, so one that starts in the middle of
   another just bends it.

   Leaves out what comes: that is up to the child (`qn-arrive`, `qn-pop`, …).
   Space the children with `gap` or margins of their own, not with `space-y`,
   which would count one that is leaving.
   ==================================================================== */

import { Component, createRef } from "react";
import { sendOff, whereabouts } from "./ghost.js";
import { prefersReducedMotion } from "./ui.jsx";

const TIMING = { duration: 650, easing: "cubic-bezier(0.21, 1, 0.4, 1)", composite: "add" }; // --ease-glide

/** @prop {string} [className] For the box. */
export default class Glide extends Component {
  root = createRef();

  getSnapshotBeforeUpdate() {
    if (prefersReducedMotion()) return null;
    return [...this.root.current.children]
      .filter((el) => !el.classList.contains("qn-ghost"))
      .map((el) => ({ el, x: el.offsetLeft, y: el.offsetTop, box: whereabouts(el) }));
  }

  componentDidUpdate(_props, _state, before) {
    for (const { el, x, y, box } of before || []) {
      if (!el.isConnected) {
        if (box.width) sendOff(el, { box }, "qn-leave", this.root.current);
        continue;
      }
      const dx = x - el.offsetLeft;
      const dy = y - el.offsetTop;
      if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], TIMING);
    }
  }

  render() {
    const { className = "", children } = this.props;
    return (
      <div ref={this.root} className={`relative ${className}`}>
        {children}
      </div>
    );
  }
}
