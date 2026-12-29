/* ====================================================================
   STAGE — the engine under a living landscape
   --------------------------------------------------------------------
   Framework-free (the React side is SceneCanvas.jsx). A stage takes care
   of everything that isn't the picture itself: size, theme, the clock, the
   game's cues, reduced motion, and the frame rate.

   One stage serves every attached canvas. Screens stack (a recap covers
   the question, say), so only the top-most canvas is drawn, while whatever
   is flying around lives in the show and carries on from one to the next.

   Art is painted in fat pixels, but the canvas is finer than that: a show
   may place things on `1 / sub` of an art pixel, so they glide instead of
   hopping. A device that can't keep up gets a coarser canvas, if that helps.
   If it was only busy with something else for a while, it gets the finer one
   back.
   ==================================================================== */

import { lasts, onCue } from "../../lib/cues.js";
import { isStill, isUnseen } from "../../lib/still.js";
import { clamp, makeCanvas } from "./pixelTools.js";

/** Screens faster than ~110 Hz are drawn on every second frame (ms). */
export const MIN_FRAME = 9;
/** Slower than this (ms per frame, over a whole sample) and the canvas gets coarser … */
const TOO_SLOW = 25;
const SAMPLE = 80; // frames
/** … on trial: if it isn't that much quicker after so many frames, the canvas wasn't what took so long. */
const TRIAL = 30;
const QUICKER = 0.87;
/** So many samples in a row as fast as this, and the finer one gets another chance. (Televisions in Europe: 20 ms.) */
const FAST = 21;
const CHANCE = 6;
/** So much later a frame may come while the show has something else to do as well: that is one frame missed. */
const EXCUSED = 16;

const isNight = () => document.documentElement.classList.contains("dark");
export const wantsStill = isStill;

/** How many screen pixels an art pixel covers on a box of this size. */
export const artPixel = (w, h) => clamp(Math.round(Math.min(w, h) / 270), 2, 5);

/** Whether there is any room to paint in. A window that is just being laid out may be next to nothing for a moment. */
export const hasRoom = (w, h, least = 40) => Math.min(w, h) >= least;

/**
 * @param {object} show What is played on this stage. `W`×`H` is the size in art pixels.
 * @param {(W: number, H: number, night: boolean) => object} show.paint Paints the still
 *   parts and returns them with at least `{ W, H, night }`.
 * @param {(scenery: object) => void} [show.populate] The size is new: scatter what moves.
 * @param {(scenery: object, dt: number) => void} show.step Move everything by dt seconds.
 * @param {(ctx: CanvasRenderingContext2D, scenery: object, tools: object) => void} show.draw
 *   `tools.snap(v)` rounds to what the canvas can show; `tools.veil()` draws the old
 *   theme on top while it dissolves (call it when the scenery is done, before the weather).
 * @param {(kind: string, detail?: any) => void} [show.react] The game's cues.
 * @param {(kind: string, detail?: any) => boolean} [show.settle] The same while nothing moves:
 *   nothing is painted yet, or motion is reduced. True when the picture has to be another one now.
 * @param {(scenery: object) => () => void} [show.pose] Reduced motion: arrange one good
 *   still picture; returns the undo.
 * @param {() => boolean} [show.isBusy] It has something else to do right now that will soon be over, so its frames may
 *   take a little longer than usual.
 * @param {boolean} [show.unhurried] When the theme changes, `paint` leaves everything as it is: the new picture is painted
 *   while the old one goes on, and then the show calls `dissolve` itself.
 * @returns {{ attach: (canvas: HTMLCanvasElement) => () => void, repaint: () => void, dissolve: (seconds?: number) => void }}
 *   `dissolve` = the show is somewhere else from the next frame on: that comes up through the picture of now.
 */
