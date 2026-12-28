/* ====================================================================
   STILL — may things move on this page?
   --------------------------------------------------------------------
   Framework-free. Whoever has asked their system for less motion gets
   still pictures. The answer is a class, `still`, on <html>: the
   stylesheets, the `motion-safe:` and `motion-reduce:` variants and all
   animation loops go by it, and nobody asks the system directly. The
   script in index.html sets it before the first paint.

   Why a class? The picture that is broadcast is made for its viewers, not
   for the computer it comes from. Many players switch off the animations of
   Windows to win a few frames, and their viewers would get the dullest
   version of the show without anybody knowing why.
   ==================================================================== */

const root = () => (typeof document === "undefined" ? null : document.documentElement.classList);

/** True when nothing may move here. */
export const isStill = () => !!root()?.contains("still");

let always = false;

/** Go by what the system says, from now on (it can be changed while the page is open). */
export function followSystem() {
  const wish = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const obey = () => root().toggle("still", !always && !!wish?.matches);
  obey();
  wish?.addEventListener?.("change", obey);
}

/** This page is a picture for others: it always moves, whatever this computer would like. */
export function alwaysMove() {
  always = true;
  root()?.remove("still");
}
