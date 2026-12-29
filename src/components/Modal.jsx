/* ====================================================================
   MODAL — a dialog over the page
   --------------------------------------------------------------------
   Rises up, closes on Escape and on a tap beside it, and leaves with a move
   as well (ghost.js). What it is about and its buttons stay in sight, only
   what is in between scrolls. `Overlay` is a whole screen on top of the page;
   if it is there `alone`, whatever it covers can't be reached.
   ==================================================================== */

import { Component, createRef, useId } from "react";
import { X } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { copyOf, sendOff } from "./ghost.js";
import { IconButton, cardCls, prefersReducedMotion } from "./ui.jsx";

/** Something laid over the page that doesn't just vanish when it is closed. */
export class Overlay extends Component {
  root = createRef();
  covered = [];

  componentDidMount() {
    window.addEventListener("keydown", this.onKey);
    if (!this.props.alone) return;
    // The button that has brought it still has the focus, and Enter would press it again, although nobody can see it
    const el = this.root.current;
    this.covered = [...el.parentNode.children].filter((other) => other !== el && !other.inert);
    for (const other of this.covered) other.inert = true;
  }

  componentWillUnmount() {
    window.removeEventListener("keydown", this.onKey);
    for (const other of this.covered) other.inert = false;
    this.covered = [];
    const el = this.root.current;
    if (!el || prefersReducedMotion()) return;
    const home = el.parentNode;
    const copy = copyOf(el);
    const box = el.getBoundingClientRect();
    // React removes it after this; unless it was only rehearsing (StrictMode), or the
    // whole page is going
    queueMicrotask(() => !el.isConnected && home.isConnected && sendOff(copy, { box }, "qn-close", home, true));
  }

  onKey = (e) => {
    if (e.key === "Escape") this.props.onClose?.();
  };

  // A tap beside what's on it closes it. Selecting text and letting go out there doesn't.
  onPointerDown = (e) => {
    this.pressed = e.target;
  };
  onClick = (e) => {
    if (e.target === e.currentTarget && this.pressed === e.target) this.props.onClose?.();
  };

  render() {
    const { className = "", children } = this.props;
    return (
      <div
        ref={this.root}
        className={`fixed inset-0 ${className}`}
        onPointerDown={this.onPointerDown}
        onClick={this.onClick}
      >
        {children}
      </div>
    );
  }
}

/**
 * @param {object} props
 * @param {string} props.title
 * @param {React.ElementType} [props.icon] In front of the title.
 * @param {() => void} props.onClose
 * @param {React.ReactNode} [props.foot] The dialog's buttons, from the right.
 * @param {string} [props.className] How wide it may get.
 * @param {React.ReactNode} props.children
 */
export default function Modal({ title, icon: Icon, onClose, foot, className = "max-w-lg", children }) {
  const { t } = useI18n();
  const id = useId();
  return (
    <Overlay
      onClose={onClose}
      className="qn-veil z-50 flex items-end justify-center bg-black/60 p-4 text-left sm:items-center"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={`qn-sheet flex max-h-[90dvh] w-full flex-col p-5 text-stone-900 shadow-2xl dark:text-stone-100 ${cardCls} ${className}`}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
          <h3 id={id} className="flex min-w-0 items-center gap-2 text-base font-semibold">
            {Icon && <Icon size={18} className="shrink-0 text-indigo-600 dark:text-indigo-400" />}
            <span className="truncate">{title}</span>
          </h3>
          <IconButton label={t("common.close")} onClick={onClose} className="-mr-1.5">
            <X size={18} />
          </IconButton>
        </div>
        {/* a little wider than what's in it, so that focus rings aren't cut off */}
        <div className="qn-scroll -mx-2 min-h-0 overflow-y-auto px-2 py-1">{children}</div>
        {foot && <div className="mt-4 flex shrink-0 items-center justify-end gap-2">{foot}</div>}
      </div>
    </Overlay>
  );
}
