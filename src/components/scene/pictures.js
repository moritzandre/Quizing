/* ====================================================================
   PICTURES — what the picture stages of all editions have in common
   --------------------------------------------------------------------
   Framework-free. A picture is TALL art pixels high and as wide as its shape
   wants it; an edition puts a frame around it (as xmas/windowEngine.js and
   space/screenEngine.js do) and lays things on it that leave one by one.
   Which ones leave when is the same on every screen and in every edition:
   that is how hard a question is.
   ==================================================================== */

import { box, makeCanvas } from "./pixelTools.js";

/** Height of a picture in art pixels. */
export const TALL = 112;

/** How a picture is covered, for the effects that do so: columns and rows. Fine grids, so
    that a single piece doesn't give much away. */
export const GRIDS = { tiles: [12, 8], slices: [1, 14] };

/** The order in which `n` pieces leave: shuffled, but always in the same way. */
export function leaveOrder(n) {
  const order = Array.from({ length: n }, (_, i) => i);
  let seed = n * 9301 + 49297;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** How many of `n` pieces have left once the picture is that clear (0..1). */
export const goneAt = (n, progress) => Math.round(n * progress);

/**
 * The pieces that lie on a picture.
 * @param {number} W Size of the picture in art pixels.
 * @param {number} H
 * @param {number[]} grid Columns and rows.
 * @param {(cell: object) => HTMLCanvasElement} paint A piece as it lies there. A cell is
 *   `{i, c, r, x, y, w, h}`: number, column, row and place.
 * @param {(ctx: CanvasRenderingContext2D, piece: object, dt: number) => boolean} leave Draws one
 *   on its way out, a cell with its `sprite`, its `age` in seconds and some `luck` (0..1); false
 *   once it is gone.
 * @returns {(ctx: CanvasRenderingContext2D, dt: number, gone: number, more: {t: number,
 *   running: boolean, burst: boolean}) => object[]} Call it once per frame: `gone` of them have
 *   left by now; with `burst` the rest goes in a wave from the middle, and while the reveal is
 *   `running` the next one is getting restless. Returns those that have just taken off.
 */
export function createCovers(W, H, [cols, rows], paint, leave) {
  const order = leaveOrder(cols * rows);
  const cells = order.map((_, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = Math.round((c * W) / cols);
    const y = Math.round((r * H) / rows);
    const cell = { i, c, r, x, y, w: Math.round(((c + 1) * W) / cols) - x, h: Math.round(((r + 1) * H) / rows) - y };
    return { ...cell, sprite: paint(cell) };
  });
  const lying = makeCanvas(W, H);
  const lc = lying.getContext("2d");
  let left = -1; // how many have gone so far
  let leaving = [];
  return (ctx, dt, gone, { t, running, burst }) => {
    const off = [];
    if (left < 0 || gone < left) {
      lc.clearRect(0, 0, W, H);
      for (const i of order.slice(gone)) lc.drawImage(cells[i].sprite, cells[i].x, cells[i].y);
      left = gone;
      leaving = [];
    }
    while (left < gone) {
      const cell = cells[order[left++]];
      lc.clearRect(cell.x, cell.y, cell.w, cell.h);
      const far = Math.hypot((cell.x + cell.w / 2) / W - 0.5, (cell.y + cell.h / 2) / H - 0.5);
      const piece = { ...cell, age: burst ? -far * 0.7 : 0, luck: Math.random() };
      leaving.push(piece);
    }
    ctx.drawImage(lying, 0, 0);
    if (running && left < order.length) {
      const next = cells[order[left]];
      ctx.drawImage(next.sprite, next.x + Math.round(Math.sin(t * 34)) * 0.6, next.y + Math.cos(t * 27) * 0.5);
    }
    leaving = leaving.filter((piece) => {
      const waited = piece.age < 0;
      piece.age += dt;
      if (piece.age < 0) {
        ctx.drawImage(piece.sprite, piece.x, piece.y);
        return true;
      }
      if (waited || piece.age === dt) off.push(piece);
      return leave(ctx, piece, dt);
    });
    return off;
  };
}

/**
 * Places for lamps on the frame: from the bottom left corner up, along the top, and down
 * again on the right.
 * @param {number} W Width of the picture.
 * @param {number} H
 * @param {number} out How far away from the picture they are.
 * @param {number} apart
 * @returns {number[][]} x and y of each.
 */
export function lampsAround(W, H, out, apart) {
  const w = W - 1 + out * 2;
  const h = H + out;
  const length = h * 2 + w;
  const n = Math.round(length / apart);
  return Array.from({ length: n + 1 }, (_, i) => {
    const at = (i / n) * length;
    if (at < h) return [-out, H - at];
    if (at < h + w) return [at - h - out, -out];
    return [W - 1 + out, at - h - w - out];
  }).map(([x, y]) => [Math.round(x), Math.round(y)]);
}

/** A gleam that runs across the picture, `f` = 0 … 1. */
export function drawGleam(ctx, W, H, f, color = "#ffffff") {
  if (f <= 0 || f >= 1) return;
  const wide = W * 0.16;
  const x = -wide - H * 0.45 + f * (W + wide * 2 + H * 0.45);
  ctx.globalAlpha = 0.5 * Math.sin(f * Math.PI);
  for (let y = 0; y < H; y += 2) {
    const from = Math.max(0, x + (H - y) * 0.45);
    const to = Math.min(W, x + (H - y) * 0.45 + wide);
    if (to > from) box(ctx, from, y, to - from, 2, color);
  }
  ctx.globalAlpha = 1;
}