export function createStage(show) {
  const layers = []; // attached canvases, top-most last
  let scenery = null; // painted for the current size + theme
  let fade = null; // the picture of before (another theme, another place), while it dissolves
  let raf = 0;
  let last = 0;
  let shown = false;
  let stopListening = null;
  let coarser = 0; // how often the canvas had to get coarser
  let before = 0; // ms per frame before it did, while that is on trial
  let tooSlow = TOO_SLOW;
  let frames = 0;
  let spent = 0;
  let easy = 0; // how many samples in a row were fast …
  let patience = CHANCE; // … and how many it takes until the finer canvas gets another chance
  let since = Infinity; // how many samples ago it got the last one

  const top = () => layers[layers.length - 1];

  const subFor = (px) => {
    const steps = px >= 4 ? [px, 2, 1] : [px, 1];
    return steps[Math.min(coarser, steps.length - 1)];
  };

  /** What a canvas shows now dissolves into whatever comes next. */
  const keep = (layer, seconds) => {
    const picture = makeCanvas(layer.canvas.width, layer.canvas.height);
    picture.getContext("2d").drawImage(layer.canvas, 0, 0);
    fade = { picture, left: 1, rate: 1 / seconds };
  };
  const dissolve = (seconds = 0.8) => {
    if (top()?.drawn && !wantsStill()) keep(top(), seconds);
  };

  /** Match a canvas to its box, and (re)paint the scenery if size or theme changed. */
  const fit = (layer) => {
    const holder = layer.canvas.parentElement;
    const cw = holder?.clientWidth;
    const ch = holder?.clientHeight;
    if (!hasRoom(cw, ch)) return false;
    const px = artPixel(cw, ch);
    const sub = subFor(px);
    const W = Math.ceil(cw / px);
    const H = Math.ceil(ch / px);
    if (layer.W !== W || layer.H !== H || layer.sub !== sub || layer.px !== px) {
      Object.assign(layer, { W, H, sub, px, drawn: false });
      layer.canvas.width = W * sub;
      layer.canvas.height = H * sub;
      // whole multiples only, so every art pixel is the same size
      layer.canvas.style.width = `${W * px}px`;
      layer.canvas.style.height = `${H * px}px`;
    }
    const night = isNight();
    if (scenery && scenery.W === W && scenery.H === H && scenery.night === night) return true;
    const sameSize = scenery?.W === W && scenery?.H === H;
    scenery = show.paint(W, H, night);
    if (sameSize && show.unhurried) return true;
    fade = null;
    if (!sameSize) show.populate?.(scenery);
    else if (layer.drawn) keep(layer, 0.62);
    return true;
  };

  const draw = (layer) => {
    const { ctx, sub, W, H } = layer;
    layer.drawn = true;
    ctx.setTransform(sub, 0, 0, sub, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    show.draw(ctx, scenery, {
      sub,
      snap: (v) => Math.round(v * sub) / sub,
      veil() {
        if (!fade) return;
        ctx.globalAlpha = clamp(fade.left, 0, 1);
        ctx.drawImage(fade.picture, 0, 0, W, H);
        ctx.globalAlpha = 1;
      },
    });
  };

  /**
   * Give up some finesse when whole samples of frames come too late, and get it back when they don't any more. But not
   * for nothing: a television at 30 Hz or a stream with 30 frames a second is that slow however little there is to draw.
   */
  const watchSpeed = (ms) => {
    if (ms > 250) return; // the tab was asleep
    const busy = show.isBusy?.();
    if (busy && before) return; // (that wouldn't be a fair trial)
    spent += busy ? ms - EXCUSED : ms;
    if (++frames < (before ? TRIAL : SAMPLE) && spent < SAMPLE * TOO_SLOW) return;
    const pace = spent / frames;
    const was = before;
    frames = spent = before = 0;
    easy = pace < FAST ? easy + 1 : 0;
    since++;
    if (was && pace > was * QUICKER) {
      coarser -= 1;
      tooSlow = pace * 1.25; // (that's what is normal here)
    } else if (pace > tooSlow && top().sub > 1) {
      before = pace;
      coarser += 1;
      // a chance that came to nothing: the next one has to wait longer, above all if this was nowhere near
      patience = since > patience ? CHANCE : patience * (pace > TOO_SLOW * 2 ? 9 : 3);
    } else if (coarser && easy >= patience) {
      coarser -= 1;
      easy = since = 0;
    }
  };

  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const ms = now - last;
    if (ms < MIN_FRAME) return;
    last = now;
    watchSpeed(ms);
    const layer = top();
    if (!scenery || layer.W !== scenery.W || layer.H !== scenery.H || layer.sub !== subFor(layer.px)) {
      if (!fit(layer)) return;
    }
    const dt = Math.min(0.1, ms / 1000);
    if (fade && (fade.left -= dt * fade.rate) <= 0) fade = null;
    show.step(scenery, dt);
    draw(layer);
  };

  const drawStill = () => {
    const layer = top();
    if (!layer || !fit(layer)) return;
    fade = null;
    const undo = show.pose?.(scenery);
    draw(layer);
    undo?.();
  };

  /** Something about the page is new: its size, the theme, or whether things may move. */
  const repaint = () => {
    const layer = top();
    if (!layer) return;
    cancelAnimationFrame(raf);
    if (wantsStill()) return drawStill();
    fit(layer);
    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    const themeWatch = new MutationObserver(repaint);
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const anew = () => {
      scenery = null;
      repaint();
    };
    let place = null; // the round we are at
    const offCue = onCue((kind, detail) => {
      const travels = kind === "warp" || (kind === "here" && detail?.n !== place);
      if (travels) place = detail?.n;
      if (!scenery || wantsStill()) return show.settle?.(kind, detail) && anew();
      const unseen = isUnseen();
      if (unseen && !lasts(kind)) return;
      show.react?.(kind, detail);
      if (unseen && travels) anew(); // (it is there already, and doesn't set out when somebody looks again)
    });
    stopListening = () => {
      themeWatch.disconnect();
      offCue();
    };
    last = performance.now();
  };

  /** Play into a canvas for as long as it is attached; it is sized to its parent element. */
  const attach = (canvas) => {
    const layer = { canvas, ctx: canvas.getContext("2d", { alpha: false }) };
    layers.push(layer);
    if (layers.length === 1) start();
    const resize = new ResizeObserver(() => layer === top() && repaint());
    resize.observe(canvas.parentElement);
    repaint();
    if (scenery && !wantsStill()) draw(layer); // no empty first frame under an overlay
    if (!shown) canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
    shown = true;
    return () => {
      resize.disconnect();
      layers.splice(layers.indexOf(layer), 1);
      if (layers.length) return repaint();
      cancelAnimationFrame(raf);
      stopListening?.();
      stopListening = null;
    };
  };

  return { attach, repaint, dissolve };
}
