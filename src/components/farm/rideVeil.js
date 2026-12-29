/* ====================================================================
   RIDE VEIL — how one picture turns into another
   --------------------------------------------------------------------
   Framework-free. The seasons sweep over the country as a front: left of it
   it is still summer, right of it autumn already, and in between both show
   through each other. For that a strip of the new picture is drawn onto a
   small canvas, cut out with a mask that has been painted beforehand, and
   laid over the old one. The sky changes softly, the land in patches.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { clamp, fractal, makeCanvas, pack, seeded, valueNoise } from "../scene/pixelTools.js";
import { inSteps } from "./rideBrush.js";

/** How many steps of transparency a mask has; between two of them it is dithered. */
const STEPS = 6;
const LEVELS = 16;

/** A picture that is only there to cut something out, some rows at a time: `at(x, y)` = 0 … 1. */
function* paintMask(w, h, at) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const px = new Uint32Array(img.data.buffer);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) px[i] = pack(255, 255, 255, Math.round(clamp(at(x, y), 0, 1) * 255));
    if (y % 40 === 39) yield;
  }
  ctx.putImageData(img, 0, 0);
  return { canvas };
}

/**
 * @param {{W: number, H: number, u: number}} home
 * @returns {{
 *   zone: number,
 *   sweep: (ctx: CanvasRenderingContext2D, x: number, draw: (ctx: CanvasRenderingContext2D) => void, kind?: "sky"|"land", name?: string) => void,
 *   fade: (ctx: CanvasRenderingContext2D, f: number, draw: (ctx: CanvasRenderingContext2D) => void, name?: string) => void,
 *   work: (until?: number) => boolean,
 * }}
 *   `sweep` = `draw`'s picture is there right of x, not yet left of it, and `zone` is as wide as the piece in between.
 *   `fade` = `draw`'s picture is there by `f` (0 … 1) all over the screen, dot by dot. In both cases `draw` paints as
 *   if onto the screen itself and must not change the context for good. If there is more than one of a kind in the same
 *   frame, each has a `name` of its own. `work` paints the masks in advance.
 */
export function createVeil({ W, H, u }) {
  const zone = Math.round(clamp(W * 0.46, u * 0.55, 330));
  const h = Math.ceil(H);
  const noise = valueNoise(seeded(19), 64);
  /** How much of the new picture there is at x: none left of the zone, everything right of it, and `steep` in between. */
  const much = (x, steep) => (x / zone - 0.5) * steep + 0.5;
  const makers = {
    // in streaks of cloud …
    sky: () =>
      paintMask(zone, h, (x, y) => {
        const f = much(x, 1.9) + (fractal(noise, x / 46, y / 11, 3) - 0.5) * 0.9;
        return Math.floor(f * STEPS + bayer(x, y)) / STEPS;
      }),
    // … and in patches of land
    land: () =>
      paintMask(zone, h, (x, y) => {
        const f = much(x, 1.5) + (fractal(noise, x / 24 + 9, y / 9, 3) - 0.5) * 1.5;
        return f + (bayer(x, y) - 0.5) * 0.16 > 0.5 ? 1 : 0;
      }),
  };
  // and more and more dots, for `fade`
  for (let i = 1; i < LEVELS; i++) {
    const dots = (x, y) => (bayer(x, y) * 0.72 + bayer(x >> 2, y >> 2) * 0.28 < i / LEVELS ? 1 : 0);
    makers[i] = () => paintMask(32, 32, dots);
  }
  const masks = {};
  const mask = (name) => {
    masks[name] ??= inSteps(makers[name]());
    masks[name].work();
    return masks[name].canvas;
  };

  /**
   * The small canvases. Whoever draws twice in a frame gets two of them: a canvas that has already been laid over the
   * picture and is then drawn on again has to be copied by the browser, which took three times as long as all the rest.
   */
  const sheets = {};
  const sheetFor = (use, w) => (sheets[use] ??= makeCanvas(w, h));
  const cut = (canvas, draw, dx, shape) => {
    const c = canvas.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.imageSmoothingEnabled = false;
    c.save();
    c.translate(-dx, 0);
    draw(c);
    c.restore();
    c.globalCompositeOperation = "destination-in";
    shape(c);
    c.globalCompositeOperation = "source-over";
    return canvas;
  };

  return {
    zone,
    sweep(ctx, x, draw, kind = "sky", name = "") {
      const from = Math.round(x - zone / 2);
      if (from >= W) return;
      if (from + zone > 0) {
        const strip = sheetFor(`${kind} ${name}`, zone);
        ctx.drawImage(
          cut(strip, draw, from, (c) => c.drawImage(mask(kind), 0, 0)),
          from,
          0,
        );
      }
      if (from + zone >= W) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(Math.max(0, from + zone), 0, W, H);
      ctx.clip();
      draw(ctx);
      ctx.restore();
    },
    fade(ctx, f, draw, name = "") {
      const level = Math.round(clamp(f, 0, 1) * LEVELS);
      if (!level) return;
      if (level === LEVELS) {
        draw(ctx);
        return;
      }
      const shape = (c) => {
        c.fillStyle = c.createPattern(mask(level), "repeat");
        c.fillRect(0, 0, W, H);
      };
      ctx.drawImage(cut(sheetFor(`all ${name}`, Math.ceil(W)), draw, 0, shape), 0, 0);
    },
    work(until = Infinity) {
      for (const name in makers) {
        masks[name] ??= inSteps(makers[name]());
        if (!masks[name].work(until)) return false;
      }
      return true;
    },
  };
}
